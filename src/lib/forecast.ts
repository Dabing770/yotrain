import type { ExamMeta, Index } from '../data'
import { attemptsAt, attemptScore, type Db } from '../store'
import { isPractice, subjectOf, type ExamSubject } from '../subjects'
import { subjectOfTopic, topicsOf } from '../topics'
import { difficulty, estimate, limitsOf, nationalShare, QUIZ_DIFFICULTY, sit, toOfficial, trials, type Result } from './examModel'
import { GRADES, type YoGrade } from './grades'
import { isRight, QUIZ_POINTS } from './quiz'
import { latestGraded, mean } from './weakness'

/**
 * The grade forecast: the chance of every grade if the exam were today. The student's results are weighed
 * against the difficulty of the questions (lib/examModel.ts); then a student like that sits the latest past
 * exams thousands of times, and the grades are counted.
 */

const DAY = 86400000
// what old results and results with help are worth is a judgement
/** After this many days a result counts half: much may have been learned since, or forgotten. */
const HALF_LIFE = 90 * DAY
/** Help makes a question easier, and its result tells less: an answer given before, and every hint (up to three). */
const SEEN = 0.8
const HINT = 0.3
/** Good and bad days. */
const DAY_SD = 0.2
/** Forecast from results worth this many new exam questions, some of them real ones; below ROUGH it is a rough one. */
const ENOUGH = 4.5
const REAL = 3
const ROUGH = 12
/** The newest exams to sit, as long as they have the same structure. */
const PAPERS = 8
const SITTINGS = 500

export type Forecast = {
  /** results it rests on: exam questions (of them in mocks), basic exercises, multiple choice at exam level */
  counts: { exam: number; mock: number; basics: number; quiz: number }
  /** mean share of the points in the exam questions done, and what the examinees of the country get from the same ones */
  own?: number
  national?: number
  /** exam questions that still need a score before there is an outlook */
  missing: number
  rough: boolean
  outlook?: Outlook
}
export type Outlook = {
  /** chance of L, E, M, C, B, A and I */
  odds: number[]
  /** the likeliest of them */
  best: YoGrade
  /** total points: eight sittings out of ten end up between these */
  range: [number, number]
}
/** The grades in the order of `odds`. */
export const ODDS_GRADES: YoGrade[] = [...GRADES, 'I']

/** Everything the student has a score for, with its difficulty. */
function collect(index: Index, db: Db, subject: ExamSubject, now: number): Result[] {
  const exams = new Map(index.exams.map((e) => [e.id, e]))
  const recent = (at: number) => 0.5 ** (Math.max(0, now - at) / HALF_LIFE)
  const out: Result[] = []

  for (const q of index.questions) {
    if (subjectOf(q.id) !== subject) continue
    const tries = [...attemptsAt(db, q.id)].sort((a, b) => a.submittedAt - b.submittedAt)
    const scored = tries.filter((a) => attemptScore(a) !== undefined && a.maxPoints)
    // the first answer, and the latest one if the question was done again
    for (const a of new Set([...scored.slice(0, 1), ...scored.slice(-1)])) {
      const help = (a === tries[0] ? 0 : SEEN) + HINT * Math.min(a.hintsUsed ?? 0, 3)
      out.push({
        source: isPractice(q.id) ? 'basics' : a.mode,
        topics: q.topics,
        difficulty: difficulty(q, exams.get(q.examId)!) - help,
        guess: q.guess ?? 0,
        points: q.points,
        share: Math.min(1, Math.max(0, attemptScore(a)! / a.maxPoints)),
        weight: recent(a.submittedAt) / (1 + help),
      })
    }
  }

  // multiple choice at exam level: only the first answer to each question; easy ones say nothing about the exam
  const seen = new Set<string>()
  const sets = Object.values(db.quizzes ?? {}).filter((z) => z.submittedAt)
  for (const z of sets.sort((a, b) => a.submittedAt! - b.submittedAt!))
    z.items.forEach((item, i) => {
      if (item.easy || item.bad || subjectOfTopic(item.topic) !== subject || seen.has(item.id)) return
      seen.add(item.id)
      out.push({
        source: 'quiz',
        topics: [item.topic],
        difficulty: QUIZ_DIFFICULTY,
        guess: 1 / item.options.length,
        points: QUIZ_POINTS,
        share: isRight(item, z.picks[i]) ? 1 : 0,
        weight: recent(z.submittedAt!),
      })
    })
  return out
}

/** What an exam looks like: its parts and how many questions are answered in each. */
const structure = (e: ExamMeta) => e.parts.map((p) => `${p.id}:${p.answerCount}/${p.questions.length}`).join()

/** `index` and `db` hold both subjects. */
export function forecast(index: Index, db: Db, subject: ExamSubject, now: number): Forecast {
  const past = index.exams.filter((e) => e.subject === subject && !e.practice)
  const questions = index.questions.filter((q) => subjectOf(q.id) === subject && !isPractice(q.id))
  const examOf = new Map(past.map((e) => [e.id, e]))

  const results = collect(index, db, subject, now)
  const count = (...sources: Result['source'][]) => results.filter((r) => sources.includes(r.source)).length
  const done = latestGraded({ ...index, questions }, db)
  const strength = results.reduce((sum, r) => sum + (r.weight * trials(r.points)) / trials(12), 0)
  const out: Forecast = {
    counts: { exam: done.length, mock: count('mock'), basics: count('basics'), quiz: count('quiz') },
    ...(done.length && {
      own: mean(done.map((x) => x.ratio)),
      national: mean(done.map((x) => nationalShare(difficulty(x.q, examOf.get(x.q.examId)!), x.q.guess))),
    }),
    missing: Math.max(0, Math.ceil(ENOUGH - strength), REAL - done.length),
    rough: strength < ROUGH,
  }

  const papers = past.filter((e) => e.marks && e.boundaries && structure(e) === structure(past[0])).slice(0, PAPERS)
  if (out.missing || !papers.length) return out

  const student = estimate(results, topicsOf(subject).map((t) => t.id as string).filter((t) => t !== 'fymix'))
  const odds = ODDS_GRADES.map(() => 0)
  const totals: number[] = []
  for (const e of papers) {
    const r = sit(e, questions, e.marks!, student, { sittings: SITTINGS, day: DAY_SD })
    r.odds.forEach((p, i) => (odds[i] += p / papers.length))
    for (const x of r.totals) totals.push(toOfficial(x, e.marks!, limitsOf(e.boundaries!)))
  }
  totals.sort((a, b) => a - b)
  const at = (p: number) => Math.round(totals[Math.floor(p * (totals.length - 1))])
  return { ...out, outlook: { odds, best: ODDS_GRADES[odds.indexOf(Math.max(...odds))], range: [at(0.1), at(0.9)] } }
}
