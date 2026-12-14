import { attemptScore, type Db } from '../store'

/** Days until the next review after a wrong answer (stage 0), then after each good retry. */
export const INTERVALS = [1, 3, 7]
const DAY = 86400000
const startOfDay = (t: number) => {
  const d = new Date(t)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

export type ReviewItem = {
  questionId: string
  examId: string
  /** 0..2: how many good retries so far */
  stage: number
  /** start of the day the question is due */
  due: number
  lastRatio: number
  lastAt: number
}

/**
 * Wrong-answer book with spaced repetition, derived from the attempt history:
 * a scored attempt below 50 % puts the question in the book (due the next day);
 * a retry with at least 75 % moves it one stage on (due after 3, then 7 days), and after
 * the third good retry it leaves the book; a retry below 50 % starts it over.
 * Ungraded attempts do not count.
 */
export function reviewItems(dbv: Db): { active: ReviewItem[]; cleared: string[] } {
  const byQ = new Map<string, { at: number; ratio: number; examId: string }[]>()
  for (const a of dbv.attempts) {
    const s = attemptScore(a)
    if (s === undefined || !a.maxPoints) continue
    const list = byQ.get(a.questionId) ?? []
    list.push({ at: a.submittedAt, ratio: s / a.maxPoints, examId: a.examId })
    byQ.set(a.questionId, list)
  }
  const active: ReviewItem[] = []
  const cleared: string[] = []
  for (const [qid, list] of byQ) {
    list.sort((x, y) => x.at - y.at)
    let state: { stage: number; due: number } | null = null
    let wasIn = false
    for (const { at, ratio } of list) {
      if (!state) {
        if (ratio < 0.5) {
          state = { stage: 0, due: startOfDay(at) + INTERVALS[0] * DAY }
          wasIn = true
        }
        continue
      }
      if (ratio < 0.5) state = { stage: 0, due: startOfDay(at) + INTERVALS[0] * DAY }
      else if (ratio >= 0.75) {
        const stage = state.stage + 1
        state = stage >= INTERVALS.length ? null : { stage, due: startOfDay(at) + INTERVALS[stage] * DAY }
      } else state = { ...state, due: startOfDay(at) + INTERVALS[state.stage] * DAY }
    }
    const last = list[list.length - 1]
    if (state) active.push({ questionId: qid, examId: last.examId, ...state, lastRatio: last.ratio, lastAt: last.at })
    else if (wasIn) cleared.push(qid)
  }
  active.sort((a, b) => a.due - b.due || a.lastRatio - b.lastRatio)
  return { active, cleared }
}

export const isDue = (r: ReviewItem, now = Date.now()) => r.due <= now
export const daysUntil = (r: ReviewItem, now = Date.now()) => Math.max(0, Math.round((r.due - startOfDay(now)) / DAY))
