import { attemptScore, mockDuration, type Db, type Rest, type StudyKind, type StudySeg, type StudySubject } from '../store'
import { simIdOf } from '../sim/progress'
import { groupDb, isPractice, otherDb, subjectDb, subjectOf } from '../subjects'

/**
 * Study time comes from the study log (spans on the clock: answer pages, mocks, time away) and, for
 * what the log does not have (work before it existed, or from a device without it), from the records:
 * that part is booked on the day the answer was handed in.
 */

/** A piece of study time, counted on the day of `at`. */
export type Session = {
  at: number
  sec: number
  kind: StudyKind
  subject: StudySubject
  mock: boolean
  /** a basic physics exercise (its seconds are physics seconds too) */
  harj: boolean
  /** from the study log: when the span began and ended (that day's part of it) */
  start?: number
  end?: number
  /** question id ('q') or mock id ('mock') */
  ref?: string
  note?: string
  /** id of the span in the study log */
  seg?: string
  /** not from the log but from a record: a handed-in answer, an unfinished one, or a mock */
  old?: 'answer' | 'draft' | 'mock'
}
export type Bucket = {
  start: number
  end: number
  sec: number
  /** the same seconds, split by subject */
  by: Record<StudySubject, number>
  /** the basic physics exercises, already inside by.fy */
  harj: number
  mockSec: number
  /** time away from the site (videos, books), already inside `by` */
  away: number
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

const SUBJECT_OF_SPAN: Record<string, StudySubject> = { ma: 'ma', fy: 'fy', bop: 'bop', calc: 'calc', other: 'other' }

/** A span of the log, cut at midnight: each day gets the seconds of its part. */
function spanSessions(g: StudySeg): Session[] {
  const subject = SUBJECT_OF_SPAN[g.subject] ?? (g.ref ? subjectOf(g.ref) : 'other')
  const base = { kind: g.kind, subject, mock: g.kind === 'mock', harj: g.kind === 'q' && !!g.ref && isPractice(g.ref), ref: g.ref, note: g.note, seg: g.id }
  if (!(g.sec > 0)) return []
  if (g.end <= dayStart(g.start, 1)) return [{ ...base, at: g.start, sec: g.sec, start: g.start, end: g.end }]
  const out: Session[] = []
  let given = 0
  for (let from = g.start; from < g.end; ) {
    const to = Math.min(dayStart(from, 1), g.end)
    const sec = to === g.end ? g.sec - given : Math.round((g.sec * (to - from)) / (g.end - g.start))
    given += sec
    out.push({ ...base, at: from, sec, start: from, end: to })
    from = to
  }
  return out
}

/**
 * Every piece of study time: the spans of the study log, and what the records hold beyond it: per
 * practice answer (on the day it was handed in), per mock exam (on the day it started) and per unfinished
 * draft (the day it was last saved). A mock's answers are not counted again.
 */
export function sessions(db: Db): Session[] {
  const mockIds = new Set(db.mocks.map((m) => m.id))
  const out: Session[] = []
  for (const a of db.attempts) {
    if (a.mode === 'mock' && a.mockId && mockIds.has(a.mockId)) continue
    const mock = a.mode === 'mock'
    out.push({ at: a.submittedAt, sec: a.unloggedSec ?? a.durationSec ?? 0, kind: mock ? 'mock' : 'q', mock, subject: subjectOf(a.questionId), harj: isPractice(a.questionId), ref: a.questionId, old: 'answer' })
  }
  for (const m of db.mocks) {
    let sec = m.unloggedSec
    if (sec === undefined) {
      const active = Object.values(m.times ?? {}).reduce((s, x) => s + x, 0)
      sec = active || Math.min(MOCK_MAX, mockDuration(m))
    }
    out.push({ at: m.startedAt, sec, kind: 'mock', mock: true, subject: subjectOf(m.examId), harj: false, ref: m.id, old: 'mock' })
  }
  for (const [id, d] of Object.entries(db.drafts))
    out.push({ at: d.updatedAt, sec: d.unloggedSec ?? d.elapsedSec ?? 0, kind: 'q', mock: false, subject: subjectOf(id), harj: isPractice(id), ref: id, old: 'draft' })
  for (const g of Object.values(db.study ?? {})) out.push(...spanSessions(g))
  return out.filter((s) => s.sec > 0)
}

/** Study time by day (local midnight -> its pieces, in time order). */
export function sessionsByDay(db: Db): Map<number, Session[]> {
  const out = new Map<number, Session[]>()
  for (const s of sessions(db)) {
    const day = dayStart(s.at)
    const list = out.get(day)
    if (list) list.push(s)
    else out.set(day, [s])
  }
  for (const list of out.values()) list.sort((a, b) => (a.start ?? a.at) - (b.start ?? b.at))
  return out
}

export type DayTotals = { sec: number; by: Record<StudySubject, number>; q: number; sim: number; mock: number; away: number }
/** The seconds of some pieces, by subject and by what they were spent on. */
export function totals(list: Session[]): DayTotals {
  const t: DayTotals = { sec: 0, by: { ma: 0, fy: 0, bop: 0, calc: 0, other: 0 }, q: 0, sim: 0, mock: 0, away: 0 }
  for (const s of list) {
    t.sec += s.sec
    t.by[s.subject] += s.sec
    // a simulation is logged like an answer page, but nobody answers exercises in it
    t[simIdOf(s.ref) ? 'sim' : s.kind] += s.sec
  }
  return t
}

export const totalStudySec = (db: Db) => sessions(db).reduce((s, x) => s + x.sec, 0)

function fill(db: Db, starts: number[], end: number): Bucket[] {
  const out: (Bucket & { ratios: number[] })[] = starts.map((start, i) => ({
    start,
    end: starts[i + 1] ?? end,
    sec: 0,
    by: { ma: 0, fy: 0, bop: 0, calc: 0, other: 0 },
    harj: 0,
    mockSec: 0,
    away: 0,
    answers: 0,
    ratios: [],
  }))
  const find = (ts: number) => out.find((b) => ts >= b.start && ts < b.end)
  for (const s of sessions(db)) {
    const b = find(s.at)
    if (!b) continue
    b.sec += s.sec
    b.by[s.subject] += s.sec
    if (s.harj) b.harj += s.sec
    if (s.mock) b.mockSec += s.sec
    if (s.kind === 'away') b.away += s.sec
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

/** A day counts as studied from one minute. */
export const STUDIED = 60
/** The flame needs an hour a day, both subjects together. */
export const FLAME_GOAL = 3600

/**
 * Shade of a day, the way GitHub shades contributions: not by fixed limits but against your own
 * days. The studied days in view are ranked and cut into quarters, so 1 is the lightest quarter
 * and 4 the busiest; 0 is a day without study. Equal days always get the same shade.
 */
export function dayLevels(days: Bucket[]): (sec: number) => number {
  const ranked = days.map((d) => d.sec).filter((s) => s >= STUDIED).sort((a, b) => a - b)
  return (sec) => (sec < STUDIED ? 0 : Math.ceil((ranked.filter((s) => s <= sec).length / ranked.length) * 4))
}

/** "2026-12-17", in local time */
export function dayKey(ts: number) {
  const d = new Date(ts)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Days with an hour in the records: day key -> the last record of that day. */
export function flameDays(db: Db): Record<string, number> {
  const sec: Record<string, number> = {}
  const at: Record<string, number> = {}
  for (const s of sessions(db)) {
    const k = dayKey(s.at)
    sec[k] = (sec[k] ?? 0) + s.sec
    at[k] = Math.max(at[k] ?? 0, s.at)
  }
  return Object.fromEntries(Object.entries(at).filter(([k]) => sec[k] >= FLAME_GOAL))
}

export type WeekDay = { start: number; lit: boolean; /** a planned rest day */ rest: boolean; when: 'past' | 'today' | 'future' }
export type Streak = { n: number; /** today is lit already */ today: boolean; /** today is a rest day */ rest: boolean; best: number; /** Monday first */ week: WeekDay[] }

/** Seconds in the records of one day. */
export const recordedSec = (db: Db, day: string) => sessions(db).reduce((n, s) => (dayKey(s.at) === day ? n + s.sec : n), 0)

/** Monday = 0 */
export const weekdayOf = (day: string) => (new Date(day + 'T00:00:00Z').getUTCDay() + 6) % 7

/** Is that day a planned rest day? */
export const isRest = (rests: Db['rests'], day: string) =>
  Object.values(rests).some((r: Rest) => r.from <= day && (!r.to || day <= r.to) && (r.weekday === undefined || r.weekday === weekdayOf(day)))

/**
 * Runs of studied days (day keys). Rest days between them are stepped over: they neither end a run nor
 * make it longer. `n` is the run up to today; today not done yet does not break it.
 */
function runs(keys: string[], rests: Db['rests'], today: string) {
  const after = (k: string) => {
    const [y, m, d] = k.split('-').map(Number)
    return dayKey(new Date(y, m - 1, d + 1).getTime())
  }
  /** nothing but rest days between a and b */
  const joined = (a: string, b: string) => {
    let k = after(a)
    while (k < b && isRest(rests, k)) k = after(k)
    return k >= b
  }
  let best = 0
  let run = 0
  let last = ''
  let n = 0
  for (const k of [...keys].sort()) {
    run = last && joined(last, k) ? run + 1 : 1
    best = Math.max(best, run)
    last = k
    if (k <= today) n = k === today || joined(k, today) ? run : 0
  }
  return { n, best }
}

/** Days in a row up to today. Neither today not lit yet nor a rest day breaks the streak. */
export function streakOf(lit: Db['lit'], rests: Db['rests'], now: number): Streak {
  const counts = (k: string) => (lit[k]?.goal ?? 0) >= FLAME_GOAL
  const on = (ts: number) => counts(dayKey(ts))
  const start = dayStart(now)
  const today = on(start)
  const { n, best } = runs(Object.keys(lit).filter(counts), rests, dayKey(start))
  const week = Array.from({ length: 7 }, (_, i): WeekDay => {
    const day = dayStart(weekStart(now), i)
    return { start: day, lit: on(day), rest: isRest(rests, dayKey(day)), when: day < start ? 'past' : day === start ? 'today' : 'future' }
  })
  return { n, today, rest: isRest(rests, dayKey(start)), best, week }
}

/** The numbers for all subjects together, for each one, for the basic physics exercises and for other subjects. */
export function studySummaries(db: Db, now: number) {
  const fy = subjectDb(db, 'fy')
  return {
    all: { ...studySummary(db, now), streak: streakOf(db.lit, db.rests, now).n },
    ma: studySummary(subjectDb(db, 'ma'), now),
    fy: studySummary(fy, now),
    harj: studySummary(groupDb(fy, true), now),
    bop: studySummary(subjectDb(db, 'bop'), now),
    calc: studySummary(subjectDb(db, 'calc'), now),
    other: studySummary(otherDb(db), now),
  }
}

function studySummary(db: Db, now: number) {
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
  // same rule as the flame
  const full = [...perDay].filter(([, sec]) => sec >= FLAME_GOAL).map(([day]) => dayKey(day))
  const streak = runs(full, db.rests, dayKey(today)).n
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
