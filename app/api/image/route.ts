import { auth } from '@/lib/auth'
import { generateImageUrl } from '@/lib/ai-providers'
import { headers } from 'next/headers'

export const dynamic = 'force-dynamic'

interface ImageRequestBody {
  prompt: string
  /** 'generate' (default) or 'edit' */
  mode?: 'generate' | 'edit'
  /** Required when mode='edit': URL of the source image to transform */
  sourceImage?: string
  width?: number
  height?: number
  seed?: number
}

/**
 * POST /api/image
 *
 * Modes:
 *   - generate (default): text → image URL via Pollinations.ai
 *   - edit: text + sourceImage URL → image URL where the source has been
 *     transformed according to the prompt (Pollinations supports `image=URL`
 *     param for img2img-style edits).
 *
 * Returns { url, prompt, mode } — the client renders <img src=url> directly.
 * No image bytes flow through the server.
 */
export async function POST(req: Request) {
  try {
    const session = await auth.api.getSession({ headers: await headers() })
    if (!session?.user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const body = (await reqRequestSafe(req))

    const prompt = (body?.prompt || '').trim()
    const mode = body?.mode === 'edit' ? 'edit' : 'generate'

    if (!prompt) {
      return new Response(JSON.stringify({ error: 'Prompt is required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    if (prompt.length > 500) {
      return new Response(JSON.stringify({ error: 'Prompt too long (max 500 chars)' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    // For edit mode, Pollinations supports `image=URL` to use the source as a
    // reference. Combine source description with the edit instruction in the prompt.
    let finalPrompt = prompt
    if (mode === 'edit') {
      const sourceImage = (body?.sourceImage || '').trim()
      if (!sourceImage) {
        return new Response(
          JSON.stringify({ error: 'sourceImage URL required for edit mode' }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        )
      }
      // Append the source image so Pollinations uses it as the img2img base
      finalPrompt = `${prompt} --reference ${sourceImage}`
    }

    const url = generateImageUrl(finalPrompt, {
      width: body?.width ?? 1024,
      height: body?.height ?? 1024,
      seed: body?.seed,
    })

    return new Response(
      JSON.stringify({ url, prompt, mode }),
      { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } }
    )
  } catch (err: any) {
    console.error('[/api/image] error:', err)
    return new Response(
      JSON.stringify({ error: err?.message || 'Image generation failed' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    )
  }
}

/**
 * Safely parse JSON body without throwing on malformed input.
 */
async function reqRequestSafe(req: Request): Promise<ImageRequestBody | null> {
  try {
    return (await req.json()) as ImageRequestBody
  } catch {
    return null
  }
}