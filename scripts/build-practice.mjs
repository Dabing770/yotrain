// Parse the basic physics exercises (FY1–FY8) into the same JSON as the exams, as practice sets.
// Usage: node scripts/build-practice.mjs   (after build-data.mjs: it adds the sets to its index)
// One note = one set: "## Tehtävä 1 ★ Title", the question, "> [!success]- Ratkaisu".
import fs from 'node:fs'
import path from 'node:path'
import { createRenderer, decimalComma } from '../shared/render.mjs'
import { CJK, PRACTICE } from './subjects.mjs'

const ROOT = path.resolve(import.meta.dirname, '..')
const OUT = path.join(ROOT, 'public', 'data', 'exams')
const ASSETS = path.join(ROOT, 'public', 'assets', 'fy-harj')
const INDEX = path.join(ROOT, 'public', 'data', 'index.json')
const problems = []

// "Which diagram is right?" with the options in the picture: options to pick from, and the right one.
const PICK = { 'fy-harj-4-3-2': { options: ['A', 'B', 'C'], right: 'B' } }

// The notes explain the solutions in Chinese; the site shows them in Finnish. One line per solution line:
// "4.3.2.0<tab>text" = note 4.3, exercise 2, first line. Formulas must stay the same as in the note.
const FI = new Map(
  fs.readFileSync(path.join(import.meta.dirname, 'practice-fi.tsv'), 'utf8').split(/\r?\n/).filter(Boolean).map((l) => {
    const tab = l.indexOf('\t')
    return [l.slice(0, tab), l.slice(tab + 1)]
  }),
)
const translated = new Set()
const formulas = (s) => (s.match(/\$[^$]+\$/g) ?? []).sort().join(' ')
const finnish = (solution, key, where) =>
  solution
    .split('\n')
    .map((line, i) => {
      if (!CJK.test(line)) return line
      const fi = FI.get(`${key}.${i}`)
      if (!fi) {
        problems.push(`${where}: no Finnish text for line ${key}.${i}: ${line}`)
        return line
      }
      translated.add(`${key}.${i}`)
      if (formulas(fi) !== formulas(line)) problems.push(`${where}: formulas differ from the note in line ${key}.${i}`)
      if (CJK.test(fi)) problems.push(`${where}: Chinese left in line ${key}.${i}`)
      return fi
    })
    .join('\n')

const errors = []
const { render } = createRenderer({ errors, fix: decimalComma })
const probe = createRenderer().md
for (const r of ['math_inline', 'math_block', 'math_inline_double', 'math_block_eqno']) probe.renderer.rules[r] = () => ' M '
function check(where, src) {
  const before = errors.length
  const html = render(src)
  for (const e of errors.slice(before)) problems.push(`${where}: KaTeX: ${e.message} :: ${e.tex}`)
  const left = probe.render(src).replace(/<[^>]+>/g, ' ').match(/\$|\\[a-zA-Z]+|\^\{|_\{|\*\*|\[\[|\[!/g)
  if (left) problems.push(`${where}: unrendered marks: ${[...new Set(left)].join(' ')}`)
  return html
}

fs.rmSync(ASSETS, { recursive: true, force: true })
fs.mkdirSync(ASSETS, { recursive: true })
const usedImages = new Set()
/** ![[name.png|480]] -> the picture at the width it was drawn for */
const pictures = (md, where, title) =>
  md.replace(/!\[\[([^\]|]+)(?:\|(\d+))?\]\]/g, (_, name, width) => {
    const src = path.join(PRACTICE.src, 'kuvat', name)
    if (!fs.existsSync(src)) {
      problems.push(`${where}: picture ${name} missing`)
      return ''
    }
    usedImages.add(name)
    fs.copyFileSync(src, path.join(ASSETS, name))
    return `<img src="assets/fy-harj/${encodeURIComponent(name)}" alt="Kuva: ${title.replace(/[<>"&$]/g, '')}"${width ? ` width="${width}"` : ''} loading="lazy">`
  })

const index = JSON.parse(fs.readFileSync(INDEX, 'utf8'))
index.exams = index.exams.filter((e) => !e.practice)
index.questions = index.questions.filter((q) => !q.id.startsWith(PRACTICE.prefix))
for (const f of fs.readdirSync(OUT)) if (f.startsWith(PRACTICE.prefix)) fs.rmSync(path.join(OUT, f))

let sets = 0
let count = 0
for (const dir of fs.readdirSync(PRACTICE.src).sort()) {
  const module = /^FY(\d) (.+)$/.exec(dir)
  if (!module) continue
  const topic = `fy${module[1]}`
  for (const file of fs.readdirSync(path.join(PRACTICE.src, dir)).sort()) {
    const name = /^(\d)\.(\d+) (.+)\.md$/.exec(file)
    if (!name) {
      problems.push(`${dir}/${file}: unexpected file name`)
      continue
    }
    const code = `${name[1]}.${name[2]}`
    const id = `${PRACTICE.prefix}${name[1]}-${name[2]}`
    const body = fs.readFileSync(path.join(PRACTICE.src, dir, file), 'utf8').replace(/\r\n/g, '\n').replace(/^---\n[\s\S]*?\n---\n/, '')
    const [head, ...chunks] = body.split(/^## /m)
    const intro = head.replace(/^# .+$/m, '').replace(/^\[\[.*\]\]$/m, '').trim()
    const questions = chunks.map((chunk) => {
      const m = /^Tehtävä (\d+) (★+) (.+)\n([\s\S]*?)\n> \[!success\]- Ratkaisu\n([\s\S]*)$/.exec(chunk)
      if (!m) {
        problems.push(`${code}: cannot read "${chunk.split('\n')[0]}"`)
        return null
      }
      const number = Number(m[1])
      const title = m[3].trim()
      const qid = `${id}-${number}`
      const where = `${code} teht. ${number}`
      const answer = m[5].trim().split('\n')
      if (answer.some((l) => !l.startsWith('>'))) problems.push(`${where}: text after the solution`)
      const solution = finnish(answer.map((l) => l.replace(/^> ?/, '')).join('\n').trim(), `${code}.${number}`, where)
      const pick = PICK[qid]
      const md = m[4].trim() + (pick ? `\n\n［${pick.options.join(' ／ ')}］` : '')
      const points = PRACTICE.points[m[2].length]
      return {
        id: qid,
        number,
        title,
        titleHtml: check(`${where} otsikko`, title).replace(/^<p>|<\/p>\s*$/g, ''),
        points,
        part: `h${m[2].length}`,
        topics: [topic],
        html: check(where, pictures(md, where, title)),
        ...(pick ? { choices: [{ n: '', points: pick.options.map((o) => (o === pick.right ? points : 0)) }] } : {}),
        md: md.replace(/!\[\[[^\]]*\]\]/g, '[kuva]'),
        hvp: { html: check(`${where} ratkaisu`, pictures(solution, where, title)), text: solution.replace(/!\[\[[^\]]*\]\]/g, '[kuva]') },
      }
    }).filter(Boolean)

    const parts = [1, 2, 3]
      .map((n) => ({ id: `h${n}`, title: '★'.repeat(n), answerCount: null, instructionHtml: '', questions: questions.filter((q) => q.part === `h${n}`) }))
      .filter((p) => p.questions.length)
    const meta = {
      id,
      subject: 'fy',
      practice: { code, title: name[3], module: topic, moduleTitle: dir },
      year: 0,
      season: null,
      label: `${code} ${name[3]}`,
      date: null,
      boundaries: null,
    }
    const exam = {
      ...meta,
      source: null,
      viewer: null,
      hvp: { kind: 'own', status: 'final', pdf: null, generalText: '' },
      introHtml: check(`${code} johdanto`, intro),
      parts,
    }
    fs.writeFileSync(path.join(OUT, `${id}.json`), JSON.stringify(exam))
    index.exams.push({ ...meta, questionCount: questions.length, parts: parts.map((p) => ({ id: p.id, answerCount: null, questions: p.questions.map((q) => q.number) })) })
    for (const q of questions)
      index.questions.push({ id: q.id, examId: id, number: q.number, title: q.title, titleHtml: q.titleHtml, points: q.points, part: q.part, topics: q.topics })
    sets++
    count += questions.length
  }
}
for (const f of fs.readdirSync(path.join(PRACTICE.src, 'kuvat'))) if (!usedImages.has(f)) problems.push(`picture ${f} is not used`)
for (const key of FI.keys()) if (!translated.has(key)) problems.push(`practice-fi.tsv: ${key} does not match any line of the notes`)

fs.writeFileSync(INDEX, JSON.stringify(index))
console.log(`Harjoitus: ${sets} sets, ${count} questions, ${usedImages.size} pictures`)
if (problems.length) {
  for (const p of problems) console.log('  - ' + p)
  process.exit(1)
}
