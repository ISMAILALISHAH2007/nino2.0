/**
 * Thin IndexedDB wrapper for Nino's client-side cache.
 *
 * Stores:
 *   - messages : keyed by `cacheKey` = `${sessionId}__${id}`
 *   - sessions : keyed by `id`
 *   - drafts   : keyed by sessionId (or 'new' for unsaved)
 *   - memories : keyed by `id`
 *
 * Every operation is wrapped in try/catch and returns undefined / no-ops
 * silently on failure. IndexedDB can throw in private-browsing mode, when
 * storage is full, or when the user has revoked permission; we never want
 * those errors to crash a chat session.
 */

const DB_NAME = 'nino-cache'
const DB_VERSION = 1
const STORES = ['messages', 'sessions', 'drafts', 'memories'] as const
export type IdbStore = (typeof STORES)[number]

let _dbPromise: Promise<IDBDatabase> | null = null

function openDb(): Promise<IDBDatabase> {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'))
  if (_dbPromise) return _dbPromise
  _dbPromise = new Promise((resolve, reject) => {
    const req = window.indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains('messages')) {
        db.createObjectStore('messages', { keyPath: 'cacheKey' })
      }
      if (!db.objectStoreNames.contains('sessions')) {
        db.createObjectStore('sessions', { keyPath: 'id' })
      }
      if (!db.objectStoreNames.contains('drafts')) {
        db.createObjectStore('drafts', { keyPath: 'sessionId' })
      }
      if (!db.objectStoreNames.contains('memories')) {
        db.createObjectStore('memories', { keyPath: 'id' })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
    req.onblocked = () => reject(new Error('IndexedDB blocked'))
  })
  return _dbPromise
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error)
    tx.onerror = () => reject(tx.error)
  })
}

export async function idbGet<T>(store: IdbStore, key: IDBValidKey): Promise<T | undefined> {
  try {
    const db = await openDb()
    return await new Promise<T | undefined>((resolve, reject) => {
      const tx = db.transaction(store, 'readonly')
      const req = tx.objectStore(store).get(key)
      req.onsuccess = () => resolve(req.result as T | undefined)
      req.onerror = () => reject(req.error)
    })
  } catch {
    return undefined
  }
}

export async function idbGetAll<T>(store: IdbStore): Promise<T[]> {
  try {
    const db = await openDb()
    return await new Promise<T[]>((resolve, reject) => {
      const tx = db.transaction(store, 'readonly')
      const req = tx.objectStore(store).getAll()
      req.onsuccess = () => resolve((req.result as T[]) || [])
      req.onerror = () => reject(req.error)
    })
  } catch {
    return []
  }
}

export async function idbSet<T>(store: IdbStore, key: IDBValidKey, value: T): Promise<void> {
  try {
    const db = await openDb()
    const tx = db.transaction(store, 'readwrite')
    tx.objectStore(store).put(value, key)
    await txDone(tx)
  } catch {
    /* silent */
  }
}

export async function idbDelete(store: IdbStore, key: IDBValidKey): Promise<void> {
  try {
    const db = await openDb()
    const tx = db.transaction(store, 'readwrite')
    tx.objectStore(store).delete(key)
    await txDone(tx)
  } catch {
    /* silent */
  }
}

export async function idbClear(store: IdbStore): Promise<void> {
  try {
    const db = await openDb()
    const tx = db.transaction(store, 'readwrite')
    tx.objectStore(store).clear()
    await txDone(tx)
  } catch {
    /* silent */
  }
}
