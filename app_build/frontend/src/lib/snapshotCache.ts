import type { RankedHospital } from '../types/goldenroute'

const DB_NAME = 'goldenroute-cache'
const STORE_NAME = 'snapshots'
const KEY = 'latest'

export interface CachedSnapshot {
  savedAt: string
  hospitals: RankedHospital[]
}

export async function saveSnapshot(hospitals: RankedHospital[]): Promise<void> {
  const payload: CachedSnapshot = {
    savedAt: new Date().toISOString(),
    hospitals,
  }
  try {
    localStorage.setItem(KEY, JSON.stringify(payload))
  } catch {
    // Ignore storage quota errors
  }

  if (!('indexedDB' in window)) return
  await new Promise<void>((resolve) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE_NAME)) {
        req.result.createObjectStore(STORE_NAME)
      }
    }
    req.onsuccess = () => {
      try {
        const tx = req.result.transaction(STORE_NAME, 'readwrite')
        tx.objectStore(STORE_NAME).put(payload, KEY)
        tx.oncomplete = () => resolve()
        tx.onerror = () => resolve()
      } catch {
        resolve()
      }
    }
    req.onerror = () => resolve()
  })
}

export async function loadSnapshot(): Promise<CachedSnapshot | null> {
  if ('indexedDB' in window) {
    const idbResult = await new Promise<CachedSnapshot | null>((resolve) => {
      const req = indexedDB.open(DB_NAME, 1)
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE_NAME)) {
          req.result.createObjectStore(STORE_NAME)
        }
      }
      req.onsuccess = () => {
        try {
          const tx = req.result.transaction(STORE_NAME, 'readonly')
          const getReq = tx.objectStore(STORE_NAME).get(KEY)
          getReq.onsuccess = () => resolve((getReq.result as CachedSnapshot) ?? null)
          getReq.onerror = () => resolve(null)
        } catch {
          resolve(null)
        }
      }
      req.onerror = () => resolve(null)
    })
    if (idbResult) return idbResult
  }

  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as CachedSnapshot) : null
  } catch {
    return null
  }
}
