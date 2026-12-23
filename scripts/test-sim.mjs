// Run with Node 24: node --test scripts/test-sim.mjs
// Progress in the simulation lessons: going on where one left off, joining copies, starting again, sync, study time.
import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'

const saved = new Map()
Object.defineProperty(globalThis, 'localStorage', {
  value: { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, String(v)), removeItem: (k) => saved.delete(k) },
  configurable: true,
})
globalThis.window = { addEventListener() {}, setTimeout, clearTimeout }

const server = await createServer({
  configFile: false,
  logLevel: 'silent',
  server: { middlewareMode: true, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
})
const load = (path) => server.ssrLoadModule(path)
const { actions, getDb, updateSettings } = await load('/src/store.ts')
const { mergeDb, syncNow } = await load('/src/lib/sync.ts')
const { joinSim, mergeSims, readSims, simIdOf, simRef } = await load('/src/sim/progress.ts')
const { END, lessonAt, lessonById, lessonUrl } = await load('/src/sim/catalogue.ts')
const { linkFor, linksAfter } = await load('/src/sim/links.ts')
const { doneIn, fresh, placeOf, recordOf, revive } = await load('/src/sim/player/work.ts')
const { totals, sessionsOf } = await load('/src/lib/activity.ts').then((m) => ({ ...m, sessionsOf: m.sessions ?? m.sessionsOf }))
await server.close()

const blank = { attempts: [], mocks: [], drafts: {}, favorites: [], hints: {}, deleted: {}, dismissed: {}, lit: {}, examEvents: {}, study: {}, quizzes: {}, sims: {}, rests: {} }
const ID = 'fy5-kaarteessa'
const meta = lessonById(ID)
const work = (v) => ({ s: { v, runs: [] }, n: 0, tries: 0 })
const own = (at) => ({ how: 'own', at })
const shown = (at) => ({ how: 'shown', at })
const sim = (updatedAt, x = {}) => ({ id: ID, schemaVersion: 1, lessonVersion: meta.version, step: 'raja', work: { raja: work(62) }, steps: {}, updatedAt, ...x })
const of = (x, deleted = {}) => ({ ...blank, sims: { [ID]: x }, deleted })

// ------------------------------------------------------------------ joining copies
test('two copies: the newer experiments, and the steps done in either', () => {
  const a = sim(10, { steps: { suunta: own(3), kitka: shown(4), vauhti: own(8) }, work: { raja: work(40) } })
  const b = sim(20, { steps: { suunta: own(5), kitka: own(9), raja: shown(12) }, step: 'sade' })
  for (const x of [joinSim(a, b), joinSim(b, a)]) {
    assert.equal(x.step, 'sade')
    assert.equal(x.work.raja.s.v, 62)
    assert.deepEqual(x.steps, { suunta: own(3), kitka: own(9), vauhti: own(8), raja: shown(12) })
  }
  assert.deepEqual(mergeDb(of(a), of(b)).sims, mergeDb(of(b), of(a)).sims)
  // the same copy twice changes nothing
  assert.deepEqual(mergeDb(of(a), of(a)).sims[ID], a)
})

test('a lesson started again: older copies bring nothing back, not even one written to later elsewhere', () => {
  const old = sim(10, { steps: { suunta: own(3) } })
  assert.deepEqual(mergeSims({}, { [ID]: old }, { [`sim:${ID}`]: 10 }), {})
  const again = sim(30, { steps: { kiihtyvyys: own(25) }, step: 'kiihtyvyys', work: {} })
  const elsewhere = sim(40, { steps: { suunta: own(3), kitka: own(35) } })
  const x = mergeSims({ [ID]: again }, { [ID]: elsewhere }, { [`sim:${ID}`]: 20 })[ID]
  assert.deepEqual(Object.keys(x.steps).sort(), ['kiihtyvyys', 'kitka'])
  assert.equal(x.step, 'raja')
})

test('backups: without simulations nothing is lost, spoilt records are left out, spoilt parts too', () => {
  const { sims, ...before } = blank
  assert.deepEqual(Object.keys(mergeDb(of(sim(10)), before).sims), [ID])
  const good = sim(10, { steps: { suunta: own(3) } })
  const read = readSims({
    [ID]: { ...good, work: { raja: work(62), suunta: 'x', kitka: { s: [], n: 0, tries: 0 }, vauhti: { s: { x: 'y'.repeat(30000) }, n: 0, tries: 0 } }, steps: { suunta: own(3), kitka: { how: 'magic', at: 1 }, raja: { how: 'own' } } },
    other: { ...good, id: ID },
    constructor: { ...good, id: 'constructor' },
    'Bad Id': { ...good, id: 'Bad Id' },
    v2: { ...good, id: 'v2', schemaVersion: 2 },
    nothing: null,
  })
  assert.deepEqual(Object.keys(read), [ID])
  assert.deepEqual(Object.keys(read[ID].work), ['raja'])
  assert.deepEqual(Object.keys(read[ID].steps), ['suunta'])
  for (const x of [null, [], 'x', 5]) assert.deepEqual(readSims(x), {})
})

test('sync keeps the lessons in a Gist file of their own, with their deletions', async () => {
  let gist = null
  globalThis.fetch = async (url, init = {}) => {
    if (init.method === 'POST') gist = { id: 'g', html_url: '', ...JSON.parse(init.body) }
    else if (init.method === 'PATCH') Object.assign(gist.files, JSON.parse(init.body).files)
    else if (/\?per_page/.test(url)) return Response.json(gist ? [gist] : [])
    return Response.json(gist)
  }
  updateSettings({ syncToken: 'fake', syncGistId: '' })
  actions.replaceAll(of(sim(9, { steps: { suunta: own(3) } })))
  await syncNow()
  const file = (name) => JSON.parse(gist.files[name].content).db
  assert.deepEqual(Object.keys(file('yotrain-sim.json').sims), [ID])
  assert.equal('sims' in file('yotrain-data.json'), false)
  // another device with nothing yet goes on there
  actions.replaceAll(blank)
  await syncNow()
  assert.equal(getDb().sims[ID].step, 'raja')
  actions.deleteSims([ID])
  await syncNow()
  assert.deepEqual(file('yotrain-sim.json').sims, {})
  assert.ok(file('yotrain-sim.json').deleted[`sim:${ID}`])
  // the first device still has its old copy
  actions.replaceAll({ ...of(sim(9)), deleted: {} })
  await syncNow()
  assert.deepEqual(getDb().sims, {})
  updateSettings({ syncToken: '' })
})

// ------------------------------------------------------------------ the store
test('saving and clearing: later than what was there, answers and study time stay', () => {
  const answers = [{ id: 'a', questionId: 'fy-harj-5-2-4', examId: 'fy-harj-5-2', mode: 'practice', startedAt: 1, submittedAt: 2, durationSec: 1, answerHtml: '', answerText: 'x', maxPoints: 6 }]
  const study = { s: { id: 's', kind: 'q', subject: 'fy', ref: simRef(ID), start: 1000, end: 61000, sec: 60, updatedAt: 1 } }
  actions.replaceAll({ ...blank, attempts: answers, study })
  const { updatedAt: _, ...rest } = sim(0)
  actions.saveSim(rest)
  const first = getDb().sims[ID].updatedAt
  actions.saveSim({ ...rest, step: 'sade' })
  assert.ok(getDb().sims[ID].updatedAt > first)
  actions.deleteSims()
  assert.deepEqual(getDb().sims, {})
  assert.deepEqual(getDb().attempts, answers)
  assert.deepEqual(getDb().study, study)
  // starting again right after that is later than the deletion
  actions.saveSim(rest)
  assert.ok(getDb().sims[ID].updatedAt > getDb().deleted[`sim:${ID}`])
  assert.deepEqual(Object.keys(mergeDb(getDb(), blank).sims), [ID])
})

// ------------------------------------------------------------------ going on where one left off
const stop = {
  start: { v: 40, dir: null, name: '', runs: [], opts: {}, on: false },
  vary: (n) => ({ v: 40 + 10 * n }),
  limits: { v: [0, 140] },
  check: (s) => (s.runs.map((r) => r.v), { ok: s.v === 62, say: '' }),
}
test('an experiment comes back as it was; values that no longer fit start afresh', () => {
  const s = { v: 62, dir: 50, name: '87,3', runs: [{ v: 62 }], opts: { a: 'b' }, on: true }
  assert.deepEqual(revive(stop, { s, n: 0, tries: 2, hint: true }), { s, n: 0, tries: 2, hint: true })
  const odd = revive(stop, { s: { v: 999, dir: 'up', name: 5, runs: 'x', opts: [], on: 'yes', gone: 1 }, n: 1, tries: 0 })
  assert.deepEqual(odd.s, { ...stop.start, v: 50 })
  assert.equal(revive(stop, { s: { ...s, v: NaN }, n: 0, tries: 0 }).s.v, 40)
  // a list whose items make no sense any more: the whole experiment starts again
  assert.deepEqual(revive(stop, { s: { ...s, runs: [null] }, n: 0, tries: 4 }), fresh(stop))
  assert.deepEqual(revive(stop, undefined).s, stop.start)
  assert.notEqual(fresh(stop).s.runs, stop.start.runs)
})

test('where to go on: the last step, also under a new name; the beginning when it is gone', () => {
  assert.equal(placeOf(meta, {}, undefined), 'suunta')
  assert.equal(placeOf(meta, {}, sim(1)), 'raja')
  assert.equal(placeOf(meta, {}, sim(1, { step: END })), END)
  assert.equal(placeOf(meta, {}, sim(1, { step: 'huippu' })), 'suunta')
  assert.equal(placeOf(meta, { renamed: { huippu: 'raja' } }, sim(1, { step: 'huippu' })), 'raja')
})

test('a new version of a lesson: old experiments go, steps done stay', () => {
  const x = sim(1, { lessonVersion: 0, steps: { suunta: own(1), huippu: own(2), gone: own(3) } })
  const r = recordOf(meta, { renamed: { huippu: 'raja' } }, x)
  assert.equal(r.lessonVersion, meta.version)
  assert.deepEqual(r.work, {})
  assert.deepEqual(r.steps, { suunta: own(1), raja: own(2) })
  assert.deepEqual(recordOf(meta, {}, sim(1)).work, { raja: work(62) })
  const all = Object.fromEntries(meta.steps.map((s) => [s.id, own(1)]))
  assert.deepEqual(doneIn(meta, sim(1, { steps: all })), { n: 6, of: 6, all: true })
  assert.equal(doneIn(meta, sim(1, { steps: { ...all, sade: undefined } })).all, false)
})

// ------------------------------------------------------------------ addresses, links and study time
test('addresses and links', () => {
  assert.equal(lessonUrl(meta, 'raja'), '/sim/fy5/kaarteessa/raja')
  assert.equal(lessonAt('fy5', 'kaarteessa'), meta)
  assert.equal(lessonAt('fy4', 'kaarteessa'), undefined)
  assert.equal(linkFor('fy-harj-5-2-4').step, 'kitka')
  assert.equal(linkFor('fy-harj-5-2-5'), undefined)
  assert.deepEqual(linksAfter(ID, 'vauhti').map((x) => x.number), [7])
  assert.deepEqual(linksAfter(ID).map((x) => x.number), [4])
})

test('study time in a simulation is physics, but neither an answer nor a basic exercise', () => {
  assert.equal(simIdOf(simRef(ID)), ID)
  assert.equal(simIdOf('fy-harj-5-2-4'), undefined)
  const at = new Date(2026, 11, 22, 12).getTime()
  const seg = (id, ref, sec) => ({ id, kind: 'q', subject: 'fy', ref, start: at, end: at + sec * 1000, sec, updatedAt: at })
  const list = sessionsOf({ ...blank, study: { a: seg('a', simRef(ID), 300), b: seg('b', 'fy-harj-5-2-4', 120), c: seg('c', 'fy-2026-kevat-3', 60) } })
  const t = totals(list)
  assert.deepEqual([t.sec, t.by.fy, t.sim, t.q, t.away], [480, 480, 300, 180, 0])
  assert.equal(list.filter((s) => s.harj).length, 1)
})
