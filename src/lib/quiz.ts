import type { Index } from '../data'
import type { Choices, Db, Quiz, QuizItem } from '../store'
import { TOPICS } from '../topics'
import { MIN_GRADED, WEAK_BELOW } from './weakness'

/**
 * Multiple-choice sets: ten questions written by the AI, like question 1 of the physics exam (part 1:
 * 10 items, 2 points each). Their results stay out of the exam statistics; this file has their own.
 */

export const QUIZ_SIZE = 10
export const QUIZ_POINTS = 2
/** A module is judged by its latest questions; they are only right or wrong, so more of them than for exam answers. */
export const QUIZ_RECENT = 10

/** The study log knows a set by this id; it starts like every physics id. */
const REF = 'fy-quiz-'
export const quizRef = (id: string) => REF + id
export const quizIdOf = (ref: string | undefined) => (ref?.startsWith(REF) ? ref.slice(REF.length) : undefined)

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

export const quizList = (db: Db) => Object.values(db.quizzes ?? {}).sort((a, b) => b.createdAt - a.createdAt)
export const quizAnswered = (quiz: Quiz) => quiz.picks.filter((p) => p != null).length

export type QuizResult = { item: QuizItem; pick: Choices[number]; right: boolean }

/** The latest result of every question in the submitted sets, newest first. No answer is a wrong answer, as in the exam. */
export function quizResults(db: Db): QuizResult[] {
  const seen = new Set<string>()
  const out: QuizResult[] = []
  const done = Object.values(db.quizzes ?? {}).filter((z) => z.submittedAt)
  for (const z of done.sort((a, b) => b.submittedAt! - a.submittedAt!))
    z.items.forEach((item, i) => {
      if (seen.has(item.id)) return
      seen.add(item.id)
      if (!item.bad) out.push({ item, pick: z.picks[i] ?? null, right: isRight(item, z.picks[i]) })
    })
  return out
}

/** Questions whose latest answer was wrong. */
export const quizWrong = (db: Db) => quizResults(db).filter((r) => !r.right)

export type QuizLevel = { topic: (typeof TOPICS)[number]; recent: QuizResult[]; avg?: number; few: boolean; weak: boolean }

/** Share of right answers in each module FY1–FY8, for the radar chart. */
export function quizLevels(db: Db): QuizLevel[] {
  const results = quizResults(db)
  return MODULES.map((topic) => {
    const recent = results.filter((r) => r.item.topic === topic.id).slice(0, QUIZ_RECENT)
    const avg = recent.length ? recent.filter((r) => r.right).length / recent.length : undefined
    const few = recent.length < MIN_GRADED
    return { topic, recent, avg, few, weak: !few && avg! < WEAK_BELOW }
  })
}

// ------------------------------------------------------------------ what to ask about
const MODULES = TOPICS.filter((t) => /^fy\d$/.test(t.id))

export type Kind = 'calc' | 'concept' | 'ratio' | 'situation' | 'estimate'
/** What one question of a new set is about. */
export type Slot = { topic: string; module: string; code: string; title: string; kind: Kind; /** earlier questions on the topic */ known: string[] }

/** The mix of ten questions, close to the real ones: about as much reasoning as calculation. */
const KINDS: Kind[] = ['calc', 'calc', 'calc', 'concept', 'concept', 'concept', 'ratio', 'ratio', 'situation', 'estimate']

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

/** A random topic of a module; not one of `used`, as long as there are others. */
function pickTopic(index: Index, module: string, used: Set<string>, random: Random) {
  const all = index.exams.flatMap((e) => (e.practice?.module === module ? [e.practice] : []))
  const fresh = all.filter((p) => !used.has(p.code))
  return shuffled(fresh.length ? fresh : all, random)[0]
}

function toSlot(index: Index, db: Db, module: string, kind: Kind, used: Set<string>, random: Random): Slot {
  const p = pickTopic(index, module, used, random)
  used.add(p.code)
  const known = quizList(db)
    .flatMap((z) => z.items.filter((x) => x.code === p.code).map((x) => x.q))
    .slice(0, 4)
  return { topic: module, module: p.moduleTitle, code: p.code, title: p.title, kind, known }
}

/** Ten random topics: every module FY1–FY8 once, two of them twice, in random order. */
export function planSlots(index: Index, db: Db, random: Random = Math.random): Slot[] {
  const ids: string[] = MODULES.map((m) => m.id).filter((id) => index.exams.some((e) => e.practice?.module === id))
  const modules = shuffled([...ids, ...shuffled(ids, random).slice(0, QUIZ_SIZE - ids.length)], random)
  const kinds = shuffled(KINDS, random)
  const used = new Set(quizList(db).slice(0, RECENT_SETS).flatMap((z) => z.items.map((x) => x.code)))
  return modules.map((m, i) => toSlot(index, db, m, kinds[i], used, random))
}

/** Another topic of the same module for a question that did not pass the check. */
export function replaceSlot(index: Index, db: Db, slot: Slot, used: string[], random: Random = Math.random): Slot {
  return toSlot(index, db, slot.topic, slot.kind, new Set(used), random)
}

// ------------------------------------------------------------------ the AI's text
/*
 * The questions arrive as marked-up plain text, not JSON: LaTeX backslashes break JSON too easily
 * (\frac and \text turn into control characters), and here one spoilt question does not spoil the rest.
 */
export const ITEM_MARK = /^=+\s*ITEM\s+(\d+)\s*=*\s*$/gim
const FIELD = /^\[(QUESTION|WORK|A|B|C|D|ANSWER|WHY)\][ \t]*/gm

/** The parts of the answer: item number -> field -> text. */
export function readItems(text: string): Map<number, Record<string, string>> {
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

const squash = (s: string) => s.replace(/[\s$]+/g, '').toLowerCase()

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
  return { id, topic: slot.topic, code: slot.code, title: slot.title, q: fields.QUESTION, options: order.map((i) => options[i]), answer: order.indexOf(answer), why: fields.WHY }
}

/** A question for the check: without the answer. */
export const forCheck = (item: QuizItem, n: number) => `=====ITEM ${n}=====\n${item.q}\n${item.options.map((o, i) => `${LETTERS[i]}) ${o}`).join('\n')}`
