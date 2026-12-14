import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import RTE, { type RichTextEditorHandle } from 'rich-text-editor'
import '@digabi/mathquill/build/mathquill.css'
import { latexToSvgUrl } from '../lib/mathsvg'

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

/** The YTL (Abitti) rich-text editor, with equations rendered locally to SVG. */
const AnswerEditor = forwardRef<AnswerEditorHandle, Props>(function AnswerEditor(
  { initialHtml, onChange, readOnly, label },
  ref,
) {
  const inner = useRef<RichTextEditorHandle>(null)
  const wrap = useRef<HTMLDivElement>(null)
  useImperativeHandle(ref, () => ({ setValue: (html) => inner.current?.setValue(html) }), [])

  // The editor's toolbar is position:fixed at the top of the window. Publish its
  // height as --toolbar-h so sticky content (question card) can move out of its way.
  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const root = document.documentElement
    let ro: ResizeObserver | null = null
    let current: Element | null = null
    const sync = () => {
      const tb = el.querySelector('[data-testid="toolbar"]')
      if (tb === current) return
      ro?.disconnect()
      current = tb
      if (!tb) {
        root.style.setProperty('--toolbar-h', '0px')
        return
      }
      ro = new ResizeObserver(() => root.style.setProperty('--toolbar-h', `${tb.getBoundingClientRect().height}px`))
      ro.observe(tb)
    }
    const mo = new MutationObserver(sync)
    mo.observe(el, { childList: true, subtree: true })
    sync()
    return () => {
      mo.disconnect()
      ro?.disconnect()
      root.style.setProperty('--toolbar-h', '0px')
    }
  }, [])

  if (readOnly) {
    return <div className="answer-readonly rich-answer" dangerouslySetInnerHTML={{ __html: initialHtml || '' }} />
  }

  return (
    <div className="answer-editor" ref={wrap}>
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
