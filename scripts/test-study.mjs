// Run with Node 24: node --test scripts/test-study.mjs
// The study log: time on the day it was studied, untouched answer pages, time away, and how it syncs.
import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'

process.env.TZ = 'Europe/Helsinki'
const saved = new Map()
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (k) => (saved.has(k) ? saved.get(k) : null),
    setItem: (k, v) => saved.set(k, String(v)),
    removeItem: (k) => saved.delete(k),
    key: (i) => [...saved.keys()][i] ?? null,
    get length() {
      return saved.size
    },
  },
  configurable: true,
})
const on = {}
const listen = (scope) => (type, f) => (on[scope + type] ??= []).push(f)
const unlisten = (scope) => (type, f) => (on[scope + type] = on[scope + type].filter((x) => x !== f))
const fire = (key, e) => (on[key] ?? []).forEach((f) => f({ type: key.split(':')[1], ...e }))
const beats = []
globalThis.window = { addEventListener: listen('window:'), setTimeout, clearTimeout, setInterval: (f) => beats.push(f), clearInterval: (id) => (beats[id - 1] = null) }
globalThis.document = { visibilityState: 'visible', addEventListener: listen('document:'), removeEventListener: unlisten('document:') }
const show = (state) => {
  document.visibilityState = state
  fire('document:visibilitychange')
}

// The application's own modules, as the site loads them (IndexedDB is never reached: nothing is loaded, so nothing is saved).
const server = await createServer({
  configFile: false,
  logLevel: 'silent',
  server: { middlewareMode: true, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
})
const load = (path) => server.ssrLoadModule(path)
saved.set('yotrain.settings.v1', '{"subject":"gone"}') // a subject that the site had once
const { actions, getDb, getSettings, updateSettings } = await load('/src/store.ts')
const { dayStart, flameDays, sessionsByDay, totals, FLAME_GOAL } = await load('/src/lib/activity.ts')
const { subjectDb, groupDb, otherDb } = await load('/src/subjects.ts')
const studylog = await load('/src/lib/studylog.ts')
const away = await load('/src/lib/away.ts')
const { runClock } = await load('/src/lib/answerClock.ts')
const { mergeDb, syncNow } = await load('/src/lib/sync.ts')
await server.close()
const opened = getSettings().subject

const MIN = 60_000
const blank = { attempts: [], mocks: [], drafts: {}, favorites: [], hints: {}, deleted: {}, dismissed: {}, lit: {}, examEvents: {}, study: {}, quizzes: {}, sims: {}, rests: {} }
const span = (id, kind, subject, start, min, ref, extra = {}) => ({ id, kind, subject, start, end: start + min * MIN, sec: min * 60, updatedAt: 1, ...(ref ? { ref } : {}), ...extra })
const daySec = (db, ts) => (sessionsByDay(db).get(dayStart(ts)) ?? []).reduce((n, s) => n + s.sec, 0)

test('study time lands on the day it was spent; older records on the day handed in', () => {
  const day1 = new Date(2027, 0, 10, 20, 0).getTime()
  const day2 = new Date(2027, 0, 11, 9, 0).getTime()
  const db = {
    ...blank,
    attempts: [
      // from before the log: all of it on the day it was handed in
      { id: 'a1', questionId: '2026-kevat-1', mode: 'practice', startedAt: day1, submittedAt: day2, durationSec: 600 },
      // begun before the log (5 min), then 30 min one evening and 10 min the next morning
      { id: 'a2', questionId: 'fy-2026-kevat-2', mode: 'practice', startedAt: day1, submittedAt: day2 + 20 * MIN, durationSec: 2700, unloggedSec: 300 },
    ],
    mocks: [],
    drafts: { 'fy-harj-3-2-1': { updatedAt: day2, elapsedSec: 400, unloggedSec: 0 } },
    study: {
      s1: span('s1', 'q', 'fy', day1, 30, 'fy-2026-kevat-2'),
      s2: span('s2', 'q', 'fy', day2, 10, 'fy-2026-kevat-2'),
      s3: span('s3', 'q', 'fy', day2 + 30 * MIN, 7, 'fy-harj-3-2-1'),
    },
  }
  assert.equal(daySec(db, day1), 1800)
  assert.equal(daySec(db, day2), 600 + 600 + 300 + 420)
  const t = totals(sessionsByDay(db).get(dayStart(day2)))
  assert.deepEqual(t.by, { ma: 600, fy: 1320, bop: 0, calc: 0, other: 0 })
  assert.equal(t.q, 1920)
  // a draft from before the log: all its seconds, on the day it was last saved
  db.drafts['2026-kevat-5'] = { updatedAt: day1, elapsedSec: 90 }
  assert.equal(daySec(db, day1), 1890)
  // the basic exercises are their own group; everything else is the other one
  assert.deepEqual(Object.keys(groupDb(subjectDb(db, 'fy'), true).study), ['s3'])
  assert.deepEqual(Object.keys(groupDb(subjectDb(db, 'fy'), false).study), ['s1', 's2'])
  assert.deepEqual(subjectDb(db, 'ma').study, {})
})

test('a mock counts its log, plus what it had from before the log', () => {
  const start = new Date(2027, 1, 3, 9, 0).getTime()
  const mock = (unloggedSec) => ({ id: 'm1', examId: 'fy-2026-kevat', startedAt: start, endsAt: start + 6 * 3600e3, answers: {}, times: { 'fy-2026-kevat-1': 1500 }, ...(unloggedSec === undefined ? {} : { unloggedSec }) })
  const answer = { id: 'x', questionId: 'fy-2026-kevat-1', mode: 'mock', mockId: 'm1', startedAt: start, submittedAt: start + 3600e3, durationSec: 1500 }
  const db = { ...blank, attempts: [answer], mocks: [mock(undefined)] }
  assert.equal(daySec(db, start), 1500) // older mock: its question times, its answers not again
  db.mocks = [mock(300)]
  db.study = { g: span('g', 'mock', 'fy', start + 10 * MIN, 20, 'm1') }
  assert.equal(daySec(db, start), 300 + 1200)
  assert.equal(totals(sessionsByDay(db).get(dayStart(start))).mock, 1500)
})

test('time away over midnight is shared out; other subjects count towards the day and the flame', () => {
  const late = new Date(2027, 2, 27, 23, 30).getTime()
  const db = { ...blank, study: { w: span('w', 'away', 'other', late, 90, undefined, { note: 'S2' }) } }
  assert.equal(daySec(db, late), 1800)
  assert.equal(daySec(db, late + 60 * MIN), 3600)
  assert.deepEqual(Object.keys(flameDays(db)), ['2027-03-28'])
  assert.equal(3600, FLAME_GOAL)
  assert.deepEqual(Object.keys(otherDb(db).study), ['w'])
  assert.deepEqual(subjectDb(db, 'fy').study, {})
})

test('the log keeps a span per stretch: a new question, midnight and a pause end it', async () => {
  actions.replaceAll({})
  const t0 = new Date(2027, 0, 12, 23, 58).getTime()
  const q1 = { kind: 'q', ref: '2026-kevat-1', subject: 'ma' }
  const q2 = { kind: 'q', ref: '2026-kevat-2', subject: 'ma' }
  for (let i = 1; i <= 60; i++) studylog.logSecond(q1, t0 + i * 1000)
  assert.equal(studylog.openSpan().sec, 60)
  assert.deepEqual(getDb().study, {}) // not yet written: no record change every second
  for (let i = 61; i <= 180; i++) studylog.logSecond(q2, t0 + i * 1000)
  studylog.logSecond(q2, t0 + 300_000) // after a pause of two minutes
  studylog.cut()
  const spans = Object.values(getDb().study).sort((a, b) => a.start - b.start)
  assert.deepEqual(spans.map((g) => [g.ref, g.sec]), [['2026-kevat-1', 60], ['2026-kevat-2', 59], ['2026-kevat-2', 61], ['2026-kevat-2', 1]])
  assert.equal(spans[2].start, dayStart(t0, 1)) // the new day's span starts at midnight
  assert.equal(studylog.openSpan(), null)
  await new Promise(setImmediate)
  assert.equal([...saved.keys()].filter((k) => k.startsWith('yotrain.span.')).length, 0)
})

test('a span left open by a closed tab is saved at the next start', () => {
  actions.replaceAll({})
  const left = span('crashed', 'q', 'fy', Date.now() - 10 * MIN, 3, 'fy-2026-kevat-4')
  const live = span('live', 'q', 'ma', Date.now() - 30_000, 0.5, '2026-kevat-4')
  live.end = Date.now()
  saved.set('yotrain.span.crashed', JSON.stringify(left))
  saved.set('yotrain.span.live', JSON.stringify(live)) // another tab still counting
  studylog.startStudyLog()
  assert.deepEqual(Object.keys(getDb().study), ['crashed'])
  assert.ok(saved.has('yotrain.span.live'))
  saved.delete('yotrain.span.live')
})

test('back after a while: asked once, and the answer becomes time away', () => {
  actions.replaceAll({})
  updateSettings({ askAway: true, subject: 'fy' })
  const seen = (ago) => saved.set('yotrain.seen.v1', JSON.stringify({ at: Date.now() - ago, subject: 'fy' }))
  seen(20 * MIN)
  away.startAway()
  const asked = away.getAway()
  assert.equal(asked.subject, 'fy')
  assert.ok(Math.abs(Date.now() - asked.from - 20 * MIN) < 1000)
  assert.ok(saved.has('yotrain.away.v1')) // a reload does not lose the question
  away.answerAway({ start: asked.from + 5 * MIN, end: asked.from + 20 * MIN, subject: 'other', note: '  Yle  ' })
  assert.equal(away.getAway(), null)
  assert.ok(!saved.has('yotrain.away.v1'))
  const [g] = Object.values(getDb().study)
  assert.equal(g.kind, 'away')
  assert.equal(g.subject, 'other')
  assert.equal(g.note, 'Yle')
  assert.ok(Math.abs(g.sec - 15 * 60) <= 1)

  // leaving and coming back soon, after a night, or with the question turned off: nothing is asked
  for (const [ago, ask] of [[3 * MIN, true], [13 * 3600e3, true], [20 * MIN, false]]) {
    updateSettings({ askAway: ask })
    seen(ago)
    fire('document:visibilitychange')
    assert.equal(away.getAway(), null, `${ago} ${ask}`)
  }
  updateSettings({ askAway: true })
  // "not study": nothing written
  seen(30 * MIN)
  fire('document:visibilitychange')
  assert.ok(away.getAway())
  away.answerAway()
  assert.equal(Object.keys(getDb().study).length, 1)
  // hiding the page remembers when it was left
  seen(30 * MIN)
  show('hidden')
  assert.ok(Date.now() - JSON.parse(saved.get('yotrain.seen.v1')).at < 1000)
  show('visible')
})

test('a subject that the site no longer has: maths is shown instead, and its time away is not asked about', () => {
  assert.equal(opened, 'ma')
  for (const subject of ['gone', 'bop', 'calc']) {
    saved.delete('yotrain.away.v1')
    saved.set('yotrain.seen.v1', JSON.stringify({ at: Date.now() - 30 * MIN, subject }))
    show('visible')
    assert.equal(away.getAway()?.subject, subject === 'gone' ? undefined : subject)
    if (away.getAway()) away.answerAway() // dismiss this prompt before simulating the next return
  }
})

// ---- answer pages: the wall clock is the test's (startAway has run above, so its listeners are there)
const FY3 = { kind: 'q', ref: 'fy-2026-kevat-3', subject: 'fy' }
/** The second in which the page is touched counts in full, so every question may shift things by one. */
const near = (a, b, by = 1) => assert.ok(Math.abs(a - b) <= by, `${a}, not ${b}`)
/** An answer page that counts; `run(sec)` lets that time go by, `sec` is what its own clock shows. */
function answerPage(t, at, target = FY3, extra = {}) {
  t.mock.timers.enable({ apis: ['Date'], now: at.getTime() })
  actions.replaceAll({})
  updateSettings({ askAway: true, subject: 'fy' })
  for (const k of [...saved.keys()]) if (k !== 'yotrain.settings.v1') saved.delete(k)
  const page = { sec: 0 }
  const close = runClock({ ...target, count: (n) => (page.sec += n), ...extra })
  const second = beats.at(-1)
  const wait = (sec) => t.mock.timers.tick(sec * 1000)
  const run = (sec) => {
    for (let i = 0; i < sec; i++) {
      wait(1)
      second()
    }
  }
  const touch = (type = 'keydown', e) => fire(`window:${type}`, e)
  return Object.assign(page, { run, wait, touch, close })
}
const spans = () => Object.values(getDb().study).sort((a, b) => a.start - b.start)
const counted = () => JSON.parse(saved.get('yotrain.today.v1')).sec

test('five minutes without a touch: they are taken back and asked about; work on the question counts in full', (t) => {
  const at = new Date(2027, 0, 12, 16, 0)
  const page = answerPage(t, at)
  page.run(60)
  page.touch()
  page.run(299)
  assert.equal(page.sec, 359)
  assert.equal(away.getAway(), null)
  page.run(1)
  const q = away.getAway()
  near((q.from - at) / 1000, 60)
  assert.deepEqual({ ...q, from: 0 }, { from: 0, subject: 'fy', ref: FY3.ref, idle: true })
  near(page.sec, 60)
  near(daySec(getDb(), at), 60)
  near(counted(), 60)
  assert.ok(!saved.has('yotrain.away.v1')) // other tabs do not ask about this page
  page.run(15 * 60) // on paper: nothing counts until the answer
  near(page.sec, 60)
  near(daySec(getDb(), at), 60)
  away.answerAway({ start: q.from, end: Date.now(), subject: 'here' })
  assert.equal(away.getAway(), null)
  assert.equal(page.sec, 60 + 20 * 60)
  page.run(30)
  page.close()
  assert.equal(page.sec, 60 + 20 * 60 + 30) // no second lost or counted twice
  const [span, ...more] = spans()
  assert.deepEqual(more, []) // one stretch, not three
  assert.equal(span.start, at.getTime())
  assert.equal(span.end, Date.now())
  assert.equal(span.sec, page.sec)
})

test('a break counts nowhere; a video counts for the day, not for the question', (t) => {
  const at = new Date(2027, 0, 12, 16, 0)
  const page = answerPage(t, at)
  page.run(60)
  page.touch('pointerdown')
  page.run(300)
  page.wait(20 * 60)
  away.answerAway()
  near(page.sec, 60)
  near(daySec(getDb(), at), 60)
  page.run(60)
  near(page.sec, 120)
  page.touch('wheel')
  page.run(300)
  const { from } = away.getAway()
  page.wait(10 * 60)
  away.answerAway({ start: from, end: Date.now(), subject: 'ma', note: 'B 站' })
  near(page.sec, 120, 2)
  page.close()
  const [first, second, video] = spans()
  assert.deepEqual([first.kind, second.kind, video.kind], ['q', 'q', 'away'])
  assert.equal(first.sec + second.sec, page.sec)
  assert.deepEqual([video.start, video.end, video.subject, video.note], [from, Date.now(), 'ma', 'B 站'])
  near(video.sec, 15 * 60)
  assert.equal(second.end, video.start)
})

test('untouched over midnight: both days give their seconds back', (t) => {
  const at = new Date(2027, 0, 12, 23, 57)
  const page = answerPage(t, at)
  page.run(60)
  page.touch()
  page.run(300)
  near(daySec(getDb(), at), 60)
  assert.equal(daySec(getDb(), Date.now()), 0)
  assert.equal(counted(), 0)
  away.answerAway({ start: away.getAway().from, end: Date.now(), subject: 'here' })
  near(daySec(getDb(), at), 180)
  near(daySec(getDb(), Date.now()), 180)
  page.close()
})

test('untouched, then out of view: one question about all of it, from the last touch', (t) => {
  const at = new Date(2027, 0, 12, 16, 0)
  const page = answerPage(t, at)
  page.run(60)
  page.touch()
  page.run(400)
  assert.ok(away.getAway().idle)
  // the screen goes off, or the tab is closed: the browser sends both events
  fire('window:pagehide')
  show('hidden')
  fire('window:blur')
  assert.equal(away.getAway(), null)
  page.wait(40 * 60)
  show('visible')
  const q = away.getAway()
  near((q.from - at) / 1000, 60)
  assert.deepEqual({ ...q, from: 0 }, { from: 0, subject: 'fy', ref: FY3.ref })
  page.run(30) // the clock waits for the answer
  near(page.sec, 60)
  away.answerAway({ start: q.from, end: Date.now(), subject: 'here' })
  assert.equal(page.sec, 60 + 400 + 40 * 60 + 30)
  assert.equal(spans().length, 1)
  page.close()
})

test('nothing is asked on a break, with the question turned off, or after a night', (t) => {
  let paused = true
  const page = answerPage(t, new Date(2027, 0, 12, 20, 0), FY3, { paused: () => paused })
  page.run(400)
  show('hidden')
  page.wait(20 * 60)
  show('visible')
  assert.equal(away.getAway(), null)
  assert.equal(page.sec, 0)
  paused = false
  updateSettings({ askAway: false })
  page.run(400)
  assert.equal(away.getAway(), null)
  assert.equal(page.sec, 400) // as it was before there were questions
  updateSettings({ askAway: true })
  page.touch()
  page.run(10)
  page.wait(13 * 3600) // asleep with the page in view
  page.run(60)
  assert.equal(away.getAway(), null)
  assert.equal(page.sec, 410)
  page.touch()
  page.run(5)
  assert.equal(page.sec, 415)
  page.close()
})

test('a mock gets a break back on its countdown, but not work on it', (t) => {
  const page = answerPage(t, new Date(2027, 1, 3, 9, 0), { kind: 'mock', ref: 'm1', subject: 'fy' })
  const start = Date.now()
  actions.replaceAll({ mocks: [{ id: 'm1', examId: 'fy-2026-kevat', startedAt: start, endsAt: start + 6 * 3600e3, answers: {}, unloggedSec: 0 }] })
  const mock = () => getDb().mocks[0]
  assert.equal(away.undecided(), false)
  page.run(60)
  page.touch()
  page.run(300)
  assert.equal(away.undecided(), true) // it must not run out meanwhile
  page.wait(20 * 60)
  away.answerAway()
  assert.equal(away.undecided(), false)
  near(mock().restMs / 1000, 25 * 60)
  assert.equal(mock().endsAt - start, 6 * 3600e3 + mock().restMs)
  const rest = mock().restMs
  page.touch()
  page.run(300)
  away.answerAway({ start: away.getAway().from, end: Date.now(), subject: 'here' })
  assert.equal(mock().restMs, rest)
  // only a part of it was the mock: the rest was a break
  page.touch()
  page.run(300)
  page.wait(5 * 60)
  const { from } = away.getAway()
  away.answerAway({ start: from, end: from + 4 * MIN, subject: 'here' })
  near((mock().restMs - rest) / 1000, 6 * 60)
  // its own clock and its countdown agree: every second was either spent on it or given back
  assert.equal(page.sec * 1000 + mock().restMs, Date.now() - start)
  page.close()
})

test('a window beside another one: the pointer passing by is no touch, and other pages ask on coming back', (t) => {
  const at = new Date(2027, 0, 12, 16, 0)
  const page = answerPage(t, at)
  page.run(10)
  page.touch('pointermove', { screenX: 5, screenY: 5 })
  page.run(100)
  page.touch('pointermove', { screenX: 5, screenY: 5 }) // the page moved, not the pointer
  page.run(100)
  page.touch('blur')
  for (let i = 0; i < 5; i++) {
    page.touch('pointermove', { screenX: i, screenY: 9 })
    page.run(60)
  }
  const q = away.getAway()
  near((q.from - at) / 1000, 210) // from going to the other window
  away.answerAway()
  near(page.sec, 210)
  page.close()

  // a page without a clock (the overview): the 15 s beat does not take it for seen while the user is elsewhere
  page.touch('focus')
  page.touch('blur')
  const beat = beats[0]
  for (let i = 0; i < 60; i++) {
    page.wait(15)
    beat()
  }
  assert.equal(away.getAway(), null) // asked on coming back, not meanwhile
  page.touch('focus')
  const asked = away.getAway()
  assert.equal(asked.from, Date.now() - 15 * MIN)
  assert.ok(!asked.ref && !asked.idle)
  away.answerAway()
})

test('answered in another tab: nothing more is asked about that time here', (t) => {
  const page = answerPage(t, new Date(2027, 0, 12, 16, 0))
  page.run(10)
  show('hidden')
  page.wait(20 * 60)
  show('visible')
  assert.ok(away.getAway())
  page.wait(6 * 60) // this one stays in view while the user answers in the window beside it
  saved.delete('yotrain.away.v1')
  fire('window:storage', { key: 'yotrain.away.v1' })
  page.run(30)
  assert.equal(away.getAway(), null)
  assert.equal(page.sec, 40)
  page.close()
})

test('merging copies: newer span wins, deletions stay, broken spans are left out', () => {
  const a = span('a', 'away', 'ma', 1000, 10)
  const longer = { ...a, end: a.end + MIN, sec: a.sec + 60, updatedAt: 5 }
  const merged = mergeDb({ ...blank, study: { a } }, { study: { a: longer, bad: { ...a, id: 'bad', sec: 99999 }, odd: { ...a, id: 'odd', kind: 'nap' } } })
  assert.deepEqual(merged.study, { a: longer })
  assert.deepEqual(mergeDb(merged, { deleted: { 'study:a': 6 } }).study, {})
  assert.deepEqual(mergeDb(merged, { deleted: { 'study:a': 4 } }).study, { a: longer })
})

test('sync keeps the log in its own Gist file, safe from older clients', async () => {
  let gist
  globalThis.fetch = async (url, opts = {}) => {
    if (opts.method) {
      const { files, description } = JSON.parse(opts.body)
      if (opts.method === 'POST') gist = { id: 'mock', description, files: {} }
      Object.assign(gist.files, files)
    }
    return Response.json(url.includes('?') ? (gist ? [gist] : []) : gist)
  }
  actions.replaceAll({})
  updateSettings({ syncToken: 'fake-token', syncGistId: '', syncAuto: false })
  const g = span('v1', 'away', 'fy', Date.now() - 60 * MIN, 40, undefined, { note: 'video' })
  actions.saveStudy(g, true)
  await syncNow()
  assert.ok(!gist.files['yotrain-data.json'].content.includes('"study'))
  assert.deepEqual(JSON.parse(gist.files['yotrain-study.json'].content).db.study, { v1: g })

  gist.files['yotrain-data.json'] = { content: JSON.stringify({ db: { attempts: [], mocks: [] } }) } // an older client
  actions.replaceAll({}) // another device
  await syncNow()
  assert.deepEqual(getDb().study, { v1: g })
  actions.deleteStudy('v1')
  await syncNow()
  const side = JSON.parse(gist.files['yotrain-study.json'].content).db
  assert.deepEqual(side.study, {})
  assert.ok(side.deleted['study:v1'] >= g.updatedAt)
  actions.replaceAll({ study: { v1: g } }) // a stale copy does not bring it back
  await syncNow()
  assert.deepEqual(getDb().study, {})
  gist.files['yotrain-study.json'].content = JSON.stringify({ db: { study: {}, deleted: { 'attempt:x': 1 } } })
  await assert.rejects(syncNow(), /Invalid study log/)
})
