import type { Boundaries, ExamMeta, QuestionMeta } from '../data'

/**
 * A statistical model of the matriculation exam: how hard its questions are, what a student's results say
 * about the student, and which grades that student can expect. It knows nothing of the site's records (see
 * forecast.ts), because the build uses it too, to find out how hard every past exam was
 * (scripts/build-levels.mjs).
 *
 * Ability and difficulty are on one scale: 0 is the average examinee of a spring exam, 1 is one standard
 * deviation above. A student whose ability equals the difficulty of a question gets half of its points.
 *
 * YTL no longer publishes results question by question. So the numbers below rest on what it has published: the
 * points of every question in the maths exams of 2004–2012 (about 11,000 examinees each; in the appendices of
 * T. Tallila's thesis, Jyväskylä 2013, urn.fi/URN:NBN:fi:jyu-201307102081), and the limits and grades of all
 * exams since 2019. Where these say nothing, a number is a judgement, and the comment says so.
 */

/** How clearly a question tells two students apart. */
const SLOPE = 0.9
/** How much the ability of one student varies from topic to topic … */
const TOPIC_SD = 0.4
/** … and from question to question: one suits the student, another is harder than its place in the exam says. */
const QUESTION_SD = 0.7
/** Points come in lumps of about this size, so a question worth more points says more about the student. */
const LUMP = 2.4
/** How well students foresee which of the optional questions will go best: 0 = perfectly. */
const CHOICE_SD = 1.6
/** A question that seems worth less than this share of its points is left blank. */
const BLANK = 0.12

const sigmoid = (x: number) => 1 / (1 + Math.exp(-x))
/** The share of the points to expect. `gap`: ability minus difficulty; `guess`: what picking options at random gives. */
const expected = (gap: number, guess: number, slope = SLOPE) => guess + (1 - guess) * sigmoid(slope * gap)
/** The slope that is left when the ability for the question is only known give or take `variance`. */
const blunted = (variance: number) => SLOPE / Math.sqrt(1 + (Math.PI / 8) * SLOPE ** 2 * variance)

// ------------------------------------------------------------------ difficulty
/** The questions of a maths exam get harder towards its end: from the first to the last by this much. */
const MATHS_RISE = 3
/** Physics: multiple choice, the questions of 15 points, and those of 20. The limits fit these steps, but smaller ones too. */
const PHYSICS_PART: Record<string, number> = { '1': -0.8, '2': 0, '3': 0.8 }
/** The basic exercises ★, ★★ and ★★★. There are no national results for them: this is a judgement. */
const BASICS: Record<string, number> = { h1: -2, h2: -1.1, h3: -0.4 }
/** The site's own multiple choice at exam level is made like question 1 in physics and part A in maths. */
export const QUIZ_DIFFICULTY = -0.7

/** Difficulty of a question: how hard its exam was, and its place in it. */
export function difficulty(q: Pick<QuestionMeta, 'number' | 'part'>, exam: ExamMeta): number {
  if (exam.practice) return BASICS[q.part] ?? 0
  const level = exam.level ?? 0
  if (exam.subject === 'fy') return level + (PHYSICS_PART[q.part] ?? 0)
  return level + MATHS_RISE * ((q.number - 1) / Math.max(1, exam.questionCount - 1) - 0.5)
}

/** The share of the points that the examinees of the country get from a question on average. */
export const nationalShare = (hard: number, guess = 0) => expected(-hard, guess, blunted(1 + TOPIC_SD ** 2 + QUESTION_SD ** 2))

// ------------------------------------------------------------------ what results say about a student
export type Source = 'mock' | 'practice' | 'basics' | 'quiz'
/**
 * How much easier the points come than the difficulty says, and how unsure that is. In a mock exam only the
 * questions that suited the student best were answered (0.15 makes up for that). At home there is no clock,
 * and the AI may grade more kindly or more strictly than YTL; how hard the site's own questions are is a guess.
 * These are judgements, so the doubt is wide. However many results there are, it stays, unless the student has
 * done mock exams to compare them with.
 */
const SOURCES: Record<Source, { ease: number; sd: number }> = {
  mock: { ease: 0.15, sd: 0.1 },
  practice: { ease: 0.2, sd: 0.35 },
  basics: { ease: 0, sd: 0.5 },
  quiz: { ease: 0, sd: 0.6 },
}
const KINDS = Object.keys(SOURCES) as Source[]

export type Result = {
  source: Source
  topics: string[]
  difficulty: number
  guess: number
  points: number
  /** share of the points, 0–1 */
  share: number
  /** how much it counts: 1 = a recent answer without help */
  weight: number
}

/** How many independent right-or-wrong questions a result is worth. */
export function trials(points: number) {
  const luck = Math.min(1, LUMP / points)
  // the part of the spread between equal students that comes from QUESTION_SD, for a question of middle difficulty
  const suits = (SLOPE / 2) ** 2 * QUESTION_SD ** 2
  return 1 / (luck + (1 - luck) * suits)
}

/** What is known about a student: [general ability, one value per topic, one per source], as a normal distribution. */
export type Student = { topics: string[]; mean: number[]; /** lower triangle; covariance = root · rootᵀ */ root: number[][] }

/** Places of a question's topics in `mean`. Question 1 in physics ("fymix") is about all of them. */
const places = (own: string[], all: string[]) => (own.includes('fymix') ? all : own).flatMap((t) => (all.includes(t) ? 1 + all.indexOf(t) : []))

/** Cholesky: the lower triangle L with L · Lᵀ = a. */
function triangle(a: number[][]): number[][] {
  const l = a.map((row) => row.map(() => 0))
  for (let i = 0; i < a.length; i++)
    for (let j = 0; j <= i; j++) {
      let sum = a[i][j]
      for (let k = 0; k < j; k++) sum -= l[i][k] * l[j][k]
      l[i][j] = i === j ? Math.sqrt(sum) : sum / l[j][j]
    }
  return l
}
/** Inverse of a lower triangle. */
function invert(l: number[][]): number[][] {
  const out = l.map((row) => row.map(() => 0))
  for (let j = 0; j < l.length; j++)
    for (let i = j; i < l.length; i++) {
      let sum = i === j ? 1 : 0
      for (let k = j; k < i; k++) sum -= l[i][k] * out[k][j]
      out[i][j] = sum / l[i][i]
    }
  return out
}

/**
 * The student behind these results. Without any it is anybody: an examinee drawn from the whole country. Every
 * result moves the estimate away from there, a hard question done well more than an easy one, and a topic
 * only as far as its own results reach. (The maximum of the posterior, and the curvature there.)
 */
export function estimate(results: Result[], topics: string[]): Student {
  const size = 1 + topics.length + KINDS.length
  const priorMean = [0, ...topics.map(() => 0), ...KINDS.map((k) => SOURCES[k].ease)]
  const priorInfo = [1, ...topics.map(() => TOPIC_SD ** -2), ...KINDS.map((k) => SOURCES[k].sd ** -2)]
  const slope = blunted(QUESTION_SD ** 2)
  const rows = results.map((r) => {
    const own = places(r.topics, topics)
    const x = new Array<number>(size).fill(0)
    x[0] = 1
    for (const i of own) x[i] = 1 / own.length
    x[1 + topics.length + KINDS.indexOf(r.source)] = 1
    return { ...r, x, n: r.weight * trials(r.points) }
  })
  const dot = (a: number[], b: number[]) => a.reduce((sum, v, i) => sum + v * b[i], 0)

  const mean = [...priorMean]
  let root: number[][] = []
  for (let round = 0; round < 50; round++) {
    const pull = mean.map((v, i) => (priorMean[i] - v) * priorInfo[i])
    const info = mean.map((_, i) => mean.map((_, j) => (i === j ? priorInfo[i] : 0)))
    for (const r of rows) {
      const p = sigmoid(slope * (dot(r.x, mean) - r.difficulty))
      const share = r.guess + (1 - r.guess) * p
      const steep = slope * (1 - r.guess) * p * (1 - p)
      const spread = Math.max(1e-6, share * (1 - share))
      const push = (r.n * (r.share - share) * steep) / spread
      const weight = (r.n * steep * steep) / spread
      for (let i = 0; i < size; i++) {
        if (!r.x[i]) continue
        pull[i] += push * r.x[i]
        for (let j = 0; j < size; j++) info[i][j] += weight * r.x[i] * r.x[j]
      }
    }
    const half = invert(triangle(info))
    // the covariance is halfᵀ · half; its own triangle makes the draws in `sit` cheap
    const cov = info.map((_, i) => info.map((_, j) => half.reduce((sum, row) => sum + row[i] * row[j], 0)))
    root = triangle(cov)
    const step = cov.map((row) => dot(row, pull))
    // short steps: with extreme results a full one can jump over the maximum
    const longest = Math.max(...step.map(Math.abs))
    const scale = Math.min(1, 1 / longest)
    step.forEach((s, i) => (mean[i] += scale * s))
    if (longest < 1e-4) break
  }
  return { topics, mean, root }
}

// ------------------------------------------------------------------ sitting an exam
/** Standard normal numbers, the same ones every time: the odds must not change by themselves. */
function normals(seed = 20261227) {
  let a = seed
  const uniform = () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return () => Math.sqrt(-2 * Math.log(1 - uniform())) * Math.cos(2 * Math.PI * uniform())
}
/** Share of a normal distribution below x (Abramowitz & Stegun 7.1.26). */
function below(x: number) {
  const t = 1 / (1 + (0.3275911 * Math.abs(x)) / Math.SQRT2)
  const tail = ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp((-x * x) / 2)
  return x >= 0 ? 1 - tail / 2 : tail / 2
}

/** Lowest total for L, E, M, C, B, A; below the last one the exam is failed. */
export type Limits = number[]
export const limitsOf = (b: Boundaries): Limits => [b.L, b.E, b.M, b.C, b.B, b.A]
/** A total of the model on YTL's scale: at the model's limits (`marks`) it is at the real ones. */
export function toOfficial(total: number, marks: Limits, limits: Limits) {
  const from = [120, ...marks, 0]
  const to = [120, ...limits, 0]
  const i = Math.max(1, from.findIndex((x) => total >= x))
  return to[i] + ((to[i - 1] - to[i]) * (Math.min(120, Math.max(0, total)) - from[i])) / (from[i - 1] - from[i])
}
export type Sittings = {
  /** chance of L, E, M, C, B, A and I */
  odds: number[]
  /** total points of every sitting */
  totals: number[]
}

/**
 * Lets a student sit an exam many times. Each time the student is drawn anew from what is known, chooses the
 * questions that look best in every part, leaves hopeless ones blank and gets points with some luck.
 * `day`: how much good and bad days change the ability.
 */
export function sit(exam: ExamMeta, questions: QuestionMeta[], limits: Limits, student: Student, { sittings = 1000, day = 0 } = {}): Sittings {
  const byNumber = new Map(questions.filter((q) => q.examId === exam.id).map((q) => [q.number, q]))
  const parts = exam.parts.map((p) => {
    const asked = p.questions.flatMap((n) => byNumber.get(n) ?? [])
    return {
      take: p.answerCount ?? asked.length,
      asked: asked.map((q) => ({
        points: q.points,
        guess: q.guess ?? 0,
        hard: difficulty(q, exam),
        topics: places(q.topics, student.topics),
        share: 0,
        looks: 0,
      })),
    }
  })
  const size = 1 + student.topics.length
  const normal = normals()
  const luck = new Array<number>(size + 2 + 2 * byNumber.size).fill(0)
  const ability = new Array<number>(size).fill(0)
  const odds = [...limits.map(() => 0), 0]
  const totals: number[] = []

  for (let s = 0; s < sittings; s++) {
    // every second sitting mirrors the one before, which takes most of the noise out of the averages
    for (let i = 0; i < luck.length; i++) luck[i] = s % 2 ? -luck[i] : normal()
    let next = size
    for (let i = 0; i < size; i++) {
      ability[i] = student.mean[i]
      for (let k = 0; k <= i; k++) ability[i] += student.root[i][k] * luck[k]
    }
    ability[0] += day * luck[next++]

    let mean = 0
    let variance = 0
    for (const { asked, take } of parts) {
      for (const q of asked) {
        let gap = ability[0] - q.hard + QUESTION_SD * luck[next++]
        for (const t of q.topics) gap += ability[t] / q.topics.length
        q.share = expected(gap, q.guess)
        q.looks = expected(gap + CHOICE_SD * luck[next++], q.guess)
      }
      for (let n = 0; n < take; n++) {
        let best = asked[0]
        for (const q of asked) if (q.looks > best.looks) best = q
        if (!best || best.looks < BLANK) break
        best.looks = -1
        mean += best.points * best.share
        variance += Math.min(best.points, LUMP) * best.points * best.share * (1 - best.share)
      }
    }
    const sd = Math.sqrt(variance) || 1e-6
    let better = 0
    limits.forEach((limit, i) => {
      const reached = 1 - below((limit - mean) / sd)
      odds[i] += (reached - better) / sittings
      better = reached
    })
    odds[limits.length] += (1 - better) / sittings
    totals.push(mean + sd * luck[next])
  }
  return { odds, totals }
}
