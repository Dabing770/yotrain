import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type CSSProperties } from 'react'
import RTE, { type RichTextEditorHandle } from 'rich-text-editor'
import '@digabi/mathquill/build/mathquill.css'
import { latexToSvgUrl } from '../lib/mathsvg'
import { answerImage, isFormulaImage } from '../lib/images'
import { useT } from '../i18n'
import { useSettings } from '../store'
import Icon from './Icon'
import '../photo.css'

// The package is CommonJS: depending on the bundler the default export may arrive wrapped.
const RichTextEditor = ((RTE as unknown as { default?: typeof RTE }).default ?? RTE) as typeof RTE

export type AnswerEditorHandle = { setValue: (html: string) => void }

type Props = {
  initialHtml: string
  onChange: (html: string) => void
  readOnly?: boolean
  label?: string
}

/** Pasted pictures: screenshots stay as they are, photos are shrunk. */
const pasteSource = (file: File) => answerImage(file)

/** Pictures in the answer (screenshots and photos), not the equations. */
const picturesIn = (el: Element | null | undefined) => (el ? [...el.querySelectorAll('img')].filter((i) => !isFormulaImage(i)) : [])

/** Space between the top bar and the floating toolbar, as in styles.css. */
const TOOLBAR_GAP = 10

/** Symbols shown before the toolbar is expanded (13 + 3 + 3 + 6). */
const COLLAPSED_CHARS = 25

/** The library's buttons carry no names: add what styles, tooltips and screen readers need. */
function labelToolbar(tb: Element, insertEq: string) {
  // only there while no equation is open; the visible text comes from CSS (--insert-eq)
  const insert = tb.querySelector('button:not([data-testid])')
  if (insert && tb.firstElementChild?.contains(insert)) insert.setAttribute('aria-label', insertEq)
  const open = tb.querySelectorAll('[data-testid="special-character"]').length > COLLAPSED_CHARS
  tb.toggleAttribute('data-expanded', open)
  for (const b of tb.querySelectorAll<HTMLElement>('[data-testid^="math-command-"]:not([data-latex])')) {
    const latex = b.dataset.testid!.slice('math-command-'.length)
    b.dataset.latex = latex
    b.setAttribute('aria-label', latex)
  }
}

/** The YTL (Abitti) rich-text editor, with equations rendered locally to SVG. */
const AnswerEditor = forwardRef<AnswerEditorHandle, Props>(function AnswerEditor(
  { initialHtml, onChange, readOnly, label },
  ref,
) {
  const inner = useRef<RichTextEditorHandle>(null)
  const wrap = useRef<HTMLDivElement>(null)
  const { t } = useT()
  const insertEq = useRef('')
  insertEq.current = t('insertEq')
  useImperativeHandle(ref, () => ({ setValue: (html) => inner.current?.setValue(html) }), [])

  // Work done on paper: photos go into the answer like pasted screenshots, so grading sends them
  // to the picture model. The strip under the editor lists them and lets one be taken out again.
  const [settings] = useSettings()
  const vision = settings.visionModel.trim()
  const fileInput = useRef<HTMLInputElement>(null)
  const [pictures, setPictures] = useState<string[]>([])
  // an equation is open: the strip shows a ∑ for it
  const [writing, setWriting] = useState(false)
  const [adding, setAdding] = useState(0)
  const [photoError, setPhotoError] = useState(false)
  const area = () => wrap.current?.querySelector<HTMLElement>('[data-testid="rich-text-editor"]')
  const syncPictures = () => {
    const now = picturesIn(area()).map((i) => i.src)
    setPictures((was) => (was.length === now.length && was.every((s, i) => s === now[i]) ? was : now))
    setWriting(!!wrap.current?.querySelector('[data-testid="equation-editor"]'))
  }
  const syncRef = useRef(syncPictures)
  syncRef.current = syncPictures

  const addPhotos = async (files: File[]) => {
    if (!files.length) return
    setPhotoError(false)
    setAdding(files.length)
    const srcs: string[] = []
    for (const f of files) {
      try {
        srcs.push(await answerImage(f, false))
      } catch {
        setPhotoError(true)
      }
    }
    setAdding(0)
    const el = area()
    if (!srcs.length || !el) return
    const blank = !el.textContent?.trim() && !el.querySelector('img')
    const add = srcs.map((s) => `<div><img src="${s}"></div>`).join('')
    inner.current?.setValue((blank ? '' : el.innerHTML) + add)
  }

  const removePicture = (i: number) => {
    const el = area()
    const img = picturesIn(el)[i]
    if (!el || !img) return
    const line = img.parentElement
    img.remove()
    // the line it stood on, if nothing else is left there
    if (line && line !== el && !line.textContent?.trim() && !line.querySelector('img')) line.remove()
    inner.current?.setValue(el.innerHTML)
  }

  // The editor's toolbar is position:fixed at the top of the window. Publish its
  // height as --toolbar-h so sticky content (question card) can move out of its way.
  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const root = document.documentElement
    let ro: ResizeObserver | null = null
    let current: Element | null = null
    let closedAt = -Infinity
    let settle = 0
    const sync = () => {
      const tb = el.querySelector('[data-testid="toolbar"]')
      if (tb) labelToolbar(tb, insertEq.current)
      if (tb === current) return
      ro?.disconnect()
      // moving between text and equation rebuilds the toolbar: it was there, so it must not arrive again
      if (tb && (current || performance.now() - closedAt < 250)) tb.setAttribute('data-still', '')
      current = tb
      if (!tb) {
        closedAt = performance.now()
        // give the rebuilt toolbar a moment, so the page does not twitch in between
        settle = window.setTimeout(() => root.style.setProperty('--toolbar-h', '0px'), 80)
        return
      }
      window.clearTimeout(settle)
      // offsetHeight: the entrance animation scales the panel, the space it needs is the final one
      ro = new ResizeObserver(() => root.style.setProperty('--toolbar-h', `${(tb as HTMLElement).offsetHeight + TOOLBAR_GAP}px`))
      ro.observe(tb)
    }
    // the editor fills itself in after mounting; pasted, typed or removed pictures show up here too
    const mo = new MutationObserver(() => {
      sync()
      syncRef.current()
    })
    mo.observe(el, { childList: true, subtree: true })
    sync()
    syncRef.current()
    return () => {
      mo.disconnect()
      ro?.disconnect()
      window.clearTimeout(settle)
      root.style.setProperty('--toolbar-h', '0px')
    }
  }, [])

  if (readOnly) {
    return <div className="answer-readonly rich-answer" dangerouslySetInnerHTML={{ __html: initialHtml || '' }} />
  }

  return (
    <div className="answer-editor" ref={wrap} style={{ '--insert-eq': JSON.stringify(insertEq.current) } as CSSProperties}>
      <RichTextEditor
        ref={inner}
        language="FI"
        initialValue={initialHtml}
        allowedFileTypes={['image/png', 'image/jpeg']}
        getPasteSource={pasteSource}
        onValueChange={(a) => onChange(a.answerHtml)}
        onLatexUpdate={(img, latex) => {
          img.setAttribute('src', latexToSvgUrl(latex))
          img.setAttribute('alt', latex)
        }}
        textAreaProps={{ className: 'answer-area rich-answer', ariaLabelledBy: label }}
      />
      <div className="photo-bar">
        <button type="button" className="btn small" onClick={() => fileInput.current?.click()} disabled={adding > 0}>
          {adding ? <span className="spinner" /> : <Icon name="camera" />} {t(adding ? 'photoAdding' : 'photoAdd')}
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            const files = [...(e.target.files ?? [])]
            e.target.value = ''
            addPhotos(files)
          }}
        />
        <span className={`small ${vision ? 'muted' : 'warn'}`}>{vision ? t('photoNote', { m: vision }) : t('photoNoVision')}</span>
      </div>
      {photoError && <p className="warn small photo-error">{t('photoFail')}</p>}
      {(pictures.length > 0 || writing) && (
        <ul className="photo-strip" aria-label={t('photoList', { n: pictures.length })}>
          {pictures.map((src, i) => (
            <li key={`${i}:${src.length}:${src.slice(-24)}`}>
              <img src={src} alt={t('photoN', { n: i + 1 })} />
              <button type="button" className="photo-remove" onClick={() => removePicture(i)} aria-label={t('photoRemove', { n: i + 1 })} title={t('photoRemove', { n: i + 1 })}>
                <Icon name="close" />
              </button>
            </li>
          ))}
          {writing && (
            <li className="formula-tile" title={t('photoFormula')}>
              <span role="img" aria-label={t('photoFormula')}>
                ∑
              </span>
            </li>
          )}
        </ul>
      )}
    </div>
  )
})

export default AnswerEditor
