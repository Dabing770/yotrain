// node --test scripts/test-flame.mjs
import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'
import { flameFor } from '../src/lib/flame.ts'

// Use the application's date helpers, subject handling and dictionaries.
globalThis.window = { addEventListener() {} }
const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
})
const { dayStart, dayKey, flameDays, streakOf, FLAME_GOAL } = await server.ssrLoadModule('/src/lib/activity.ts')
const { DICTS } = await server.ssrLoadModule('/src/i18n.ts')
await server.close()

test('active streak changes every day, with exact milestones and translations', () => {
  const stops = [1, 3, 5, 6, 7, 10, 14, 20, 30, 40, 50, 60, 70, 80, 90]
  for (let n = 1; n <= 365; n++) {
    const { hint, style, milestone } = flameFor(n, true)
    if (n <= 90) assert.equal(milestone, stops.includes(n))
    for (const dict of Object.values(DICTS)) assert.ok(dict[hint], hint)
    assert.equal(style['--t'], Math.min(n, 7))
    assert.equal(style['--on'], 1)
    for (const part of ['--flame-rim', '--flame-mid', '--flame-core', '--lit']) {
      if (n > 1) assert.notEqual(style[part], flameFor(n - 1, true).style[part], `day ${n} ${part}`)
      if (milestone) assert.match(style[part], /^#[0-9A-F]{6}$/)
      else assert.match(style[part], /^color-mix\(in oklab, #[0-9A-F]{6}, #[0-9A-F]{6} [\d.]+%\)$/)
    }
    if (n >= 100) assert.deepEqual(flameFor(n, true), flameFor(n - 70, true))
  }
  const rim = (n) => flameFor(n, true).style['--flame-rim']
  assert.equal(rim(7), '#1F6BFF')
  assert.equal(rim(17), 'color-mix(in oklab, #8D45F5, #FF4F9A 50%)')
  assert.equal(rim(20), '#FF4F9A')
  assert.equal(rim(95), 'color-mix(in oklab, #F33578, #FF574A 50%)')
})

test('maths and physics together light one flame at exactly 60 minutes', () => {
  const ts = new Date(2028, 1, 29, 12).getTime()
  const records = {
    attempts: [{ questionId: 'maths', submittedAt: ts, durationSec: 1800 }],
    drafts: { 'fy-1': { updatedAt: ts, elapsedSec: 1799 } },
    mocks: [],
  }
  assert.deepEqual(flameDays(records), {})
  records.drafts['fy-1'].elapsedSec++
  assert.deepEqual(flameDays(records), { '2028-02-29': ts })
})

test('day 19 to 20, a pending day, and a missed day at calendar boundaries', () => {
  process.env.TZ = 'Europe/Helsinki'
  for (const today of [new Date(2027, 0, 1), new Date(2027, 2, 28), new Date(2027, 9, 31), new Date(2028, 1, 29)]) {
    const lit = {}
    for (let d = -19; d < 0; d++) lit[dayKey(dayStart(today, d))] = { goal: FLAME_GOAL }
    const colour = (offset) => {
      const { n, today: on } = streakOf(lit, {}, dayStart(today, offset))
      return flameFor(n, on)
    }
    assert.deepEqual(colour(0), flameFor(19, false))
    lit[dayKey(today)] = { goal: FLAME_GOAL }
    assert.equal(colour(0).hint, 'streak20')
    assert.equal(colour(1).style['--flame-rim'], '#FF4F9A')
    assert.equal(colour(1).style['--on'], 0.4)
    assert.equal(colour(2).style['--on'], 0)
    assert.equal(colour(2).hint, 'streakStart')
  }
})

test('rest days neither break the streak nor add to it', () => {
  const lit = (...days) => Object.fromEntries(days.map((d) => [d, { goal: FLAME_GOAL }]))
  const at = (day) => new Date(day + 'T12:00:00').getTime()
  const sundays = { a: { id: 'a', from: '2026-12-01', weekday: 6, updatedAt: 1 } }
  const days = lit('2026-12-18', '2026-12-19', '2026-12-21') // Friday, Saturday, Monday
  assert.equal(streakOf(days, {}, at('2026-12-21')).n, 1)
  const s = streakOf(days, sundays, at('2026-12-21'))
  assert.deepEqual([s.n, s.best, s.rest, s.today], [3, 3, false, true])
  // on the rest day itself, and the day after it before studying
  const sunday = streakOf(lit('2026-12-18', '2026-12-19'), sundays, at('2026-12-20'))
  assert.deepEqual([sunday.n, sunday.rest, sunday.week[6].rest], [2, true, true])
  assert.equal(flameFor(sunday.n, false, true).hint, 'streakRest')
  assert.equal(streakOf(lit('2026-12-18', '2026-12-19'), sundays, at('2026-12-21')).n, 2)
  assert.equal(streakOf(lit('2026-12-18', '2026-12-19'), sundays, at('2026-12-22')).n, 0)
  // studying on a rest day counts
  assert.equal(streakOf({ ...days, ...lit('2026-12-20') }, sundays, at('2026-12-21')).n, 4)
  // a holiday over the new year, and one day too short
  const holiday = (to) => ({ b: { id: 'b', from: '2026-12-22', to, updatedAt: 1 } })
  const around = lit('2026-12-21', '2027-01-04')
  assert.equal(streakOf(around, holiday('2027-01-03'), at('2027-01-04')).n, 2)
  assert.equal(streakOf(around, holiday('2027-01-02'), at('2027-01-04')).n, 1)
  // rest without any study is no streak
  assert.equal(streakOf({}, sundays, at('2026-12-20')).n, 0)
})
