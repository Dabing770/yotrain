// the build for older browsers too: the other one needs the very latest
import { getDocument, GlobalWorkerOptions, PDFDataRangeTransport, type PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs'
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
import type { Place } from '../data'
import type { BookSubject } from '../subjects'
import { BOOKS } from './book'
import { readBookFile, subscribeBookFile } from './bookFile'
import { GAP, pieceSize } from './calculus'

GlobalWorkerOptions.workerSrc = workerUrl

/** Reads a file on this device piece by piece, as pages are asked for: the whole book would take 32 MB of memory. */
class FromBlob extends PDFDataRangeTransport {
  constructor(private blob: Blob) {
    super(blob.size, null)
  }
  requestDataRange(begin: number, end: number) {
    void this.blob
      .slice(begin, end)
      .arrayBuffer()
      .then((b) => this.onDataRange(begin, new Uint8Array(b)))
  }
}
/** A file somewhere else, also only the parts that are asked for. */
const openUrl = (url: string) => getDocument({ url: new URL(url, location.href).href, rangeChunkSize: 1 << 18, disableStream: true, disableAutoFetch: true }).promise
const openBlob = (blob: Blob) => getDocument({ range: new FromBlob(blob), disableStream: true, disableAutoFetch: true }).promise

export class NoBook extends Error {}

const loaded = new Map<string, { from: Blob | string; pdf: Promise<PDFDocumentProxy> }>()
/** A book, loaded once; after a failure the next try starts anew. */
export async function loadBook(book: BookSubject): Promise<PDFDocumentProxy> {
  const url = BOOKS[book].url
  const own = url ? undefined : await readBookFile()
  const from = url ?? own?.file ?? own?.url
  if (!from) throw new NoBook()
  const known = loaded.get(book)
  if (known && known.from === from) return known.pdf
  const pdf = url ? getDocument({ url: new URL(url, location.href).href }).promise : typeof from === 'string' ? openUrl(from) : openBlob(from)
  loaded.set(book, { from, pdf })
  pages.clear()
  pdf.catch(() => loaded.delete(book))
  return pdf
}

/** Is this the PDF the places were found in? Every page has to be where it is there. */
export async function isCalculus(file: Blob) {
  const pdf = await openBlob(file)
  try {
    if (pdf.numPages !== BOOKS.calc.front + BOOKS.calc.last) return false
    // This copy has two different crop heights. Check both the exercises and the answer key.
    for (const [printed, expectedHeight, label] of [[150, 690.35, /\b150\b/], [1235, 702.35, /\bA65\b/]] as const) {
      const page = await pdf.getPage(printed + BOOKS.calc.front)
      const { width, height } = page.getViewport({ scale: 1 })
      if (Math.abs(width - 610) > 1 || Math.abs(height - expectedHeight) > 1) return false
      const text = (await page.getTextContent()).items.map((i) => ('str' in i ? i.str : '')).join(' ')
      if (!label.test(text) || !/Exercises/i.test(text)) return false
    }
    return true
  } finally {
    void pdf.loadingTask.destroy()
  }
}

// ---- pieces of pages
/** Whole pages, drawn once for all the exercises on them; the last few are kept. */
const pages = new Map<string, Promise<HTMLCanvasElement>>()
// Removing the PDF must also invalidate cached crops used by the reader and grading.
subscribeBookFile(() => {
  const prior = loaded.get('calc')
  loaded.delete('calc')
  pages.clear()
  void prior?.pdf.then((pdf) => pdf.loadingTask.destroy()).catch(() => {})
})
const KEPT = 4
let last: Promise<unknown> = Promise.resolve()

function drawnPage(book: BookSubject, page: number, scale: number) {
  const key = `${book} ${page} ${scale}`
  let p = pages.get(key)
  if (p) pages.delete(key)
  else {
    // one after another: a phone has no room for ten of them at once
    p = last.then(async () => {
      const sheet = await (await loadBook(book)).getPage(page + BOOKS[book].front)
      const viewport = sheet.getViewport({ scale })
      const canvas = document.createElement('canvas')
      canvas.width = Math.ceil(viewport.width)
      canvas.height = Math.ceil(viewport.height)
      await sheet.render({ canvas, viewport }).promise
      sheet.cleanup()
      return canvas
    })
    last = p.catch(() => {})
    p.catch(() => pages.delete(key))
  }
  pages.set(key, p)
  for (const k of [...pages.keys()].slice(0, -KEPT)) pages.delete(k)
  return p
}

/** The pieces under each other on one white sheet, `scale` pixels to a point. */
export async function drawPieces(places: Place[], scale: number, book: BookSubject = 'calc') {
  const { width, height } = pieceSize(places)
  const sheet = document.createElement('canvas')
  sheet.width = Math.round(width * scale)
  sheet.height = Math.round(height * scale)
  const ctx = sheet.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, sheet.width, sheet.height)
  let y = 0
  for (const [page, l, t, r, b] of places) {
    const from = await drawnPage(book, page, scale)
    ctx.drawImage(from, l * scale, t * scale, (r - l) * scale, (b - t) * scale, 0, y * scale, (r - l) * scale, (b - t) * scale)
    y += b - t + GAP
  }
  return sheet
}

/** For the AI: as sharp as a picture of at most 1600 pixels can be. */
export async function piecesImage(places: Place[]) {
  const { width, height } = pieceSize(places)
  return (await drawPieces(places, Math.min(3, 1600 / Math.max(width, height)))).toDataURL('image/png')
}
