import { useSyncExternalStore } from 'react'

/** Book of Proof by Richard Hammack, edition 3.2 (CC BY-NC-ND 4.0), unchanged. */
export const BOOK_PDF = `${import.meta.env.BASE_URL}assets/bop/book-of-proof.pdf`
/** The site of the book, by its author. */
export const BOOK_SITE = 'https://richardhammack.github.io/BookOfProof/'
/** Pages before the printed page 1: cover, contents and prefaces. */
export const FRONT = 14
export const BOOK_PAGES = 368

/** Address of a printed page, for the browser's own PDF viewer. */
export const bookUrl = (page: number) => `${BOOK_PDF}#page=${page + FRONT}`

/** What stands on a page: 7, or a Roman number for the pages before the first one (page 0 is "xiv"). */
export function pageLabel(page: number) {
  if (page > 0) return String(page)
  const n = page + FRONT
  return `${n >= 10 ? 'x' : ''}${['', 'i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix'][n % 10]}`
}

let open: number | null = null
const subs = new Set<() => void>()

/** Show the book at a printed page, over the page of the site; null closes it. */
export function openBook(page: number | null) {
  open = page === null ? null : Math.min(BOOK_PAGES, Math.max(1 - FRONT, Math.round(page)))
  for (const f of subs) f()
}

export const useOpenPage = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => subs.delete(f)
    },
    () => open,
  )
