// Client-side "mock backend" for study notes, powered by IndexedDB.
// IndexedDB is used instead of localStorage because it can comfortably store
// large binary blobs (50MB+ files), while localStorage is capped at a few MB.

const DB_NAME = 'marginalia-notes'
const DB_VERSION = 1
const META_STORE = 'notes' // lightweight metadata, fast to list/search
const FILE_STORE = 'files' // heavy file blobs, fetched only on download

let dbPromise = null

function openDB() {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.reject(new Error('IndexedDB is not available in this environment.'))
  }
  if (dbPromise) return dbPromise

  dbPromise = new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, DB_VERSION)

    request.onupgradeneeded = (event) => {
      const db = event.target.result
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE, { keyPath: 'id' })
      }
      if (!db.objectStoreNames.contains(FILE_STORE)) {
        db.createObjectStore(FILE_STORE, { keyPath: 'id' })
      }
    }

    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })

  return dbPromise
}

function tx(db, storeNames, mode) {
  const transaction = db.transaction(storeNames, mode)
  return transaction
}

function reqToPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

// Estimate a realistic page count from file size when not provided.
// Rough heuristic: ~42KB per page of a typical PDF/scan.
export function estimatePages(bytes) {
  return Math.max(1, Math.round(bytes / (42 * 1024)))
}

export function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return '—'
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB']
  let value = bytes / 1024
  let i = 0
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024
    i++
  }
  return `${value.toFixed(value >= 100 || i === 0 ? 0 : 1)} ${units[i]}`
}

export function parseTags(raw) {
  if (!raw) return []
  return raw
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 12)
}

export async function addNote({ meta, file }) {
  const db = await openDB()
  const id =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`

  const record = {
    id,
    title: meta.title,
    course: meta.course,
    author: meta.author,
    description: meta.description,
    tags: meta.tags,
    fileName: file ? file.name : meta.fileName || 'notes.pdf',
    fileType: file ? file.type || 'application/octet-stream' : 'application/pdf',
    fileSize: file ? file.size : meta.fileSize || 0,
    pages: meta.pages || estimatePages(file ? file.size : meta.fileSize || 0),
    createdAt: Date.now(),
  }

  await new Promise((resolve, reject) => {
    const transaction = tx(db, [META_STORE, FILE_STORE], 'readwrite')
    transaction.objectStore(META_STORE).put(record)
    // Store the actual blob separately so listing/searching stays fast.
    transaction.objectStore(FILE_STORE).put({ id, blob: file || new Blob([]) })
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () => reject(transaction.error)
  })

  return record
}

export async function getAllNotes() {
  const db = await openDB()
  const transaction = tx(db, [META_STORE], 'readonly')
  const all = await reqToPromise(transaction.objectStore(META_STORE).getAll())
  return all.sort((a, b) => b.createdAt - a.createdAt)
}

export async function getNoteBlob(id) {
  const db = await openDB()
  const transaction = tx(db, [FILE_STORE], 'readonly')
  const result = await reqToPromise(transaction.objectStore(FILE_STORE).get(id))
  return result ? result.blob : null
}

export async function deleteNote(id) {
  const db = await openDB()
  await new Promise((resolve, reject) => {
    const transaction = tx(db, [META_STORE, FILE_STORE], 'readwrite')
    transaction.objectStore(META_STORE).delete(id)
    transaction.objectStore(FILE_STORE).delete(id)
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
  })
}
