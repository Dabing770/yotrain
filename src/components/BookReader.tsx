import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
// the build for older browsers too: the other one needs the very latest
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy, type RenderTask } from 'pdfjs-dist/legacy/build/pdf.mjs'
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
import { useIndex } from '../data'
import { useT } from '../i18n'
import { BOOK_PAGES, BOOK_PDF, bookUrl, FRONT, openBook, pageLabel } from '../lib/book'
import Icon from './Icon'

GlobalWorkerOptions.workerSrc = workerUrl

let loaded: Promise<PDFDocumentProxy> | null = null
/** The book, loaded once; after a failure the next try starts anew. */
function loadBook() {
  loaded ??= getDocument({ url: new URL(BOOK_PDF, location.href).href }).promise.catch((e) => {
    loaded = null
    throw e
  })
  return loaded
}

const ZOOMS = [0.75, 1, 1.25, 1.5, 2]
/** Width of a page at zoom 1, in CSS pixels: the type is then a little larger than in print. */
const WIDTH = 700

/** What comes after the last section. */
const BACK = [
  { code: 'Solutions', title: '', page: 292 },
  { code: 'Index', title: '', page: 365 },
]

/** Book of Proof over the page of the site, one page at a time. */
export default function BookReader({ page }: { page: number }) {
  const { t } = useT()
  const { data: index } = useIndex()
  const dialog = useRef<HTMLDialogElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const [room, setRoom] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(true)
  const [typed, setTyped] = useState<string>()

  useLayoutEffect(() => {
    const el = dialog.current!
    el.showModal()
    // the arrow keys turn the pages at once
    box.current?.focus()
    return () => el.close()
  }, [])

  // the room for the page
  useLayoutEffect(() => {
    const el = box.current!
    const measure = () => {
      const s = getComputedStyle(el)
      setRoom(Math.floor(el.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight)))
    }
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    return () => watch.disconnect()
  }, [])

  const width = Math.round(Math.min(WIDTH, room) * zoom)
  useEffect(() => {
    if (!width) return
    let task: RenderTask | undefined
    let stop = false
    setBusy(true)
    setError('')
    const draw = async () => {
      const pdf = await loadBook()
      if (stop) return
      const sheetOf = await pdf.getPage(page + FRONT)
      if (stop) return
      const css = width / sheetOf.getViewport({ scale: 1 }).width
      const dense = Math.min(3, Math.max(1.5, devicePixelRatio || 1))
      const viewport = sheetOf.getViewport({ scale: css * dense })
      // drawn aside and put in place when it is done, so that the page before it stays until then
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(viewport.width)
      canvas.height = Math.round(viewport.height)
      canvas.style.width = `${width}px`
      canvas.setAttribute('role', 'img')
      canvas.setAttribute('aria-label', t('bookPage', { n: pageLabel(page) }))
      task = sheetOf.render({ canvas, viewport })
      await task.promise
      if (stop) return
      sheet.current!.replaceChildren(canvas)
      setBusy(false)
    }
    draw().catch((e) => {
      if (stop) return
      setBusy(false)
      setError(String((e as Error)?.message || e))
    })
    return () => {
      stop = true
      task?.cancel()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, width])

  // a new page starts at its top
  useEffect(() => {
    box.current?.scrollTo(0, 0)
    setTyped(undefined)
  }, [page])

  const sections = useMemo(() => [...(index?.exams ?? []).flatMap((e) => (e.book ? [e.book] : [])), ...BACK], [index])
  // the section whose exercises are here, or else the last one that has begun by this page
  const here = (sections.find((s) => 'exercisePage' in s && s.exercisePage === page) ?? sections.filter((s) => s.page <= page).pop())?.code ?? ''
  const at = ZOOMS.indexOf(zoom)
  const go = (n: number) => openBook(n)

  return (
    <dialog
      ref={dialog}
      className="book-reader"
      aria-label="Book of Proof"
      onCancel={(e) => {
        e.preventDefault()
        openBook(null)
      }}
      onClick={(e) => e.target === dialog.current && openBook(null)}
      onKeyDown={(e) => {
        if ((e.target as HTMLElement).closest('input, select') || e.ctrlKey || e.metaKey || e.altKey) return
        if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(page - 1)
        else if (e.key === 'ArrowRight' || e.key === 'PageDown') go(page + 1)
        else return
        e.preventDefault()
      }}
    >
      <div className="book-bar">
        <select value={here} onChange={(e) => go(sections.find((s) => s.code === e.target.value)!.page)} aria-label={t('bookSection')}>
          {!here && <option value="">Book of Proof</option>}
          {sections.map((s) => (
            <option key={s.code} value={s.code}>
              {s.code} {s.title}
            </option>
          ))}
        </select>
        <div className="book-turn">
          <button className="icon-btn" onClick={() => go(page - 1)} disabled={page <= 1 - FRONT} title={t('bookPrev')} aria-label={t('bookPrev')}>
            <Icon name="left" />
          </button>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const n = Number(typed)
              if (typed?.trim() && Number.isInteger(n)) go(Math.max(1, n))
              setTyped(undefined)
              box.current?.focus()
            }}
          >
            <input
              inputMode="numeric"
              value={typed ?? pageLabel(page)}
              onChange={(e) => setTyped(e.target.value)}
              onFocus={(e) => e.target.select()}
              onBlur={() => setTyped(undefined)}
              aria-label={t('bookGo')}
              title={t('bookGo')}
            />
            <span className="muted small">/ {BOOK_PAGES}</span>
          </form>
          <button className="icon-btn" onClick={() => go(page + 1)} disabled={page >= BOOK_PAGES} title={t('bookNext')} aria-label={t('bookNext')}>
            <Icon name="right" />
          </button>
        </div>
        <div className="book-tools">
          <button className="icon-btn" onClick={() => setZoom(ZOOMS[at - 1])} disabled={at === 0} title={t('bookSmaller')} aria-label={t('bookSmaller')}>
            <span aria-hidden>−</span>
          </button>
          <button className="icon-btn" onClick={() => setZoom(ZOOMS[at + 1])} disabled={at === ZOOMS.length - 1} title={t('bookLarger')} aria-label={t('bookLarger')}>
            <Icon name="plus" />
          </button>
          <a className="btn ghost small" href={bookUrl(page)} target="_blank" rel="noreferrer" title={t('bookTab')} aria-label={t('bookTab')}>
            <span className="book-tab">{t('bookTab')} </span>↗
          </a>
          <button className="icon-btn" onClick={() => openBook(null)} title={t('close')} aria-label={t('close')}>
            <Icon name="close" />
          </button>
        </div>
      </div>
      <div className="book-scroll" ref={box} tabIndex={-1}>
        {error ? (
          <div className="book-error">
            <p>{t('bookError')}</p>
            <p className="muted small">{error}</p>
            <a className="btn" href={bookUrl(page)} target="_blank" rel="noreferrer">
              {t('bookTab')} ↗
            </a>
          </div>
        ) : (
          <>
            {busy && <span className="spinner book-busy" aria-label={t('loading')} />}
            <div className={`book-sheet${busy ? ' busy' : ''}`} ref={sheet} />
          </>
        )}
      </div>
    </dialog>
  )
}
