import type { Index, QuestionMeta } from '../data'
import { TOPICS } from '../topics'
import { attemptScore, type Attempt, type Db } from '../store'
import { isPractice } from '../subjects'
import type { Lang } from '../i18n'
import type { PromptTopic } from './deepseek'

/** A topic is judged only from this many graded questions on … */
export const MIN_GRADED = 3
/** … by its most recent ones, so that old results fade out. */
export const RECENT = 5
/** Below this the topic counts as weak (same limit as the "good" colour). */
export const WEAK_BELOW = 0.75

export const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length

export type Graded = { q: QuestionMeta; a: Attempt; score: number; ratio: number }

/** The latest graded answer of each question in the index, newest first. */
export function latestGraded(index: Index, db: Db): Graded[] {
  const qById = new Map(index.questions.map((q) => [q.id, q]))
  const seen = new Set<string>()
  const out: Graded[] = []
  for (const a of [...db.attempts].sort((x, y) => y.submittedAt - x.submittedAt)) {
    const score = attemptScore(a)
    const q = qById.get(a.questionId)
    if (score === undefined || !a.maxPoints || !q || seen.has(q.id)) continue
    seen.add(q.id)
    out.push({ q, a, score, ratio: score / a.maxPoints })
  }
  return out
}

export type TopicLevel = {
  topic: (typeof TOPICS)[number]
  /** the answers it is judged by, newest first; none = nothing graded yet */
  recent: Graded[]
  avg?: number
  /** too few answers to judge */
  few: boolean
  weak: boolean
  /** only the practice sets have questions on it */
  practiceOnly: boolean
}

/** Every topic of the subject, in the fixed order of TOPICS. */
export function topicLevels(index: Index, db: Db): TopicLevel[] {
  const latest = latestGraded(index, db)
  const practice = new Set(index.exams.filter((e) => e.practice).map((e) => e.id))
  return TOPICS.flatMap((topic) => {
    const qs = index.questions.filter((q) => q.topics.includes(topic.id))
    if (!qs.length) return []
    const recent = latest.filter((x) => x.q.topics.includes(topic.id)).slice(0, RECENT)
    const avg = recent.length ? mean(recent.map((x) => x.ratio)) : undefined
    const few = recent.length < MIN_GRADED
    return [{ topic, recent, avg, few, weak: !few && avg! < WEAK_BELOW, practiceOnly: qs.every((q) => practice.has(q.examId)) }]
  })
}

/** What to practise: the weak topics, worst first; without any, the lowest ones that lost points at all. */
export function focusTopics(levels: TopicLevel[]): TopicLevel[] {
  const byScore = levels.filter((l) => l.avg !== undefined).sort((a, b) => a.avg! - b.avg!)
  const weak = byScore.filter((l) => l.weak)
  if (weak.length) return weak.slice(0, 4)
  const lost = byScore.filter((l) => l.avg! < 1)
  return (lost.length ? lost : byScore).slice(0, 3)
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}…` : s)

/** These topics for the AI: results and the mistakes found in grading, without the answers themselves. */
export function promptTopics(levels: TopicLevel[], lang: Lang): PromptTopic[] {
  return levels.map((l) => ({
    name: l.topic.name[lang],
    nameFi: l.topic.name.fi,
    avg: l.avg!,
    few: l.few,
    answers: l.recent.map((x) => ({
      title: x.q.title,
      part: x.q.part,
      practice: isPractice(x.q.id),
      score: x.score,
      max: x.a.maxPoints,
      hints: x.a.hintsUsed ?? 0,
      mistakes: x.ratio < 1 ? (x.a.grade?.mistakes ?? []).slice(0, 4).map((m) => clip(m.replace(/\s+/g, ' ').trim(), 300)) : [],
    })),
  }))
}

// ------------------------------------------------------------------ the last generated prompt
export type SavedPrompt = { analysis: string; prompt: string }
const KEY = 'yotrain.weakPrompt.v1'

function readAll(): Record<string, SavedPrompt> {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}') ?? {}
  } catch {
    return {}
  }
}
export const loadPrompt = (subject: string): SavedPrompt | undefined => readAll()[subject]
export function savePrompt(subject: string, p: SavedPrompt) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...readAll(), [subject]: p }))
  } catch {
    /* storage full or blocked: the prompt is still on the page */
  }
}
export const clearPrompts = () => localStorage.removeItem(KEY)
