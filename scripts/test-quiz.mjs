// Run with Node 24: node --test scripts/test-quiz.mjs
// Multiple-choice sets: writing and checking them (with a stand-in for DeepSeek), scores, the radar chart's numbers, sync.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { createServer } from 'vite'

const saved = new Map()
Object.defineProperty(globalThis, 'localStorage', {
  value: { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, String(v)), removeItem: (k) => saved.delete(k) },
  configurable: true,
})
globalThis.window = { addEventListener() {}, setTimeout, clearTimeout }
globalThis.document = { visibilityState: 'visible', addEventListener() {} }

const server = await createServer({
  configFile: false,
  logLevel: 'silent',
  server: { middlewareMode: true, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
})
const load = (path) => server.ssrLoadModule(path)
const { actions, getDb, updateSettings } = await load('/src/store.ts')
const quiz = await load('/src/lib/quiz.ts')
const { MATHS_THEMES } = await load('/src/lib/quizTopics.ts')
const { makeItems, startRedo, writerPrompt, checkerPrompt, SAMPLES } = await load('/src/lib/quizmaker.ts')
const { mergeDb, syncNow } = await load('/src/lib/sync.ts')
const { renderLine, renderQuestion } = await load('/src/lib/markdown.ts')
const { subjectOf } = await load('/src/subjects.ts')
await server.close()

const index = JSON.parse(await readFile(new URL('../public/data/index.json', import.meta.url), 'utf8'))
const settings = { apiKey: 'fake-key', baseUrl: 'https://api.example.test', model: 'deepseek-chat' }
const blank = { attempts: [], mocks: [], drafts: {}, favorites: [], hints: {}, deleted: {}, dismissed: {}, lit: {}, examEvents: {}, study: {}, quizzes: {}, sims: {}, rests: {} }

/** A written item whose right option is "oikea <n>". */
const item = (n, name, extra = {}) => {
  const f = { QUESTION: `Kysymys ${name}: $F=ma$?`, WORK: 'x', A: `väärä a ${name}`, B: `oikea ${name}`, C: `väärä c ${name}`, D: `väärä d ${name}`, ANSWER: 'B', WHY: 'Koska $\\frac{F}{m}=a$.', ...extra }
  return `=====ITEM ${n}=====\n${Object.entries(f).map(([k, v]) => `[${k}] ${v}`).join('\n')}`
}
const stream = (text) => {
  // in small pieces, as it comes from the server
  const parts = text.match(/[\s\S]{1,37}/g) ?? []
  return new Response(parts.map((p) => `data: ${JSON.stringify({ choices: [{ delta: { content: p } }] })}\n\n`).join('') + 'data: [DONE]\n\n', { headers: { 'Content-Type': 'text/event-stream' } })
}
/** Stand-in for DeepSeek: `write(n, name)` gives an item; the check finds the option that says "oikea". */
function deepseek({ write = item, verdict = () => undefined } = {}) {
  const calls = { write: [], check: [], systems: new Set() }
  let serial = 0
  globalThis.fetch = async (url, init) => {
    if (!String(url).endsWith('/chat/completions')) return new Response('', { status: 404 }) // the sample exam
    const { messages } = JSON.parse(init.body)
    const [system, user] = messages.map((m) => m.content)
    calls.systems.add(system)
    if (system.startsWith('You write')) {
      calls.write.push(user)
      const n = Number(/Write these (\d+) items/.exec(user)[1])
      return stream(Array.from({ length: n }, (_, i) => write(i + 1, `k${++serial}`)).join('\n'))
    }
    calls.check.push(user)
    const items = user.split(/=====ITEM \d+=====/).slice(1)
    return stream(items.map((x, i) => `=====ITEM ${i + 1}=====\n[WORK]\nlaskin\n[ANSWER] ${verdict(x) ?? /^([A-D])\) oikea/m.exec(x)[1]}`).join('\n'))
  }
  return calls
}
const FY = { subject: 'fy', difficulty: 'yo' }
const MA = { subject: 'ma', difficulty: 'yo' }
const easy = (plan) => ({ ...plan, difficulty: 'easy' })
const make = (report = () => {}, plan = FY) => makeItems(settings, index, plan, 'zh', report, new AbortController().signal)

test('ten topics: every module once, two of them twice, none that came up lately', () => {
  for (let i = 0; i < 50; i++) {
    const slots = quiz.planSlots(index, blank, FY)
    assert.equal(slots.length, 10)
    assert.equal(new Set(slots.map((s) => s.topic)).size, 8)
    assert.equal(new Set(slots.map((s) => s.code)).size, 10)
  }
  // FY3 has six topics: with five of them used, the sixth is next
  const used = ['3.1', '3.2', '3.3', '3.4', '3.5'].map((code) => ({ id: code, code, topic: 'fy3', q: `vanha ${code}` }))
  const db = { ...blank, quizzes: { a: { id: 'a', createdAt: 1, items: used, picks: [] } } }
  assert.equal(quiz.planSlots(index, db, FY).find((s) => s.topic === 'fy3').code, '3.6')
})

test('maths: ten different topics of part A; the ones a set leaves out are in the next', () => {
  const asked = new Set(index.questions.filter((q) => q.part === 'A').flatMap((q) => q.topics))
  assert.equal(quiz.QUIZ_TOPICS.ma.length, 12)
  assert.ok(quiz.QUIZ_TOPICS.ma.every((x) => asked.has(x.id)))
  const themes = Object.values(MATHS_THEMES).flat()
  assert.equal(new Set(themes).size, themes.length)

  let db = blank
  let left = []
  for (let i = 0; i < 40; i++) {
    const slots = quiz.planSlots(index, db, MA)
    const topics = new Set(slots.map((s) => s.topic))
    assert.equal(slots.length, 10)
    assert.equal(topics.size, 10)
    assert.ok(left.every((id) => topics.has(id)))
    assert.ok(slots.every((s) => s.title && s.code === '' && s.easy === false))
    left = quiz.QUIZ_TOPICS.ma.map((x) => x.id).filter((id) => !topics.has(id))
    db = byId(set('a', slots.map((s, j) => q(`${i}-${j}`, s.topic, { code: '', title: s.title })), slots.map(() => 1), 10))
  }
  // a theme that was used lately waits until the others have had their turn
  const used = MATHS_THEMES.lim.slice(1).map((title) => q(title, 'lim', { code: '', title }))
  for (let i = 0; i < 20; i++) {
    const slot = quiz.planSlots(index, byId(set('a', used, used.map(() => 1), 10)), MA).find((s) => s.topic === 'lim')
    if (slot) assert.equal(slot.title, MATHS_THEMES.lim[0])
  }
})

test('items are read from marked text; a spoilt one is left out', () => {
  const slot = { topic: 'fy4', module: 'FY4', code: '4.2', title: 'x', kind: 'calc', known: [] }
  const read = (text) => quiz.toItem(quiz.readItems(text).get(1), slot, 'id', () => 0.4)
  const good = read(item(1, 'k'))
  assert.equal(good.options[good.answer], 'oikea k')
  assert.equal(good.why, 'Koska $\\frac{F}{m}=a$.') // LaTeX arrives as it was written
  assert.equal(read(item(1, 'k', { D: '' })), undefined)
  assert.equal(read(item(1, 'k', { ANSWER: 'E' })), undefined)
  assert.equal(read(item(1, 'k', { C: 'oikea  k' })), undefined) // two options that are the same
  assert.equal(read(item(1, 'k', { C: 'Oikea k' })), undefined)
  assert.ok(read(item(1, 'k', { A: "$F'(x)=f(x)$", C: "$f'(x)=F(x)$" }))) // but not in a formula
  assert.equal(read(item(1, 'k', { QUESTION: 'Katso ![kuva](https://example.test/a.png)' })), undefined)
  assert.equal(read(item(1, 'k').split('[WHY]')[0]), undefined) // cut off
  // the other way to mark formulas; the line break of a table is none
  assert.equal(read(item(1, 'k', { QUESTION: 'Olkoon \\(x>0\\) ja \\[\\begin{cases}a\\\\[2pt] b\\end{cases}\\]' })).q, 'Olkoon $x>0$ ja $$\\begin{cases}a\\\\[2pt] b\\end{cases}$$')
  assert.deepEqual(['B', '**C**', '[A]', 'D) 4,0 N', 'NONE', 'Kaikki', '', undefined].map(quiz.readLetter), [1, 2, 0, 3, -1, -1, -1, -1])
})

test('the right option does not stay where the AI put it', () => {
  const slot = { topic: 'fy4', module: 'FY4', code: '4.2', title: 'x', kind: 'calc', known: [] }
  const fields = quiz.readItems(item(1, 'k')).get(1)
  const at = new Set()
  for (let i = 0; i < 200; i++) {
    const x = quiz.toItem(fields, slot, 'id')
    assert.equal(x.options[x.answer], 'oikea k')
    at.add(x.answer)
  }
  assert.equal(at.size, 4)
})

test('ten questions are written in two requests and checked without the answer', async () => {
  const calls = deepseek()
  const states = []
  const items = await make((slots) => states.push(slots.join()))
  assert.equal(items.length, 10)
  assert.equal(new Set(items.map((x) => x.id)).size, 10)
  assert.ok(items.every((x) => x.options[x.answer].startsWith('oikea')))
  assert.equal(calls.write.length, 2)
  assert.equal(calls.check.length, 2)
  assert.ok(calls.check.every((c) => !/ANSWER|WHY|Koska/.test(c)))
  assert.ok(states.some((s) => /written/.test(s) && /wait/.test(s))) // progress while it is being written
  assert.equal(states.at(-1), Array(10).fill('ok').join())
})

test('a question the check answers differently is replaced', async () => {
  const calls = deepseek({ verdict: (x) => (/oikea k[37]$/m.test(x) ? 'NONE' : undefined) })
  const replaced = []
  const items = await make((_, n) => replaced.push(n))
  assert.equal(items.length, 10)
  assert.ok(items.every((x) => !/ k[37]$/.test(x.options[x.answer])))
  assert.equal(calls.write.length, 3)
  assert.match(calls.write[2], /Write these 2 items/)
  assert.ok(replaced.includes(2))
})

test('formulas that cannot be shown and questions that never pass: fewer, or none and an error', async () => {
  // the first request always spoils its first item, also when it is written again
  let calls
  for (const QUESTION of ['$\\frac{1}{$', 'Laske \\frac{1}{2} + 1.', 'Luku 10^{-3} on']) {
    calls = deepseek({ write: (n, name) => item(n, name, n === 1 ? { QUESTION } : {}) })
    assert.equal((await make()).length, 9)
    assert.ok(calls.write.length <= 5)
  }
  calls = deepseek({ verdict: () => 'NONE' })
  await assert.rejects(make(), /No question passed the check/)
  assert.equal(calls.write.length, 8) // four rounds, then it stops
})

test('a wrong key stops at once, with the reason', async () => {
  let n = 0
  globalThis.fetch = async (url) => {
    if (!String(url).endsWith('/chat/completions')) return new Response('', { status: 404 })
    n++
    return new Response('{"error":{"message":"Authentication Fails"}}', { status: 401 })
  }
  await assert.rejects(make(), { message: 'HTTP 401: Authentication Fails' })
  assert.equal(n, 2)
})

test('four kinds of sets: each has its own instructions, and only easy questions are marked', async () => {
  const told = {}
  for (const plan of [FY, easy(FY), MA, easy(MA)]) {
    const calls = deepseek()
    const items = await make(undefined, plan)
    assert.equal(items.length, 10)
    assert.ok(items.every((x) => (plan.subject === 'fy') === x.topic.startsWith('fy') && x.easy === (plan.difficulty === 'easy' || undefined)))
    assert.deepEqual([...calls.systems].sort(), [writerPrompt(plan, 'zh'), checkerPrompt(plan.subject)].sort())
    // every question is told what it is about and of what kind it is
    const lines = calls.write.flatMap((x) => x.split('\n').filter((l) => /^ITEM \d+:/.test(l)))
    assert.equal(lines.length, 10)
    assert.ok(lines.every((l) => /^ITEM \d+: [^,]{3,}.*, topic "[^"]{3,}"\. Kind: .{20,}\.$/.test(l) && !l.includes('undefined')), lines.join('\n'))
    told[plan.subject + plan.difficulty] = writerPrompt(plan, 'zh')
  }
  assert.equal(new Set(Object.values(told)).size, 4)
  assert.match(told.mayo, /part A of the Finnish matriculation examination in advanced mathematics/)
  assert.match(told.maeasy, /easy, clearly below the exam/)
  assert.doesNotMatch(told.mayo + told.maeasy + checkerPrompt('ma'), /physics|FY\d/)
  assert.doesNotMatch(told.fyyo + told.fyeasy + checkerPrompt('fy'), /mathematics \(|MAA\d/)
  assert.doesNotMatch(Object.values(told).join(), /undefined/)
})

test('the examples of the level are real multiple-choice tasks without pictures', async () => {
  for (const [subject, ids] of Object.entries(SAMPLES))
    for (const id of ids) {
      assert.equal(subjectOf(id), subject)
      const exam = JSON.parse(await readFile(new URL(`../public/data/exams/${id.replace(/-\d+$/, '')}.json`, import.meta.url), 'utf8'))
      const task = exam.parts[0].questions.find((x) => x.id === id)
      assert.ok(task?.choices?.length >= 4, id)
      assert.doesNotMatch(task.html, /<img/)
    }
})

// ------------------------------------------------------------------ results
const q = (id, topic, extra = {}) => ({ id, topic, code: '4.2', title: 't', q: 'q', options: ['a', 'b', 'c', 'd'], answer: 1, why: 'w', ...extra })
const set = (id, items, picks, submittedAt, extra = {}) => ({ id, createdAt: submittedAt ?? 1, updatedAt: submittedAt ?? 1, model: 'm', items, picks, elapsedSec: 5, submittedAt, ...extra })
const byId = (...sets) => ({ ...blank, quizzes: Object.fromEntries(sets.map((z) => [z.id, z])) })

test('score: two points for a right answer, none for no answer, faulty questions left out', () => {
  const z = set('a', [q('1', 'fy4'), q('2', 'fy4'), q('3', 'fy5'), q('4', 'fy5', { bad: true })], [1, 0, null, 0], 10)
  assert.deepEqual(quiz.quizScore(z), { score: 2, max: 6 })
})

test('radar chart and wrong answers: the latest answer to each question counts, open sets do not', () => {
  const items = [q('1', 'fy4'), q('2', 'fy4'), q('3', 'fy4'), q('4', 'fy5')]
  const first = set('a', items, [1, 0, 0, null], 10)
  let db = byId(first, set('open', [q('9', 'fy8')], [0], undefined))
  const level = (id) => quiz.quizLevels(db, 'fy').find((l) => l.topic.id === id)
  assert.equal(quiz.quizLevels(db, 'fy').length, 8)
  assert.equal(level('fy4').avg, 1 / 3)
  assert.equal(level('fy4').weak, true)
  assert.equal(level('fy5').avg, 0)
  assert.equal(level('fy5').few, true) // one question is no verdict
  assert.equal(level('fy5').weak, false)
  assert.equal(level('fy8').avg, undefined)
  assert.deepEqual(quiz.quizWrong(db, 'fy').map((r) => r.item.id), ['2', '3', '4'])

  db = byId(first, set('b', [items[1], items[2]], [1, 1], 20, { redo: true }))
  assert.equal(level('fy4').avg, 1)
  assert.equal(level('fy4').recent.length, 3) // done again, not more questions
  assert.deepEqual(quiz.quizWrong(db, 'fy').map((r) => r.item.id), ['4'])
})

test('easy questions stay out of the radar chart, but wrong ones can be done again', () => {
  const soft = [q('e1', 'der', { easy: true }), q('e2', 'der', { easy: true })]
  const hard = [q('h1', 'der'), q('h2', 'der'), q('h3', 'der')]
  const db = byId(set('easy', soft, [0, 1], 20), set('yo', hard, [1, 1, 0], 10))
  const der = quiz.quizLevels(db, 'ma').find((l) => l.topic.id === 'der')
  assert.equal(der.recent.length, 3)
  assert.equal(der.avg, 2 / 3)
  assert.deepEqual(quiz.quizWrong(db, 'ma').map((r) => r.item.id), ['e1', 'h3'])
  assert.equal(quiz.quizDifficulty(db.quizzes.easy), 'easy')
  assert.equal(quiz.quizDifficulty(db.quizzes.yo), 'yo')

  // both kinds done again together: still only the one at exam level counts
  actions.replaceAll(db)
  const id = startRedo(quiz.quizWrong(db, 'ma').map((r) => r.item))
  const again = getDb().quizzes[id]
  assert.equal(quiz.quizDifficulty(again), undefined)
  actions.updateQuiz(id, { picks: again.items.map((x) => x.answer), submittedAt: 30 }, true)
  const now = quiz.quizLevels(getDb(), 'ma').find((l) => l.topic.id === 'der')
  assert.equal(now.recent.length, 3)
  assert.equal(now.avg, 1)
  assert.deepEqual(quiz.quizWrong(getDb(), 'ma'), [])
})

test('maths and physics are kept apart, also in the study log', () => {
  const db = byId(set('m', [q('1', 'der')], [0], 10), set('f', [q('2', 'fy4')], [0], 20))
  assert.deepEqual(quiz.quizList(db, 'ma').map((z) => z.id), ['m'])
  assert.deepEqual(quiz.quizList(db, 'fy').map((z) => z.id), ['f'])
  assert.deepEqual(quiz.quizWrong(db, 'ma').map((r) => r.item.id), ['1'])
  assert.deepEqual(quiz.quizWrong(db, 'fy').map((r) => r.item.id), ['2'])
  assert.ok(quiz.quizLevels(db, 'ma').every((l) => (l.avg === undefined) === (l.topic.id !== 'der')))
  assert.ok(quiz.quizLevels(db, 'fy').every((l) => (l.avg === undefined) === (l.topic.id !== 'fy4')))
  // physics ids stay as they were: they are in the study log already
  assert.equal(quiz.quizRef(db.quizzes.f), 'fy-quiz-f')
  for (const z of Object.values(db.quizzes)) {
    assert.equal(quiz.quizIdOf(quiz.quizRef(z)), z.id)
    assert.equal(subjectOf(quiz.quizRef(z)), quiz.quizSubject(z))
  }
  assert.deepEqual(['2026-kevat-1', 'fy-2026-kevat-1', 'fy-sim-x', undefined].map(quiz.quizIdOf), Array(4).fill(undefined))
})

test('doing wrong questions again: the same questions, options reordered; faulty ones are marked everywhere', () => {
  actions.replaceAll(blank)
  const items = Array.from({ length: 12 }, (_, i) => q(`q${i}`, 'fy4'))
  actions.addQuiz(set('a', items, items.map(() => 0), 10))
  const redo = startRedo(items)
  const again = getDb().quizzes[redo]
  assert.equal(again.items.length, 10)
  assert.ok(again.redo && again.items.every((x) => x.options[x.answer] === 'b'))
  const { id } = again.items[0]
  actions.markQuizItem(id, true)
  assert.ok(Object.values(getDb().quizzes).every((z) => z.items.find((x) => x.id === id).bad))
  assert.ok(!quiz.quizWrong(getDb(), 'fy').some((r) => r.item.id === id))
  actions.markQuizItem(id, false)
  assert.ok(quiz.quizWrong(getDb(), 'fy').some((r) => r.item.id === id))
})

test('text of the AI: no markup gets in, decimal commas stay together', () => {
  assert.doesNotMatch(renderQuestion('<img src=x onerror=alert(1)>'), /<img/)
  assert.doesNotMatch(renderLine('4,0 N'), /<p>/)
  assert.match(renderLine('$2,5$'), /2\{,\}5/)
})

test('in maths a pair of numbers in brackets is a point or an interval, not a decimal', () => {
  const tex = (s, subject) => /<annotation[^>]*>([\s\S]*?)<\/annotation>/.exec(renderLine(`$${s}$`, subject))[1]
  for (const s of ['(1,2)', '[0,5]', ']0,2[', '\\{1,2\\}', '\\left(3,4\\right)']) {
    assert.equal(tex(s, 'ma'), s.replace(',', ', '))
    assert.equal(tex(s, 'fy'), s.replace(',', '{,}'))
  }
  for (const s of ['x=2,5', '(0,5)^3', '\\frac{1,5}{2}']) assert.equal(tex(s, 'ma'), s.replace(',', '{,}'))
  assert.equal(tex('(1,2,3)', 'ma'), '(1,2,3)')
})

// ------------------------------------------------------------------ sync
test('merging copies: newer set wins, deletions stay, broken sets are left out', () => {
  const old = set('a', [q('1', 'fy4')], [null], undefined, { updatedAt: 5 })
  const done = set('a', [q('1', 'fy4')], [1], 9)
  assert.equal(mergeDb(byId(old), byId(done)).quizzes.a.submittedAt, 9)
  assert.equal(mergeDb(byId(done), byId(old)).quizzes.a.submittedAt, 9)
  assert.deepEqual(mergeDb({ ...blank, deleted: { 'quiz:a': 9 } }, byId(done)).quizzes, {})
  const soft = set('c', [q('1', 'der', { easy: true, code: '' })], [1], 9)
  assert.deepEqual(mergeDb(blank, byId(soft)).quizzes.c, soft)
  const broken = { ...done, id: 'b', picks: [1, 2] }
  assert.deepEqual(Object.keys(mergeDb(byId(done), byId(broken)).quizzes), ['a'])
  // a backup from before there were sets
  const { quizzes, ...before } = blank
  assert.deepEqual(Object.keys(mergeDb(byId(done), before).quizzes), ['a'])
})

test('sync keeps the sets in a Gist file of their own, with their deletions', async () => {
  let gist = null
  globalThis.fetch = async (url, init = {}) => {
    if (init.method === 'POST') gist = { id: 'g', html_url: '', ...JSON.parse(init.body) }
    else if (init.method === 'PATCH') Object.assign(gist.files, JSON.parse(init.body).files)
    else if (/\?per_page/.test(url)) return Response.json(gist ? [gist] : [])
    return Response.json(gist)
  }
  updateSettings({ syncToken: 'fake', syncGistId: '' })
  actions.replaceAll(byId(set('a', [q('1', 'fy4')], [1], 9), set('b', [q('2', 'fy4')], [0], 9)))
  await syncNow()
  const file = (name) => JSON.parse(gist.files[name].content).db
  assert.deepEqual(Object.keys(file('yotrain-quiz.json').quizzes), ['a', 'b'])
  assert.equal('quizzes' in file('yotrain-data.json'), false)
  actions.deleteQuiz('b')
  await syncNow()
  assert.deepEqual(Object.keys(file('yotrain-quiz.json').quizzes), ['a'])
  assert.ok(file('yotrain-quiz.json').deleted['quiz:b'])
  // another device with nothing yet
  actions.replaceAll(blank)
  await syncNow()
  assert.deepEqual(Object.keys(getDb().quizzes), ['a'])
})
