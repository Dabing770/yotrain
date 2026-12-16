import type { Index } from '../data'
import { TOPICS } from '../topics'
import { attemptScore, questionStatus, type Db } from '../store'
import { totalStudySec } from './activity'

export function overallStats(index: Index, db: Db) {
  // `index` may hold a part of the subject (the past exams): count only its questions
  const ids = new Set(index.questions.map((q) => q.id))
  const own = db.attempts.filter((a) => ids.has(a.questionId))
  const doneIds = new Set(own.map((a) => a.questionId))
  const scored = own.filter((a) => attemptScore(a) !== undefined)
  const avg = scored.length ? scored.reduce((s, a) => s + attemptScore(a)! / a.maxPoints, 0) / scored.length : undefined
  return {
    done: doneIds.size,
    total: index.questions.length,
    avg,
    timeSec: totalStudySec(db),
    mocks: db.mocks.filter((m) => m.submittedAt).length,
  }
}

/** Average of each question's best score ratio, per topic. */
export function topicStats(index: Index, db: Db) {
  return TOPICS.map((tp) => {
    const qs = index.questions.filter((q) => q.topics.includes(tp.id))
    const ratios: number[] = []
    let done = 0
    for (const q of qs) {
      const st = questionStatus(db, q.id, q.points)
      if (st.attempts) done++
      if (st.best !== undefined) ratios.push(st.best / st.max)
    }
    return {
      topic: tp,
      total: qs.length,
      done,
      graded: ratios.length,
      avg: ratios.length ? ratios.reduce((a, b) => a + b, 0) / ratios.length : undefined,
    }
  }).filter((s) => s.total > 0) // topics of the other subject
}
