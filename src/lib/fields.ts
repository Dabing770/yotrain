import type { Choices } from '../store'

/**
 * Fields inside the question text that the student answers in place: <span class="blank"> is
 * typed into, and one child of every [data-choice] group is picked. Their values are kept apart
 * from the editor while working; composeAnswer (compose.ts) writes them in front of the editor's
 * answer when it is handed in, so history and sync treat it like any other answer.
 */

export type FieldValues = { blanks: string[]; choices: Choices }
export const NO_FIELDS: FieldValues = { blanks: [], choices: [] }

type Label = { number: string; latex: string; unit: string }

const BLANK = /<span class="blank"[^>]*><\/span>/g
const cache = new Map<string, Label[]>()

export const countBlanks = (questionHtml: string) => (questionHtml.match(BLANK) ?? []).length
export const countChoices = (questionHtml: string) => (questionHtml.match(/ data-choice>/g) ?? []).length
export const countFilled = (v: FieldValues) => v.blanks.filter((b) => b?.trim()).length + v.choices.filter((c) => c != null).length

export const parseHtml = (html: string) => new DOMParser().parseFromString(html, 'text/html').body

const INPUT_ATTRS = { type: 'text', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'next' }
const ZOOM_ICON = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9.5 2.5h4v4M13.5 2.5 9 7M6.5 13.5h-4v-4M2.5 13.5 7 9"/></svg>'

/** The question with real inputs in place of the drawn fields. `ns` keeps radio groups of different questions apart. */
export function withInputs(questionHtml: string, readOnly: boolean, ns: string, zoomLabel: string) {
  const body = parseHtml(questionHtml)
  const make = (tag: string, className: string, attrs: Record<string, string> = {}) => {
    const el = body.ownerDocument.createElement(tag)
    if (className) el.className = className
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v)
    return el
  }
  body.querySelectorAll('.blank').forEach((el) => el.replaceWith(make('input', 'blank', { ...INPUT_ATTRS, ...(readOnly ? { readonly: '' } : {}) })))
  body.querySelectorAll('[data-choice]').forEach((group, g) => {
    group.setAttribute('role', 'radiogroup')
    ;[...group.children].forEach((opt, o) => {
      if (opt.tagName === 'LI') opt.setAttribute('role', 'none')
      const text = make('span', 'opt-body')
      text.append(...opt.childNodes)
      const radio = make('input', '', { type: 'radio', name: `${ns}-${g}`, value: String(o), 'data-group': String(g), ...(readOnly ? { disabled: '' } : {}) })
      const label = make('label', 'opt')
      label.append(radio, make('span', 'opt-mark'), text)
      opt.append(label)
      if (!text.querySelector('img')) return
      // a tap picks the option, so enlarging gets a button of its own
      radio.setAttribute('aria-label', String(o + 1))
      const zoom = make('button', 'opt-zoom', { type: 'button', 'aria-label': zoomLabel, title: zoomLabel })
      zoom.innerHTML = ZOOM_ICON
      opt.append(zoom)
    })
  })
  return body.innerHTML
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
    const unit = next?.nodeType === Node.TEXT_NODE ? (next.textContent!.trim().match(/^(%|°C|m\/s²?|[mAVNJWK](?![\p{L}/])|\p{L}{2,})/u)?.[0] ?? '') : ''
    out.push({ number, latex, unit: /^(kuin|riippuu)$/.test(unit) ? '' : unit })
  }
  cache.set(questionHtml, out)
  return out
}
