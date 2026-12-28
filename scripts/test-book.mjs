// Run with Node 24: node --test scripts/test-book.mjs
// Book of Proof: a subject of its own that adds nothing to maths, and page numbers that lead to the right page.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { createServer } from 'vite'

const saved = new Map()
globalThis.localStorage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, String(v)), removeItem: (k) => saved.delete(k) }
globalThis.window = { addEventListener() {}, setTimeout, clearTimeout }
globalThis.document = { visibilityState: 'visible', addEventListener() {} }

const server = await createServer({ configFile: false, logLevel: 'silent', server: { middlewareMode: true, ws: false, watch: null }, optimizeDeps: { noDiscovery: true } })
const load = (file) => server.ssrLoadModule(file)
const { subjectDb, subjectOf, SUBJECTS, EXAM_SUBJECTS } = await load('/src/subjects.ts')
const { subjectProgress, doneOf } = await load('/src/lib/progress.ts')
const { forecast } = await load('/src/lib/forecast.ts')
const { recommendations } = await load('/src/lib/recommend.ts')
const { studySummaries, totals, sessions, buckets } = await load('/src/lib/activity.ts')
const { wrongItems } = await load('/src/lib/review.ts')
const { mergeDb } = await load('/src/lib/sync.ts')
const { topicsOf } = await load('/src/topics.ts')
const { bookUrl, BOOKS, pageLabel } = await load('/src/lib/book.ts')
const { front: FRONT, last: BOOK_PAGES } = BOOKS.bop
await server.close()

const ROOT = path.resolve(import.meta.dirname, '..')
const index = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/index.json'), 'utf8'))
const book = index.exams.filter((e) => e.book)
const exercises = index.questions.filter((q) => q.id.startsWith('bop-'))
const NOW = new Date(2027, 0, 20, 12, 0).getTime()
const HOUR = 3600_000
const blank = { attempts: [], mocks: [], drafts: {}, favorites: [], hints: {}, deleted: {}, dismissed: {}, lit: {}, examEvents: {}, study: {}, quizzes: {}, sims: {}, rests: {} }
let n = 0
const answer = (q, share, ago = 1) => ({ id: `a${n++}`, questionId: q.id, examId: q.examId, mode: 'practice', startedAt: NOW - ago * HOUR - 60_000, submittedAt: NOW - ago * HOUR, durationSec: 600, unloggedSec: 0, answerHtml: 'x', answerText: 'x', maxPoints: q.points, manualScore: Math.round(share * q.points) })
const span = (id, subject, ref, min) => ({ id, kind: ref ? 'q' : 'away', subject, ...(ref ? { ref } : {}), start: NOW - 2 * HOUR, end: NOW - 2 * HOUR + min * 60_000, sec: min * 60, updatedAt: 1 })

const maths = { ...blank, attempts: index.questions.filter((q) => subjectOf(q.id) === 'ma').slice(0, 12).map((q) => answer(q, 0.6, 30)), study: { m: span('m', 'ma', '2026-kevat-1', 25) } }
const both = { ...maths, attempts: [...maths.attempts, ...exercises.slice(0, 40).map((q, i) => answer(q, i % 2 ? 1 : 0.2))], study: { ...maths.study, b: span('b', 'bop', 'bop-1-1-1', 40), v: span('v', 'bop', undefined, 10) } }

test('its exercises count nowhere in maths', () => {
  assert.deepEqual(SUBJECTS, [...EXAM_SUBJECTS, 'bop', 'calc'])
  assert.equal(exercises.length, 845)
  assert.ok(exercises.every((q) => subjectOf(q.id) === 'bop'))
  for (const s of EXAM_SUBJECTS) {
    assert.deepEqual(subjectProgress(index, both, s, NOW), subjectProgress(index, maths, s, NOW))
    assert.deepEqual(forecast(index, both, s, NOW), forecast(index, maths, s, NOW))
    assert.deepEqual(wrongItems(subjectDb(both, s)), wrongItems(subjectDb(maths, s)))
    assert.deepEqual(studySummaries(both, NOW)[s], studySummaries(maths, NOW)[s])
  }
  assert.ok(topicsOf('ma').every((t) => !t.id.startsWith('bop')))
})

test('it has progress, mistakes and study time of its own', () => {
  const p = subjectProgress(index, both, 'bop', NOW)
  assert.equal(p.exams.share.total, 845)
  assert.deepEqual([doneOf(p.exams.share), p.exams.share.solid, p.exams.share.shaky], [40, 20, 20])
  assert.equal(p.exams.topics.length, 14)
  assert.equal(p.exams.topics.reduce((sum, t) => sum + t.share.total, 0), 845)
  assert.equal(p.practice, undefined)
  assert.equal(wrongItems(subjectDb(both, 'bop')).length, 20)
  assert.equal(studySummaries(both, NOW).bop.todaySec, 50 * 60)
  const t = totals(sessions(both))
  assert.equal(t.by.bop, 50 * 60)
  assert.equal(t.by.ma, 25 * 60)
  assert.equal(buckets(both, '7d', NOW).reduce((sum, b) => sum + b.by.bop, 0), 50 * 60)
})

test('its study time survives a sync', () => {
  const merged = mergeDb(both, { ...blank, study: { other: span('other', 'bop', 'bop-4-1', 5) } })
  assert.deepEqual(Object.keys(merged.study).sort(), ['b', 'm', 'other', 'v'])
})

test('the next exercise follows the order of the book', () => {
  const own = { ...index, exams: book, questions: exercises }
  assert.equal(recommendations(own, blank)[0].q.id, 'bop-1-1-1')
  const at = exercises.findIndex((q) => q.id === 'bop-4-5')
  const db = { ...blank, attempts: [answer(exercises[2], 1, 9), answer(exercises[at], 1, 1)] }
  assert.equal(recommendations(own, db)[0].q.id, 'bop-4-6')
  const last = { ...blank, attempts: [answer(exercises.at(-1), 1)] }
  assert.equal(recommendations(own, last)[0].q.id, 'bop-1-1-1')
})

test('every page number leads to the page with the exercise, and every solution to its own', async () => {
  const pdf = await getDocument({ data: new Uint8Array(fs.readFileSync(path.join(ROOT, 'public/assets/bop/book-of-proof.pdf'))), verbosity: 0 }).promise
  assert.equal(pdf.numPages, BOOK_PAGES + FRONT)
  const texts = new Map()
  const textOf = async (page) => {
    if (!texts.has(page)) {
      const items = (await (await pdf.getPage(page + FRONT)).getTextContent()).items
      texts.set(page, items.map((i) => i.str).join(' ').replace(/\s+/g, ' '))
    }
    return texts.get(page)
  }
  for (const e of book) {
    const kind = e.book.code.includes('.') ? 'Section' : 'Chapter'
    assert.match(await textOf(e.book.exercisePage), new RegExp(`Exercises for ${kind} ${e.book.code.replace('.', '\\.')}(?!\\d)`), e.id)
    // the running head holds the printed number
    assert.match(await textOf(e.book.exercisePage), new RegExp(`\\b${e.book.exercisePage}\\b`), e.id)
  }
  for (const q of exercises) {
    assert.match(await textOf(q.page), new RegExp(`(^|\\D)${q.number}\\.`), `${q.id} on page ${q.page}`)
    if (q.solutionPage) assert.match(await textOf(q.solutionPage), new RegExp(`(^|\\D)${q.number}\\.`), `solution of ${q.id} on page ${q.solutionPage}`)
  }
  // the theory: the page has the heading of the section, or the chapter begins there
  const theories = new Map()
  for (const e of book)
    for (const q of JSON.parse(fs.readFileSync(path.join(ROOT, `public/data/exams/${e.id}.json`), 'utf8')).parts.flatMap((p) => p.questions)) theories.set(q.theory.code, q.theory)
  assert.equal(theories.size, 48 + 1 + 15) // sections with exercises, chapter 9, and parts of the other whole chapters
  for (const x of theories.values()) assert.match(await textOf(x.page), x.code.includes('.') ? new RegExp(`(^|\\D)${x.code.replace('.', '\\.')} `) : /CHAPTER/i, `${x.code} on page ${x.page}`)
  assert.ok(bookUrl(7).endsWith('/book-of-proof.pdf#page=21'))
  assert.deepEqual([pageLabel(1), pageLabel(0), pageLabel(-4), pageLabel(-13)], ['1', 'xiv', 'x', 'i'])
})
