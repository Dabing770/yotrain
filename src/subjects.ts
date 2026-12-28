import { useMemo } from 'react'
import { useIndex, type Index } from './data'
import type { Lang } from './i18n'
import { useDb, useSettings, type Db, type StudySeg } from './store'

/** The subjects of the exam: past papers, mocks, the multiple-choice sets, the grade forecast and the coach. */
export type ExamSubject = 'ma' | 'fy'
export const EXAM_SUBJECTS: ExamSubject[] = ['ma', 'fy']
/** And the exercises of two textbooks, each a subject of its own: nothing of them counts as maths. */
export type BookSubject = 'bop' | 'calc'
export const BOOK_SUBJECTS: BookSubject[] = ['bop', 'calc']
export type Subject = ExamSubject | BookSubject
export const SUBJECTS: Subject[] = [...EXAM_SUBJECTS, ...BOOK_SUBJECTS]
export const isBook = (s: string): s is BookSubject => s === 'bop' || s === 'calc'

/** Official name of the exam, and the short one for the switch and for lists with several subjects. */
export const SUBJECT_EXAM: Record<Subject, string> = { ma: 'Matematiikka, pitkä oppimäärä', fy: 'Fysiikka', bop: 'Book of Proof', calc: 'Calculus' }
export const SUBJECT_NAME: Record<Subject, Record<Lang, string>> = {
  ma: { zh: '数学', fi: 'Matematiikka', en: 'Math' },
  fy: { zh: '物理', fi: 'Fysiikka', en: 'Physics' },
  bop: { zh: 'Book of Proof', fi: 'Book of Proof', en: 'Book of Proof' },
  calc: { zh: 'Calculus', fi: 'Calculus', en: 'Calculus' },
}
/** Where there is little room. */
export const SUBJECT_SHORT: Record<Subject, Record<Lang, string>> = { ...SUBJECT_NAME, bop: { zh: '证明', fi: 'Proof', en: 'Proof' }, calc: { zh: '微积分', fi: 'Calculus', en: 'Calculus' } }
/** In the top bar, where the four of them share a line with the menu, the clock and the flame. */
export const SUBJECT_TINY: Record<Subject, Record<Lang, string>> = {
  ma: { zh: '数学', fi: 'MA', en: 'Math' },
  fy: { zh: '物理', fi: 'FY', en: 'Phys' },
  bop: { zh: '证明', fi: 'Proof', en: 'Proof' },
  calc: { zh: '微积分', fi: 'Calc', en: 'Calc' },
}

/** Exam and question ids tell the subject: "fy-2026-kevat-1" is physics, "bop-1-2-3" Book of Proof, "calc-2-7-5" Calculus, "2026-kevat-1" maths. */
export const subjectOf = (id: string): Subject => (id.startsWith('fy-') ? 'fy' : id.startsWith('bop-') ? 'bop' : id.startsWith('calc-') ? 'calc' : 'ma')

/** Basic exercises (practice sets) have ids like "fy-harj-3-2-5"; everything else is a past exam. */
export const isPractice = (id: string) => id.startsWith('fy-harj-')

/** Only the past exams, or only the practice sets, of an index. */
export const pickGroup = (index: Index, practice: boolean): Index => ({
  ...index,
  exams: index.exams.filter((e) => !!e.practice === practice),
  questions: index.questions.filter((q) => isPractice(q.id) === practice),
})

/** Parts of an exam; in a textbook whether it has a solution. */
export const PARTS: Record<Subject, string[]> = { ma: ['A', 'B1', 'B2'], fy: ['1', '2', '3'], bop: ['solved', 'unsolved'], calc: ['solved', 'unsolved'] }
/** Difficulty levels of the practice sets. */
export const LEVELS = ['h1', 'h2', 'h3']

/** The spans of the study log that pass `keep`. */
const pickStudy = (db: Db, keep: (g: StudySeg) => boolean) => Object.fromEntries(Object.entries(db.study ?? {}).filter(([, g]) => keep(g)))

/** A span of an answer page on a basic exercise. */
const onPractice = (g: StudySeg) => g.kind === 'q' && !!g.ref && isPractice(g.ref)

export function subjectDb(db: Db, s: Subject): Db {
  const own = (id: string) => subjectOf(id) === s
  const pick = <T,>(r: Record<string, T> | undefined) => Object.fromEntries(Object.entries(r ?? {}).filter(([id]) => own(id)))
  return {
    ...db,
    attempts: db.attempts.filter((a) => own(a.questionId)),
    mocks: db.mocks.filter((m) => own(m.examId)),
    favorites: db.favorites.filter(own),
    drafts: pick(db.drafts),
    hints: pick(db.hints),
    dismissed: pick(db.dismissed),
    study: pickStudy(db, (g) => g.subject === s),
  }
}

/** Only the time away spent on other subjects (S2, …): the site's own records are all of one of its subjects. */
export function otherDb(db: Db): Db {
  return { ...db, attempts: [], mocks: [], drafts: {}, favorites: [], hints: {}, dismissed: {}, study: pickStudy(db, (g) => g.subject === 'other') }
}

/**
 * Only the work on the practice sets, or everything else: past exams, mocks, and time away (a video on
 * the subject is not one of the basic exercises).
 */
export function groupDb(db: Db, practice: boolean): Db {
  return {
    ...db,
    attempts: db.attempts.filter((a) => isPractice(a.questionId) === practice),
    drafts: Object.fromEntries(Object.entries(db.drafts).filter(([id]) => isPractice(id) === practice)),
    mocks: practice ? [] : db.mocks,
    study: pickStudy(db, (g) => onPractice(g) === practice),
  }
}

export function useSubject(): Subject {
  return useSettings()[0].subject
}

/** The same for what only the exam subjects have: a textbook belongs to neither, and maths is the nearer one. */
export function useExamSubject(): ExamSubject {
  const s = useSubject()
  return isBook(s) ? 'ma' : s
}

/** The records of the chosen subject only. */
export function useSubjectDb(): Db {
  const db = useDb()
  const s = useSubject()
  return useMemo(() => subjectDb(db, s), [db, s])
}

/** The question index of the chosen subject only. */
export function useSubjectIndex(): { data?: Index; error?: unknown } {
  const { data, error } = useIndex()
  const s = useSubject()
  return useMemo(
    () => ({
      error,
      data: data && {
        ...data,
        exams: data.exams.filter((e) => e.subject === s),
        questions: data.questions.filter((q) => subjectOf(q.id) === s),
      },
    }),
    [data, error, s],
  )
}
