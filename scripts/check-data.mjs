// Integrity check of the generated data (run after `npm run data`; CI runs it before building).
import fs from 'node:fs'
import path from 'node:path'
import { runnerImport } from 'vite'
import { CJK } from './subjects.mjs'

const ROOT = path.resolve(import.meta.dirname, '..')
const DATA = path.join(ROOT, 'public', 'data')
const index = JSON.parse(fs.readFileSync(path.join(DATA, 'index.json'), 'utf8'))
const problems = []
const bad = (m) => problems.push(m)
let questions = 0
let hvpHtml = 0
let hvpText = 0
let groups = 0
let keyed = 0
let auto = 0
/** What a full-score question is worth in each part. */
const POINTS = { ma: { A: 12, B1: 12, B2: 12 }, fy: { 1: 20, 2: 15, 3: 20 } }

// --- practice sets (build-practice.mjs)
const sets = index.exams.filter((e) => e.practice)
let exercises = 0
for (const meta of sets) {
  const set = JSON.parse(fs.readFileSync(path.join(DATA, 'exams', `${meta.id}.json`), 'utf8'))
  const qs = set.parts.flatMap((p) => p.questions)
  exercises += qs.length
  if (qs.map((q) => q.number).sort((a, b) => a - b).join() !== '1,2,3,4,5,6,7,8') bad(`${meta.id}: question numbers ${qs.map((q) => q.number)}`)
  if (!set.introHtml) bad(`${meta.id}: no keywords`)
  for (const q of qs) {
    const where = `${meta.id} #${q.number}`
    if (q.points !== { h1: 3, h2: 6, h3: 9 }[q.part]) bad(`${where}: points ${q.points} in ${q.part}`)
    if (q.topics.join() !== meta.practice.module) bad(`${where}: topics ${q.topics}`)
    if (!q.md || !q.hvp?.text || !q.hvp.html) bad(`${where}: question or solution missing`)
    if (CJK.test(q.hvp.text + q.hvp.html)) bad(`${where}: Chinese in the solution`)
    if (!index.questions.some((x) => x.id === q.id && x.examId === meta.id)) bad(`${where}: not in index`)
    for (const c of q.choices ?? []) if (Math.max(...c.points) !== q.points) bad(`${where}: choice key`)
    for (const v of [q.html, q.titleHtml, q.hvp.html]) {
      if (/katex-error|\$\$?[^$<]*\\[a-z]+[^$<]*\$/.test(v)) bad(`${where}: unrendered/garbled math`)
      for (const m of v.matchAll(/src="(assets\/[^"]+)"/g))
        if (!fs.existsSync(path.join(ROOT, 'public', decodeURIComponent(m[1])))) bad(`${where}: missing file ${m[1]}`)
    }
    if ((q.md.match(/\[kuva\]/g) ?? []).length !== (q.html.match(/<img /g) ?? []).length) bad(`${where}: pictures in text and data differ`)
  }
}

// --- Book of Proof (build-book.mjs)
const book = index.exams.filter((e) => e.book)
let fromBook = 0
let solved = 0
for (const meta of book) {
  const set = JSON.parse(fs.readFileSync(path.join(DATA, 'exams', `${meta.id}.json`), 'utf8'))
  const qs = set.parts.flatMap((p) => p.questions)
  fromBook += qs.length
  if (meta.subject !== 'bop' || meta.level !== undefined) bad(`${meta.id}: must stay out of the exam subjects`)
  if (qs.map((q) => q.number).join() !== Array.from({ length: qs.length }, (_, i) => i + 1).join()) bad(`${meta.id}: question numbers ${qs.map((q) => q.number)}`)
  if (qs.length !== meta.questionCount) bad(`${meta.id}: questionCount ${meta.questionCount} != ${qs.length}`)
  let page = meta.book.page
  for (const q of qs) {
    const where = `${meta.id} #${q.number}`
    const listed = index.questions.find((x) => x.id === q.id)
    // the pages rise from the start of the section to its last exercise, and the solutions begin on page 292
    if (!(q.page >= page && q.page <= 290)) bad(`${where}: page ${q.page} after ${page}`)
    page = q.page
    if (q.solutionPage !== undefined && !(q.solutionPage >= 292 && q.solutionPage <= 364 && q.number % 2 && q.hvp?.text)) bad(`${where}: solution on page ${q.solutionPage}`)
    if (q.solutionPage) solved++
    if (!(q.theory?.page >= 3 && q.theory.page <= q.page && q.theory.code && q.theory.title)) bad(`${where}: theory ${JSON.stringify(q.theory)}`)
    if (listed?.page !== q.page || listed?.solutionPage !== q.solutionPage || listed?.examId !== meta.id) bad(`${where}: index and data differ`)
    if (!q.md || !q.html || !q.title || q.points !== 6 || q.topics.join() !== `bop${meta.book.chapter}`) bad(`${where}: incomplete`)
    if (/katex-error|\$\$?[^$<]*\\[a-z]+[^$<]*\$/.test(q.html) || /[\\$]/.test(q.title)) bad(`${where}: unrendered/garbled math`)
    for (const m of q.html.matchAll(/src="(assets\/[^"]+)"/g)) if (!fs.existsSync(path.join(ROOT, 'public', m[1]))) bad(`${where}: missing file ${m[1]}`)
  }
}
if (!fs.existsSync(path.join(ROOT, 'public', 'assets', 'bop', 'book-of-proof.pdf'))) bad('Book of Proof: the PDF is missing')

// --- Calculus (build-calculus.mjs): places in the reader's own PDF, never anything of the book itself
const calculus = JSON.parse(fs.readFileSync(path.join(DATA, 'calculus.json'), 'utf8'))
let placed = 0
for (const s of calculus) {
  const file = fs.readFileSync(path.join(DATA, 'exams', `${s.id}.json`), 'utf8')
  const { items, leads, answers } = JSON.parse(file)
  placed += items.length
  if (items.length !== s.pages.reduce((n, [, k]) => n + k, 0)) bad(`${s.id}: ${items.length} exercises, not as many as in the index`)
  if (items.some((l) => !l.length) || leads.some(([from, to, l]) => !l.length || !(from >= 1 && to <= items.length))) bad(`${s.id}: an exercise or instruction without a place`)
  if (Object.keys(answers).map(Number).join() !== s.answers.flatMap(([, ...n]) => n).join()) bad(`${s.id}: answers differ from the index`)
  if (/"(?!items|leads|intro|answers|\d+")/.test(file.replace(/"(items|leads|intro|answers|\d+)"/g, ''))) bad(`${s.id}: text in the places`)
}
const inExams = fs.readdirSync(path.join(DATA, 'exams')).filter((f) => f.startsWith('calc-')).length
if (inExams !== calculus.length) bad(`Calculus: ${inExams} files for ${calculus.length} sets`)

for (const meta of index.exams.filter((e) => !e.practice && !e.book)) {
  if (!POINTS[meta.subject]) bad(`${meta.id}: unknown subject ${meta.subject}`)
  const exam = JSON.parse(fs.readFileSync(path.join(DATA, 'exams', `${meta.id}.json`), 'utf8'))
  const b = exam.boundaries
  if (!b || !meta.boundaries) bad(`${meta.id}: grade boundaries missing (exam ${!!b}, index ${!!meta.boundaries})`)
  else {
    const order = ['L', 'E', 'M', 'C', 'B', 'A'].map((g) => b[g])
    if (order.some((x, i) => i && x >= order[i - 1]) || order[0] > 120) bad(`${meta.id}: boundaries not descending: ${order}`)
    if (JSON.stringify(b) !== JSON.stringify(meta.boundaries)) bad(`${meta.id}: boundaries differ between index and exam`)
    // for the grade forecast: made from these limits by build-levels.mjs
    if (typeof meta.level !== 'number' || meta.marks?.length !== 6) bad(`${meta.id}: no difficulty, run scripts/build-levels.mjs`)
    else if (meta.marks.some((x, i) => Math.abs(x - order[i]) > 10)) bad(`${meta.id}: limits in the model far from the real ones, run scripts/build-levels.mjs again`)
  }
  if (!exam.hvp) bad(`${meta.id}: grading guidelines missing`)
  else if (!exam.hvp.generalText) bad(`${meta.id}: general grading rules empty`)
  const nums = exam.parts.flatMap((p) => p.questions.map((q) => q.number))
  if (nums.join() !== Array.from({ length: nums.length }, (_, i) => i + 1).join()) bad(`${meta.id}: question numbers ${nums}`)
  if (nums.length !== meta.questionCount) bad(`${meta.id}: questionCount ${meta.questionCount} != ${nums.length}`)
  let total = 0
  for (const p of exam.parts) {
    if (!p.answerCount) bad(`${meta.id} ${p.id}: answerCount missing`)
    const worth = POINTS[meta.subject]?.[p.id]
    if (!worth) bad(`${meta.id}: unknown part ${p.id}`)
    total += (p.answerCount ?? 0) * worth
    for (const q of p.questions) {
      questions++
      const where = `${meta.id} #${q.number}`
      if (!q.html || q.html.length < 40) bad(`${where}: empty question`)
      for (const [k, v] of [['html', q.html], ['titleHtml', q.titleHtml], ['hvp', q.hvp?.html ?? '']])
        if (/katex-error|\$\$?[^$<]*\\[a-z]+[^$<]*\$/.test(v)) bad(`${where}: unrendered/garbled math in ${k}`)
      if (!q.md) bad(`${where}: md missing`)
      if (q.points !== worth) bad(`${where}: points ${q.points}`)
      if (!q.topics?.length) bad(`${where}: no topics`)
      if (!q.hvp?.text) bad(`${where}: no grading guidelines`)
      if (q.hvp?.html) hvpHtml++
      else if (q.hvp?.text) hvpText++
      if (!index.questions.some((x) => x.id === q.id)) bad(`${where}: not in index`)
      const marked = (q.html.match(/ data-choice>/g) || []).length
      if (marked !== (q.choices?.length ?? 0)) bad(`${where}: ${marked} choice groups in the text, ${q.choices?.length ?? 0} in the data`)
      const worthOf = (q.choices ?? []).reduce((n, c) => n + (c.points ? Math.max(...c.points) : 0), 0)
      if (worthOf > q.points) bad(`${where}: choice items worth ${worthOf} of ${q.points}`)
      for (const c of q.choices ?? []) {
        groups++
        if (c.points) keyed++
        if (c.points && !(Math.max(...c.points) > 0)) bad(`${where} ${c.n}: no correct option`)
      }
      if (q.choices?.length && q.choices.every((c) => c.points) && worthOf === q.points) auto++
      if (/\[ \]|［|］|＿/.test(q.html.replace(/<[^>]+>/g, ''))) bad(`${where}: option or field marks left in the text`)
      if (/(src|href)="https:\/\/yle\.fi\/plus[^"]*\.(png|jpe?g|gif|svg|mp4)"/i.test(q.html)) bad(`${where}: picture or video not local`)
      for (const m of (q.html + (q.hvp?.html ?? '')).matchAll(/(?:src|href)="(assets\/[^"]+)"/g))
        if (!fs.existsSync(path.join(ROOT, 'public', decodeURIComponent(m[1])))) bad(`${where}: missing file ${m[1]}`)
    }
  }
  if (total !== 120) bad(`${meta.id}: max ${total}, expected 120`)
}
for (const s of ['ma', 'fy']) if (Math.abs((index.national?.[s] ?? []).reduce((a, b) => a + b, 0) - 1) > 0.01) bad(`${s}: no national shares of the grades, run scripts/build-levels.mjs`)
if (questions + exercises + fromBook !== index.questions.length) bad(`index has ${index.questions.length} questions, exams ${questions}, practice ${exercises}, Book of Proof ${fromBook}`)

// --- the simulations (src/sim): their links must lead to the exercises they name, and to steps that exist
const { LESSONS, isStop, lessonById } = (await runnerImport(path.join(ROOT, 'src/sim/catalogue.ts'))).module
const { LINKS } = (await runnerImport(path.join(ROOT, 'src/sim/links.ts'))).module
const codes = new Map(sets.map((s) => [s.practice.code, s]))
for (const l of LESSONS) {
  if (l.id !== `${l.module}-${l.slug}`) bad(`simulation ${l.id}: address ${l.module}/${l.slug}`)
  if (codes.get(l.code)?.practice.module !== l.module) bad(`simulation ${l.id}: no practice set ${l.code} in ${l.module}`)
  for (const id of l.needs) if (!lessonById(id) || id === l.id) bad(`simulation ${l.id}: needs ${id}`)
  if (new Set(l.steps.map((s) => s.id)).size !== l.steps.length || l.steps.length < 4 || l.steps.length > 7) bad(`simulation ${l.id}: steps`)
  if (!LINKS.some((x) => x.lesson === l.id)) bad(`simulation ${l.id}: no exercise`)
}
if (new Set(LESSONS.map((l) => l.id)).size !== LESSONS.length) bad('simulations: the same id twice')
for (const x of LINKS) {
  const where = `simulation link ${x.lesson} -> ${x.code} #${x.number}`
  const lesson = lessonById(x.lesson)
  if (!lesson) bad(`${where}: no such lesson`)
  else for (const s of [x.step, ...(x.after ? [x.after] : [])]) if (!isStop(lesson, s)) bad(`${where}: no step ${s}`)
  const set = codes.get(x.code)
  if (set?.id !== x.examId) bad(`${where}: set ${set?.id}, not ${x.examId}`)
  const q = index.questions.find((y) => y.id === x.questionId)
  if (!q || q.examId !== x.examId || q.number !== x.number) bad(`${where}: no question ${x.questionId}`)
  else if (q.title !== x.title) bad(`${where}: "${q.title}", not "${x.title}"`)
}
if (new Set(LINKS.map((x) => x.questionId)).size !== LINKS.length) bad('simulation links: an exercise with two simulations')

console.log(`${LESSONS.length} simulations, ${LINKS.length} links to exercises`)
console.log(`${sets.length} practice sets, ${exercises} exercises`)
console.log(`Calculus: ${calculus.length} sets, ${placed} exercises, places only`)
console.log(`Book of Proof: ${book.length} sections, ${fromBook} exercises, ${solved} with a solution`)
console.log(`${index.exams.length - sets.length - book.length} exams, ${questions} questions; guidelines: ${hvpHtml} rendered, ${hvpText} PDF text; ${groups} choice items, ${keyed} with the official key, ${auto} questions gradable from it`)
if (problems.length) {
  console.log(`${problems.length} problems:`)
  for (const p of problems) console.log('  - ' + p)
  process.exit(1)
}
console.log('Data OK')
