import { useEffect, useRef, useState, type DragEvent } from 'react'
import type { Place } from '../data'
import { useT } from '../i18n'
import { removeBookFile, saveBookFile, useBookFile } from '../lib/bookFile'
import { pieceSize } from '../lib/calculus'
import Icon from './Icon'

// pdf.js is large: only when there is something to draw
const pdf = () => import('../lib/pdf')

/** The type of the book, 9 points, then has the size of the text around it. */
const SCALE = 1.62

/**
 * Pieces of the reader's own PDF, drawn when they come near the window. Their size is known before, so nothing moves.
 * Only shown where there is a file (useBookFile).
 */
type PieceProps = { places: Place[]; label: string }

export function BookPieces({ places, label }: PieceProps) {
  // A full-width illustration must not shrink the accompanying text on a phone.
  if (places.length > 1 && places.some(([, l, , r]) => r - l > 300)) {
    return <span className="book-fragments">{places.map((piece, i) => <PieceSheet key={i} places={[piece]} label={label} />)}</span>
  }
  return <PieceSheet places={places} label={label} />
}

function PieceSheet({ places, label }: PieceProps) {
  const { t } = useT()
  const box = useRef<HTMLSpanElement>(null)
  const file = useBookFile()
  const [near, setNear] = useState(false)
  const [error, setError] = useState('')
  const { width, height } = pieceSize(places)
  const key = JSON.stringify(places)

  useEffect(() => {
    const watch = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && setNear(true), { rootMargin: '500px 0px' })
    watch.observe(box.current!)
    return () => watch.disconnect()
  }, [])

  useEffect(() => {
    if (!near || !file) return
    let stop = false
    setError('')
    pdf()
      .then((m) => m.drawPieces(places, Math.min(3.2, SCALE * Math.max(1.5, devicePixelRatio || 1))))
      .then((canvas) => {
        if (stop) return
        canvas.setAttribute('role', 'img')
        canvas.setAttribute('aria-label', label)
        box.current?.replaceChildren(canvas)
      })
      .catch((e) => !stop && setError(String((e as Error)?.message || e)))
    return () => {
      stop = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [near, file, key])

  return (
    <>
      <span className="book-piece" ref={box} style={{ width: Math.round(width * SCALE), aspectRatio: `${width} / ${height}` }} />
      {error && (
        <span className="warn small">
          {t(file?.url ? 'bookFileOffline' : 'bookFileBroken')} ({error})
        </span>
      )}
    </>
  )
}

/** Asks for the PDF, and says why the site does not simply have it. */
export function BookFileCard() {
  const { t } = useT()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(false)
  const [error, setError] = useState('')

  const take = async (file: File | undefined) => {
    if (!file || busy) return
    setBusy(true)
    setError('')
    try {
      const right = await pdf()
        .then((m) => m.isCalculus(file))
        .catch(() => false)
      if (!right) return setError(t('bookFileWrong'))
      await saveBookFile(file)
    } catch (e) {
      setError(`${t('bookFileUnsaved')} (${(e as Error)?.message || e})`)
    } finally {
      setBusy(false)
    }
  }
  const drag = (on: boolean) => (e: DragEvent) => {
    e.preventDefault()
    setOver(on)
  }
  return (
    <section
      className={`card book-file${over ? ' over' : ''}`}
      onDragOver={drag(true)}
      onDragLeave={drag(false)}
      onDrop={(e) => {
        drag(false)(e)
        void take(e.dataTransfer.files[0])
      }}
    >
      <h2>{t('bookFileTitle')}</h2>
      <p>{t('bookFileWhy')}</p>
      <input ref={input} type="file" accept="application/pdf,.pdf" hidden onChange={(e) => {
          // the same file again is a change too; the list is emptied, the file stays
          const file = e.target.files?.[0]
          e.target.value = ''
          void take(file)
        }} />
      <button className="btn primary" onClick={() => input.current?.click()} disabled={busy}>
        {busy ? <span className="spinner" /> : <Icon name="library" />} {t(busy ? 'bookFileBusy' : 'bookFileChoose')}
      </button>
      {error && (
        <p className="warn small" role="alert">
          {error}
        </p>
      )}
      <p className="muted small">{t('bookFileNote')}</p>
    </section>
  )
}

/** Under the library: that the file is here, and how to take it off this device. */
export function BookFileLine() {
  const { t } = useT()
  const file = useBookFile()
  if (!file) return null
  if (!file.file) return <p className="muted small book-file-line">{t('bookFileKept')}</p>
  return (
    <p className="muted small book-file-line">
      {t('bookFileHere', { n: Math.round(file.file.size / 1e6) })}{' '}
      <button className="btn ghost small" onClick={() => confirm(t('bookFileRemoveAsk')) && void removeBookFile()}>
        {t('bookFileRemove')}
      </button>
    </p>
  )
}
