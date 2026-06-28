import { getDb, ensureMemorySchema } from '@/lib/db'
import { memory } from '@/lib/db/schema'
import { eq, and, desc } from 'drizzle-orm'
import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { nanoid } from 'nanoid'

export const dynamic = 'force-dynamic'

// Server-side whitelist — never trust arbitrary category strings from the client.
const ALLOWED_CATEGORIES = ['preference', 'fact', 'context', 'goal'] as const
type AllowedCategory = (typeof ALLOWED_CATEGORIES)[number]

function normalizeCategory(raw: unknown): AllowedCategory {
  if (typeof raw !== 'string') return 'fact'
  const lower = raw.toLowerCase()
  return (ALLOWED_CATEGORIES as readonly string[]).includes(lower)
    ? (lower as AllowedCategory)
    : 'fact'
}

export async function GET(req: Request) {
  try {
    const session = await auth.api.getSession({ headers: await headers() })
    if (!session?.user) {
      return new Response('Unauthorized', { status: 401 })
    }

    // Make sure the column exists before we try to read/order by it.
    await ensureMemorySchema()

    const db = getDb()
    const userMemories = await db
      .select()
      .from(memory)
      .where(eq(memory.userId, session.user.id))
      // Highest importance first, then most-recently-updated for stable ordering
      // among memories of equal importance.
      .orderBy(desc(memory.importance), desc(memory.updatedAt))

    return Response.json(userMemories)
  } catch (error) {
    console.error('Error fetching memories:', error)
    return new Response('Internal server error', { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    const session = await auth.api.getSession({ headers: await headers() })
    if (!session?.user) {
      return new Response('Unauthorized', { status: 401 })
    }

    await ensureMemorySchema()

    const { key, value, importance = 5, category } = await req.json()

    if (!key || !value) {
      return new Response('Missing required fields', { status: 400 })
    }

    // Validate category server-side; default to 'fact'.
    const safeCategory = normalizeCategory(category)
    const safeImportance = Math.min(5, Math.max(1, Number(importance) || 3))

    const db = getDb()

    // Check if memory already exists
    const existing = await db
      .select()
      .from(memory)
      .where(and(
        eq(memory.userId, session.user.id),
        eq(memory.key, key)
      ))
      .limit(1)

    if (existing.length > 0) {
      // Update existing memory
      await db
        .update(memory)
        .set({
          value,
          importance: safeImportance,
          category: safeCategory,
          updatedAt: new Date(),
        })
        .where(eq(memory.id, existing[0].id))

      const updated = await db
        .select()
        .from(memory)
        .where(eq(memory.id, existing[0].id))
        .limit(1)
      return Response.json(updated[0] ?? existing[0])
    }

    // Create new memory
    const newMemory = {
      id: nanoid(),
      userId: session.user.id,
      key,
      value,
      importance: safeImportance,
      category: safeCategory,
      createdAt: new Date(),
      updatedAt: new Date(),
    }

    await db.insert(memory).values(newMemory)

    return Response.json(newMemory, { status: 201 })
  } catch (error) {
    console.error('Error creating memory:', error)
    return new Response('Internal server error', { status: 500 })
  }
}

export async function PATCH(req: Request) {
  try {
    const session = await auth.api.getSession({ headers: await headers() })
    if (!session?.user) {
      return new Response('Unauthorized', { status: 401 })
    }

    await ensureMemorySchema()

    const { id, value, importance, category } = await req.json()

    if (!id || typeof id !== 'string') {
      return new Response('Missing id', { status: 400 })
    }

    const db = getDb()

    // Verify ownership BEFORE updating so a malicious caller can't
    // mutate another user's memory by guessing an id.
    const existing = await db
      .select()
      .from(memory)
      .where(eq(memory.id, id))
      .limit(1)

    if (!existing.length || existing[0].userId !== session.user.id) {
      return new Response('Memory not found', { status: 404 })
    }

    // Build the update set — every field is optional. Each one is validated
    // before being included so we never write garbage to the DB.
    const updates: Record<string, unknown> = { updatedAt: new Date() }
    if (value !== undefined) {
      updates.value = String(value).slice(0, 1000)
    }
    if (importance !== undefined) {
      const n = Number(importance)
      if (!Number.isNaN(n)) {
        updates.importance = Math.min(5, Math.max(1, n))
      }
    }
    if (category !== undefined) {
      updates.category = normalizeCategory(category)
    }

    await db.update(memory).set(updates as any).where(eq(memory.id, id))

    const updated = await db
      .select()
      .from(memory)
      .where(eq(memory.id, id))
      .limit(1)

    return Response.json(updated[0])
  } catch (error) {
    console.error('Error updating memory:', error)
    return new Response('Internal server error', { status: 500 })
  }
}

export async function DELETE(req: Request) {
  try {
    const session = await auth.api.getSession({ headers: await headers() })
    if (!session?.user) {
      return new Response('Unauthorized', { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const id = searchParams.get('id')

    if (!id) {
      return new Response('Missing memory ID', { status: 400 })
    }

    const db = getDb()

    // Verify ownership
    const memoryRecord = await db
      .select()
      .from(memory)
      .where(eq(memory.id, id))
      .limit(1)

    if (!memoryRecord.length || memoryRecord[0].userId !== session.user.id) {
      return new Response('Memory not found', { status: 404 })
    }

    await db.delete(memory).where(eq(memory.id, id))

    return new Response(null, { status: 204 })
  } catch (error) {
    console.error('Error deleting memory:', error)
    return new Response('Internal server error', { status: 500 })
  }
}