import { useSyncExternalStore } from 'react'
import { createStore, del, get, set } from 'idb-keyval'

/**
 * The reader's own PDF of Calculus. It stays in this browser: it is never uploaded and is not part of the sync, so it has to be
 * chosen once on every device. `url` instead of `file`: a signed-in reader or a local preview can have a private copy.
 */
export type BookFile = { file: Blob; url?: undefined; at: number } | { file?: undefined; url: string; at: number }

// Keep browser copies separate on devices shared by several signed-in readers.
const reader = globalThis.document?.querySelector?.<HTMLMetaElement>('meta[name="yotrain-reader"]')?.content
const KEY = reader ? `calc-7e-1354:${reader}` : 'calc-7e-1354'
/** Such a server says so in the page it sends to this reader; on a public site there is never one. */
const kept = (): BookFile | null => {
  const url = globalThis.document?.querySelector?.<HTMLMetaElement>('meta[name="yotrain-book-calc"]')?.content
  return url ? { url, at: 0 } : null
}
let store: ReturnType<typeof createStore> | undefined
// a database of its own: the records of the site are not touched
const files = () => (store ??= createStore('yotrain-books', 'files'))

/** undefined while it is not known yet, null if there is none */
let current: BookFile | null | undefined
let reading: Promise<BookFile | null> | undefined
const subs = new Set<() => void>()
function put(next: BookFile | null) {
  if (objectUrl) URL.revokeObjectURL(objectUrl)
  objectUrl = next?.file ? URL.createObjectURL(next.file) : undefined
  current = next
  for (const f of subs) f()
}

export function readBookFile(): Promise<BookFile | null> {
  reading ??= get<BookFile>(KEY, files())
    .catch(() => undefined) // no storage in this browser
    .then((x) => {
      const own = kept() ?? x ?? null
      put(own)
      return own
    })
  return reading
}

export async function saveBookFile(file: Blob) {
  const next: BookFile = { file, at: Date.now() }
  // ask the browser not to clear it when space runs short; it may say no
  await navigator.storage?.persist?.().catch(() => false)
  await set(KEY, next, files())
  reading = Promise.resolve(next)
  put(next)
}

export async function removeBookFile() {
  await del(KEY, files())
  const left = kept()
  reading = Promise.resolve(left)
  put(left)
}

// One object URL per file, shared by every page link and released when the file changes.
let objectUrl: string | undefined
export function useBookUrl() {
  const file = useBookFile()
  return file?.url ?? objectUrl
}

export function subscribeBookFile(f: () => void) {
  subs.add(f)
  return () => { subs.delete(f) }
}

export function useBookFile() {
  return useSyncExternalStore(
    (f) => {
      void readBookFile()
      return subscribeBookFile(f)
    },
    () => current,
  )
}
