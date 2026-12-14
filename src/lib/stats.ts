import type { Index } from '../data'
import { TOPICS } from '../topics'
import { attemptScore, questionStatus, type Db } from '../store'

export function overallStats(index: Index, db: Db) {
  const doneIds = new Set(db.attempts.map((a) => a.questionId))
  const scored = db.attempts.filter((a) => attemptScore(a) !== undefined)
  const avg = scored.length ? scored.reduce((s, a) => s + attemptScore(a)! / a.maxPoints, 0) / scored.length : undefined
  const practiceSec = db.attempts.reduce((s, a) => s + (a.durationSec || 0), 0)
  const mockSec = db.mocks.filter((m) => m.submittedAt).reduce((s, m) => s + (m.submittedAt! - m.startedAt) / 1000, 0)
  return {
    done: doneIds.size,
    total: index.questions.length,
    avg,
    timeSec: practiceSec + mockSec,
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
  })
}

/** Next question: an unattempted one from the weakest graded topic, else from the least-practised topic. */
export function recommend(index: Index, db: Db) {
  const stats = topicStats(index, db)
  const attempted = new Set(db.attempts.map((a) => a.questionId))
  const weak = stats.filter((s) => s.avg !== undefined && s.done < s.total).sort((a, b) => a.avg! - b.avg!)[0]
  const pick = (topic: string) => {
    const pool = index.questions.filter((q) => q.topics.includes(topic) && !attempted.has(q.id))
    // Prefer B-part questions for weak topics (they carry more reasoning), then newest exams.
    return pool.sort((a, b) => b.examId.localeCompare(a.examId))[0]
  }
  if (weak) {
    const q = pick(weak.topic.id)
    if (q) return { q, reason: 'weak' as const, topic: weak.topic.id }
  }
  const least = [...stats].filter((s) => s.done < s.total).sort((a, b) => a.done / a.total - b.done / b.total)[0]
  if (least) {
    const q = pick(least.topic.id)
    if (q) return { q, reason: 'new' as const, topic: least.topic.id }
  }
  return undefined
}
