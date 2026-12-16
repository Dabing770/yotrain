import { forwardRef, useEffect, useImperativeHandle, useRef, type CSSProperties } from 'react'
import RTE, { type RichTextEditorHandle } from 'rich-text-editor'
import '@digabi/mathquill/build/mathquill.css'
import { latexToSvgUrl } from '../lib/mathsvg'
import { useT } from '../i18n'

// The package is CommonJS: depending on the bundler the default export may arrive wrapped.
const RichTextEditor = ((RTE as unknown as { default?: typeof RTE }).default ?? RTE) as typeof RTE

export type AnswerEditorHandle = { setValue: (html: string) => void }

type Props = {
  initialHtml: string
  onChange: (html: string) => void
  readOnly?: boolean
  label?: string
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = reject
    r.readAsDataURL(file)
  })
}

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
    const mo = new MutationObserver(sync)
    mo.observe(el, { childList: true, subtree: true })
    sync()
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
        getPasteSource={fileToDataUrl}
        onValueChange={(a) => onChange(a.answerHtml)}
        onLatexUpdate={(img, latex) => {
          img.setAttribute('src', latexToSvgUrl(latex))
          img.setAttribute('alt', latex)
        }}
        textAreaProps={{ className: 'answer-area rich-answer', ariaLabelledBy: label }}
      />
    </div>
  )
})

export default AnswerEditor
