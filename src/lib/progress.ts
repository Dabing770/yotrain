import type { Index } from '../data'
import type { Db, Mock } from '../store'
import { pickGroup, subjectDb, subjectOf, type Subject } from '../subjects'
import { TOPICS } from '../topics'
import { dayStart } from './activity'
import { gradeFor, mockTotal, type YoGrade } from './grades'
import { latestGraded, mean, WEAK_BELOW } from './weakness'

/** How far a set of questions is. The three parts and what is left add up to the total. */
export type Share = {
  total: number
  /** latest answer at 75 % or more */
  solid: number
  /** latest graded answer below that */
  shaky: number
  /** handed in, not graded */
  ungraded: number
}
export const doneOf = (s: Share) => s.solid + s.shaky + s.ungraded

export type SubjectProgress = {
  subject: Subject
  /** past exam questions */
  exams: Share
  /** basic exercises; total 0 when the subject has none */
  practice: Share
  topics: { topic: (typeof TOPICS)[number]; share: Share }[]
  /** mean of the latest score of every graded exam question */
  avg?: number
  /** exam questions answered for the first time in the last 28 days */
  recentNew: number
  /** when each exam question done was first answered, oldest first */
  firstAt: number[]
  /** weeks until every exam question is done at the pace of those 28 days */
  weeksLeft?: number
  mocks: number
  lastMock?: { mock: Mock; total: number; grade?: YoGrade }
}

/** `index` and `fullDb` hold both subjects. */
export function subjectProgress(index: Index, fullDb: Db, subject: Subject, now: number): SubjectProgress {
  const db = subjectDb(fullDb, subject)
  const own: Index = {
    ...index,
    exams: index.exams.filter((e) => e.subject === subject),
    questions: index.questions.filter((q) => subjectOf(q.id) === subject),
  }
  const ratio = new Map(latestGraded(own, db).map((g) => [g.q.id, g.ratio]))
  const first = new Map<string, number>()
  for (const a of db.attempts) first.set(a.questionId, Math.min(first.get(a.questionId) ?? Infinity, a.submittedAt))

  const share = (qs: Index['questions']): Share => {
    const out: Share = { total: qs.length, solid: 0, shaky: 0, ungraded: 0 }
    for (const q of qs) {
      const r = ratio.get(q.id)
      if (r !== undefined) out[r >= WEAK_BELOW ? 'solid' : 'shaky']++
      else if (first.has(q.id)) out.ungraded++
    }
    return out
  }

  const exam = pickGroup(own, false)
  const exams = share(exam.questions)
  const graded = exam.questions.flatMap((q) => ratio.get(q.id) ?? [])
  const firstAt = exam.questions.flatMap((q) => first.get(q.id) ?? []).sort((a, b) => a - b)
  const since = dayStart(now, -27)
  const recentNew = firstAt.filter((at) => at >= since).length
  const left = exams.total - doneOf(exams)

  const mocks = db.mocks.filter((m) => m.submittedAt).sort((a, b) => b.submittedAt! - a.submittedAt!)
  // a mock without any graded answer has no meaningful total
  const last = mocks.map((mock) => ({ mock, ...mockTotal(db, mock) })).find((m) => m.graded > 0)
  const limits = exam.exams.find((e) => e.id === last?.mock.examId)?.boundaries

  return {
    subject,
    exams,
    practice: share(pickGroup(own, true).questions),
    topics: TOPICS.map((topic) => ({ topic, share: share(exam.questions.filter((q) => q.topics.includes(topic.id))) })).filter((x) => x.share.total > 0),
    avg: graded.length ? mean(graded) : undefined,
    recentNew,
    firstAt,
    weeksLeft: left && recentNew ? Math.ceil(left / (recentNew / 4)) : undefined,
    mocks: mocks.length,
    lastMock: last && { mock: last.mock, total: last.total, grade: limits ? gradeFor(last.total, limits) : undefined },
  }
}
