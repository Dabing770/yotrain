// Run with Node 24: node --test scripts/test-study.mjs
// The study log: time on the day it was studied, time away, and how it syncs.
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
const fire = (key) => (on[key] ?? []).forEach((f) => f())
globalThis.window = { addEventListener: listen('window:'), setTimeout, clearTimeout, setInterval: () => 0 }
globalThis.document = { visibilityState: 'visible', addEventListener: listen('document:') }

// The application's own modules, as the site loads them (IndexedDB is never reached: nothing is loaded, so nothing is saved).
const server = await createServer({
  configFile: false,
  logLevel: 'silent',
  server: { middlewareMode: true, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
})
const load = (path) => server.ssrLoadModule(path)
const { actions, getDb, updateSettings } = await load('/src/store.ts')
const { dayStart, flameDays, sessionsByDay, totals, FLAME_GOAL } = await load('/src/lib/activity.ts')
const { subjectDb, groupDb, otherDb } = await load('/src/subjects.ts')
const studylog = await load('/src/lib/studylog.ts')
const away = await load('/src/lib/away.ts')
const { mergeDb, syncNow } = await load('/src/lib/sync.ts')
await server.close()

const MIN = 60_000
const blank = { attempts: [], mocks: [], drafts: {}, favorites: [], hints: {}, deleted: {}, dismissed: {}, lit: {}, examEvents: {}, study: {}, quizzes: {} }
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
  assert.deepEqual(t.by, { ma: 600, fy: 1320, other: 0 })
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
  assert.ok(Math.abs(asked.to - asked.from - 20 * MIN) < 1000)
  assert.ok(saved.has('yotrain.away.v1')) // a reload does not lose the question
  away.answerAway({ start: asked.from + 5 * MIN, end: asked.to, subject: 'other', note: '  Yle  ' })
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
  document.visibilityState = 'hidden'
  seen(30 * MIN)
  fire('document:visibilitychange')
  assert.ok(Date.now() - JSON.parse(saved.get('yotrain.seen.v1')).at < 1000)
  document.visibilityState = 'visible'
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
