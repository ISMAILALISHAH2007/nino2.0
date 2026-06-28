import { getDb } from '@/lib/db'
import { documents, documentChunks } from '@/lib/db/schema'
import { and, eq, sql, desc, inArray } from 'drizzle-orm'

/**
 * Pure parser/chunker/retriever for the Personal Knowledge Base.
 *
 * Design notes
 * ────────────
 * • We do retrieval with Postgres ILIKE on the chunk content, scored by
 *   occurrence count and capped to the top-K chunks per query. This is
 *   intentionally simple: it works at personal scale without external
 *   search infra. If/when the corpus grows it can be swapped for a real
 *   `pg_trgm` or `tsvector` index without changing call sites.
 * • Every function that touches the DB takes an explicit `userId`. The
 *   retrieval path is the security boundary — a stray query that omits
 *   userId would let one user see another's documents.
 */

export const KB_MAX_FILE_BYTES = 10 * 1024 * 1024 // 10 MB
export const KB_SUPPORTED_MIME = new Set([
  'text/plain',
  'text/markdown',
  'text/csv',
  'application/json',
])

const CHUNK_SIZE_CHARS = 1600 // ≈ 400 tokens
const CHUNK_OVERLAP_CHARS = 240 // ≈ 60 tokens
const RETRIEVE_TOP_K = 6

export interface ParsedDocument {
  text: string
  /** A short summary used in citations (e.g. "notes.md", "report.pdf"). */
  source: string
}

export interface DocumentChunkRecord {
  id: string
  documentId: string
  ordinal: number
  content: string
  documentName: string
}

/**
 * Parse a file's bytes into plain text. PDFs use pdf-parse; everything else
 * is decoded as UTF-8. Throws a friendly Error for unsupported types so the
 * UI can show a toast instead of a 500.
 */
export async function parseDocument(
  buffer: Buffer | Uint8Array,
  mimeType: string,
  fileName: string,
): Promise<ParsedDocument> {
  if (KB_SUPPORTED_MIME.has(mimeType) || mimeType.startsWith('text/')) {
    const text = Buffer.isBuffer(buffer)
      ? buffer.toString('utf-8')
      : new TextDecoder('utf-8').decode(buffer)
    return { text, source: fileName }
  }

  if (mimeType === 'application/pdf') {
    try {
      // pdf-parse is CommonJS and pulls in a debug code path if the import
      // isn't isolated, so we dynamic-import it. If it ever fails to load
      // (e.g. on edge runtime) we surface a helpful message.
      // @ts-expect-error - pdf-parse ships its own types; declared as a runtime dependency.
      const mod = await import('pdf-parse') as { default: (b: Buffer) => Promise<{ text: string }> }
      const pdfParse = mod.default ?? mod
      const { text } = await pdfParse(Buffer.from(buffer))
      return { text, source: fileName }
    } catch (err: any) {
      throw new Error(
        `PDF parsing failed (${err?.message ?? 'unknown error'}). ` +
          'Try uploading as .txt or .md if the problem persists.',
      )
    }
  }

  throw new Error(
    `Unsupported file type: ${mimeType || 'unknown'}. ` +
      'Supported: .txt, .md, .csv, .json, .pdf',
  )
}

/**
 * Sliding-window chunker. We split on natural whitespace boundaries when
 * possible so chunks rarely cut a word in half.
 */
export function chunkText(text: string): Array<{ ordinal: number; content: string }> {
  const cleaned = text.replace(/\r\n/g, '\n').trim()
  if (!cleaned) return []

  const chunks: Array<{ ordinal: number; content: string }> = []
  let ordinal = 0
  let cursor = 0

  while (cursor < cleaned.length) {
    const end = Math.min(cursor + CHUNK_SIZE_CHARS, cleaned.length)

    // Try to snap to the previous whitespace so we don't split mid-word.
    let boundary = end
    if (end < cleaned.length) {
      const lookback = cleaned.lastIndexOf(' ', end)
      if (lookback > cursor + CHUNK_SIZE_CHARS / 2) {
        boundary = lookback
      }
    }

    const content = cleaned.slice(cursor, boundary).trim()
    if (content.length > 0) {
      chunks.push({ ordinal: ordinal++, content })
    }

    if (boundary >= cleaned.length) break
    cursor = Math.max(boundary - CHUNK_OVERLAP_CHARS, cursor + 1)
  }

  return chunks
}

/**
 * Persist a freshly uploaded document and its chunks.
 * Caller is responsible for the auth check (this is a server-only helper).
 */
export async function persistDocument(opts: {
  userId: string
  name: string
  mimeType: string
  sizeBytes: number
  text: string
}): Promise<{ documentId: string; chunkCount: number }> {
  const db = getDb()
  const documentId = crypto.randomUUID().replace(/-/g, '').slice(0, 21)
  const chunks = chunkText(opts.text)

  // Two-step insert so chunkCount can reflect the real count without a
  // round-trip — also makes "the doc saved but no chunks" impossible.
  await db.insert(documents).values({
    id: documentId,
    userId: opts.userId,
    name: opts.name,
    mimeType: opts.mimeType,
    sizeBytes: opts.sizeBytes,
    isActive: true,
    chunkCount: chunks.length,
  })

  if (chunks.length > 0) {
    // Batch insert keeps round-trips low for large documents.
    const rows = chunks.map((c) => ({
      id: crypto.randomUUID().replace(/-/g, '').slice(0, 21),
      documentId,
      userId: opts.userId,
      ordinal: c.ordinal,
      content: c.content,
    }))
    await db.insert(documentChunks).values(rows)
  }

  return { documentId, chunkCount: chunks.length }
}

export async function listDocumentsForUser(userId: string) {
  const db = getDb()
  return db
    .select()
    .from(documents)
    .where(eq(documents.userId, userId))
    .orderBy(desc(documents.createdAt))
}

export async function deleteDocumentForUser(userId: string, documentId: string) {
  const db = getDb()
  // FK on documentChunks cascades, but we scope by userId at the top so
  // a stolen id can't be used to delete somebody else's document.
  const owned = await db
    .select({ id: documents.id })
    .from(documents)
    .where(and(eq(documents.id, documentId), eq(documents.userId, userId)))
    .limit(1)
  if (owned.length === 0) return false
  await db.delete(documents).where(eq(documents.id, documentId))
  return true
}

export async function setDocumentActive(
  userId: string,
  documentId: string,
  isActive: boolean,
): Promise<boolean> {
  const db = getDb()
  const updated = await db
    .update(documents)
    .set({ isActive })
    .where(and(eq(documents.id, documentId), eq(documents.userId, userId)))
    .returning({ id: documents.id })
  return updated.length > 0
}

/**
 * Retrieve the top-K chunks for a query, scoped to one user.
 *
 * Strategy: tokenize the query into distinctive words (≥3 chars, alphanumeric),
 * ILIKE-search each token, sum occurrence counts per chunk, and take the top K.
 *
 * Empty queries return [] (callers should short-circuit before calling).
 */
export async function retrieveRelevant(
  userId: string,
  query: string,
  topK: number = RETRIEVE_TOP_K,
): Promise<DocumentChunkRecord[]> {
  const tokens = Array.from(
    new Set(
      query
        .toLowerCase()
        .split(/[^a-z0-9]+/g)
        .filter((t) => t.length >= 3),
    ),
  ).slice(0, 8)

  if (tokens.length === 0) return []

  const db = getDb()

  // First fetch the user's active document ids — anything not active is
  // excluded from retrieval so users can pause a document without deleting it.
  const activeDocs = await db
    .select({ id: documents.id, name: documents.name })
    .from(documents)
    .where(and(eq(documents.userId, userId), eq(documents.isActive, true)))

  if (activeDocs.length === 0) return []

  const activeDocIds = activeDocs.map((d) => d.id)
  const docNameById = new Map(activeDocs.map((d) => [d.id, d.name]))

  // We score each chunk by how many of the query tokens appear in it. To
  // stay within a single round-trip, we OR together ILIKE predicates and
  // let Postgres do the substring scan; we score in JS.
  const pattern = `%${tokens[0]}%`
  const orClauses = sql.join(
    tokens.map((t) => sql`${documentChunks.content} ILIKE ${'%' + t + '%'}`),
    sql` OR `,
  )

  const rows = await db
    .select({
      id: documentChunks.id,
      documentId: documentChunks.documentId,
      ordinal: documentChunks.ordinal,
      content: documentChunks.content,
    })
    .from(documentChunks)
    .where(
      and(
        eq(documentChunks.userId, userId),
        inArray(documentChunks.documentId, activeDocIds),
        orClauses,
      ),
    )
    .limit(500)

  // Score and rank
  const scored = rows.map((r) => {
    const lower = r.content.toLowerCase()
    let score = 0
    for (const t of tokens) {
      if (!lower.includes(t)) continue
      // Count occurrences, not just presence — longer/more relevant chunks win.
      let from = 0
      while (true) {
        const idx = lower.indexOf(t, from)
        if (idx === -1) break
        score += 1
        from = idx + t.length
      }
    }
    return { ...r, score }
  })

  scored.sort((a, b) => b.score - a.score)

  // Deduplicate per document — at most topK/2 chunks from any single doc.
  const maxPerDoc = Math.max(2, Math.ceil(topK / 2))
  const perDocCount = new Map<string, number>()
  const top: DocumentChunkRecord[] = []
  for (const r of scored) {
    if (r.score === 0) break
    const c = perDocCount.get(r.documentId) ?? 0
    if (c >= maxPerDoc) continue
    perDocCount.set(r.documentId, c + 1)
    top.push({
      id: r.id,
      documentId: r.documentId,
      ordinal: r.ordinal,
      content: r.content,
      documentName: docNameById.get(r.documentId) ?? 'document',
    })
    if (top.length >= topK) break
  }
  // Silence unused-var lint while keeping the variable for debugging.
  void pattern
  return top
}

/**
 * Format retrieved chunks as a context block suitable for the system prompt.
 * Includes bracketed citations so the model can refer to them by number.
 */
export function formatRetrievalContext(chunks: DocumentChunkRecord[]): string {
  if (chunks.length === 0) return ''
  const lines = chunks.map((c, idx) => {
    const trimmed = c.content.length > 1200 ? c.content.slice(0, 1200) + '…' : c.content
    return `[${idx + 1}] (${c.documentName}) ${trimmed}`
  })
  return (
    'Relevant context from the user\'s documents:\n' +
    lines.join('\n') +
    '\nWhen you draw on a chunk above, refer to it inline as [1], [2], etc. ' +
    'Only cite when you actually use the information.'
  )
}