// Run with Node 24: node --test scripts/test-store.mjs
// The real store with an in-memory IndexedDB substitute: moving old records, and saving only what changed.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'

const idb = `
  const s = globalThis.__idb
  export async function get(k) { return structuredClone(s.map.get(k)) }
  export async function del(k) { s.map.delete(k) }
  export async function keys() {
    if (s.failRead) { s.failRead--; throw new Error('Connection to Indexed Database server lost') }
    return [...s.map.keys()]
  }
  export async function getMany(ks) { return ks.map((k) => structuredClone(s.map.get(k))) }
  export async function setMany(entries) {
    if (s.fail) { s.fail--; throw new Error('QuotaExceededError') }
    s.writes.push(entries.map(([k]) => k).sort())
    for (const [k, v] of entries) s.map.set(k, structuredClone(v))
  }
`
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'idb-keyval') return { url: 'data:text/javascript,' + encodeURIComponent(idb), shortCircuit: true }
    return next(specifier, context)
  },
})
const on = {}
globalThis.window = { addEventListener: (type, f) => (on[type] = f), clearTimeout, setTimeout }
Object.defineProperty(globalThis, 'localStorage', { value: { getItem() {}, setItem() {} }, configurable: true })
const store = (globalThis.__idb = { map: new Map(), writes: [], fail: 0 })

const attempt = (id, questionId, score, submittedAt) => ({
  id, questionId, examId: '2026-kevat', mode: 'practice', startedAt: submittedAt - 60_000, submittedAt,
  durationSec: 60, answerHtml: '', answerText: '', maxPoints: 12, manualScore: score,
})
const old = {
  attempts: [attempt('a1', '2026-kevat-1', 4, 1000), attempt('a2', '2026-kevat-1', 9, 2000), attempt('a3', '2026-kevat-2', 2, 3000)],
  mocks: [], drafts: {}, favorites: ['2026-kevat-3'], favoritesAt: 5, hints: {}, deleted: {}, dismissed: {}, lit: {}, examEvents: {}, study: {}, quizzes: {}, sims: {}, rests: {},
}
store.map.set('yotrain.db.v1', structuredClone(old))
const { actions, attemptsAt, getDb, initDb, questionStatus } = await import('../src/store.ts')
const key = (field) => 'yotrain.db.v2.' + field
const settle = () => new Promise(setImmediate)

test('old records move to one key per field, and nothing is written before they are loaded', async () => {
  actions.toggleFavorite('2026-kevat-9') // before loading: must not overwrite the stored records
  on.pagehide()
  await settle()
  assert.equal(store.writes.length, 0)
  await initDb()
  assert.deepEqual(getDb(), old)
  assert.equal(store.map.has('yotrain.db.v1'), false)
  assert.deepEqual(store.writes, [Object.keys(old).map(key).sort()])
  await initDb() // read back from the new keys
  assert.deepEqual(getDb(), old)
})

test('a change writes only the fields it touched; a hidden tab saves at once', async () => {
  store.writes.length = 0
  actions.toggleFavorite('2026-kevat-1')
  assert.deepEqual(store.writes, [[key('favorites'), key('favoritesAt')]])
  actions.saveDraft('2026-kevat-2', { html: '<p>x</p>', text: 'x', updatedAt: 1, elapsedSec: 3 })
  assert.equal(store.writes.length, 1) // typing waits a moment
  on.pagehide()
  assert.deepEqual(store.writes[1], [key('drafts')])
  on.pagehide()
  assert.equal(store.writes.length, 2) // nothing left to save
  await initDb()
  assert.equal(getDb().drafts['2026-kevat-2'].text, 'x')
  assert.deepEqual(getDb().favorites, ['2026-kevat-3', '2026-kevat-1'])
})

test('a field whose save failed is written again with the next change', async () => {
  const error = console.error
  console.error = () => {}
  try {
    store.fail = 1
    actions.addHint('2026-kevat-1', 'Derivoi ensin.')
    await settle()
    store.writes.length = 0
    actions.toggleFavorite('2026-kevat-1')
    assert.deepEqual(store.writes, [[key('favorites'), key('favoritesAt'), key('hints')]])
    await initDb()
    assert.equal(getDb().hints['2026-kevat-1'].list[0].text, 'Derivoi ensin.')
  } finally {
    console.error = error
  }
})

test('a failed read never overwrites the stored records', async () => {
  const error = console.error
  console.error = () => {}
  try {
    const before = structuredClone([...store.map])
    const { favorites } = getDb()
    store.failRead = 1
    await initDb()
    store.writes.length = 0
    actions.toggleFavorite('2026-kevat-5')
    on.pagehide()
    await settle()
    assert.equal(store.writes.length, 0)
    assert.deepEqual([...store.map], before)
    await initDb() // the next start reads them as they were
    assert.deepEqual(getDb().favorites, favorites)
    assert.ok(!favorites.includes('2026-kevat-5'))
  } finally {
    console.error = error
  }
})

test('on a first visit only what changes is written', async () => {
  const saved = new Map(store.map)
  store.map.clear()
  store.writes.length = 0
  try {
    const fresh = await import('../src/store.ts?first-visit') // a new copy of the module, as on a new device
    await fresh.initDb()
    on.pagehide()
    await settle()
    assert.equal(store.writes.length, 0)
    fresh.actions.toggleFavorite('2026-kevat-1')
    assert.deepEqual(store.writes, [[key('favorites'), key('favoritesAt')]])
  } finally {
    store.map = saved
  }
})

test('question status groups the attempts once per version of the list', () => {
  const db = getDb()
  assert.deepEqual(questionStatus(db, '2026-kevat-1', 12), { attempts: 2, best: 9, last: 9, max: 12, timeSec: 120 })
  assert.deepEqual(questionStatus(db, '2026-kevat-7', 12), { attempts: 0, best: undefined, last: undefined, max: 12, timeSec: 0 })
  assert.equal(attemptsAt(db, '2026-kevat-1'), attemptsAt(db, '2026-kevat-1'))
  actions.addAttempt(attempt('a4', '2026-kevat-1', 3, 4000))
  assert.deepEqual(questionStatus(getDb(), '2026-kevat-1', 12), { attempts: 3, best: 9, last: 3, max: 12, timeSec: 180 })
  assert.equal(questionStatus(db, '2026-kevat-1', 12).attempts, 2) // the old version is unchanged
})
