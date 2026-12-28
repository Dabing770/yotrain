import type { BookSection, Exam, ExamMeta, Index, Place, Question } from '../data'

/**
 * Calculus: Early Transcendentals, 7th edition, by James Stewart. The book is under copyright: the site has no text and no
 * picture of it, only where every exercise stands. The exercise itself is cut out of the reader's own PDF (lib/bookFile.ts).
 * Data: scripts/build-calculus.mjs.
 */
export type CalcSet = {
  id: string
  kind: NonNullable<BookSection['kind']>
  /** "2.7", an appendix "C", or for a review the chapter: "2" */
  code: string
  title: string
  chapter: number
  chapterTitle: string
  theory: { code: string; title: string; page: number }
  /** [page, how many exercises begin there] */
  pages: [number, number][]
  /** [page, numbers of the exercises answered there] */
  answers: number[][]
}
export type CalcPlaces = {
  /** the pieces of exercise 1, 2, … */
  items: Place[][]
  /** instructions for the exercises from … to … */
  leads: [number, number, Place[]][]
  /** the instruction of the whole set */
  intro: Place[]
  answers: Record<string, Place[]>
}

/** Between two pieces under each other, in points. */
export const GAP = 5
/** The size of a sheet with these pieces under each other, in points. */
export const pieceSize = (places: Place[]) => ({
  width: Math.max(...places.map(([, l, , r]) => r - l)),
  height: places.reduce((h, [, , t, , b]) => h + b - t, 0) + GAP * (places.length - 1),
})

/** What an exercise is worth is the site's own choice, the same as in Book of Proof. */
const POINTS = 6

function meta(s: CalcSet): ExamMeta {
  const count = s.pages.reduce((n, [, k]) => n + k, 0)
  return {
    id: s.id,
    subject: 'calc',
    book: { code: s.code, kind: s.kind, title: s.title, chapter: s.chapter, chapterTitle: s.chapterTitle, page: s.kind === 'sec' ? s.theory.page : s.pages[0][0], exercisePage: s.pages[0][0] },
    year: 0,
    season: null,
    label: `${s.code} ${s.title}`,
    date: null,
    boundaries: null,
    questionCount: count,
    parts: [{ id: 'x1', answerCount: null, questions: Array.from({ length: count }, (_, i) => i + 1) }],
  }
}

function questions(s: CalcSet) {
  const pages = s.pages.flatMap(([page, n]) => Array<number>(n).fill(page))
  const answer = new Map(s.answers.flatMap(([page, ...numbers]) => numbers.map((n) => [n, page] as const)))
  const topics = [`calc${s.chapter}`]
  return pages.map((page, i) => {
    const solutionPage = answer.get(i + 1)
    return { id: `${s.id}-${i + 1}`, number: i + 1, title: s.title, titleHtml: s.title, points: POINTS, part: solutionPage ? 'solved' : 'unsolved', topics, page, ...(solutionPage ? { solutionPage } : {}) }
  })
}

/** The index with the sets of the book after everything else. */
export function expandIndex(index: Index, sets: CalcSet[]): Index {
  return { ...index, exams: [...index.exams, ...sets.map(meta)], questions: [...index.questions, ...sets.flatMap((s) => questions(s).map((q) => ({ ...q, examId: s.id })))] }
}

export function expandExam(s: CalcSet, places: CalcPlaces): Exam {
  const { parts: _, questionCount: __, ...rest } = meta(s)
  const leadOf = (n: number) => places.leads.find(([from, to]) => n >= from && n <= to)?.[2] ?? places.intro
  const parts: Exam['parts'] = []
  for (const q of questions(s)) {
    const lead = leadOf(q.number)
    // exercises under one instruction stand together
    if (parts.at(-1)?.instruction !== lead) parts.push({ id: `x${parts.length + 1}`, title: '', answerCount: null, instructionHtml: '', instruction: lead, questions: [] })
    const answerPlaces = places.answers[q.number]
    const full: Question = { ...q, html: '', md: '', hvp: null, theory: s.theory, places: [...lead, ...places.items[q.number - 1]], ...(answerPlaces ? { answerPlaces } : {}) }
    parts.at(-1)!.questions.push(full)
  }
  return { ...rest, source: null, viewer: null, hvp: { kind: 'answer', status: 'final', pdf: null, generalText: '' }, introHtml: '', parts }
}
