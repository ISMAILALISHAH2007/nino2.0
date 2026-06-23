import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import * as schema from './schema'

const connectionString = process.env.DATABASE_URL

if (!connectionString) {
  throw new Error('DATABASE_URL is not set')
}

// Persist the connection pool and drizzle db instance across hot-reloads in development
const globalForDb = globalThis as unknown as {
  pool: Pool | undefined
  db: ReturnType<typeof drizzle> | undefined
}

let pool: Pool
let db: ReturnType<typeof drizzle>

if (process.env.NODE_ENV === 'production') {
  pool = new Pool({ connectionString, max: 10 })
  db = drizzle(pool, { schema })
} else {
  if (!globalForDb.pool) {
    globalForDb.pool = new Pool({ connectionString, max: 5 })
  }
  if (!globalForDb.db) {
    globalForDb.db = drizzle(globalForDb.pool, { schema })
  }
  pool = globalForDb.pool
  db = globalForDb.db
}

export function getDb() {
  return db
}

export function getPool() {
  return pool
}

export { db, pool }
export default getDb
