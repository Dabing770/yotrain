// Run with Node 24: node --test scripts/test-calendar-sync.mjs
// Use the real store and sync functions, with in-memory IndexedDB and Gist substitutes.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'

const storeUrl = new URL('../src/store.ts', import.meta.url).href
const progressUrl = new URL('../src/sim/progress.ts', import.meta.url).href
const idb = `
  const saved = new Map()
  export async function get(k) { return structuredClone(saved.get(k)) }
  export async function del(k) { saved.delete(k) }
  export async function keys() { return [...saved.keys()] }
  export async function getMany(ks) { return ks.map((k) => structuredClone(saved.get(k))) }
  export async function setMany(entries) { for (const [k, v] of entries) saved.set(k, structuredClone(v)) }
`
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === '../store') return { url: storeUrl, shortCircuit: true }
    if (specifier === '../sim/progress') return { url: progressUrl, shortCircuit: true }
    if (specifier === 'idb-keyval') return { url: 'data:text/javascript,' + encodeURIComponent(idb), shortCircuit: true }
    return next(specifier, context)
  },
})
globalThis.window = { addEventListener() {}, clearTimeout, setTimeout }
Object.defineProperty(globalThis, 'localStorage', { value: { getItem() {}, setItem() {} }, configurable: true })
const { actions, initDb, getDb, updateSettings, validExamDate } = await import(storeUrl)
const { mergeDb, syncNow, startAutoSync } = await import('../src/lib/sync.ts')
const first = { name: 'S2', date: '2027-03-15' }
const old = { attempts: [], mocks: [], favorites: ['old-id'], favoritesAt: 1 }
const main = 'yotrain-data.json'
const side = 'yotrain-calendar.json'

test('calendar persists, supports multiple exams per day and rejects invalid input', async () => {
  await initDb() // nothing is saved before the stored records are loaded
  actions.replaceAll(old)
  for (const date of ['2027-02-29', '2027-04-31', '2027-13-01', '2027-1-01', '0999-01-01', '10000-01-01']) {
    assert.equal(validExamDate(date), false)
    assert.equal(actions.saveExamEvent({ ...first, date }), undefined)
  }
  assert.ok(validExamDate('2028-02-29'))
  assert.ok(validExamDate('1000-01-01'))
  assert.ok(validExamDate('9999-12-31'))
  assert.equal(actions.saveExamEvent({ ...first, name: '   ' }), undefined)
  assert.equal(actions.saveExamEvent({ ...first, name: 'a'.repeat(81) }), undefined)
  const a = actions.saveExamEvent(first)
  const b = actions.saveExamEvent({ ...first, name: ' Fysiikka ' })
  await initDb()
  assert.equal(b.name, 'Fysiikka')
  assert.deepEqual(getDb().examEvents, { [a.id]: a, [b.id]: b })
})

test('JSON import merges old and new backups without resurrecting deleted exams', () => {
  actions.replaceAll(old)
  const a = actions.saveExamEvent(first)
  const backup = JSON.parse(JSON.stringify(getDb()))
  actions.replaceAll({})
  actions.replaceAll(mergeDb(getDb(), backup))
  assert.deepEqual(getDb().examEvents[a.id], a)
  const edit = actions.saveExamEvent({ ...a, date: '2027-03-20' })
  assert.deepEqual(mergeDb(getDb(), old).examEvents[a.id], edit)
  assert.deepEqual(mergeDb(getDb(), backup).examEvents[a.id], edit)
  assert.deepEqual(mergeDb(backup, getDb()).examEvents[a.id], edit)
  actions.deleteExamEvent(a.id)
  assert.deepEqual(mergeDb(getDb(), backup).examEvents, {})
  assert.equal(actions.saveExamEvent(edit), undefined)
  assert.throws(() => mergeDb(getDb(), { examEvents: { [a.id]: { ...a, date: '2027-02-30' } } }))
  assert.throws(() => mergeDb(getDb(), { examEvents: { constructor: { ...a, id: 'constructor' } } }))
})

test('two devices sync alongside a legacy client without sharing credentials or reviving deletions', async () => {
  let gist
  const writes = []
  globalThis.fetch = async (url, opts) => {
    assert.ok(url.startsWith('https://api.github.com/gists'))
    if (opts.method) {
      assert.doesNotMatch(opts.body, /fake-token|fake-key/)
      const { files, description, public: listed } = JSON.parse(opts.body)
      if (opts.method === 'POST') {
        assert.equal(listed, false)
        gist = { id: 'mock', description, files: {} }
      } else assert.equal(opts.method, 'PATCH')
      Object.assign(gist.files, files)
      writes.push(Object.keys(files))
    }
    return Response.json(url.includes('?') ? (gist ? [gist] : []) : gist)
  }
  actions.replaceAll(old)
  await syncNow() // no token
  assert.equal(gist, undefined)
  updateSettings({ syncToken: 'fake-token', apiKey: 'fake-key' })
  await syncNow()
  assert.deepEqual(writes[0], [main])
  const a = actions.saveExamEvent(first)
  await syncNow()
  assert.deepEqual(writes[1], [side])
  assert.ok(!gist.files[main].content.includes('examEvents'))

  const deviceA = getDb()
  actions.replaceAll({})
  updateSettings({ syncGistId: '' })
  await syncNow()
  assert.deepEqual(getDb().examEvents[a.id], a)
  assert.equal(writes.length, 2)
  const edited = actions.saveExamEvent({ ...a, name: 'Kemia' })
  await syncNow()
  gist.files[main] = { content: JSON.stringify({ db: old }) } // older client edits the main file

  actions.replaceAll(deviceA)
  await syncNow()
  assert.deepEqual(getDb().examEvents[a.id], edited)
  const b = actions.saveExamEvent({ ...first, name: 'Physics' })
  actions.deleteExamEvent(a.id)
  await syncNow()
  const { db: dates } = JSON.parse(gist.files[side].content)
  assert.ok(dates.deleted['examEvent:' + a.id] >= edited.updatedAt)
  assert.deepEqual(dates.examEvents, { [b.id]: b })
  assert.ok(!gist.files[main].content.includes('examEvent:'))
  const stale = getDb()
  await actions.clearAll()
  await syncNow()
  actions.replaceAll(stale)
  await syncNow()
  assert.deepEqual(getDb().examEvents, {})
  const before = writes.length
  gist.files[side].content = '{'
  await assert.rejects(syncNow())
  assert.equal(writes.length, before)
})

test('calendar edits made during an upload are picked up by automatic sync', async () => {
  const upload = Promise.withResolvers()
  const posted = Promise.withResolvers()
  let gist
  let afterDelay
  window.setTimeout = (fn) => { afterDelay = fn }
  globalThis.document = { addEventListener() {} }
  globalThis.fetch = async (url, opts) => {
    if (url.includes('?')) return Response.json([])
    if (opts.method === 'POST') {
      gist = { id: 'mock', files: JSON.parse(opts.body).files }
      posted.resolve()
      await upload.promise
    } else if (opts.method === 'PATCH') Object.assign(gist.files, JSON.parse(opts.body).files)
    return Response.json(gist)
  }
  actions.replaceAll({})
  updateSettings({ syncAuto: true, syncToken: 'fake-token', syncGistId: '' })
  startAutoSync()
  await posted.promise
  const a = actions.saveExamEvent(first)
  const pending = afterDelay()
  upload.resolve()
  await pending
  await new Promise(setImmediate) // drain mock fetch callbacks without triggering a manual sync
  assert.deepEqual(JSON.parse(gist.files[side].content).db.examEvents[a.id], a)
})

test('rest days sync in their own file, and ending one keeps the days behind', async () => {
  const file = 'yotrain-rest.json'
  let gist
  globalThis.fetch = async (url, opts) => {
    if (opts.method) gist = { id: 'mock', description: '', files: { ...gist?.files, ...JSON.parse(opts.body).files } }
    return Response.json(url.includes('?') ? (gist ? [gist] : []) : gist)
  }
  actions.replaceAll({})
  updateSettings({ syncAuto: false, syncToken: 'fake-token', syncGistId: '' })
  actions.addRest({ from: '2026-12-06', weekday: 6 })
  actions.addRest({ from: '2026-12-24', to: '2026-12-26' })
  const [weekly, dates] = Object.values(getDb().rests)
  await syncNow()
  assert.ok(!gist.files[main].content.includes('rests'))
  const backup = getDb()
  actions.replaceAll({})
  await syncNow()
  assert.deepEqual(getDb().rests, backup.rests)
  actions.endRest(weekly.id, '2026-12-23')
  actions.endRest(dates.id, '2026-12-23')
  await syncNow()
  const merged = mergeDb(backup, getDb())
  assert.deepEqual(Object.keys(merged.rests), [weekly.id])
  assert.equal(merged.rests[weekly.id].to, '2026-12-22')
  const { db } = JSON.parse(gist.files[file].content)
  assert.ok(db.deleted['rest:' + dates.id])
  assert.deepEqual(mergeDb(merged, { rests: { x: { id: 'x', from: '2026-02-30', updatedAt: 1 } } }).rests, merged.rests)
})
