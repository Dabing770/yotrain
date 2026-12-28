// Run with Node 24: node --test scripts/test-calculus.mjs
// Calculus: a subject of its own that adds nothing to the others, whose exercises come from the reader's own PDF only.
// With CALCULUS_PDF=<the book> it also checks every place against the book; without it that test is skipped, because
// the book is under copyright and not in this repository.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { createServer } from 'vite'

const saved = new Map()
globalThis.localStorage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, String(v)), removeItem: (k) => saved.delete(k) }
globalThis.window = { addEventListener() {}, setTimeout, clearTimeout }
globalThis.document = { visibilityState: 'visible', addEventListener() {} }

const server = await createServer({ configFile: false, logLevel: 'silent', server: { middlewareMode: true, ws: false, watch: null }, optimizeDeps: { noDiscovery: true } })
const load = (file) => server.ssrLoadModule(file)
const { expandIndex, expandExam, pieceSize, GAP } = await load('/src/lib/calculus.ts')
const { subjectDb, subjectOf, SUBJECTS, isBook } = await load('/src/subjects.ts')
const { subjectProgress, doneOf } = await load('/src/lib/progress.ts')
const { forecast } = await load('/src/lib/forecast.ts')
const { recommendations } = await load('/src/lib/recommend.ts')
const { studySummaries, totals, sessions, buckets } = await load('/src/lib/activity.ts')
const { wrongItems } = await load('/src/lib/review.ts')
const { mergeDb } = await load('/src/lib/sync.ts')
const { topicsOf, subjectOfTopic } = await load('/src/topics.ts')
const { pageLabel, pageOf, bookUrl, BOOKS, exerciseName, similarSolved } = await load('/src/lib/book.ts')
const { gradeAnswer, getHint } = await load('/src/lib/deepseek.ts')
const { printedQuestion } = await load('/src/lib/printed.ts')
await server.close()

const ROOT = path.resolve(import.meta.dirname, '..')
const json = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data', p), 'utf8'))
const plain = json('index.json')
const sets = json('calculus.json')
const index = expandIndex(plain, sets)
const exams = new Map(sets.map((s) => [s.id, expandExam(s, json(`exams/${s.id}.json`))]))
const own = { ...index, exams: index.exams.filter((e) => e.subject === 'calc'), questions: index.questions.filter((q) => subjectOf(q.id) === 'calc') }
const exercises = own.questions
const all = [...exams.values()].flatMap((e) => e.parts.flatMap((p) => p.questions))

const NOW = new Date(2027, 0, 20, 12, 0).getTime()
const HOUR = 3600_000
const blank = { attempts: [], mocks: [], drafts: {}, favorites: [], hints: {}, deleted: {}, dismissed: {}, lit: {}, examEvents: {}, study: {}, quizzes: {}, sims: {}, rests: {} }
let n = 0
const answer = (q, share, ago = 1) => ({ id: `a${n++}`, questionId: q.id, examId: q.examId, mode: 'practice', startedAt: NOW - ago * HOUR - 60_000, submittedAt: NOW - ago * HOUR, durationSec: 600, unloggedSec: 0, answerHtml: 'x', answerText: 'x', maxPoints: q.points, manualScore: Math.round(share * q.points) })
const span = (id, subject, ref, min) => ({ id, kind: ref ? 'q' : 'away', subject, ...(ref ? { ref } : {}), start: NOW - 2 * HOUR, end: NOW - 2 * HOUR + min * 60_000, sec: min * 60, updatedAt: 1 })
const before = {
  ...blank,
  attempts: ['ma', 'fy', 'bop'].flatMap((s) => index.questions.filter((q) => subjectOf(q.id) === s).slice(0, 12).map((q) => answer(q, 0.6, 30))),
  study: { m: span('m', 'ma', '2026-kevat-1', 25), b: span('b', 'bop', 'bop-1-1-1', 5) },
}
const both = { ...before, attempts: [...before.attempts, ...exercises.slice(0, 40).map((q, i) => answer(q, i % 2 ? 1 : 0.2))], study: { ...before.study, c: span('c', 'calc', 'calc-1-1-1', 40), v: span('v', 'calc', undefined, 10) } }

test('its exercises count nowhere in the other subjects', () => {
  assert.equal(exercises.length, 8155)
  assert.ok(isBook('calc'))
  for (const s of SUBJECTS.filter((x) => x !== 'calc')) {
    assert.deepEqual(subjectProgress(index, both, s, NOW), subjectProgress(plain, before, s, NOW))
    assert.deepEqual(wrongItems(subjectDb(both, s)), wrongItems(subjectDb(before, s)))
    assert.deepEqual(studySummaries(both, NOW)[s], studySummaries(before, NOW)[s])
    assert.ok(topicsOf(s).every((t) => !t.id.startsWith('calc')))
  }
  for (const s of ['ma', 'fy']) assert.deepEqual(forecast(index, both, s, NOW), forecast(plain, before, s, NOW))
})

test('it has progress, mistakes and study time of its own, and they survive a sync', () => {
  const p = subjectProgress(index, both, 'calc', NOW)
  assert.equal(p.exams.share.total, 8155)
  assert.deepEqual([doneOf(p.exams.share), p.exams.share.solid, p.exams.share.shaky], [40, 20, 20])
  assert.equal(p.exams.topics.length, 18)
  assert.equal(p.exams.topics.reduce((sum, t) => sum + t.share.total, 0), 8155)
  assert.equal(p.practice, undefined)
  assert.equal(wrongItems(subjectDb(both, 'calc')).length, 20)
  assert.equal(studySummaries(both, NOW).calc.todaySec, 50 * 60)
  const t = totals(sessions(both))
  assert.deepEqual([t.by.calc, t.by.bop, t.by.ma], [50 * 60, 5 * 60, 25 * 60])
  assert.equal(buckets(both, '7d', NOW).reduce((sum, b) => sum + b.by.calc, 0), 50 * 60)
  assert.deepEqual(Object.keys(mergeDb(both, { ...blank, study: { other: span('other', 'calc', 'calc-4-1-2', 5) } }).study).sort(), ['b', 'c', 'm', 'other', 'v'])
  assert.equal(subjectOfTopic('calc12'), 'calc')
})

test('the next exercise follows the order of the book', () => {
  assert.equal(recommendations(own, blank)[0].q.id, 'calc-1-1-1')
  const at = exercises.find((q) => q.id === 'calc-2-7-5')
  assert.equal(recommendations(own, { ...blank, attempts: [answer(at, 1)] })[0].q.id, 'calc-2-7-6')
})

test('every exercise has its numbers, pages and places, and the odd ones their answers', () => {
  assert.equal(new Set(all.map((q) => q.id)).size, 8155)
  const inside = ([page, l, t, r, b]) => page >= 1 && page <= 1304 && l >= 0 && t >= 40 && r > l + 5 && b > t + 5 && r <= 610 && b <= 690
  let answers = 0
  for (const [id, e] of exams) {
    const qs = e.parts.flatMap((p) => p.questions)
    const listed = exercises.filter((q) => q.examId === id)
    assert.deepEqual(qs.map((q) => q.number), Array.from({ length: listed.length }, (_, i) => i + 1), id)
    let page = 0
    for (const [i, q] of qs.entries()) {
      const { examId: _, ...meta } = listed[i]
      for (const [k, v] of Object.entries(meta)) assert.deepEqual(q[k], v, `${q.id} ${k}`)
      assert.ok(q.places.every(inside), q.id)
      assert.ok(q.page >= page, `${q.id}: page ${q.page} after ${page}`)
      page = q.page
      assert.ok(q.theory.page >= 1 && q.theory.page <= q.page && q.theory.title, q.id)
      assert.equal(!!q.answerPlaces, !!q.solutionPage, q.id)
      if (!q.answerPlaces) continue
      answers++
      assert.equal(q.number % 2, 1, q.id)
      assert.ok(q.answerPlaces.every(inside) && q.solutionPage >= 1235, q.id)
      assert.equal(q.answerPlaces[0][0], q.solutionPage, q.id)
    }
  }
  assert.equal(answers, 3634)
})

test('the instruction of a group stands before each of its exercises', () => {
  const e = exams.get('calc-2-7')
  const [five, eight, nine] = [5, 8, 9].map((k) => e.parts.flatMap((p) => p.questions).find((q) => q.number === k))
  assert.deepEqual(five.places[0], eight.places[0])
  assert.deepEqual([five.places.length, nine.places.length], [2, 2]) // exercise 9 goes on in the next column
  assert.equal(e.parts.find((p) => p.questions.includes(five)).questions.length, 4)
  const { width, height } = pieceSize(five.places)
  const [a, b] = five.places
  assert.deepEqual([width, height], [Math.max(a[3] - a[1], b[3] - b[1]), a[4] - a[2] + b[4] - b[2] + GAP])
})

test('page numbers are those printed in the book', () => {
  assert.deepEqual([BOOKS.calc.front, BOOKS.calc.last], [26, 1328])
  for (const [n, label] of [[1316, 'A146'], [1317, 'RP1'], [1326, 'RP10'], [1328, 'PDF 1354']]) {
    assert.equal(pageLabel(n, 'calc'), label)
    assert.equal(pageOf(label, 'calc'), n)
  }
  assert.deepEqual([1, 1170, 1171, 1235, 1305, 0, -17, -25].map((p) => pageLabel(p, 'calc')), ['1', '1170', 'A1', 'A65', 'A135', 'xxviii', 'xi', 'iii'])
  assert.deepEqual(['143', 'A65', ' a1 ', '0', 'x', ''].map((s) => pageOf(s, 'calc')), [143, 1235, 1171, 1, undefined, undefined])
  assert.equal(pageOf('A65', 'bop'), undefined)
  assert.equal(exerciseName(own.exams.find((e) => e.id === 'calc-2-7').book, 5), '2.7.5')
  assert.equal(exerciseName(own.exams.find((e) => e.id === 'calc-2-r').book, 5), '2 Review Exercises 5')
})

test('nothing of the book is in the repository or on the site', () => {
  assert.equal(bookUrl(1, 'calc'), undefined)
  assert.equal(bookUrl(19, 'calc', 'blob:local'), 'blob:local#page=45')
  assert.equal(bookUrl(1235, 'calc', 'blob:local'), 'blob:local#page=1261')
  assert.equal(BOOKS.calc.url, undefined)
  // the data hold numbers and titles only
  for (const s of sets) {
    const text = fs.readFileSync(path.join(ROOT, 'public/data/exams', `${s.id}.json`), 'utf8')
    assert.equal(text.replace(/"(?:items|leads|intro|answers|\d+)"/g, '').replace(/[\d\s[\]{},.:-]/g, ''), '', s.id)
  }
  assert.ok(all.every((q) => q.html === '' && q.md === '' && q.hvp === null))
  const files = [...new Set(execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean))].filter((f) => fs.existsSync(path.join(ROOT, f)))
  assert.deepEqual(files.filter((f) => /stewart|calculus.*\.(pdf|png|jpe?g|svg)$/i.test(f)), [])
  assert.deepEqual(files.filter((f) => f.endsWith('.pdf') && fs.statSync(path.join(ROOT, f)).size > 3e6 && !f.endsWith('/book-of-proof.pdf')), [])
})

test('the AI gets the pictures with what they are, and never grades without them', async () => {
  const settings = { apiKey: 'k', baseUrl: 'http://ai.test', model: 'text', visionModel: 'eyes', lang: 'en', feedbackLang: 'ui' }
  const pictures = { question: ['data:q', 'data:a'], questionTotal: 2, questionLabels: ['the exercise', 'the answer'], required: true, answer: [], answerTotal: 0 }
  const input = { subject: 'calc', questionTitle: 'x', questionMd: 'in the picture [kuva Q1]', maxPoints: 6, answerText: 'y', pictures, hvp: { text: 'in the picture [kuva Q2]', general: '', source: 'answer', preliminary: false } }
  const real = globalThis.fetch
  const sent = []
  try {
    globalThis.fetch = async (_, o) => {
      sent.push(JSON.parse(o.body))
      return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ score: 6, max: 6, parts: [], summary: 's', mistakes: [], suggestions: [], solution: 'x', alternatives: [], hint: 'h' }) } }] }), { headers: { 'content-type': 'application/json' } })
    }
    const grade = await gradeAnswer(settings, input)
    assert.deepEqual([grade.score, grade.hvp, grade.model], [6, 'answer', 'eyes'])
    const [system, user] = sent[0].messages
    assert.match(system.content, /Exercises of Calculus/)
    assert.doesNotMatch(system.content, /Book of Proof|censor/)
    assert.match(user.content[0].text, /ANSWER FROM THE BACK OF THE BOOK/)
    assert.deepEqual(user.content.slice(1).map((c) => c.text ?? c.image_url.url), ['[kuva Q1] – the exercise:', 'data:q', '[kuva Q2] – the answer:', 'data:a'])
    await getHint(settings, { subject: 'calc', questionTitle: 'x', questionMd: 'm', officialText: 'o', answerText: '', previous: [], pictures })
    assert.match(sent[1].messages[1].content[0].text, /ANSWER FROM THE BACK OF THE BOOK \(for you only/)
    // the model refuses pictures: no second try with the text alone
    let calls = 0
    globalThis.fetch = async () => (calls++, new Response('{"error":{"message":"no"}}', { status: 400 }))
    await assert.rejects(gradeAnswer(settings, input), /vision model/)
    const models = calls
    await assert.rejects(gradeAnswer(settings, { ...input, pictures: { ...pictures, required: false } }))
    assert.ok(models <= calls - models)
  } finally {
    globalThis.fetch = real
  }
  await assert.rejects(printedQuestion(all[0], { ...settings, visionModel: ' ' }), /vision model/)
  assert.equal(await printedQuestion({ id: '2026-kevat-1' }, settings), undefined)
  assert.deepEqual(similarSolved(exams.get('calc-1-1'), all[1]), [])
})

const PDF = process.env.CALCULUS_PDF
test('every place holds the number of its exercise in the book', { skip: PDF ? false : 'set CALCULUS_PDF to the book to check the places' }, async () => {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const pdf = await getDocument({ data: new Uint8Array(fs.readFileSync(PDF)), verbosity: 0 }).promise
  assert.equal(pdf.numPages, BOOKS.calc.front + BOOKS.calc.last)
  const texts = new Map()
  const itemsOf = (page) => {
    if (!texts.has(page))
      texts.set(
        page,
        pdf.getPage(page + BOOKS.calc.front).then(async (p) => (await p.getTextContent()).items.filter((i) => i.str?.trim()).map((i) => ({ s: i.str.trim(), x: i.transform[4] - p.view[0], y: p.view[3] - i.transform[5] }))),
      )
    return texts.get(page)
  }
  const numberIn = async ([page, l, t, r, b], number) => {
    const items = (await itemsOf(page)).filter((i) => i.x >= l - 1 && i.x <= r && i.y >= t && i.y <= b + 2)
    // the number is the first thing on the left, whole or in pieces ("1", "2.")
    return items.some((i) => i.s.startsWith(`${number}.`) || i.s === String(number)) || items.map((i) => i.s).join('').includes(`${number}.`) || items.some((i) => i.s.startsWith(String(number)))
  }
  const wrong = []
  for (const e of exams.values())
    for (const p of e.parts)
      for (const q of p.questions) {
        if (!(await numberIn(q.places[p.instruction.length], q.number))) wrong.push(q.id)
        if (q.answerPlaces && !(await numberIn(q.answerPlaces[0], q.id === 'calc-2-2-19' ? 9 : q.number))) wrong.push(`${q.id} answer`)
      }
  assert.deepEqual(wrong, [])
})
