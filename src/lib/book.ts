import { useSyncExternalStore } from 'react'
import type { BookSection, Exam, Question } from '../data'
import type { BookSubject } from '../subjects'
import type { Similar } from './deepseek'

export type Book = {
  name: string
  /** pages of the PDF before page 1 */
  front: number
  /** the last page, counted from page 1 */
  last: number
  /** its file on the site; without one the reader has chosen their own (lib/bookFile.ts) */
  url?: string
}

/** The textbooks. Pages count from the first page of the first chapter; `pageLabel` says what is printed there. */
export const BOOKS: Record<BookSubject, Book> = {
  /** By Richard Hammack, edition 3.2 (CC BY-NC-ND 4.0), unchanged. */
  bop: { name: 'Book of Proof', front: 14, last: 368, url: `${import.meta.env.BASE_URL}assets/bop/book-of-proof.pdf` },
  /** By James Stewart, 7th edition. Under copyright: never on the site. */
  calc: { name: 'Calculus: Early Transcendentals', front: 26, last: 1328 },
}
/** The site of Book of Proof, by its author. */
export const BOOK_SITE = 'https://richardhammack.github.io/BookOfProof/'
/** The appendixes of Calculus have pages of their own: A1 comes after 1170. */
const APPENDIX = 1170
const REFERENCE = APPENDIX + 146

/** Address of a page, for the browser's own PDF viewer; using a temporary browser URL for a local file. */
export const bookUrl = (page: number, book: BookSubject = 'bop', local?: string) => {
  const url = BOOKS[book].url ?? local
  return url ? `${url}#page=${page + BOOKS[book].front}` : undefined
}

function roman(n: number) {
  const units = ['', 'i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix']
  return n > 0 ? 'x'.repeat(Math.floor(n / 10)) + units[n % 10] : '–'
}

/** What stands on a page: 7, a Roman number for the pages before the first one, "A65" in the appendixes of Calculus. */
export function pageLabel(page: number, book: BookSubject = 'bop') {
  if (page <= 0) return roman(page + BOOKS[book].front + (book === 'calc' ? 2 : 0))
  if (book === 'calc' && page > REFERENCE) {
    // The last two sheets are publisher notices, without printed page numbers.
    return page <= REFERENCE + 10 ? `RP${page - REFERENCE}` : `PDF ${page + BOOKS.calc.front}`
  }
  return book === 'calc' && page > APPENDIX ? `A${page - APPENDIX}` : String(page)
}

/** The page with this number on it, as typed; undefined if it is no number. */
export function pageOf(typed: string, book: BookSubject = 'bop') {
  const m = /^\s*(a|rp|pdf)?\s*(\d+)\s*$/i.exec(typed)
  if (!m || (m[1] && book !== 'calc')) return undefined
  if (m[1]?.toLowerCase() === 'rp') return REFERENCE + Math.min(10, Math.max(1, Number(m[2])))
  if (m[1]?.toLowerCase() === 'pdf') return Number(m[2]) - BOOKS.calc.front
  return Math.max(1, Number(m[2])) + (m[1] ? APPENDIX : 0)
}

export type OpenPage = { book: BookSubject; page: number }
let open: OpenPage | null = null
const subs = new Set<() => void>()

/** Show a book at a page, over the page of the site; null closes it. */
export function openBook(page: number | null, book: BookSubject = 'bop') {
  const { front, last } = BOOKS[book]
  open = page === null ? null : { book, page: Math.min(last, Math.max(1 - front, Math.round(page))) }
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

/** "2.7", or "2 Review Exercises" for what stands at the end of a chapter and belongs to none of its sections. */
export const sectionName = (b: Pick<BookSection, 'code' | 'title' | 'kind'>) => (b.kind && b.kind !== 'sec' ? `${b.code} ${b.title}` : b.code)
/** "2.7.5", or "2 Review Exercises 5". */
export const exerciseName = (b: BookSection, n: number) => `${sectionName(b)}${b.kind && b.kind !== 'sec' ? ' ' : '.'}${n}`

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)} …` : s)

/** For an exercise the book does not solve: the two nearest that it does, under the same instruction. */
export function similarSolved(exam: Exam, q: Question): Similar[] {
  if (!exam.book || q.hvp) return []
  const part = exam.parts.find((p) => p.questions.some((x) => x.id === q.id))
  return (part?.questions ?? [])
    .filter((x) => x.hvp)
    .sort((a, b) => Math.abs(a.number - q.number) - Math.abs(b.number - q.number) || a.number - b.number)
    .slice(0, 2)
    .map((x) => ({ number: x.number, question: clip(x.md, 600), solution: clip(x.hvp!.text, 1500) }))
}
