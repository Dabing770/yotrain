import { forwardRef, useImperativeHandle, useRef } from 'react'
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
  useImperativeHandle(ref, () => ({ setValue: (html) => inner.current?.setValue(html) }), [])

  if (readOnly) {
    return <div className="answer-readonly rich-answer" dangerouslySetInnerHTML={{ __html: initialHtml || '' }} />
  }

  return (
    <div className="answer-editor">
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
