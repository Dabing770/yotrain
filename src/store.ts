import { useSyncExternalStore } from 'react'
import { del, get, getMany, keys, setMany } from 'idb-keyval'
import type { Lang } from './i18n'

// ---------------------------------------------------------------- settings
export type Settings = {
  lang: Lang
  /** the subject shown on the overview, library, review and history pages */
  subject: 'ma' | 'fy' | 'bop' | 'calc'
  theme: 'system' | 'light' | 'dark'
  apiKey: string
  model: string
  /** model that accepts pictures; used when a question or answer has pictures ('' = never send pictures) */
  visionModel: string
  baseUrl: string
  feedbackLang: Lang | 'ui'
  /** GitHub token (Gists read/write) for syncing records between devices */
  syncToken: string
  syncGistId: string
  syncAuto: boolean
  lastSyncAt: number
  /** exam on the overview: '' = the next one, 'none' = no countdown, else an exam event id */
  homeExam: string
  /**
   * an answer page untouched for 5 minutes, or back after 5 minutes or more away: ask whether that time was
   * study (on paper, a video, a book, …) or a break
   */
  askAway: boolean
  /** the level last chosen for a new multiple-choice set */
  quizLevel: Record<'ma' | 'fy', 'yo' | 'easy'>
}

const SETTINGS_KEY = 'yotrain.settings.v1'
const defaultLang = (): Lang => {
  const l = (navigator.language || 'en').slice(0, 2)
  return l === 'zh' ? 'zh' : l === 'fi' ? 'fi' : 'en'
}
const DEFAULT_SETTINGS: Settings = {
  lang: defaultLang(),
  subject: 'ma',
  theme: 'system',
  apiKey: '',
  model: 'deepseek-chat',
  visionModel: 'deepseek-flash',
  baseUrl: 'https://api.deepseek.com',
  feedbackLang: 'ui',
  syncToken: '',
  syncGistId: '',
  syncAuto: true,
  lastSyncAt: 0,
  homeExam: '',
  askAway: true,
  quizLevel: { ma: 'yo', fy: 'yo' },
}

function loadSettings(): Settings {
  let s = DEFAULT_SETTINGS
  try {
    s = { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') }
  } catch {
    // the defaults
  }
  // a subject that the site no longer has: most pages could not be shown
  if (!['ma', 'fy', 'bop', 'calc'].includes(s.subject)) s = { ...s, subject: DEFAULT_SETTINGS.subject }
  return s
}

let settings = loadSettings()
const settingsSubs = new Set<() => void>()
export function updateSettings(patch: Partial<Settings>) {
  settings = { ...settings, ...patch }
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
  settingsSubs.forEach((f) => f())
}
export function getSettings() {
  return settings
}
export function useSettings(): [Settings, (p: Partial<Settings>) => void] {
  const s = useSyncExternalStore(
    (f) => (settingsSubs.add(f), () => settingsSubs.delete(f)),
    () => settings,
  )
  return [s, updateSettings]
}

// ---------------------------------------------------------------- records
export type PartScore = { label: string; score: number; max: number; comment?: string }
export type Grade = {
  score: number
  max: number
  summary: string
  parts: PartScore[]
  mistakes: string[]
  suggestions: string[]
  solution: string
  model: string
  at: number
  /** which official grading instructions the grader saw */
  hvp?: 'xml' | 'pdf' | 'own' | 'book' | 'similar' | 'answer' | 'none'
  /** other solution methods (Markdown) */
  alternatives?: { title: string; solution: string }[]
  /** pictures (question figures + answer screenshots) the grader saw, of how many */
  images?: { sent: number; total: number }
  /** points that come from the official answer key, not from the AI: the whole question, or its choice items */
  key?: 'full' | 'part'
}

/** Chosen option of every choice group in the question text, null = not answered */
export type Choices = (number | null)[]

export type Attempt = {
  id: string
  questionId: string
  examId: string
  mode: 'practice' | 'mock'
  mockId?: string
  startedAt: number
  submittedAt: number
  durationSec: number
  answerHtml: string
  answerText: string
  maxPoints: number
  grade?: Grade
  manualScore?: number
  /** number of AI hints used before submitting */
  hintsUsed?: number
  choices?: Choices
  /** choice items scored with the official key; the rest of the question still needs grading */
  keyed?: PartScore[]
  /**
   * the part of durationSec that is not in the study log (counted before the log existed, or on a
   * device without it); booked on the day the answer was handed in. Absent: all of it.
   */
  unloggedSec?: number
  updatedAt?: number
}

/** `html` is the editor's part, `blanks` and `choices` the fields in the question, `text` all together */
export type MockAnswer = { html: string; text: string; blanks?: string[]; choices?: Choices }
export type Mock = {
  id: string
  examId: string
  startedAt: number
  endsAt: number
  partAReturnedAt?: number
  /** taking a break since then; the countdown stands still until it ends */
  pausedAt?: number
  /** total length of finished breaks, ms */
  restMs?: number
  submittedAt?: number
  answers: Record<string, MockAnswer>
  /** seconds spent on each question (while it was open and the tab visible) */
  times?: Record<string, number>
  /** attempt ids created at submit, by question id */
  attemptIds?: Record<string, string>
  /** seconds on its questions that are not in the study log, booked on the day it started; absent: all of them */
  unloggedSec?: number
  updatedAt?: number
}

/** `unloggedSec`: as in Attempt, booked on the day the draft was last saved */
export type Draft = { html: string; text: string; updatedAt: number; elapsedSec: number; unloggedSec?: number; blanks?: string[]; choices?: Choices }

/** What study time was spent on: a question, a mock exam, or something away from the site (a video, a book). */
export type StudyKind = 'q' | 'mock' | 'away'
/** The subjects of the site, and 'other' for time away on anything else (S2, …). */
export type StudySubject = 'ma' | 'fy' | 'bop' | 'calc' | 'other'
export const STUDY_SUBJECTS: StudySubject[] = ['ma', 'fy', 'bop', 'calc', 'other']
/**
 * One span of study, on the clock: the study log. Answer pages and mocks write a span for every stretch
 * of counted seconds; time away is added when the user says it was study.
 */
export type StudySeg = {
  id: string
  kind: StudyKind
  /** question id ('q') or mock id ('mock') */
  ref?: string
  subject: StudySubject
  start: number
  end: number
  /** seconds that count: on a page only those with it in view; away, the whole span */
  sec: number
  note?: string
  updatedAt: number
}

export type Hint = { text: string; at: number }

/** One multiple-choice question written by the AI. `id` stays the same when the question is done again. */
export type QuizItem = {
  id: string
  /** a module of physics ('fy1' … 'fy8') or a maths topic ('der'); it tells the subject of the set */
  topic: string
  /** course topic, e.g. "4.2", and its name; in maths there is only the name, and the code is '' */
  code: string
  title: string
  /** Markdown with LaTeX, in Finnish */
  q: string
  options: string[]
  /** index of the right option */
  answer: number
  /** explanation, in the language chosen for feedback */
  why: string
  /** below exam level: it stays out of the radar chart */
  easy?: boolean
  /** marked by the user as faulty: it counts nowhere */
  bad?: boolean
}
/** A set of multiple-choice questions on one subject, kept apart from the exam answers. */
export type Quiz = {
  id: string
  createdAt: number
  model: string
  items: QuizItem[]
  /** chosen option of every item, null = not answered */
  picks: Choices
  elapsedSec: number
  submittedAt?: number
  /** wrong questions of earlier sets done again */
  redo?: boolean
  updatedAt: number
}

/** A step of a simulation lesson: done on one's own, or only looked up in the example so far. */
export type SimStep = { how: 'own' | 'shown'; at: number }
/** The experiment of one step as it was left: parameters, arrows, wires, readings, answers. Plain data. */
export type SimWork = {
  s: Record<string, unknown>
  /** which set of numbers: 0 = the lesson's own, then new ones after every example */
  n: number
  /** checks that were not right yet */
  tries: number
  /** the hint is open */
  hint?: boolean
  /** the example is on the screen */
  shown?: boolean
}
/** Progress in one simulation lesson, by lesson id ("fy5-kaarteessa"). */
export type Sim = {
  id: string
  /** of this record; the lesson has its own version */
  schemaVersion: 1
  lessonVersion: number
  /** where to go on */
  step: string
  /** by step id */
  work: Record<string, SimWork>
  steps: Record<string, SimStep>
  updatedAt: number
}

/** A calendar date on the user's clock, never a timestamp with an offset. */
export type ExamEvent = { id: string; name: string; date: string; updatedAt: number }

export function validExamDate(date: string): boolean {
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(date)) return false
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10) === date
}

/**
 * Planned rest: the days `from` … `to` (no end: until further notice), or only one weekday of them.
 * A rest day neither breaks the streak nor adds to it.
 */
export type Rest = {
  id: string
  /** local dates "2026-12-24" */
  from: string
  to?: string
  /** 0 = Monday */
  weekday?: number
  updatedAt: number
}

export type Db = {
  attempts: Attempt[]
  mocks: Mock[]
  drafts: Record<string, Draft>
  favorites: string[]
  /** when the favorites list last changed (sync: newer list wins) */
  favoritesAt?: number
  /** AI hints for the question being worked on, by question id */
  hints: Record<string, { list: Hint[]; updatedAt: number }>
  /** deletions, so that sync does not bring items back: key -> time */
  deleted: Record<string, number>
  /** questions taken out of the wrong-answer book by hand; `at` = the answer it was taken out at */
  dismissed: Record<string, { at: number; updatedAt: number }>
  /**
   * days with enough study for the flame (local date "2026-12-17"), kept on their own so that moving or
   * deleting a record never breaks the streak; `goal` = the seconds it took. Entries without it are from
   * the time when a minute was enough and no longer count.
   */
  lit: Record<string, { updatedAt: number; goal?: number }>
  examEvents: Record<string, ExamEvent>
  /** the study log, by id */
  study: Record<string, StudySeg>
  /** multiple-choice sets, by id */
  quizzes: Record<string, Quiz>
  /** simulation lessons, by lesson id */
  sims: Record<string, Sim>
  /** planned rest days, by id */
  rests: Record<string, Rest>
}

/** Until 2026-12 everything was one value under this key. */
const V1_KEY = 'yotrain.db.v1'
/**
 * Now every field of Db has its own key ("yotrain.db.v2.attempts", …), and a save writes only the
 * fields that changed: typing in a draft no longer rewrites every answer and photo.
 */
const PREFIX = 'yotrain.db.v2.'
const EMPTY: Db = { attempts: [], mocks: [], drafts: {}, favorites: [], hints: {}, deleted: {}, dismissed: {}, lit: {}, examEvents: {}, study: {}, quizzes: {}, sims: {}, rests: {} }

let db: Db = EMPTY
let loaded = false
/** Only after the stored records were read: a failed read must never overwrite them with empty lists. */
let canSave = false
/** The browser did not take the last save (no room, or storage is off). */
let refused = false
const dbSubs = new Set<() => void>()
let saveTimer: number | undefined

/** What IndexedDB holds, by reference: a field is saved again only when its object changed. */
const saved: Record<string, unknown> = {}
/** Marks a field whose save failed, so that the next save writes it again. */
const UNSAVED = Symbol('unsaved')

function remember(value: Db) {
  for (const k of Object.keys(saved)) delete saved[k]
  Object.assign(saved, value)
}

export async function initDb() {
  canSave = false
  try {
    const parts = (await keys()).filter((k): k is string => typeof k === 'string' && k.startsWith(PREFIX))
    if (parts.length) {
      const values = await getMany(parts)
      const stored: Record<string, unknown> = {}
      parts.forEach((k, i) => values[i] !== undefined && (stored[k.slice(PREFIX.length)] = values[i]))
      db = { ...EMPTY, ...stored }
      remember(db)
    } else {
      const old = (await get(V1_KEY)) as Db | undefined
      if (old) {
        db = { ...EMPTY, ...old }
        // One transaction: either every field is written, or the old value is read again next time.
        await setMany(Object.entries(db).map(([k, v]) => [PREFIX + k, v]))
        remember(db)
        await del(V1_KEY).catch(() => {})
      } else remember(EMPTY) // nothing stored yet: write only what changes
    }
    canSave = true
  } catch (e) {
    console.error('IndexedDB load failed', e)
  }
  loaded = true
  dbSubs.forEach((f) => f())
  // records added before loading on a first visit
  void flush()
}

/** Write the fields that changed since the last save. Nothing is written before the stored records are loaded. */
function flush(): Promise<void> {
  window.clearTimeout(saveTimer)
  saveTimer = undefined
  if (!canSave) return Promise.resolve()
  const changed = [...new Set([...Object.keys(db), ...Object.keys(saved)])].filter((k) => db[k as keyof Db] !== saved[k])
  if (!changed.length) return Promise.resolve()
  const values = changed.map((k) => db[k as keyof Db])
  changed.forEach((k, i) => (saved[k] = values[i]))
  // undefined is stored as it is (e.g. favoritesAt); loading skips it
  return setMany(changed.map((k, i) => [PREFIX + k, values[i]])).then(
    () => setRefused(false),
    (e) => {
      console.error('IndexedDB save failed', e)
      changed.forEach((k, i) => saved[k] === values[i] && (saved[k] = UNSAVED))
      setRefused(true)
    },
  )
}

function setRefused(v: boolean) {
  if (refused === v) return
  refused = v
  dbSubs.forEach((f) => f())
}

function commit(next: Db, immediate = false) {
  db = next
  dbSubs.forEach((f) => f())
  window.clearTimeout(saveTimer)
  if (immediate) return flush()
  saveTimer = window.setTimeout(flush, 400)
}

// Mobile browsers often skip beforeunload: also save when the tab is hidden or closed.
window.addEventListener('beforeunload', flush)
window.addEventListener('pagehide', flush)
if (typeof document !== 'undefined')
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flush())

export function useDb(): Db {
  return useSyncExternalStore((f) => (dbSubs.add(f), () => dbSubs.delete(f)), () => db)
}
export function useDbLoaded() {
  return useSyncExternalStore((f) => (dbSubs.add(f), () => dbSubs.delete(f)), () => loaded)
}
/** False when nothing can be kept in this browser: the work goes on, but closing the page loses it. */
export function useStored() {
  return useSyncExternalStore((f) => (dbSubs.add(f), () => dbSubs.delete(f)), () => !loaded || (canSave && !refused))
}
export function getDb() {
  return db
}
/** Subscribe to every record change (used by sync). */
export function onDbChange(f: () => void) {
  dbSubs.add(f)
  return () => dbSubs.delete(f)
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)

const tomb = (keys: string[]) => {
  const now = Date.now()
  return { ...db.deleted, ...Object.fromEntries(keys.map((k) => [k, now])) }
}

export const actions = {
  saveExamEvent(input: { id?: string; name: string; date: string }) {
    const name = input.name.trim()
    if (!name || name.length > 80 || !validExamDate(input.date)) return
    // A second device may have deleted the event while the form was open.
    if (input.id !== undefined && !Object.hasOwn(db.examEvents, input.id)) return
    const id = input.id ?? uid()
    const updatedAt = Math.max(Date.now(), (db.examEvents[id]?.updatedAt ?? 0) + 1)
    const event = { id, name, date: input.date, updatedAt }
    commit({ ...db, examEvents: { ...db.examEvents, [id]: event } }, true)
    return event
  },
  deleteExamEvent(id: string) {
    if (!Object.hasOwn(db.examEvents, id)) return
    const examEvents = { ...db.examEvents }
    const at = Math.max(Date.now(), examEvents[id].updatedAt)
    delete examEvents[id]
    commit({ ...db, examEvents, deleted: { ...db.deleted, [`examEvent:${id}`]: at } }, true)
  },
  saveDraft(qid: string, draft: Draft) {
    commit({ ...db, drafts: { ...db.drafts, [qid]: draft } })
  },
  clearDraft(qid: string) {
    const drafts = { ...db.drafts }
    delete drafts[qid]
    commit({ ...db, drafts, deleted: tomb([`draft:${qid}`]) })
  },
  addAttempt(a: Attempt) {
    commit({ ...db, attempts: [...db.attempts, { ...a, updatedAt: Date.now() }] }, true)
  },
  updateAttempt(id: string, patch: Partial<Attempt>) {
    const now = Date.now()
    commit({ ...db, attempts: db.attempts.map((a) => (a.id === id ? { ...a, ...patch, updatedAt: now } : a)) }, true)
  },
  deleteAttempt(id: string) {
    commit({ ...db, attempts: db.attempts.filter((a) => a.id !== id), deleted: tomb([`attempt:${id}`]) }, true)
  },
  toggleFavorite(qid: string) {
    const has = db.favorites.includes(qid)
    commit(
      { ...db, favorites: has ? db.favorites.filter((x) => x !== qid) : [...db.favorites, qid], favoritesAt: Date.now() },
      true,
    )
  },
  addHint(qid: string, text: string) {
    const now = Date.now()
    const cur = db.hints[qid]?.list ?? []
    commit({ ...db, hints: { ...db.hints, [qid]: { list: [...cur, { text, at: now }], updatedAt: now } } }, true)
  },
  clearHints(qid: string) {
    if (!db.hints[qid]) return
    const hints = { ...db.hints }
    delete hints[qid]
    commit({ ...db, hints, deleted: tomb([`hints:${qid}`]) }, true)
  },
  /** Take a question out of the wrong-answer book (until a later answer loses points again). */
  dismissWrong(qid: string, at: number) {
    commit({ ...db, dismissed: { ...(db.dismissed ?? {}), [qid]: { at, updatedAt: Date.now() } } }, true)
  },
  undismissWrong(qid: string) {
    if (!db.dismissed?.[qid]) return
    const dismissed = { ...db.dismissed }
    delete dismissed[qid]
    commit({ ...db, dismissed, deleted: tomb([`dismiss:${qid}`]) }, true)
  },
  /** Mark days as studied: day key -> when. Days already marked stay as they are. */
  lightDays(days: Record<string, number>, goal: number) {
    const fresh = Object.entries(days).filter(([k]) => !((db.lit[k]?.goal ?? 0) >= goal))
    if (!fresh.length) return
    commit({ ...db, lit: { ...db.lit, ...Object.fromEntries(fresh.map(([k, at]) => [k, { updatedAt: Math.max(at, (db.lit[k]?.updatedAt ?? 0) + 1), goal }])) } }, true)
  },
  addRest(input: Pick<Rest, 'from' | 'to' | 'weekday'>) {
    const id = uid()
    commit({ ...db, rests: { ...db.rests, [id]: { id, ...input, updatedAt: Date.now() } } }, true)
  },
  /** No more rest from `today` on. Rest days already behind stay, so that the streak does not break. */
  endRest(id: string, today: string) {
    const cur = db.rests[id]
    if (!cur) return
    const at = Math.max(Date.now(), cur.updatedAt + 1)
    if (cur.from < today) {
      const d = new Date(today + 'T00:00:00Z')
      d.setUTCDate(d.getUTCDate() - 1)
      const to = d.toISOString().slice(0, 10)
      commit({ ...db, rests: { ...db.rests, [id]: { ...cur, to, updatedAt: at } } }, true)
      return
    }
    const rests = { ...db.rests }
    delete rests[id]
    commit({ ...db, rests, deleted: { ...db.deleted, [`rest:${id}`]: at } }, true)
  },
  /** Write a span of the study log (a new one, or a longer version of one). */
  saveStudy(seg: StudySeg, immediate = false) {
    return commit({ ...db, study: { ...db.study, [seg.id]: seg } }, immediate)
  },
  deleteStudy(id: string) {
    if (!Object.hasOwn(db.study, id)) return
    const study = { ...db.study }
    const at = Math.max(Date.now(), study[id].updatedAt)
    delete study[id]
    commit({ ...db, study, deleted: { ...db.deleted, [`study:${id}`]: at } }, true)
  },
  addQuiz(quiz: Quiz) {
    commit({ ...db, quizzes: { ...db.quizzes, [quiz.id]: quiz } }, true)
  },
  updateQuiz(id: string, patch: Partial<Quiz>, immediate = false) {
    const cur = db.quizzes[id]
    if (!cur) return
    commit({ ...db, quizzes: { ...db.quizzes, [id]: { ...cur, ...patch, updatedAt: Math.max(Date.now(), cur.updatedAt + 1) } } }, immediate)
  },
  deleteQuiz(id: string) {
    if (!Object.hasOwn(db.quizzes, id)) return
    const quizzes = { ...db.quizzes }
    const at = Math.max(Date.now(), quizzes[id].updatedAt)
    delete quizzes[id]
    commit({ ...db, quizzes, deleted: { ...db.deleted, [`quiz:${id}`]: at } }, true)
  },
  /** Mark a question as faulty (or not), in every set it is in. */
  markQuizItem(itemId: string, bad: boolean) {
    const now = Date.now()
    const quizzes = { ...db.quizzes }
    for (const z of Object.values(quizzes))
      if (z.items.some((x) => x.id === itemId && !!x.bad !== bad))
        quizzes[z.id] = { ...z, items: z.items.map((x) => (x.id === itemId ? { ...x, bad: bad || undefined } : x)), updatedAt: Math.max(now, z.updatedAt + 1) }
    commit({ ...db, quizzes }, true)
  },
  /** Write the progress in a simulation lesson; the time is set here. */
  saveSim(sim: Omit<Sim, 'updatedAt'>, immediate = false) {
    // later than the last version, and than a deletion a moment ago
    const updatedAt = Math.max(Date.now(), (db.sims[sim.id]?.updatedAt ?? 0) + 1, (db.deleted[`sim:${sim.id}`] ?? 0) + 1)
    commit({ ...db, sims: { ...db.sims, [sim.id]: { ...sim, updatedAt } } }, immediate)
  },
  /** Forget the progress in these lessons (all of them by default); answers and study time stay. */
  deleteSims(ids = Object.keys(db.sims)) {
    const sims = { ...db.sims }
    const deleted = { ...db.deleted }
    for (const id of ids) {
      if (!Object.hasOwn(sims, id)) continue
      deleted[`sim:${id}`] = Math.max(Date.now(), sims[id].updatedAt)
      delete sims[id]
    }
    commit({ ...db, sims, deleted }, true)
  },
  startMock(examId: string): Mock {
    const now = Date.now()
    const m: Mock = { id: uid(), examId, startedAt: now, endsAt: now + 6 * 3600 * 1000, answers: {}, unloggedSec: 0, updatedAt: now }
    commit({ ...db, mocks: [...db.mocks, m] }, true)
    return m
  },
  updateMock(id: string, patch: Partial<Mock>, immediate = false) {
    const now = Date.now()
    commit({ ...db, mocks: db.mocks.map((m) => (m.id === id ? { ...m, ...patch, updatedAt: now } : m)) }, immediate)
  },
  pauseMock(id: string) {
    const m = db.mocks.find((x) => x.id === id)
    if (!m || m.pausedAt || m.submittedAt) return
    actions.updateMock(id, { pausedAt: Date.now() }, true)
  },
  /** End the break and move the deadline back by its length. */
  resumeMock(id: string) {
    const m = db.mocks.find((x) => x.id === id)
    if (!m?.pausedAt) return
    const rest = Math.max(0, Date.now() - m.pausedAt)
    actions.updateMock(id, { pausedAt: undefined, endsAt: m.endsAt + rest, restMs: (m.restMs ?? 0) + rest }, true)
  },
  /** A break without the button, told afterwards: the deadline moves back by its length all the same. */
  restMock(id: string, ms: number) {
    const m = db.mocks.find((x) => x.id === id)
    if (!m || m.submittedAt || m.pausedAt || !(ms > 0)) return
    actions.updateMock(id, { endsAt: m.endsAt + ms, restMs: (m.restMs ?? 0) + ms }, true)
  },
  setMockAnswer(id: string, qid: string, ans: MockAnswer) {
    const now = Date.now()
    commit({
      ...db,
      mocks: db.mocks.map((m) => (m.id === id ? { ...m, answers: { ...m.answers, [qid]: ans }, updatedAt: now } : m)),
    })
  },
  deleteMock(id: string) {
    const gone = db.attempts.filter((a) => a.mockId === id).map((a) => `attempt:${a.id}`)
    commit(
      {
        ...db,
        mocks: db.mocks.filter((m) => m.id !== id),
        attempts: db.attempts.filter((a) => a.mockId !== id),
        deleted: tomb([`mock:${id}`, ...gone]),
      },
      true,
    )
  },
  replaceAll(next: Partial<Db>) {
    commit({ ...EMPTY, ...next } as Db, true)
  },
  /** Delete every record (also on synced devices, through tombstones). */
  async clearAll() {
    const keys = [
      ...db.attempts.map((a) => `attempt:${a.id}`),
      ...db.mocks.map((m) => `mock:${m.id}`),
      ...Object.keys(db.drafts).map((q) => `draft:${q}`),
      ...Object.keys(db.hints).map((q) => `hints:${q}`),
      ...Object.keys(db.dismissed ?? {}).map((q) => `dismiss:${q}`),
      ...Object.keys(db.lit).map((k) => `lit:${k}`),
    ]
    for (const seg of Object.values(db.study)) keys.push(`study:${seg.id}`)
    const deleted = tomb(keys)
    for (const z of Object.values(db.quizzes)) deleted[`quiz:${z.id}`] = Math.max(Date.now(), z.updatedAt)
    for (const x of Object.values(db.sims)) deleted[`sim:${x.id}`] = Math.max(Date.now(), x.updatedAt)
    for (const r of Object.values(db.rests)) deleted[`rest:${r.id}`] = Math.max(Date.now(), r.updatedAt)
    for (const event of Object.values(db.examEvents)) deleted[`examEvent:${event.id}`] = Math.max(Date.now(), event.updatedAt)
    await commit({ ...EMPTY, favoritesAt: Date.now(), deleted }, true)
  },
}

// ---------------------------------------------------------------- derived
export function attemptScore(a: Attempt): number | undefined {
  return a.manualScore ?? a.grade?.score
}

export type QStatus = { attempts: number; best?: number; last?: number; max: number; timeSec: number }

/** Attempts grouped by question, built once per version of the attempts list (lists show hundreds of questions). */
const byQuestion = new WeakMap<Attempt[], Map<string, Attempt[]>>()
/** The attempts at one question; do not change the returned array. */
export function attemptsAt(dbv: Db, qid: string): readonly Attempt[] {
  let index = byQuestion.get(dbv.attempts)
  if (!index) {
    index = new Map()
    for (const a of dbv.attempts) {
      const list = index.get(a.questionId)
      if (list) list.push(a)
      else index.set(a.questionId, [a])
    }
    byQuestion.set(dbv.attempts, index)
  }
  return index.get(qid) ?? []
}

export function questionStatus(dbv: Db, qid: string, max: number): QStatus {
  const list = attemptsAt(dbv, qid)
  const scores = list.map(attemptScore).filter((s): s is number => s !== undefined)
  const sorted = [...list].sort((a, b) => b.submittedAt - a.submittedAt)
  return {
    attempts: list.length,
    best: scores.length ? Math.max(...scores) : undefined,
    last: sorted.length ? attemptScore(sorted[0]) : undefined,
    max,
    timeSec: list.reduce((n, a) => n + (a.durationSec || 0), 0),
  }
}

/** 'new' | 'done' (no score) | 'good' | 'ok' | 'weak' */
export function statusTone(s: QStatus): 'new' | 'done' | 'good' | 'ok' | 'weak' {
  if (!s.attempts) return 'new'
  if (s.best === undefined) return 'done'
  const r = s.best / s.max
  return r >= 0.75 ? 'good' : r >= 0.5 ? 'ok' : 'weak'
}

/** Seconds left; stands still during a break. */
export const mockLeft = (m: Mock, now: number) => Math.max(0, (m.endsAt - (m.pausedAt ?? now)) / 1000)
/** Length of a submitted mock without its breaks, in seconds. */
export const mockDuration = (m: Mock) => (m.submittedAt ? Math.max(0, m.submittedAt - m.startedAt - (m.restMs ?? 0)) / 1000 : 0)

export function activeMock(dbv: Db): Mock | undefined {
  return dbv.mocks.find((m) => !m.submittedAt)
}
