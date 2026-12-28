import { useSyncExternalStore } from 'react'
import { createStore, del, get, set } from 'idb-keyval'

/**
 * The reader's own PDF of Calculus. It stays in this browser: it is never uploaded and is not part of the sync, so it has to be
 * chosen once on every device. `url` instead of `file`: the server of this site keeps the reader's copy for them alone.
 */
export type BookFile = { file: Blob; url?: undefined; at: number } | { file?: undefined; url: string; at: number }

const KEY = 'calc'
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
  current = next
  for (const f of subs) f()
}

export function readBookFile(): Promise<BookFile | null> {
  reading ??= get<BookFile>(KEY, files())
    .catch(() => undefined) // no storage in this browser
    .then((x) => {
      const own = x ?? kept()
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

export function useBookFile() {
  return useSyncExternalStore(
    (f) => {
      subs.add(f)
      void readBookFile()
      return () => subs.delete(f)
    },
    () => current,
  )
}
