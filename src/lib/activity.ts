import { attemptScore, type Db } from '../store'

/** Study time, derived from the records (so it also covers everything done before this existed). */

type Session = { at: number; sec: number; mock: boolean }
export type Bucket = {
  start: number
  end: number
  sec: number
  mockSec: number
  answers: number
  /** average score ratio of the graded answers handed in, if any */
  avg?: number
}
export type Range = '7d' | '30d' | '12w'
export const RANGES: Range[] = ['7d', '30d', '12w']

const MOCK_MAX = 6 * 3600

/** Local midnight `days` away from the day of `ts` (calendar arithmetic, so DST-safe). */
export function dayStart(ts: number, days = 0) {
  const d = new Date(ts)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days).getTime()
}
/** Monday of the week of `ts`. */
export function weekStart(ts: number, weeks = 0) {
  return dayStart(ts, -((new Date(ts).getDay() + 6) % 7) + weeks * 7)
}

/**
 * One entry per practice answer (on the day it was handed in), per mock exam (active time on its
 * questions, on the day it started) and per unfinished draft (the day it was last edited).
 * A mock's answers are not counted again.
 */
export function sessions(db: Db): Session[] {
  const mockIds = new Set(db.mocks.map((m) => m.id))
  const out: Session[] = []
  for (const a of db.attempts) {
    if (a.mode === 'mock' && a.mockId && mockIds.has(a.mockId)) continue
    out.push({ at: a.submittedAt, sec: a.durationSec || 0, mock: a.mode === 'mock' })
  }
  for (const m of db.mocks) {
    const active = Object.values(m.times ?? {}).reduce((s, x) => s + x, 0)
    const wall = m.submittedAt ? Math.min(MOCK_MAX, (m.submittedAt - m.startedAt) / 1000) : 0
    out.push({ at: m.startedAt, sec: active || wall, mock: true })
  }
  for (const d of Object.values(db.drafts)) out.push({ at: d.updatedAt, sec: d.elapsedSec || 0, mock: false })
  return out.filter((s) => s.sec > 0)
}

export const totalStudySec = (db: Db) => sessions(db).reduce((s, x) => s + x.sec, 0)

function fill(db: Db, starts: number[], end: number): Bucket[] {
  const out: (Bucket & { ratios: number[] })[] = starts.map((start, i) => ({
    start,
    end: starts[i + 1] ?? end,
    sec: 0,
    mockSec: 0,
    answers: 0,
    ratios: [],
  }))
  const find = (ts: number) => out.find((b) => ts >= b.start && ts < b.end)
  for (const s of sessions(db)) {
    const b = find(s.at)
    if (!b) continue
    b.sec += s.sec
    if (s.mock) b.mockSec += s.sec
  }
  for (const a of db.attempts) {
    const b = find(a.submittedAt)
    if (!b) continue
    b.answers++
    const score = attemptScore(a)
    if (score !== undefined) b.ratios.push(score / a.maxPoints)
  }
  return out.map(({ ratios, ...b }) => ({ ...b, avg: ratios.length ? ratios.reduce((x, y) => x + y, 0) / ratios.length : undefined }))
}

/** The last n days, oldest first, today last. */
export function dailyBuckets(db: Db, n: number, now: number) {
  return fill(db, Array.from({ length: n }, (_, i) => dayStart(now, i - n + 1)), dayStart(now, 1))
}

export function buckets(db: Db, range: Range, now: number) {
  if (range === '12w') return fill(db, Array.from({ length: 12 }, (_, i) => weekStart(now, i - 11)), weekStart(now, 1))
  return dailyBuckets(db, range === '7d' ? 7 : 30, now)
}

/** Whole weeks (Monday first) for the calendar; days after today are left out. */
export function calendarDays(db: Db, weeks: number, now: number) {
  const first = weekStart(now, 1 - weeks)
  const n = Math.round((dayStart(now) - first) / 86400000) + 1
  return dailyBuckets(db, n, now)
}

export function studySummary(db: Db, now: number) {
  const today = dayStart(now)
  const week = weekStart(now)
  const lastWeek = weekStart(now, -1)
  const month = dayStart(now, -29)
  const perDay = new Map<number, number>()
  let todaySec = 0
  let weekSec = 0
  let lastWeekSec = 0
  let monthSec = 0
  for (const s of sessions(db)) {
    const day = dayStart(s.at)
    perDay.set(day, (perDay.get(day) ?? 0) + s.sec)
    if (day === today) todaySec += s.sec
    if (s.at >= week) weekSec += s.sec
    else if (s.at >= lastWeek) lastWeekSec += s.sec
    if (s.at >= month) monthSec += s.sec
  }
  // a day counts from one minute; today not studied yet does not break the streak
  const on = (day: number) => (perDay.get(day) ?? 0) >= 60
  let streak = 0
  for (let i = on(today) ? 0 : -1; on(dayStart(now, i)); i--) streak++
  return { todaySec, weekSec, lastWeekSec, avgSec: monthSec / 30, streak }
}

export type TrendPoint = { id: string; questionId: string; at: number; score: number; max: number; ratio: number; avg: number }

/** Graded answers in time order with the mean of the last five. */
export function scoreTrend(db: Db, limit = 30): TrendPoint[] {
  const list = db.attempts
    .flatMap((a) => {
      const score = attemptScore(a)
      return score === undefined ? [] : [{ id: a.id, questionId: a.questionId, at: a.submittedAt, score, max: a.maxPoints, ratio: score / a.maxPoints }]
    })
    .sort((a, b) => a.at - b.at)
  return list
    .map((p, i) => {
      const win = list.slice(Math.max(0, i - 4), i + 1)
      return { ...p, avg: win.reduce((s, x) => s + x.ratio, 0) / win.length }
    })
    .slice(-limit)
}
