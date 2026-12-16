import type { HvpKind, Question } from '../data'
import { translate } from '../i18n'
import { getSettings, type Attempt, type Grade, type PartScore } from '../store'
import { blankLabels, countFilled, parseHtml, type FieldValues } from './fields'
import { latexToSvgUrl } from './mathsvg'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** Replace every formula of a rendered fragment; KaTeX keeps the TeX source in <annotation>. */
function swapFormulas(el: Element, make: (tex: string) => string) {
  for (const k of el.querySelectorAll('.katex')) {
    if (k.parentElement?.closest('.katex')) continue
    const tpl = document.createElement('template')
    tpl.innerHTML = make(k.querySelector('annotation')?.textContent ?? '')
    k.replaceWith(tpl.content)
  }
}

const optionEls = new Map<string, Element[][]>()
/** The options of every choice group, as they stand in the question. */
function options(questionHtml: string) {
  let hit = optionEls.get(questionHtml)
  if (!hit) {
    hit = [...parseHtml(questionHtml).querySelectorAll('[data-choice]')].map((g) => [...g.children])
    optionEls.set(questionHtml, hit)
  }
  return hit
}

/** An option as a line of an answer: formulas as the editor's equation images, pictures by number. */
function optionAnswer(el: Element, i: number) {
  if (el.querySelector('img')) return `kuva ${i + 1}`
  const c = el.cloneNode(true) as Element
  swapFormulas(c, (tex) => `<img src="${esc(latexToSvgUrl(tex))}" alt="${esc(tex)}">`)
  return c.innerHTML
}

/** An option as Markdown for the score table. */
function optionMd(el: Element | undefined, i: number): string {
  if (!el) return '–'
  const img = el.querySelector('img')
  if (img) return `![${i + 1}](${img.getAttribute('src')})`
  const c = el.cloneNode(true) as Element
  swapFormulas(c, (tex) => esc(`$${tex}$`))
  c.querySelectorAll('sub, sup').forEach((x) => x.replaceWith(`$${x.tagName === 'SUB' ? '_' : '^'}{\\text{${x.textContent}}}$`))
  return (c.textContent ?? '').replace(/\s+/g, ' ').trim()
}

/** Fields of the question first (one line each, "–" when left empty), then the editor's answer. */
export function composeAnswer(q: Question, values: FieldValues, editorHtml: string) {
  if (!countFilled(values)) return editorHtml
  const labels = blankLabels(q.html)
  const opts = options(q.html)
  let b = 0
  let g = 0
  const lines = [...parseHtml(q.html).querySelectorAll('.blank, [data-choice]')].map((el) => {
    if (el.matches('[data-choice]')) {
      const at = values.choices[g]
      const n = q.choices?.[g]?.n || String(g + 1)
      const line = `${esc(n)}: ${at != null && opts[g][at] ? optionAnswer(opts[g][at], at) : '–'}`
      g++
      return `<div>${line}</div>`
    }
    const l = labels[b]
    const value = values.blanks[b++]?.trim() ?? ''
    const tex = l.latex ? `<img src="${esc(latexToSvgUrl(l.latex))}" alt="${esc(l.latex)}"> ` : ''
    return `<div>${esc(l.number)}: ${tex}${esc(value || '–')}${value && l.unit ? ` ${esc(l.unit)}` : ''}</div>`
  })
  return lines.join('') + (editorHtml.trim() ? `<div><br></div>${editorHtml}` : '')
}

/** Markdown line break */
const BR = '  \n'
const best = (points: number[]) => Math.max(...points)

/** Is the question made of choice items only, all with an official key? */
export const isKeyed = (q: Question) =>
  !!q.choices?.length && q.choices.every((c) => c.points) && q.choices.reduce((s, c) => s + best(c.points!), 0) === q.points

/** Points of the choice items by the official key; `full` when they are the whole question. */
export function scoreChoices(q: Question, choices: Attempt['choices']) {
  if (!choices || !q.choices?.some((c) => c.points)) return null
  const lang = getSettings().lang
  const opts = options(q.html)
  const parts: PartScore[] = q.choices.flatMap((c, g) => {
    if (!c.points) return []
    const max = best(c.points)
    const at = choices[g]
    const score = at == null ? 0 : (c.points[at] ?? 0)
    const rightAt = c.points.indexOf(max)
    const right = optionMd(opts[g][rightAt], rightAt)
    const comment =
      score === max && at != null
        ? `✓ ${optionMd(opts[g][at], at)}`
        : `${at == null ? translate(lang, 'noAnswer') : `✗ ${optionMd(opts[g][at], at)}`}${BR}✓ ${right}`
    return [{ label: c.n || String(g + 1), score, max, comment }]
  })
  return { parts, score: parts.reduce((s, p) => s + p.score, 0), full: isKeyed(q) }
}

/** What the official key says about an answer being handed in: its grade, or the choice items' part of it. */
export function keyResult(q: Question, choices: Attempt['choices'], hvp: HvpKind | undefined): Pick<Attempt, 'choices' | 'grade' | 'keyed'> {
  if (!q.choices?.length) return {}
  const k = scoreChoices(q, choices)
  if (!k) return { choices }
  if (!k.full) return { choices, keyed: k.parts }
  const grade: Grade = {
    score: k.score,
    max: q.points,
    summary: '',
    parts: k.parts,
    mistakes: [],
    suggestions: [],
    solution: '',
    model: '',
    at: Date.now(),
    hvp: hvp ?? 'none',
    key: 'full',
  }
  return { choices, grade }
}

/**
 * Put the official points of the choice items into the AI's grade. The AI is told these points,
 * but it must not be able to change them.
 */
export function applyKey(grade: Grade, q: Question, choices: Attempt['choices']): Grade {
  const k = scoreChoices(q, choices)
  if (!k) return grade
  const norm = (s: string) => s.replace(/[\s.:]+$/, '').trim()
  const ai = new Map(grade.parts.map((p) => [norm(p.label), p]))
  const parts = k.parts.map((p) => {
    const note = ai.get(p.label)?.comment
    return { ...p, comment: note ? `${p.comment}${BR}${note}` : p.comment }
  })
  if (k.full) return { ...grade, score: k.score, parts, key: 'full' }
  const keyed = new Set(k.parts.map((p) => p.label))
  const others = grade.parts.filter((p) => !keyed.has(norm(p.label)))
  const found = k.parts.filter((p) => ai.has(p.label))
  // the AI's total with its own points of these items taken out and the official ones put in
  const score =
    found.length === k.parts.length
      ? grade.score - found.reduce((s, p) => s + ai.get(p.label)!.score, 0) + k.score
      : others.length
        ? others.reduce((s, p) => s + p.score, 0) + k.score
        : grade.score
  const digits = (l: string) => l.match(/\d+/g)?.map(Number) ?? []
  const byNumber = (a: PartScore, b: PartScore) => {
    const x = digits(a.label)
    const y = digits(b.label)
    for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0)
    return 0
  }
  return { ...grade, score: Math.max(k.score, Math.min(q.points, score)), parts: [...parts, ...others].sort(byNumber), key: 'part' }
}
