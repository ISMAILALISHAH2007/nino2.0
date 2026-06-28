'use server'

import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import {
  parseDocument,
  persistDocument,
  listDocumentsForUser,
  deleteDocumentForUser,
  setDocumentActive,
  KB_MAX_FILE_BYTES,
} from '@/lib/kb-service'

async function getUserId(): Promise<string> {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) throw new Error('Unauthorized')
  return session.user.id
}

export interface DocumentSummary {
  id: string
  name: string
  mimeType: string
  sizeBytes: number
  isActive: boolean
  chunkCount: number
  createdAt: Date
}

export async function uploadDocumentAction(opts: {
  name: string
  mimeType: string
  sizeBytes: number
  base64: string
}): Promise<DocumentSummary> {
  const userId = await getUserId()

  if (!opts.name || !opts.mimeType) {
    throw new Error('Missing file metadata')
  }
  if (opts.sizeBytes > KB_MAX_FILE_BYTES) {
    throw new Error(`File too large (max ${KB_MAX_FILE_BYTES / 1024 / 1024} MB)`)
  }
  if (!opts.base64) {
    throw new Error('Empty file payload')
  }

  const buffer = Buffer.from(opts.base64, 'base64')
  if (buffer.byteLength === 0) {
    throw new Error('Empty file payload')
  }

  const parsed = await parseDocument(buffer, opts.mimeType, opts.name)
  const { documentId, chunkCount } = await persistDocument({
    userId,
    name: opts.name,
    mimeType: opts.mimeType,
    sizeBytes: opts.sizeBytes,
    text: parsed.text,
  })

  revalidatePath('/')

  return {
    id: documentId,
    name: opts.name,
    mimeType: opts.mimeType,
    sizeBytes: opts.sizeBytes,
    isActive: true,
    chunkCount,
    createdAt: new Date(),
  }
}

export async function listDocumentsAction(): Promise<DocumentSummary[]> {
  const userId = await getUserId()
  const rows = await listDocumentsForUser(userId)
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    mimeType: r.mimeType,
    sizeBytes: r.sizeBytes,
    isActive: r.isActive,
    chunkCount: r.chunkCount,
    createdAt: r.createdAt,
  }))
}

export async function deleteDocumentAction(documentId: string): Promise<boolean> {
  const userId = await getUserId()
  const ok = await deleteDocumentForUser(userId, documentId)
  if (ok) revalidatePath('/')
  return ok
}

export async function toggleDocumentAction(
  documentId: string,
  isActive: boolean,
): Promise<boolean> {
  const userId = await getUserId()
  const ok = await setDocumentActive(userId, documentId, isActive)
  if (ok) revalidatePath('/')
  return ok
}