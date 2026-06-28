// app/api/settings/route.ts
import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { getDb, ensureUserSettingsSchema } from '@/lib/db'
import { userSettings } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'
import { nanoid } from 'nanoid'
import { PERSONAS, type PersonaId } from '@/lib/ai-providers'

export const dynamic = 'force-dynamic'

const VALID_BACKDROPS = ['vibrancy', 'aurora', 'noir', 'custom'] as const
type Backdrop = (typeof VALID_BACKDROPS)[number]

function sanitizeBackdrop(value: unknown, fallback: Backdrop): Backdrop {
  if (typeof value === 'string' && (VALID_BACKDROPS as readonly string[]).includes(value)) {
    return value as Backdrop
  }
  return fallback
}

/**
 * Only accept backdrop URLs that point at our own /uploads/ directory.
 * Reject absolute URLs, protocol-relative URLs, and anything with `..`
 * segments — these would let a malicious client override the CSS var to
 * a remote tracker or arbitrary file path.
 */
function sanitizeCustomBackdropUrl(value: unknown, fallback: string | null): string | null {
  if (value === null) return null
  if (typeof value !== 'string') return fallback
  if (!value.startsWith('/uploads/')) return fallback
  if (value.includes('..')) return fallback
  if (value.length > 256) return fallback
  return value
}

const VALID_PERSONAS = Object.keys(PERSONAS) as PersonaId[]
function sanitizePersona(value: unknown): PersonaId {
  if (typeof value === 'string' && (VALID_PERSONAS as readonly string[]).includes(value)) {
    return value as PersonaId
  }
  return 'default'
}

export async function GET(req: Request) {
  try {
    const session = await auth.api.getSession({ headers: await headers() })
    if (!session?.user) {
      return new Response('Unauthorized', { status: 401 })
    }

    await ensureUserSettingsSchema()
    const db = getDb()
    const settings = await db
      .select()
      .from(userSettings)
      .where(eq(userSettings.userId, session.user.id))
      .limit(1)

    if (settings.length === 0) {
      return Response.json({
        aiProvider: 'ollama',
        voiceEnabled: true,
        voiceLanguage: 'en-US',
        theme: 'dark',
        backdrop: 'vibrancy',
        persona: 'default',
        customPersonaPrompt: null,
        customBackdropUrl: null,
      })
    }

    return Response.json({
      ...settings[0],
      backdrop: sanitizeBackdrop(settings[0].backdrop, 'vibrancy'),
      persona: sanitizePersona(settings[0].persona),
      customBackdropUrl: sanitizeCustomBackdropUrl(
        settings[0].customBackdropUrl,
        null
      ),
    })
  } catch (error) {
    console.error('Settings error:', error)
    return new Response('Internal server error', { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    const session = await auth.api.getSession({ headers: await headers() })
    if (!session?.user) {
      return new Response('Unauthorized', { status: 401 })
    }

    await ensureUserSettingsSchema()
    const data = await req.json()
    const db = getDb()

    const existing = await db
      .select()
      .from(userSettings)
      .where(eq(userSettings.userId, session.user.id))
      .limit(1)

    const next = {
      aiProvider: data.aiProvider || existing[0]?.aiProvider || 'ollama',
      voiceEnabled:
        data.voiceEnabled !== undefined ? data.voiceEnabled : existing[0]?.voiceEnabled ?? true,
      voiceLanguage: data.voiceLanguage || existing[0]?.voiceLanguage || 'en-US',
      theme: data.theme || existing[0]?.theme || 'dark',
      backdrop: sanitizeBackdrop(
        data.backdrop,
        sanitizeBackdrop(existing[0]?.backdrop, 'vibrancy')
      ),
      persona: sanitizePersona(data.persona ?? existing[0]?.persona ?? 'default'),
      customPersonaPrompt:
        typeof data.customPersonaPrompt === 'string'
          ? data.customPersonaPrompt.trim().slice(0, 4000) || null
          : existing[0]?.customPersonaPrompt ?? null,
      customBackdropUrl: sanitizeCustomBackdropUrl(
        data.customBackdropUrl === undefined ? existing[0]?.customBackdropUrl ?? null : data.customBackdropUrl,
        existing[0]?.customBackdropUrl ?? null
      ),
    }

    if (existing.length > 0) {
      await db
        .update(userSettings)
        .set({ ...next, updatedAt: new Date() })
        .where(eq(userSettings.id, existing[0].id))
    } else {
      await db.insert(userSettings).values({
        id: nanoid(),
        userId: session.user.id,
        ...next,
      })
    }

    return Response.json({ success: true })
  } catch (error) {
    console.error('Settings update error:', error)
    return new Response('Internal server error', { status: 500 })
  }
}