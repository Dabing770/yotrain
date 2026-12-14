import { attemptScore, type Db } from '../store'

/** Which mistakes to show: any lost point, below 75 %, below 50 %. */
export type WrongLevel = 'all' | 'lt75' | 'lt50'
export const WRONG_LEVELS: WrongLevel[] = ['all', 'lt75', 'lt50']
const LIMIT: Record<WrongLevel, number> = { all: 1, lt75: 0.75, lt50: 0.5 }

export type WrongItem = {
  questionId: string
  examId: string
  /** latest graded attempt */
  lastScore: number
  max: number
  lastRatio: number
  lastAt: number
  /** best graded score so far */
  best: number
  /** graded attempts of this question */
  tries: number
}

/**
 * The wrong-answer book, derived from the attempt history: a question is in it while its
 * most recent graded answer did not get full points. Redoing it with full points takes it
 * out; so does removing it by hand, until a later answer loses points again.
 * Ungraded answers are ignored (their score is unknown).
 */
export function wrongItems(dbv: Db, level: WrongLevel = 'all'): WrongItem[] {
  const byQ = new Map<string, WrongItem>()
  for (const a of dbv.attempts) {
    const s = attemptScore(a)
    if (s === undefined || !a.maxPoints) continue
    const cur = byQ.get(a.questionId)
    if (!cur) {
      byQ.set(a.questionId, {
        questionId: a.questionId,
        examId: a.examId,
        lastScore: s,
        max: a.maxPoints,
        lastRatio: s / a.maxPoints,
        lastAt: a.submittedAt,
        best: s,
        tries: 1,
      })
      continue
    }
    cur.tries++
    cur.best = Math.max(cur.best, s)
    if (a.submittedAt >= cur.lastAt) {
      cur.lastScore = s
      cur.max = a.maxPoints
      cur.lastRatio = s / a.maxPoints
      cur.lastAt = a.submittedAt
    }
  }
  const limit = LIMIT[level]
  return [...byQ.values()]
    .filter((w) => w.lastRatio < limit && !((dbv.dismissed?.[w.questionId]?.at ?? 0) >= w.lastAt))
    .sort((a, b) => a.lastRatio - b.lastRatio || b.lastAt - a.lastAt)
}

/** Is this question currently in the book (any lost point)? */
export function wrongItem(dbv: Db, qid: string): WrongItem | undefined {
  return wrongItems(dbv).find((w) => w.questionId === qid)
}

// ------------------------------------------------------------------ review queue
// "Start review" freezes the current list so that prev/next keep working while
// questions leave the book as they are answered correctly.
const QKEY = 'yotrain.reviewQueue'

export function setQueue(ids: string[]) {
  sessionStorage.setItem(QKEY, JSON.stringify(ids))
}
export function getQueue(): string[] {
  try {
    const v = JSON.parse(sessionStorage.getItem(QKEY) ?? '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

const LKEY = 'yotrain.wrongLevel'
export function getLevel(): WrongLevel {
  const v = localStorage.getItem(LKEY) as WrongLevel | null
  return v && WRONG_LEVELS.includes(v) ? v : 'all'
}
export function saveLevel(l: WrongLevel) {
  localStorage.setItem(LKEY, l)
}

/** "2025-kevat-8" -> practice URL in review mode */
export function reviewUrl(qid: string) {
  const i = qid.lastIndexOf('-')
  return `/practice/${qid.slice(0, i)}/${qid.slice(i + 1)}?review=1`
}
