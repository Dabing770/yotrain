import { useEffect, useState } from 'react'
import { expandExam, expandIndex, type CalcPlaces, type CalcSet } from './lib/calculus'

export type QuestionMeta = {
  id: string
  examId: string
  number: number
  title: string
  titleHtml: string
  points: number
  part: string
  topics: string[]
  /** share of the points that picking options at random gives; only with choice items */
  guess?: number
  /** a textbook: the page of the exercise, and that of its solution at the back; see lib/book.ts for the number printed there */
  page?: number
  solutionPage?: number
}
/** code "3.2", module "fy3", moduleTitle "FY3 Energia ja lämpö" */
export type PracticeSet = { code: string; title: string; module: string; moduleTitle: string }
/** A section of a textbook, "1.1", or a whole chapter, "4"; pages as lib/book.ts counts them. */
export type BookSection = {
  code: string
  /** Calculus: a section or appendix, or what stands at the end of a chapter */
  kind?: 'sec' | 'check' | 'quiz' | 'review' | 'plus'
  title: string
  chapter: number
  chapterTitle: string
  /** where the text starts, and its exercises */
  page: number
  exercisePage: number
}
export type ExamMeta = {
  id: string
  subject: 'ma' | 'fy' | 'bop' | 'calc'
  year: number
  /** null for a practice set and for a section of the book */
  season: 'kevat' | 'syksy' | null
  /** a set of basic exercises on one topic instead of a past exam */
  practice?: PracticeSet
  /** the exercises of a section of a textbook instead of a past exam */
  book?: BookSection
  label: string
  date: string | null
  questionCount: number
  boundaries: Boundaries | null
  /** for the grade forecast (lib/examModel.ts), not in a practice set: how hard the exam was … */
  level?: number
  /** … and the lowest totals for L, E, M, C, B, A in the model; close to `boundaries` */
  marks?: number[]
  parts: { id: string; answerCount: number | null; questions: number[] }[]
}
/** YTL's lowest total score (of 120) for each grade in one exam */
export type Boundaries = Record<'L' | 'E' | 'M' | 'C' | 'B' | 'A', number>
export type Index = {
  generated: string
  exams: ExamMeta[]
  questions: QuestionMeta[]
  /** which part of the examinees gets L, E, M, C, B, A and I in a spring exam, on average since 2019 */
  national: Record<'ma' | 'fy', number[]>
}

export type Question = {
  id: string
  number: number
  title: string
  titleHtml: string
  points: number
  part: string
  topics: string[]
  html: string
  md: string
  /** one per choice group ([data-choice] in html), in document order; points of each option by the official key */
  choices?: { n: string; points: number[] | null }[]
  /** official grading instructions; html is null when only PDF text exists */
  hvp: { html: string | null; text: string } | null
  page?: number
  solutionPage?: number
  /**
   * Calculus: where the exercise stands in the reader's own PDF, with the instruction before it, and its answer at the back.
   * `html` and `md` are empty: the book is under copyright, and nothing of it is on the site.
   */
  places?: Place[]
  answerPlaces?: Place[]
  /** the section of the book that explains what the exercise is about */
  theory?: { code: string; title: string; page: number }
}
/** A piece of a page: [page, left, top, right, bottom], in points from the upper left corner. */
export type Place = [page: number, left: number, top: number, right: number, bottom: number]
export type HvpKind = 'xml' | 'pdf' | 'own' | 'book' | 'answer'
export type HvpInfo = {
  /** own: the exercise's own solution, not YTL's; book: the text of the solution in Book of Proof, for the AI only; answer: the answer at the back of Calculus */
  kind: HvpKind
  status: 'preliminary' | 'final'
  pdf: string | null
  generalText: string
}
export type Exam = {
  id: string
  subject: 'ma' | 'fy' | 'bop' | 'calc'
  year: number
  /** null for a practice set and for a section of the book */
  season: 'kevat' | 'syksy' | null
  /** a set of basic exercises on one topic instead of a past exam */
  practice?: PracticeSet
  /** the exercises of a section of a textbook instead of a past exam */
  book?: BookSection
  label: string
  date: string | null
  source: string | null
  viewer: string | null
  hvp: HvpInfo | null
  boundaries: Boundaries | null
  introHtml: string
  parts: { id: string; title: string; answerCount: number | null; instructionHtml: string; /** Calculus */ instruction?: Place[]; questions: Question[] }[]
}

const base = import.meta.env.BASE_URL

async function load<T>(name: string): Promise<T> {
  const r = await fetch(`${base}data/${name}.json`)
  if (!r.ok) throw new Error(r.statusText)
  return r.json()
}

let indexPromise: Promise<Index> | null = null
export function loadIndex(): Promise<Index> {
  indexPromise ??= Promise.all([load<Index>('index'), loadSets()]).then(([index, sets]) => expandIndex(index, sets))
  return indexPromise
}

let setsPromise: Promise<CalcSet[]> | null = null
const loadSets = () => (setsPromise ??= load<CalcSet[]>('calculus'))

async function loadCalculus(id: string): Promise<Exam> {
  const [sets, places] = await Promise.all([loadSets(), load<CalcPlaces>(`exams/${id}`)])
  return expandExam(sets.find((s) => s.id === id)!, places)
}

const examCache = new Map<string, Promise<Exam>>()
export function loadExam(id: string): Promise<Exam> {
  let p = examCache.get(id)
  if (!p) {
    p = id.startsWith('calc-') ? loadCalculus(id) : load<Exam>(`exams/${id}`)
    examCache.set(id, p)
  }
  return p
}

function useAsync<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [state, setState] = useState<{ data?: T; error?: unknown }>({})
  useEffect(() => {
    let alive = true
    setState({})
    fn().then(
      (data) => alive && setState({ data }),
      (error) => alive && setState({ error }),
    )
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return state
}

export const useIndex = () => useAsync(loadIndex, [])
export const useExam = (id: string | undefined) => useAsync(() => (id ? loadExam(id) : Promise.reject('no id')), [id])

export function findQuestion(exam: Exam, number: number) {
  for (const p of exam.parts) for (const q of p.questions) if (q.number === number) return q
  return undefined
}
export function allQuestions(exam: Exam) {
  return exam.parts.flatMap((p) => p.questions)
}
