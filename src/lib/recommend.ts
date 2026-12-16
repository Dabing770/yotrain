import type { Index, QuestionMeta } from '../data'
import { TOPICS } from '../topics'
import { activeMock, attemptScore, type Db } from '../store'

/** A topic is judged only from this many graded questions on … */
const MIN_GRADED = 3
/** … by its most recent ones, so that old results fade out. */
const RECENT = 5
/** Below this the topic counts as weak (same limit as the "good" colour). */
const WEAK_BELOW = 0.75
/** This many of the newest exams not yet taken as a mock are kept unseen for mocks. */
const RESERVED_EXAMS = 3
const MAX_CANDIDATES = 12

export type Recommendation = {
  q: QuestionMeta
  topic: string
  reason: { kind: 'weak'; n: number; avg: number } | { kind: 'new'; done: number; total: number }
}

const TIER: Record<string, number> = { A: 0, B1: 1, B2: 2, '1': 0, '2': 1, '3': 2 }
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
/** Part of the exam that suits a score level: A / part 1 basics, B1 / part 2 middle, B2 / part 3 hardest. */
const tierFor = (avg: number | undefined) => (avg === undefined || avg < 0.5 ? 0 : avg < 0.75 ? 1 : 2)

/**
 * `index` and `db` hold one subject (see subjects.ts).
 * Questions to do next, best first. Weak topics (recent average under 75 %) alternate with the
 * least practised ones; within a topic the difficulty follows the recent scores.
 */
export function recommendations(index: Index, db: Db): Recommendation[] {
  const qById = new Map(index.questions.map((q) => [q.id, q]))
  const attempted = new Set(db.attempts.map((a) => a.questionId))
  const drafted = new Set(Object.entries(db.drafts).filter(([, d]) => d.text.trim()).map(([id]) => id))
  const running = activeMock(db)?.examId

  // latest graded answer of each question, newest first
  const seen = new Set<string>()
  const latest: { q: QuestionMeta; ratio: number }[] = []
  for (const a of [...db.attempts].sort((x, y) => y.submittedAt - x.submittedAt)) {
    const score = attemptScore(a)
    const q = qById.get(a.questionId)
    if (score === undefined || !q || seen.has(q.id)) continue
    seen.add(q.id)
    latest.push({ q, ratio: score / a.maxPoints })
  }
  const overall = latest.length >= MIN_GRADED ? mean(latest.slice(0, 10).map((x) => x.ratio)) : undefined

  const stats = TOPICS.map((tp) => {
    const qs = index.questions.filter((q) => q.topics.includes(tp.id))
    const recent = latest.filter((x) => x.q.topics.includes(tp.id)).slice(0, RECENT)
    return {
      id: tp.id as string,
      total: qs.length,
      done: qs.filter((q) => attempted.has(q.id)).length,
      n: recent.length,
      avg: recent.length >= MIN_GRADED ? mean(recent.map((x) => x.ratio)) : undefined,
    }
  }).filter((s) => s.done < s.total)

  const weak = stats.filter((s) => s.avg !== undefined && s.avg < WEAK_BELOW).sort((a, b) => a.avg! - b.avg!).slice(0, 4)
  const fresh = stats.filter((s) => !weak.includes(s)).sort((a, b) => a.done / a.total - b.done / b.total)

  const mocked = new Set(db.mocks.filter((m) => m.submittedAt).map((m) => m.examId))
  const examOrder = new Map(index.exams.map((e, i) => [e.id, i])) // newest first
  const reserved = new Set(index.exams.filter((e) => !mocked.has(e.id)).slice(0, RESERVED_EXAMS).map((e) => e.id))

  const used = new Set<string>()
  const pick = (s: (typeof stats)[number], isWeak: boolean): Recommendation | undefined => {
    // a topic that has no results of its own yet starts one step below the general level
    const want = s.avg !== undefined ? tierFor(s.avg) : Math.max(0, tierFor(overall) - 1)
    const cost = (q: QuestionMeta) => {
      const tier = TIER[q.part] ?? 1
      return (reserved.has(q.examId) ? 100 : 0) + Math.abs(tier - want) * 2 + (tier > want ? 1 : 0)
    }
    const q = index.questions
      .filter((x) => x.topics.includes(s.id) && !attempted.has(x.id) && !drafted.has(x.id) && !used.has(x.id) && x.examId !== running)
      .sort((a, b) => cost(a) - cost(b) || examOrder.get(a.examId)! - examOrder.get(b.examId)! || a.number - b.number)[0]
    if (!q) return undefined
    used.add(q.id)
    return {
      q,
      topic: s.id,
      reason: isWeak ? { kind: 'weak', n: s.n, avg: s.avg! } : { kind: 'new', done: s.done, total: s.total },
    }
  }

  // take turns: every handed-in practice answer switches which kind comes first
  const weakFirst = db.attempts.filter((a) => a.mode === 'practice').length % 2 === 0
  const out: Recommendation[] = []
  for (let i = 0; out.length < MAX_CANDIDATES && i < MAX_CANDIDATES; i++) {
    const w = weak.length ? () => pick(weak[i % weak.length], true) : () => undefined
    const f = fresh.length ? () => pick(fresh[i % fresh.length], false) : () => undefined
    for (const next of weakFirst ? [w, f] : [f, w]) {
      const r = next()
      if (r) out.push(r)
    }
  }
  return out
}

// ---- "another question": skipped for this visit only
const SKIP_KEY = 'yotrain.recSkip'
export function getSkipped(): string[] {
  try {
    const v = JSON.parse(sessionStorage.getItem(SKIP_KEY) || '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}
export function saveSkipped(ids: string[]) {
  try {
    sessionStorage.setItem(SKIP_KEY, JSON.stringify(ids))
  } catch {
    /* private mode: skipping still works until the page is left */
  }
}
