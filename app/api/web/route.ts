import { auth } from '@/lib/auth'
import { headers } from 'next/headers'

export const dynamic = 'force-dynamic'

interface SearchResult {
  title: string
  url: string
  snippet: string
}

/**
 * POST /api/web
 *
 * Body: { query: string, maxResults?: number }
 *
 * Performs a web search and returns up to N results with title, url, and
 * a short snippet. Backend selection is automatic:
 *
 *   1. **Jina Search** (`s.jina.ai`) — used when `JINA_API_KEY` is set.
 *      Returns clean structured JSON. Free tier: 10M tokens with a key.
 *
 *   2. **Brave Search** — used when `BRAVE_SEARCH_API_KEY` is set.
 *      Free tier: 2000 queries/month. Excellent quality.
 *
 *   3. **Wikipedia** — always available, no key needed. Returns
 *      encyclopedic articles matching the query. Useful as a last resort
 *      but does NOT do general web search.
 *
 * Auth-gated — only signed-in users can spend search quota.
 */
export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  let body: any
  try {
    body = await req.json()
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const query = String(body?.query || '').trim()
  if (!query) {
    return new Response(JSON.stringify({ error: 'query is required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const maxResults = Math.min(Math.max(parseInt(String(body?.maxResults ?? '5'), 10) || 5, 1), 10)

  try {
    let backend = 'wikipedia'
    let results: SearchResult[] = []

    if (process.env.JINA_API_KEY) {
      try {
        results = await searchViaJina(query, maxResults, process.env.JINA_API_KEY)
        backend = 'jina'
      } catch (jinaErr: any) {
        console.warn('[/api/web] Jina failed, falling back:', jinaErr?.message)
      }
    }

    if (results.length === 0 && process.env.BRAVE_SEARCH_API_KEY) {
      try {
        results = await searchViaBrave(query, maxResults, process.env.BRAVE_SEARCH_API_KEY)
        backend = 'brave'
      } catch (braveErr: any) {
        console.warn('[/api/web] Brave failed, falling back:', braveErr?.message)
      }
    }

    if (results.length === 0) {
      // Last resort: Wikipedia. Always available, no key needed.
      try {
        results = await searchViaWikipedia(query, maxResults)
        backend = 'wikipedia'
      } catch (wikiErr: any) {
        console.error('[/api/web] Wikipedia failed:', wikiErr?.message)
      }
    }

    if (results.length === 0) {
      return new Response(
        JSON.stringify({
          query,
          results: [],
          message:
            'No results found. Set JINA_API_KEY or BRAVE_SEARCH_API_KEY in .env for real web search — Wikipedia fallback returned nothing.',
        }),
        { headers: { 'Content-Type': 'application/json' } }
      )
    }

    return new Response(
      JSON.stringify({ query, results, backend }),
      { headers: { 'Content-Type': 'application/json' } }
    )
  } catch (err: any) {
    console.error('[/api/web] error:', err)
    return new Response(
      JSON.stringify({ error: err?.message || 'Web search failed' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    )
  }
}

// ─── Jina Search ────────────────────────────────────────────────────────

interface JinaResult {
  title?: string
  url?: string
  description?: string
  content?: string
}
interface JinaResponse {
  data?: JinaResult[]
}

async function searchViaJina(
  query: string,
  maxResults: number,
  apiKey: string
): Promise<SearchResult[]> {
  const url = `https://s.jina.ai/${encodeURIComponent(query)}`
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${apiKey}`,
      'X-Respond-With': 'no-content',
    },
    signal: AbortSignal.timeout(12_000),
  })
  if (!response.ok) {
    const errText = await response.text().catch(() => '')
    throw new Error(`Jina returned ${response.status}: ${errText.slice(0, 200)}`)
  }
  const data = (await response.json()) as JinaResponse
  return (data.data || []).slice(0, maxResults).map((r) => ({
    title: r.title || r.url || '(untitled)',
    url: r.url || '',
    snippet: (r.description || r.content || '').slice(0, 400),
  }))
}

// ─── Brave Search ───────────────────────────────────────────────────────

interface BraveWebResult {
  title?: string
  url?: string
  description?: string
}
interface BraveResponse {
  web?: { results?: BraveWebResult[] }
}

async function searchViaBrave(
  query: string,
  maxResults: number,
  apiKey: string
): Promise<SearchResult[]> {
  const url = `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&count=${maxResults}`
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      'X-Subscription-Token': apiKey,
    },
    signal: AbortSignal.timeout(12_000),
  })
  if (!response.ok) {
    const errText = await response.text().catch(() => '')
    throw new Error(`Brave returned ${response.status}: ${errText.slice(0, 200)}`)
  }
  const data = (await response.json()) as BraveResponse
  return (data.web?.results || []).slice(0, maxResults).map((r) => ({
    title: r.title || r.url || '(untitled)',
    url: r.url || '',
    snippet: (r.description || '').slice(0, 400),
  }))
}

// ─── Wikipedia (free fallback) ──────────────────────────────────────────

interface WikiSearchResult {
  title: string
  pageid: number
  snippet: string
}
interface WikiResponse {
  query?: { search?: WikiSearchResult[] }
}

async function searchViaWikipedia(query: string, maxResults: number): Promise<SearchResult[]> {
  const url =
    `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}` +
    `&format=json&srlimit=${maxResults}&origin=*`
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      'User-Agent': 'Nino-AI/1.0 (https://nino.example; contact via repo)',
    },
    signal: AbortSignal.timeout(12_000),
  })
  if (!response.ok) {
    throw new Error(`Wikipedia returned ${response.status}`)
  }
  const data = (await response.json()) as WikiResponse
  return (data.query?.search || []).map((r) => ({
    title: r.title,
    url: `https://en.wikipedia.org/wiki/${encodeURIComponent(r.title.replace(/ /g, '_'))}`,
    snippet: stripHtml(r.snippet).slice(0, 400),
  }))
}

function stripHtml(s: string): string {
  return s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
}