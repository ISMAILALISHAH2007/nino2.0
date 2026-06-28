import { neonConfig, Pool } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-serverless'
// @ts-ignore — `ws` ships no bundled .d.ts.
import ws from 'ws'
import * as schema from './schema'

// Node < 22 has no global WebSocket — neon-serverless needs one for the driver.
if (typeof WebSocket === 'undefined') {
  // @ts-ignore
  globalThis.WebSocket = ws
}

neonConfig.fetchConnectionCache = true

let _db: ReturnType<typeof drizzle> | undefined
let _pool: Pool | undefined
let _schemaEnsured = false
let _memorySchemaEnsured = false

function getUrl(): string {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL is not set')
  return url
}

function initDb() {
  if (_db && _pool) return { db: _db, pool: _pool }
  // The neon-serverless Pool implements the pg-compatible query surface and
  // routes traffic over WSS:443 — works even when your network blocks 5432.
  // Tight timeouts so cold Neon DB doesn't make API requests hang ~10s.
  _pool = new Pool({
    connectionString: getUrl(),
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 30000,
    maxLifetimeSeconds: 600,
  })
  _db = drizzle(_pool, { schema })
  return { db: _db, pool: _pool }
}

/**
 * Drizzle instance backed by the neon-serverless Pool.
 * Pass this to Better Auth via `drizzleAdapter(db, { provider: 'pg' })`.
 */
export function getDb() {
  if (!_db) initDb()
  return _db!
}

/**
 * The raw Pool. Same API as `pg.Pool` for `query/connect/end` — kept for
 * any code that wants a pool directly. Better Auth itself should be given
 * the Drizzle instance + drizzleAdapter, not this raw pool.
 */
export function getPool() {
  if (!_pool) initDb()
  return _pool!
}

// Lazy proxies so static imports never throw at build/load-time.
export const db = new Proxy({} as ReturnType<typeof drizzle>, {
  get(_t, prop, receiver) {
    return Reflect.get(getDb(), prop, receiver)
  },
})

export const pool = new Proxy({} as Pool, {
  get(_t, prop) {
    const value = Reflect.get(getPool(), prop)
    return typeof value === 'function' ? value.bind(getPool()) : value
  },
})

/**
 * Idempotently adds any missing columns to `user_settings` that the schema
 * declares but the live DB hasn't been migrated to yet. This is the safety
 * net for ad-hoc schema additions: the dev DB is sometimes behind the
 * Drizzle schema, and running a full `drizzle-kit push` is heavyweight.
 *
 * Each ADD COLUMN uses `IF NOT EXISTS` so it's safe to call repeatedly.
 *
 * Keep this list in sync with `lib/db/schema.ts` → `userSettings`.
 */
export async function ensureUserSettingsSchema(): Promise<void> {
  if (_schemaEnsured) return
  try {
    const p = getPool()
    await p.query(`ALTER TABLE "user_settings" ADD COLUMN IF NOT EXISTS "backdrop" text DEFAULT 'vibrancy'`)
    await p.query(`ALTER TABLE "user_settings" ADD COLUMN IF NOT EXISTS "persona" text DEFAULT 'default'`)
    await p.query(`ALTER TABLE "user_settings" ADD COLUMN IF NOT EXISTS "customPersonaPrompt" text`)
    await p.query(`ALTER TABLE "user_settings" ADD COLUMN IF NOT EXISTS "customBackdropUrl" text`)
    _schemaEnsured = true
    console.log('✅ user_settings schema ensured')
  } catch (e) {
    console.warn('ensureUserSettingsSchema failed (non-fatal):', e)
  }
}

/**
 * Idempotently adds any missing columns to `memories` that the schema
 * declares but the live DB hasn't been migrated to yet. Same pattern as
 * `ensureUserSettingsSchema` — keeps the dev DB in sync without forcing
 * a full `drizzle-kit push`.
 */
export async function ensureMemorySchema(): Promise<void> {
  if (_memorySchemaEnsured) return
  try {
    const p = getPool()
    await p.query(`ALTER TABLE "memories" ADD COLUMN IF NOT EXISTS "category" text DEFAULT 'fact'`)
    _memorySchemaEnsured = true
    console.log('✅ memories schema ensured')
  } catch (e) {
    console.warn('ensureMemorySchema failed (non-fatal):', e)
  }
}

export default getDb