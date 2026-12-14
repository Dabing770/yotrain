import type { Boundaries } from '../data'
import { attemptScore, type Db, type Mock } from '../store'

export const GRADES = ['L', 'E', 'M', 'C', 'B', 'A'] as const
export type YoGrade = (typeof GRADES)[number] | 'I'

/** The YO grade a total score gets with one exam's boundaries. */
export function gradeFor(score: number, b: Boundaries): YoGrade {
  for (const g of GRADES) if (score >= b[g]) return g
  return 'I'
}

/** Points missing to the next better grade, or null at L. */
export function nextGrade(score: number, b: Boundaries): { grade: YoGrade; need: number } | null {
  const cur = gradeFor(score, b)
  const i = cur === 'I' ? GRADES.length : GRADES.indexOf(cur)
  if (i === 0) return null
  const g = GRADES[i - 1]
  return { grade: g, need: b[g] - score }
}

/** Total of a submitted mock: graded attempts count, ungraded count as 0. */
export function mockTotal(db: Db, mock: Mock) {
  const ids = Object.values(mock.attemptIds ?? {})
  const list = db.attempts.filter((a) => ids.includes(a.id))
  const scores = list.map(attemptScore)
  return {
    total: scores.reduce<number>((s, x) => s + (x ?? 0), 0),
    answered: list.length,
    graded: scores.filter((x) => x !== undefined).length,
  }
}
