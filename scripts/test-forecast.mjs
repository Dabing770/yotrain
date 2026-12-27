// Run with Node 24: node --test scripts/test-forecast.mjs
// The grade forecast: the model against YTL's own figures, what the records count for, and whether the chances
// come true for students made up here. (These students follow the assumptions of the model: whether real ones
// do is another question.)
import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { createServer } from 'vite'

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }
globalThis.window = { addEventListener() {}, setTimeout, clearTimeout }

const server = await createServer({
  configFile: false,
  logLevel: 'silent',
  server: { middlewareMode: true, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
})
const { difficulty, estimate, limitsOf, nationalShare, sit, toOfficial, trials } = await server.ssrLoadModule('/src/lib/examModel.ts')
const { forecast, ODDS_GRADES } = await server.ssrLoadModule('/src/lib/forecast.ts')
await server.close()

const json = (path) => JSON.parse(fs.readFileSync(new URL(path, import.meta.url), 'utf8'))
const index = json('../public/data/index.json')
const SUBJECTS = ['ma', 'fy']
const examOf = new Map(index.exams.map((e) => [e.id, e]))
const past = (s) => index.exams.filter((e) => e.subject === s && !e.practice)
const asked = (s) => index.questions.filter((q) => !examOf.get(q.examId).practice && examOf.get(q.examId).subject === s)
const inPart = (s, part, n = 12) => asked(s).filter((q) => q.part === part).slice(0, n)
const topics = (s) => [...new Set(asked(s).flatMap((q) => q.topics))].filter((t) => t !== 'fymix')
const sum = (xs) => xs.reduce((a, b) => a + b, 0)
/** chance of this grade or a better one */
const upTo = (odds, grade) => sum(odds.slice(0, ODDS_GRADES.indexOf(grade) + 1))

const NOW = new Date(2027, 0, 20).getTime()
const DAY = 86400000
const blank = { attempts: [], mocks: [], drafts: {}, favorites: [], hints: {}, deleted: {}, dismissed: {}, lit: {}, examEvents: {}, study: {}, quizzes: {}, sims: {}, rests: {} }
let id = 0
const answer = (q, share, extra = {}) => ({ id: `a${id++}`, questionId: q.id, examId: q.examId, mode: 'practice', submittedAt: NOW - DAY, durationSec: 60, maxPoints: q.points, manualScore: share * q.points, ...extra })
const of = (attempts, s = 'ma', more = {}) => {
  const { outlook, ...f } = forecast(index, { ...blank, attempts, ...more }, s, NOW)
  return { ...f, ...outlook }
}
const all = (qs, share, extra) => qs.map((q) => answer(q, share, extra))

// ------------------------------------------------------------------ the model and YTL's figures
test('somebody from the country gets the grades of the country', () => {
  for (const s of SUBJECTS) {
    const anybody = estimate([], topics(s))
    const odds = ODDS_GRADES.map(() => 0)
    for (const e of past(s)) sit(e, asked(s), e.marks, anybody).odds.forEach((p, i) => (odds[i] += p / past(s).length))
    odds.forEach((p, i) => assert.ok(Math.abs(p - index.national[s][i]) < 0.01, `${s} ${ODDS_GRADES[i]}: ${p} instead of ${index.national[s][i]}`))
  }
})

test('one difficulty per exam puts all six limits near the real ones', () => {
  const off = [...past('ma'), ...past('fy')].flatMap((e) => limitsOf(e.boundaries).map((x, i) => Math.abs(x - 0.5 - e.marks[i])))
  assert.equal(off.length, 32 * 6)
  assert.ok(sum(off) / off.length < 3, `${sum(off) / off.length} points off on average`)
  assert.ok(Math.max(...off) < 10)
})

test('the usual grades are the average of the spring exams', () => {
  const counts = json('grade-shares.json')
  for (const s of SUBJECTS) {
    const springs = past(s).filter((e) => e.season === 'kevat')
    const l = springs.map((e) => counts[e.id].L / sum(Object.values(counts[e.id])))
    assert.ok(Math.abs(sum(l) / l.length - index.national[s][0]) < 1e-3)
    assert.ok(Math.abs(sum(index.national[s]) - 1) < 1e-3)
  }
})

test('low limits mean a hard exam; within an exam the questions get harder', () => {
  const level = (e) => examOf.get(e).level
  // spring 2021 had L from 82 points, spring 2025 from 102
  assert.ok(level('2021-kevat') > level('2025-kevat') + 0.5)
  const at = (qid) => difficulty(index.questions.find((q) => q.id === qid), examOf.get(qid.replace(/-\d+$/, '')))
  assert.ok(at('2026-kevat-1') < at('2026-kevat-7') && at('2026-kevat-7') < at('2026-kevat-13'))
  assert.ok(at('fy-2026-kevat-1') < at('fy-2026-kevat-4') && at('fy-2026-kevat-4') < at('fy-2026-kevat-10'))
  assert.ok(at('fy-harj-4-3-1') < at('fy-harj-4-3-5') && at('fy-harj-4-3-5') < at('fy-harj-4-3-8'))
  // the harder, the fewer points for the country; guessing gives something in any case
  assert.ok(nationalShare(-1) > nationalShare(0) && nationalShare(0) > nationalShare(1))
  assert.ok(nationalShare(9, 0.25) >= 0.25)
  assert.ok(trials(20) > trials(12) && trials(12) > trials(3) && trials(2) === 1)
})

test('a total of the model is read on the scale of YTL', () => {
  const marks = [90, 70, 55, 40, 25, 15]
  const limits = [93, 71, 52, 38, 26, 17]
  marks.forEach((m, i) => assert.equal(toOfficial(m, marks, limits), limits[i]))
  assert.equal(toOfficial(0, marks, limits), 0)
  assert.equal(toOfficial(120, marks, limits), 120)
  assert.equal(toOfficial(130, marks, limits), 120)
  assert.equal(toOfficial(80, marks, limits), 82)
  assert.ok(toOfficial(-2, marks, limits) >= 0)
})

// ------------------------------------------------------------------ the records
test('no forecast without results; answers without a score do not count', () => {
  const none = of([])
  assert.equal(none.odds, undefined)
  assert.equal(none.missing, 5)
  assert.deepEqual(none.counts, { exam: 0, mock: 0, basics: 0, quiz: 0 })
  assert.equal(none.own, undefined)
  const ungraded = of(inPart('ma', 'A', 10).map((q) => ({ ...answer(q, 0), manualScore: undefined })))
  assert.equal(ungraded.missing, 5)
  assert.equal(of(all(inPart('ma', 'A', 4), 0.5)).missing, 1)
  assert.ok(of(all(inPart('ma', 'A', 5), 0.5)).odds)
  // basic exercises alone are not enough: how hard they are is a guess
  const basics = index.questions.filter((q) => q.examId.startsWith('fy-harj')).slice(0, 60)
  assert.equal(of(all(basics, 0.8), 'fy').missing, 3)
  assert.ok(of([...all(basics, 0.8), ...all(inPart('fy', '2', 3), 0.5)], 'fy').odds)
})

test('the chances add up, stay the same, and each subject has its own', () => {
  const attempts = [...all(inPart('ma', 'A'), 0.8), ...all(inPart('ma', 'B1'), 0.6), ...all(inPart('fy', '2'), 0.2)]
  const ma = of(attempts)
  const fy = of(attempts, 'fy')
  for (const f of [ma, fy]) {
    assert.equal(f.odds.length, 7)
    assert.ok(Math.abs(sum(f.odds) - 1) < 1e-9)
    assert.ok(f.odds.every((p) => p >= 0))
    assert.equal(f.best, ODDS_GRADES[f.odds.indexOf(Math.max(...f.odds))])
    assert.ok(f.range[0] < f.range[1] && f.range[0] >= 0 && f.range[1] <= 120)
  }
  assert.deepEqual(of(attempts), ma)
  assert.equal(ma.counts.exam, 24)
  assert.equal(fy.counts.exam, 12)
  assert.ok(upTo(ma.odds, 'E') > 0.3 && upTo(fy.odds, 'E') < 0.05)
  assert.ok(Math.abs(ma.own - 0.7) < 1e-9)
})

test('the same score is worth more in harder questions and in a harder exam', () => {
  const chance = (part, s) => upTo(of(all(inPart(s, part), 0.6), s).odds, 'E')
  assert.ok(chance('A', 'ma') + 0.15 < chance('B1', 'ma') && chance('B1', 'ma') + 0.15 < chance('B2', 'ma'))
  assert.ok(chance('1', 'fy') + 0.1 < chance('2', 'fy') && chance('2', 'fy') + 0.1 < chance('3', 'fy'))
  const whole = (e) => upTo(of(all(asked('ma').filter((q) => q.examId === e), 0.6, { mode: 'mock' })).odds, 'E')
  assert.ok(whole('2021-kevat') > whole('2025-kevat') + 0.2)
})

test('better answers never lower the chances', () => {
  let before = -1
  for (const share of [0, 0.2, 0.4, 0.6, 0.8, 1]) {
    const f = of([...all(inPart('ma', 'A', 8), share), ...all(inPart('ma', 'B1', 8), share), ...all(inPart('ma', 'B2', 8), share)])
    const now = upTo(f.odds, 'M') + upTo(f.odds, 'L')
    assert.ok(now >= before, `${share}`)
    assert.ok(f.odds.every(Number.isFinite))
    before = now
  }
  // nothing but zeros fails, nothing but full marks is an L
  assert.equal(of(all(asked('ma').slice(0, 60), 0)).best, 'I')
  assert.equal(of(all(asked('ma').slice(0, 60), 1)).best, 'L')
})

test('hints, old results and questions done again count for less', () => {
  const qs = [...inPart('ma', 'A', 8), ...inPart('ma', 'B1', 8)]
  const plain = upTo(of(all(qs, 0.8)).odds, 'E')
  assert.ok(upTo(of(all(qs, 0.8, { hintsUsed: 3 })).odds, 'E') < plain - 0.1)
  assert.ok(upTo(of(all(qs, 0.8, { mode: 'mock' })).odds, 'E') > plain, 'a mock has a time limit')
  // from long ago: closer to the average examinee
  const old = of(all(qs, 0.95, { submittedAt: NOW - 120 * DAY }))
  assert.ok(upTo(old.odds, 'E') < upTo(of(all(qs, 0.95)).odds, 'E'))
  assert.ok(of(all(qs, 0.95, { submittedAt: NOW - 365 * DAY })).missing > 0)
  // full marks after seeing the solution are not full marks in the exam, but better than nothing
  const first = all(qs, 0.3, { submittedAt: NOW - 10 * DAY })
  const redone = of([...first, ...all(qs, 1)])
  const only = upTo(of(first).odds, 'M')
  assert.ok(upTo(redone.odds, 'M') > only + 0.1)
  assert.ok(upTo(redone.odds, 'M') < upTo(of(all(qs, 1)).odds, 'M'))
  assert.equal(redone.counts.exam, qs.length)
  // more tries of one question do not add up
  const often = of([...first, ...all(qs, 1, { submittedAt: NOW - 5 * DAY }), ...all(qs, 1, { submittedAt: NOW - 3 * DAY }), ...all(qs, 1)])
  assert.deepEqual(often.odds, redone.odds)
})

test('multiple choice counts at exam level only, and only the first answer', () => {
  const base = all([...inPart('fy', '2', 8)], 0.5)
  const quiz = (key, right, extra = {}) => ({
    [key]: {
      id: key, createdAt: NOW, submittedAt: NOW - DAY, model: '', elapsedSec: 1, updatedAt: 1,
      items: Array.from({ length: 10 }, (_, i) => ({ id: `${extra.same ?? key}${i}`, topic: `fy${1 + (i % 8)}`, code: '', title: '', q: '', options: ['a', 'b', 'c', 'd'], answer: 0, why: '', ...extra.item })),
      picks: Array(10).fill(right ? 0 : 1),
      ...extra.set,
    },
  })
  const none = of(base, 'fy')
  const good = of(base, 'fy', { quizzes: { ...quiz('x', true), ...quiz('y', true) } })
  const bad = of(base, 'fy', { quizzes: { ...quiz('x', false), ...quiz('y', false) } })
  assert.equal(good.counts.quiz, 20)
  assert.ok(upTo(good.odds, 'E') > upTo(none.odds, 'E') && upTo(none.odds, 'E') > upTo(bad.odds, 'E'))
  for (const item of [{ easy: true }, { bad: true }, { topic: 'der' }]) assert.deepEqual(of(base, 'fy', { quizzes: quiz('x', true, { item }) }), none)
  assert.deepEqual(of(base, 'fy', { quizzes: quiz('x', true, { set: { submittedAt: undefined } }) }), none)
  const again = of(base, 'fy', { quizzes: { ...quiz('x', false, { set: { submittedAt: NOW - 3 * DAY } }), ...quiz('z', true, { same: 'x' }) } })
  assert.deepEqual(again.odds, of(base, 'fy', { quizzes: quiz('x', false, { set: { submittedAt: NOW - 3 * DAY } }) }).odds)
})

test('a weak topic pulls down less than being weak everywhere', () => {
  const by = (t) => asked('fy').filter((q) => q.topics.join() === t && q.part === '2').slice(0, 5)
  const strong = ['fy3', 'fy4', 'fy5', 'fy6', 'fy7', 'fy8']
  const run = (weak) => upTo(of(strong.flatMap((t) => all(by(t), weak.includes(t) ? 0.1 : 0.8)), 'fy').odds, 'E')
  assert.ok(run([]) > run(['fy7']) && run(['fy7']) > run(['fy7', 'fy8', 'fy6']) && run(['fy7', 'fy8', 'fy6']) > run(strong))
})

// ------------------------------------------------------------------ do the chances come true?
/** Students and exams made up here, apart from the simulation of the site. */
function world(seed) {
  let a = seed
  const uniform = () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const normal = () => Math.sqrt(-2 * Math.log(1 - uniform())) * Math.cos(2 * Math.PI * uniform())
  const chance = (gap, guess = 0) => guess + (1 - guess) / (1 + Math.exp(-0.9 * gap))
  const points = (p, max) => {
    const n = Math.round(max / 2.4)
    return (Array.from({ length: n }, uniform).filter((u) => u < p).length / n) * max
  }
  const student = () => {
    const own = {}
    const ability = normal()
    return (q) => ability + sum(q.topics.map((t) => (own[t] ??= 0.4 * normal()))) / q.topics.length + 0.7 * normal() - difficulty(q, examOf.get(q.examId))
  }
  return {
    uniform,
    student,
    /** answers at home, somewhat easier than in the exam */
    practise(gap, n) {
      const home = 0.2 + 0.35 * normal()
      const qs = [...asked('ma')].sort(() => uniform() - 0.5).slice(0, n)
      return qs.map((q) => answer(q, points(chance(gap(q) + home, q.guess), q.points) / q.points))
    },
    /** a whole exam: the questions that look best, without the hopeless ones; [question, points] */
    exam(gap, e) {
      const day = 0.2 * normal()
      return e.parts.flatMap((p) =>
        p.questions
          .map((x) => asked('ma').find((q) => q.examId === e.id && q.number === x))
          .map((q) => ({ q, g: gap(q) + day }))
          .map((x) => ({ ...x, looks: chance(x.g + 1.6 * normal(), x.q.guess) }))
          .sort((x, y) => y.looks - x.looks)
          .slice(0, p.answerCount)
          .filter((x) => x.looks >= 0.12)
          .map((x) => [x.q, points(chance(x.g, x.q.guess), 12)]),
      )
    },
  }
}
const gradeIn = (e, total) => {
  const i = e.marks.findIndex((m) => total >= m)
  return i < 0 ? ODDS_GRADES.indexOf('I') : i
}

test('what is given 30 % happens about 30 % of the time', () => {
  const w = world(7)
  const bins = Array.from({ length: 6 }, () => ({ n: 0, said: 0, came: 0 }))
  let score = 0
  let country = 0
  let n = 0
  for (let k = 0; k < 160; k++) {
    const gap = w.student()
    const f = of(w.practise(gap, 8 + Math.floor(w.uniform() * 30)))
    for (const e of past('ma').slice(0, 5)) {
      const real = gradeIn(e, sum(w.exam(gap, e).map(([, p]) => p)))
      f.odds.forEach((p, j) => {
        const bin = bins[Math.min(5, Math.floor(p * 10))]
        bin.n++
        bin.said += p
        bin.came += j === real
      })
      score += Math.log(Math.max(1e-3, f.odds[real]))
      country += Math.log(index.national.ma[real])
      n++
    }
  }
  for (const b of bins) if (b.n > 150) assert.ok(Math.abs(b.said - b.came) / b.n < 0.07, `said ${(b.said / b.n).toFixed(2)}, happened ${(b.came / b.n).toFixed(2)} (${b.n})`)
  assert.ok(score / n > country / n + 0.35, `${score / n} is no better than the grades of the country (${country / n})`)
})

test('choosing the best questions in a mock does not make the forecast too kind', () => {
  const w = world(21)
  const [e1, e2, ...rest] = past('ma')
  let off = 0
  let n = 0
  for (let k = 0; k < 160; k++) {
    const gap = w.student()
    const f = of([e1, e2].flatMap((e) => w.exam(gap, e).map(([q, p]) => answer(q, p / q.points, { mode: 'mock' }))))
    const said = sum(f.odds.map((p, i) => p * i))
    for (const e of rest.slice(0, 4)) {
      off += gradeIn(e, sum(w.exam(gap, e).map(([, p]) => p))) - said
      n++
    }
  }
  assert.ok(Math.abs(off / n) < 0.15, `${(off / n).toFixed(2)} grades off on average`)
})
