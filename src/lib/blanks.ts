import { latexToSvgUrl } from './mathsvg'

/**
 * Answer fields inside the question text (<span class="blank">). What the student types there is
 * kept apart from the editor while working, and written in front of the editor's answer when it
 * is handed in, so grading, history and sync treat it like any other answer.
 */

type Label = { number: string; latex: string; unit: string }

const BLANK = /<span class="blank"[^>]*><\/span>/g
const cache = new Map<string, Label[]>()

export const countBlanks = (questionHtml: string) => (questionHtml.match(BLANK) ?? []).length

/** The question with real input fields in place of the drawn ones. */
export function withInputs(questionHtml: string, readOnly: boolean) {
  let i = 0
  return questionHtml.replace(
    BLANK,
    () => `<input class="blank" data-blank="${i++}" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="next"${readOnly ? ' readonly' : ''}>`,
  )
}

/** Which sub-question each field belongs to, the "x =" right before it and the unit right after it. */
export function blankLabels(questionHtml: string): Label[] {
  const hit = cache.get(questionHtml)
  if (hit) return hit
  const doc = new DOMParser().parseFromString(questionHtml, 'text/html')
  const out: Label[] = []
  let heading = ''
  for (const el of doc.body.querySelectorAll('h1,h2,h3,h4,h5,h6,.blank')) {
    if (!el.classList.contains('blank')) {
      heading = el.textContent?.match(/^\s*(\d+(?:\.\d+)+)/)?.[1] ?? heading
      // a field may sit inside the heading itself; it comes later in document order
      continue
    }
    const li = el.closest('ol > li')
    const number = li ? `${[...li.parentElement!.children].indexOf(li) + 1}` : heading || `${out.length + 1}`

    const prev = el.previousSibling
    const between = prev?.nodeType === Node.TEXT_NODE ? (prev.textContent ?? '').trim() : ''
    const before = prev?.nodeType === Node.TEXT_NODE ? prev.previousSibling : prev
    const tex = before instanceof Element ? (before.querySelector('annotation')?.textContent ?? '').trim() : ''
    let latex = ''
    if (tex && tex.length <= 60) {
      if (between === '=') latex = `${tex}=`
      else if (!between && /(=|\\approx)\s*\}*$/.test(tex)) latex = tex
    }

    let next = el.nextSibling
    while (next && ((next instanceof Element && next.tagName === 'SUP') || (next.nodeType === Node.TEXT_NODE && !next.textContent?.trim()))) next = next.nextSibling
    const unit = next?.nodeType === Node.TEXT_NODE ? (next.textContent!.trim().match(/^(%|\p{L}{2,})/u)?.[0] ?? '') : ''
    out.push({ number, latex, unit })
  }
  cache.set(questionHtml, out)
  return out
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** Fields first (one line each, "–" when left empty), then the editor's answer. */
export function composeAnswer(questionHtml: string, blanks: string[] | undefined, editorHtml: string) {
  if (!blanks?.some((b) => b?.trim())) return editorHtml
  const lines = blankLabels(questionHtml).map((l, i) => {
    const value = blanks[i]?.trim() ?? ''
    const tex = l.latex ? `<img src="${esc(latexToSvgUrl(l.latex))}" alt="${esc(l.latex)}"> ` : ''
    return `<div>${esc(l.number)}: ${tex}${esc(value || '–')}${value && l.unit ? ` ${esc(l.unit)}` : ''}</div>`
  })
  return lines.join('') + (editorHtml.trim() ? `<div><br></div>${editorHtml}` : '')
}
