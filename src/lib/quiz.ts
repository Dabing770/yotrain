import type { Index } from '../data'
import type { Choices, Db, Quiz, QuizItem } from '../store'
import type { ExamSubject } from '../subjects'
import { subjectOfTopic, TOPIC_BY_ID, TOPICS, type TopicId } from '../topics'
import { MATHS_THEMES } from './quizTopics'
import { MIN_GRADED, WEAK_BELOW } from './weakness'

/**
 * Multiple-choice sets: ten questions written by the AI, 2 points each. At exam level they are like question 1
 * of the physics exam or part A of the maths exam; easy ones are for warming up. Their results stay out of the
 * exam statistics; this file has their own.
 */

export const QUIZ_SIZE = 10
export const QUIZ_POINTS = 2
/** A module or topic is judged by its latest questions; they are only right or wrong, so more of them than for exam answers. */
export const QUIZ_RECENT = 10

export type Difficulty = 'yo' | 'easy'
/** What a new set is to be like. */
export type QuizPlan = { subject: ExamSubject; difficulty: Difficulty }

/** Names of the pages, for the texts. */
export const QUIZ_TITLE = { ma: 'quizTitleMa', fy: 'quizTitleFy' } as const

export const quizSubject = (quiz: Quiz): ExamSubject => (subjectOfTopic(quiz.items[0].topic) === 'fy' ? 'fy' : 'ma')
/** undefined: wrong questions of both levels, done again together */
export function quizDifficulty(quiz: Quiz): Difficulty | undefined {
  const easy = quiz.items.filter((x) => x.easy).length
  return !easy ? 'yo' : easy === quiz.items.length ? 'easy' : undefined
}

/** The study log knows a set by this id; like every id, it starts with "fy-" in physics only. */
export const quizRef = (quiz: Quiz) => `${quizSubject(quiz) === 'fy' ? 'fy-' : ''}quiz-${quiz.id}`
export const quizIdOf = (ref: string | undefined) => /^(?:fy-)?quiz-(.+)$/.exec(ref ?? '')?.[1]

export const isRight = (item: QuizItem, pick: Choices[number] | undefined) => pick === item.answer

/** Points of a set; questions marked as faulty do not count. */
export function quizScore(quiz: Quiz) {
  let score = 0
  let max = 0
  quiz.items.forEach((x, i) => {
    if (x.bad) return
    max += QUIZ_POINTS
    if (isRight(x, quiz.picks[i])) score += QUIZ_POINTS
  })
  return { score, max }
}

/** The sets of one subject, newest first. */
export const quizList = (db: Db, subject: ExamSubject) =>
  Object.values(db.quizzes ?? {})
    .filter((z) => quizSubject(z) === subject)
    .sort((a, b) => b.createdAt - a.createdAt)
export const quizAnswered = (quiz: Quiz) => quiz.picks.filter((p) => p != null).length

export type QuizResult = { item: QuizItem; pick: Choices[number]; right: boolean }

/** The latest result of every question in the submitted sets, newest first. No answer is a wrong answer, as in the exam. */
export function quizResults(db: Db, subject: ExamSubject): QuizResult[] {
  const seen = new Set<string>()
  const out: QuizResult[] = []
  const done = quizList(db, subject).filter((z) => z.submittedAt)
  for (const z of done.sort((a, b) => b.submittedAt! - a.submittedAt!))
    z.items.forEach((item, i) => {
      if (seen.has(item.id)) return
      seen.add(item.id)
      if (!item.bad) out.push({ item, pick: z.picks[i] ?? null, right: isRight(item, z.picks[i]) })
    })
  return out
}

/** Questions whose latest answer was wrong. */
export const quizWrong = (db: Db, subject: ExamSubject) => quizResults(db, subject).filter((r) => !r.right)

export type QuizLevel = { topic: (typeof TOPICS)[number]; recent: QuizResult[]; avg?: number; few: boolean; weak: boolean }

/** Share of right answers in each topic, for the radar chart. Easy questions say nothing about the exam. */
export function quizLevels(db: Db, subject: ExamSubject): QuizLevel[] {
  const results = quizResults(db, subject).filter((r) => !r.item.easy)
  return QUIZ_TOPICS[subject].map((topic) => {
    const recent = results.filter((r) => r.item.topic === topic.id).slice(0, QUIZ_RECENT)
    const avg = recent.length ? recent.filter((r) => r.right).length / recent.length : undefined
    const few = recent.length < MIN_GRADED
    return { topic, recent, avg, few, weak: !few && avg! < WEAK_BELOW }
  })
}

// ------------------------------------------------------------------ what to ask about
/** The axes of the radar chart: the modules FY1–FY8, and the maths topics of part A. */
export const QUIZ_TOPICS: Record<ExamSubject, (typeof TOPICS)[number][]> = {
  fy: TOPICS.filter((t) => /^fy\d$/.test(t.id)),
  ma: TOPICS.filter((t) => MATHS_THEMES[t.id]),
}

/** The kinds of question: physics and maths, each at exam level and easy. */
const KINDS = {
  // close to the real ones: about as much reasoning as calculation
  fy: {
    yo: ['calc', 'calc', 'calc', 'concept', 'concept', 'concept', 'ratio', 'ratio', 'situation', 'estimate'],
    easy: ['meaning', 'meaning', 'meaning', 'formula', 'formula', 'formula', 'formula', 'everyday', 'everyday', 'change'],
  },
  ma: {
    yo: ['exact', 'exact', 'exact', 'exact', 'statement', 'statement', 'count', 'unknown', 'unknown', 'applied'],
    easy: ['rule', 'rule', 'rule', 'rule', 'rule', 'rule', 'term', 'term', 'term', 'fits'],
  },
} as const satisfies Record<ExamSubject, Record<Difficulty, readonly string[]>>
export type Kind = (typeof KINDS)[ExamSubject][Difficulty][number]

/** What one question of a new set is about. */
export type Slot = { topic: string; module: string; code: string; title: string; kind: Kind; easy: boolean; /** earlier questions on the topic */ known: string[] }

type Random = () => number
export function shuffled<T>(list: readonly T[], random: Random = Math.random): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

const RECENT_SETS = 3

/** A small part of a topic, enough for one question. */
type Theme = Pick<Slot, 'module' | 'code' | 'title'>
const themesOf = (index: Index, topic: string): Theme[] =>
  subjectOfTopic(topic) === 'fy'
    ? index.exams.flatMap(({ practice: p }) => (p?.module === topic ? [{ module: p.moduleTitle, code: p.code, title: p.title }] : []))
    : (MATHS_THEMES[topic as TopicId] ?? []).map((title) => ({ module: TOPIC_BY_ID[topic as TopicId].name.fi, code: '', title }))
/** What tells one theme from another. */
export const themeKey = (x: { code: string; title: string }) => x.code || x.title

/** A question on a random theme of the topic; not one of `used`, as long as there are others. */
function toSlot(index: Index, db: Db, like: Pick<Slot, 'topic' | 'kind' | 'easy'>, used: Set<string>, random: Random): Slot {
  const all = themesOf(index, like.topic)
  const fresh = all.filter((x) => !used.has(themeKey(x)))
  const theme = shuffled(fresh.length ? fresh : all, random)[0]
  const key = themeKey(theme)
  used.add(key)
  const known = quizList(db, subjectOfTopic(like.topic) === 'fy' ? 'fy' : 'ma')
    .flatMap((z) => z.items.filter((x) => themeKey(x) === key).map((x) => x.q))
    .slice(0, 4)
  return { topic: like.topic, kind: like.kind, easy: like.easy, ...theme, known }
}

/** The topics of ten questions: each one once, and some twice if there are fewer (FY1–FY8). */
function pickTopics(index: Index, db: Db, { subject, difficulty }: QuizPlan, random: Random) {
  const ids = QUIZ_TOPICS[subject].map((x) => x.id).filter((id) => themesOf(index, id).length)
  // with more than ten, those that the last set left out come first
  const last = quizList(db, subject).find((z) => !z.redo && quizDifficulty(z) === difficulty)
  const had = (id: string) => !!last?.items.some((x) => x.topic === id)
  const once = ids.length > QUIZ_SIZE ? shuffled(ids, random).sort((a, b) => Number(had(a)) - Number(had(b))) : ids
  return shuffled([...once.slice(0, QUIZ_SIZE), ...shuffled(ids, random).slice(0, Math.max(0, QUIZ_SIZE - ids.length))], random)
}

/** What ten new questions are about, in random order. */
export function planSlots(index: Index, db: Db, plan: QuizPlan, random: Random = Math.random): Slot[] {
  const kinds = shuffled<Kind>(KINDS[plan.subject][plan.difficulty], random)
  const used = new Set(quizList(db, plan.subject).slice(0, RECENT_SETS).flatMap((z) => z.items.map(themeKey)))
  return pickTopics(index, db, plan, random).map((topic, i) => toSlot(index, db, { topic, kind: kinds[i], easy: plan.difficulty === 'easy' }, used, random))
}

/** Another theme of the same topic for a question that did not pass the check. */
export const replaceSlot = (index: Index, db: Db, slot: Slot, used: string[], random: Random = Math.random) => toSlot(index, db, slot, new Set(used), random)

// ------------------------------------------------------------------ the AI's text
/*
 * The questions arrive as marked-up plain text, not JSON: LaTeX backslashes break JSON too easily
 * (\frac and \text turn into control characters), and here one spoilt question does not spoil the rest.
 */
export const ITEM_MARK = /^=+\s*ITEM\s+(\d+)\s*=*\s*$/gim
const FIELD = /^\[(QUESTION|WORK|A|B|C|D|ANSWER|WHY)\][ \t]*/gm

/** Formulas marked with \( \) or \[ \] instead of $ signs, which the site does not read. "\\[2pt]" ends a line of a formula. */
const dollars = (text: string) => text.replace(/(?<!\\)\\[()]/g, () => '$').replace(/(?<!\\)\\[[\]]/g, () => '$$')

/** The parts of the answer: item number -> field -> text. */
export function readItems(answer: string): Map<number, Record<string, string>> {
  const text = dollars(answer)
  const out = new Map<number, Record<string, string>>()
  const marks = [...text.matchAll(ITEM_MARK)]
  marks.forEach((m, i) => {
    const body = text.slice(m.index + m[0].length, marks[i + 1]?.index ?? text.length)
    const fields: Record<string, string> = {}
    const names = [...body.matchAll(FIELD)]
    names.forEach((f, j) => {
      fields[f[1]] = body.slice(f.index + f[0].length, names[j + 1]?.index ?? body.length).trim()
    })
    out.set(Number(m[1]), fields)
  })
  return out
}

const LETTERS = ['A', 'B', 'C', 'D']
/** "B", "**B**", "[B]", "B) 4,0 N" -> 1; anything else (NONE) -> -1 */
export function readLetter(s: string | undefined) {
  const m = /^[\s*[(]*([ABCD])(?![\p{L}\p{N}])/u.exec(s ?? '')
  return m ? LETTERS.indexOf(m[1]) : -1
}

/** To find options that are the same. In a formula F and f are two things. */
const squash = (s: string) =>
  s
    .split('$')
    .map((x, i) => (i % 2 ? x : x.toLowerCase()))
    .join('')
    .replace(/\s+/g, '')

/** One question from its fields, with the options in a new order; undefined if something is missing or wrong with it. */
export function toItem(fields: Record<string, string> | undefined, slot: Slot, id: string, random: Random = Math.random): QuizItem | undefined {
  if (!fields) return
  const options = LETTERS.map((l) => fields[l] ?? '')
  const answer = readLetter(fields.ANSWER)
  if (!fields.QUESTION || !fields.WHY || answer < 0 || options.some((o) => !o)) return
  if (new Set(options.map(squash)).size < options.length) return
  // the site has no pictures for these questions
  if (/!\[|<img/i.test(fields.QUESTION + options.join(' '))) return
  // the AI likes to put the right option first or second: the order is drawn here
  const order = shuffled([0, 1, 2, 3], random)
  const { topic, code, title } = slot
  return { id, topic, code, title, q: fields.QUESTION, options: order.map((i) => options[i]), answer: order.indexOf(answer), why: fields.WHY, ...(slot.easy && { easy: true }) }
}

/** A question for the check: without the answer. */
export const forCheck = (item: QuizItem, n: number) => `=====ITEM ${n}=====\n${item.q}\n${item.options.map((o, i) => `${LETTERS[i]}) ${o}`).join('\n')}`
