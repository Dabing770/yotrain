// The exercises of Book of Proof (Richard Hammack, edition 3.2) into the same JSON as the exams, one set per section.
// Usage: node scripts/build-book.mjs   (after build-data.mjs: it adds the sets to its index)
//
// scripts/book-of-proof.md:
//   # 1.1 @3 Introduction to Sets     a section (or a whole chapter) and the printed page it starts on
//   ~ 4.4 @124 Using Cases: 14-16, 22  the theory for these exercises; without numbers for all the others. Without
//                                     such lines it is the section itself. Where the method is for the reader to find
//                                     (chapters 7 and 9), it names what the exercise is about, not how it is proved
//   > Write each of …                 the instruction for the exercises after it
//   5 @7 $\{x\in \R:x^{2}=3\}$        exercise 5, printed on page 7; "(a) …" lines are its sub-questions
// scripts/book-of-proof-solutions.json: page and text of the solutions at the back of the book (odd numbers only).
// Their text comes from the PDF by itself, with damaged formulas here and there: it only helps the AI to grade.
import fs from 'node:fs'
import path from 'node:path'
import { createRenderer } from '../shared/render.mjs'
import { BOOK } from './subjects.mjs'

const ROOT = path.resolve(import.meta.dirname, '..')
const OUT = path.join(ROOT, 'public', 'data', 'exams')
const INDEX = path.join(ROOT, 'public', 'data', 'index.json')
const SOLUTIONS = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'book-of-proof-solutions.json'), 'utf8'))
const problems = []

const errors = []
const { render } = createRenderer({ errors })
const probe = createRenderer().md
for (const r of ['math_inline', 'math_block', 'math_inline_double', 'math_block_eqno']) probe.renderer.rules[r] = () => ' M '
function check(where, src) {
  const tex = src.replace(/\\C(?![a-zA-Z])/g, '\\mathbb{C}')
  const before = errors.length
  const html = render(tex)
  for (const e of errors.slice(before)) problems.push(`${where}: KaTeX: ${e.message} :: ${e.tex}`)
  const left = probe.render(tex).replace(/<[^>]+>/g, ' ').match(/\$|\\[a-zA-Z]+|\^\{|_\{|\*\*/g)
  if (left) problems.push(`${where}: unrendered marks: ${[...new Set(left)].join(' ')}`)
  return html
}

// ------------------------------------------------------------------ a line of plain text for the lists
const SIGNS = {
  R: 'ℝ', N: 'ℕ', Z: 'ℤ', Q: 'ℚ', C: 'ℂ', in: ' ∈ ', notin: ' ∉ ', times: ' × ', subseteq: ' ⊆ ', cap: ' ∩ ', cup: ' ∪ ', sim: '∼', leq: ' ≤ ', geq: ' ≥ ',
  neq: ' ≠ ', equiv: ' ≡ ', Rightarrow: ' ⇒ ', Leftrightarrow: ' ⇔ ', wedge: ' ∧ ', vee: ' ∨ ', infty: '∞', nmid: ' ∤ ', to: ' → ', circ: ' ∘ ', forall: '∀', exists: '∃',
  cdot: '·', cdots: '⋯', ldots: '…', emptyset: '∅', aleph: 'ℵ', delta: 'δ', varepsilon: 'ε', ell: 'ℓ', alpha: 'α', pi: 'π', theta: 'θ', phi: 'φ', Gamma: 'Γ',
  sum: '∑', bigcup: '⋃', bigcap: '⋂', int: '∫', left: '', right: '', limits: '', '{': '{', '}': '}',
}
const WORDS = new Set(['sin', 'cos', 'tan', 'cot', 'log', 'ln', 'lim', 'det', 'gcd'])
const SUP = Object.fromEntries([...'0123456789+-=()ni'].map((c, i) => [c, [...'⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿⁱ'][i]]))
const SUB = Object.fromEntries([...'0123456789+-=()aeiknmx'].map((c, i) => [c, [...'₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑᵢₖₙₘₓ'][i]]))
const small = (s, map, mark) => {
  const x = s.replaceAll(' ', '').replaceAll('−', '-')
  return [...x].every((c) => map[c]) ? [...x].map((c) => map[c]).join('') : `${mark}${x.length > 1 ? `(${x})` : x}`
}
function plainTex(tex, where) {
  const group = /\{((?:[^{}]|\u0001|\u0002)*)\}/
  let s = tex.replace(/\\\{/g, '\u0001').replace(/\\\}/g, '\u0002').replace(/\\begin\{cases\}|\\end\{cases\}/g, '').replace(/\\\\/g, ' ')
  s = s.replace(/\\([a-zA-Z]+) ?/g, (all, name) => (name in SIGNS ? SIGNS[name] : WORDS.has(name) ? `${name} ` : all))
  // from the inside out
  for (let i = 0; i < 20 && group.test(s); i++) {
    const g = group.source
    const one = (x) => (/^[\w.!√πℕℤℝ⁰¹²³⁴⁵⁶⁷⁸⁹ⁿ₀₁₂₃₄₅₆₇₈₉ₙₖ]+$/.test(x) ? x : `(${x})`)
    s = s
      .replace(new RegExp(String.raw`\\frac ?${g}${g}`, 'g'), (_, a, b) => `${one(a)}/${one(b)}`)
      .replace(new RegExp(String.raw`\\binom ?${g}${g}`, 'g'), 'C($1,$2)')
      .replace(new RegExp(String.raw`\\sqrt\[3\]${g}`, 'g'), (_, a) => `∛${one(a)}`)
      .replace(new RegExp(String.raw`\\sqrt ?${g}`, 'g'), (_, a) => `√${one(a)}`)
      .replace(new RegExp(String.raw`\\overline ?${g}`, 'g'), (_, a) => (a.trim().length === 1 ? `${a.trim()}\u0304` : `(${a})\u0304`))
      .replace(new RegExp(String.raw`\\(?:mathscr|operatorname) ?${g}`, 'g'), (_, a) => (a === 'P' ? '𝒫' : a))
      .replace(new RegExp(String.raw`\^${g}`, 'g'), (_, a) => small(a, SUP, '^'))
      .replace(new RegExp(String.raw`_${g}`, 'g'), (_, a) => small(a, SUB, '_'))
      .replace(/(\d)\{,\}(\d)/g, '$1,$2')
  }
  s = s.replaceAll('\u0001', '{').replaceAll('\u0002', '}').replace(/(?<=\S)-/g, '−').replace(/lim _/g, 'lim_').replace(/([=<>])/g, ' $1 ').replace(/,(?=\S)/g, ', ').replace(/ ?: ?/g, ' : ')
  if (/\\/.test(s)) problems.push(`${where}: no plain text for ${s}`)
  return s.replace(/\s+/g, ' ').trim()
}
const LONGEST = 96
function plain(md, where) {
  const first = md.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\$\$?([^$]+)\$\$?/g, (_, tex) => plainTex(tex, where)).replace(/\*+/g, '').replace(/\s+/g, ' ').trim()
  if (first.length <= LONGEST) return first
  return `${first.slice(0, LONGEST).replace(/\s+\S*$/, '')} …`
}
const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

// ------------------------------------------------------------------ the sections
/** The sub-questions "(a) …" in a block of their own: short ones side by side. */
function layout(md) {
  const at = md.search(/^\([a-z]\) /m)
  if (at < 0) return md
  const parts = md.slice(at).split('\n').filter(Boolean)
  const short = parts.every((p) => p.length < 90)
  return `${md.slice(0, at).trim()}\n\n<div class="book-parts${short ? ' short' : ''}">\n\n${parts.join('\n\n')}\n\n</div>`
}

const index = JSON.parse(fs.readFileSync(INDEX, 'utf8'))
index.exams = index.exams.filter((e) => !e.book)
index.questions = index.questions.filter((q) => !q.id.startsWith(BOOK.prefix))
for (const f of fs.readdirSync(OUT)) if (f.startsWith(BOOK.prefix)) fs.rmSync(path.join(OUT, f))

const source = fs.readFileSync(path.join(import.meta.dirname, 'book-of-proof.md'), 'utf8').replace(/\r\n/g, '\n')
let count = 0
let solved = 0
let sets = 0
for (const chunk of source.split(/^# /m).slice(1)) {
  const head = /^(\d+)(?:\.(\d+))? @(\d+) (.+)\n/.exec(chunk)
  if (!head) {
    problems.push(`cannot read the section "${chunk.split('\n')[0]}"`)
    continue
  }
  const [, ch, sec, start, title] = head
  const code = sec ? `${ch}.${sec}` : ch
  const id = `${BOOK.prefix}${code.replace('.', '-')}`
  const topic = `bop${ch}`
  const solutions = SOLUTIONS[code] ?? {}
  const used = new Set()
  const theories = []
  let rest = chunk.slice(head[0].length)
  for (let m; (m = /^~ (\S+) @(\d+) ([^:\n]+)(?:: ([\d, -]+))?\n/.exec(rest)); rest = rest.slice(m[0].length)) {
    const numbers = m[4]?.split(',').flatMap((x) => {
      const [from, to = from] = x.trim().split('-').map(Number)
      return Array.from({ length: to - from + 1 }, (_, i) => from + i)
    })
    theories.push({ numbers, theory: { code: m[1], title: m[3], page: Number(m[2]) } })
  }
  const theoryOf = (n) => (theories.find((x) => x.numbers?.includes(n)) ?? theories.find((x) => !x.numbers))?.theory ?? { code, title, page: Number(start) }
  const parts = []
  let last = 0
  for (const block of rest.split(/\n(?=> |\d+ @)/).map((b) => b.trim()).filter(Boolean)) {
    if (block.startsWith('> ')) {
      parts.push({ id: `x${parts.length + 1}`, md: block.slice(2), questions: [] })
      continue
    }
    const m = /^(\d+) @(\d+) ([\s\S]+)$/.exec(block)
    if (!m) {
      problems.push(`${code}: cannot read "${block.slice(0, 60)}"`)
      continue
    }
    if (!parts.length) parts.push({ id: 'x1', md: '', questions: [] })
    const part = parts[parts.length - 1]
    const number = Number(m[1])
    const where = `${code} exercise ${number}`
    if (number !== last + 1) problems.push(`${where}: comes after ${last}`)
    last = number
    const solution = solutions[number]
    if (solution) {
      used.add(String(number))
      solved++
    }
    const text = `${part.md ? `${part.md}\n\n` : ''}${m[3]}`
    const name = plain(m[3].replace(/\n(?=\([a-z]\) )/g, ' '), where)
    part.questions.push({
      id: `${id}-${number}`,
      number,
      title: name,
      titleHtml: escape(name),
      points: BOOK.points,
      part: solution ? 'solved' : 'unsolved',
      topics: [topic],
      page: Number(m[2]),
      theory: theoryOf(number),
      ...(solution ? { solutionPage: solution.page } : {}),
      html: check(where, layout(text)),
      md: text.replace(/!\[[^\]]*\]\([^)]*\)/g, '[kuva]'),
      hvp: solution ? { html: null, text: solution.text } : null,
    })
  }
  for (const n of Object.keys(solutions)) if (!used.has(n)) problems.push(`${code}: a solution for exercise ${n}, which does not exist`)
  const questions = parts.flatMap((p) => p.questions)
  const listed = theories.flatMap((x) => x.numbers ?? [])
  if (new Set(listed).size !== listed.length || listed.some((n) => !questions.some((q) => q.number === n))) problems.push(`${code}: the theory of an exercise twice, or of one that does not exist`)
  const meta = {
    id,
    subject: 'bop',
    book: { code, title, chapter: Number(ch), chapterTitle: BOOK.chapters[ch - 1], page: Number(start), exercisePage: questions[0].page },
    year: 0,
    season: null,
    label: `${code} ${title}`,
    date: null,
    boundaries: null,
  }
  fs.writeFileSync(
    path.join(OUT, `${id}.json`),
    JSON.stringify({
      ...meta,
      source: null,
      viewer: null,
      hvp: { kind: 'book', status: 'final', pdf: null, generalText: '' },
      introHtml: '',
      parts: parts.map((p) => ({ id: p.id, title: '', answerCount: null, instructionHtml: p.md ? check(`${code} instruction`, p.md) : '', questions: p.questions })),
    }),
  )
  index.exams.push({ ...meta, questionCount: questions.length, parts: parts.map((p) => ({ id: p.id, answerCount: null, questions: p.questions.map((q) => q.number) })) })
  for (const { id: qid, number, title: name, titleHtml, points, part, topics, page, solutionPage } of questions)
    index.questions.push({ id: qid, examId: id, number, title: name, titleHtml, points, part, topics, page, ...(solutionPage ? { solutionPage } : {}) })
  sets++
  count += questions.length
}

fs.writeFileSync(INDEX, JSON.stringify(index))
console.log(`Book of Proof: ${sets} sections, ${count} exercises, ${solved} with a solution in the book`)
if (problems.length) {
  for (const p of problems) console.log('  - ' + p)
  process.exit(1)
}
