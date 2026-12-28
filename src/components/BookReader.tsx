import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { RenderTask } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { useIndex } from '../data'
import { useT } from '../i18n'
import { BOOKS, bookUrl, openBook, pageLabel, pageOf, sectionName, type OpenPage } from '../lib/book'
import { useBookUrl } from '../lib/bookFile'
import { loadBook } from '../lib/pdf'
import type { BookSubject } from '../subjects'
import { BookFileCard } from './BookPieces'
import Icon from './Icon'

const ZOOMS = [0.75, 1, 1.25, 1.5, 2]
/** Width of a page at zoom 1, in CSS pixels: the type is then a little larger than in print. */
const WIDTH = 700

/** What comes after the last section. */
const BACK: Record<BookSubject, { name: string; title: string; page: number }[]> = {
  bop: [
    { name: 'Solutions', title: '', page: 292 },
    { name: 'Index', title: '', page: 365 },
  ],
  calc: [
    { name: 'Answers', title: '', page: 1235 },
    { name: 'Index', title: '', page: 1305 },
    { name: 'Reference Pages', title: '', page: 1317 },
  ],
}

/** A textbook over the page of the site, one page at a time. */
export default function BookReader({ book, page }: OpenPage) {
  const { front, last, name } = BOOKS[book]
  const local = useBookUrl()
  const url = bookUrl(page, book, local)
  const missing = !url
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
    if (!width || missing) return
    let task: RenderTask | undefined
    let stop = false
    setBusy(true)
    setError('')
    const draw = async () => {
      const pdf = await loadBook(book)
      if (stop) return
      const sheetOf = await pdf.getPage(page + front)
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
      canvas.setAttribute('aria-label', t('bookPage', { n: pageLabel(page, book) }))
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
  }, [book, page, width, missing, url])

  // a new page starts at its top
  useEffect(() => {
    box.current?.scrollTo(0, 0)
    setTyped(undefined)
  }, [page])

  const sections = useMemo(
    () => [...(index?.exams ?? []).flatMap((e) => (e.book && e.subject === book ? [{ ...e.book, name: sectionName(e.book), title: e.book.kind && e.book.kind !== 'sec' ? '' : e.book.title }] : [])), ...BACK[book]],
    [index, book],
  )
  // the section whose exercises are here, or else the last one that has begun by this page
  const here = (sections.find((s) => 'exercisePage' in s && s.exercisePage === page) ?? sections.filter((s) => s.page <= page).pop())?.name ?? ''
  const at = ZOOMS.indexOf(zoom)
  const go = (n: number) => openBook(n, book)

  return (
    <dialog
      ref={dialog}
      className="book-reader"
      aria-label={name}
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
        <select value={here} onChange={(e) => go(sections.find((s) => s.name === e.target.value)!.page)} aria-label={t('bookSection')}>
          {!here && <option value="">{name}</option>}
          {sections.map((s) => (
            <option key={s.name} value={s.name}>
              {s.name} {s.title}
            </option>
          ))}
        </select>
        <div className="book-turn">
          <button className="icon-btn" onClick={() => go(page - 1)} disabled={page <= 1 - front} title={t('bookPrev')} aria-label={t('bookPrev')}>
            <Icon name="left" />
          </button>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const n = pageOf(typed ?? '', book)
              if (n !== undefined) go(n)
              setTyped(undefined)
              box.current?.focus()
            }}
          >
            <input
              inputMode={book === 'calc' ? 'text' : 'numeric'}
              value={typed ?? pageLabel(page, book)}
              onChange={(e) => setTyped(e.target.value)}
              onFocus={(e) => e.target.select()}
              onBlur={() => setTyped(undefined)}
              aria-label={t('bookGo')}
              title={t('bookGo')}
            />
            <span className="muted small">/ {pageLabel(last, book)}</span>
          </form>
          <button className="icon-btn" onClick={() => go(page + 1)} disabled={page >= last} title={t('bookNext')} aria-label={t('bookNext')}>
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
          {url && (
            <a className="btn ghost small" href={url} target="_blank" rel="noreferrer" title={t('bookTab')} aria-label={t('bookTab')}>
              <span className="book-tab">{t('bookTab')} </span>↗
            </a>
          )}
          <button className="icon-btn" onClick={() => openBook(null)} title={t('close')} aria-label={t('close')}>
            <Icon name="close" />
          </button>
        </div>
      </div>
      <div className="book-scroll" ref={box} tabIndex={-1}>
        {missing ? (
          <BookFileCard />
        ) : error ? (
          <div className="book-error">
            <p>{t(book === 'bop' ? 'bookError' : local?.startsWith('blob:') ? 'bookFileBroken' : 'bookFileOffline')}</p>
            <p className="muted small">{error}</p>
            {url && (
              <a className="btn" href={url} target="_blank" rel="noreferrer">
                {t('bookTab')} ↗
              </a>
            )}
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
