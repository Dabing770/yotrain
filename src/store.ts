import { useSyncExternalStore } from 'react'
import { get, set, del } from 'idb-keyval'
import type { Lang } from './i18n'

// ---------------------------------------------------------------- settings
export type Settings = {
  lang: Lang
  theme: 'system' | 'light' | 'dark'
  apiKey: string
  model: string
  baseUrl: string
  feedbackLang: Lang | 'ui'
}

const SETTINGS_KEY = 'yotrain.settings.v1'
const defaultLang = (): Lang => {
  const l = (navigator.language || 'en').slice(0, 2)
  return l === 'zh' ? 'zh' : l === 'fi' ? 'fi' : 'en'
}
const DEFAULT_SETTINGS: Settings = {
  lang: defaultLang(),
  theme: 'system',
  apiKey: '',
  model: 'deepseek-chat',
  baseUrl: 'https://api.deepseek.com',
  feedbackLang: 'ui',
}

function loadSettings(): Settings {
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') }
  } catch {
    return DEFAULT_SETTINGS
  }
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
  hvp?: 'xml' | 'pdf' | 'none'
}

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
}

export type MockAnswer = { html: string; text: string }
export type Mock = {
  id: string
  examId: string
  startedAt: number
  endsAt: number
  partAReturnedAt?: number
  submittedAt?: number
  answers: Record<string, MockAnswer>
  /** seconds spent on each question (while it was open and the tab visible) */
  times?: Record<string, number>
  /** attempt ids created at submit, by question id */
  attemptIds?: Record<string, string>
}

export type Draft = { html: string; text: string; updatedAt: number; elapsedSec: number }

export type Db = {
  attempts: Attempt[]
  mocks: Mock[]
  drafts: Record<string, Draft>
  favorites: string[]
}

const DB_KEY = 'yotrain.db.v1'
const EMPTY: Db = { attempts: [], mocks: [], drafts: {}, favorites: [] }

let db: Db = EMPTY
let loaded = false
const dbSubs = new Set<() => void>()
let saveTimer: number | undefined

export async function initDb() {
  try {
    const stored = (await get(DB_KEY)) as Db | undefined
    if (stored) db = { ...EMPTY, ...stored }
  } catch (e) {
    console.error('IndexedDB load failed', e)
  }
  loaded = true
  dbSubs.forEach((f) => f())
}

function commit(next: Db, immediate = false) {
  db = next
  dbSubs.forEach((f) => f())
  window.clearTimeout(saveTimer)
  const save = () => set(DB_KEY, db).catch((e) => console.error('IndexedDB save failed', e))
  if (immediate) save()
  else saveTimer = window.setTimeout(save, 400)
}

window.addEventListener('beforeunload', () => {
  if (loaded) set(DB_KEY, db)
})

export function useDb(): Db {
  return useSyncExternalStore((f) => (dbSubs.add(f), () => dbSubs.delete(f)), () => db)
}
export function useDbLoaded() {
  return useSyncExternalStore((f) => (dbSubs.add(f), () => dbSubs.delete(f)), () => loaded)
}
export function getDb() {
  return db
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)

export const actions = {
  saveDraft(qid: string, draft: Draft) {
    commit({ ...db, drafts: { ...db.drafts, [qid]: draft } })
  },
  clearDraft(qid: string) {
    const drafts = { ...db.drafts }
    delete drafts[qid]
    commit({ ...db, drafts })
  },
  addAttempt(a: Attempt) {
    commit({ ...db, attempts: [...db.attempts, a] }, true)
  },
  updateAttempt(id: string, patch: Partial<Attempt>) {
    commit({ ...db, attempts: db.attempts.map((a) => (a.id === id ? { ...a, ...patch } : a)) }, true)
  },
  deleteAttempt(id: string) {
    commit({ ...db, attempts: db.attempts.filter((a) => a.id !== id) }, true)
  },
  toggleFavorite(qid: string) {
    const has = db.favorites.includes(qid)
    commit({ ...db, favorites: has ? db.favorites.filter((x) => x !== qid) : [...db.favorites, qid] }, true)
  },
  startMock(examId: string): Mock {
    const now = Date.now()
    const m: Mock = { id: uid(), examId, startedAt: now, endsAt: now + 6 * 3600 * 1000, answers: {} }
    commit({ ...db, mocks: [...db.mocks, m] }, true)
    return m
  },
  updateMock(id: string, patch: Partial<Mock>, immediate = false) {
    commit({ ...db, mocks: db.mocks.map((m) => (m.id === id ? { ...m, ...patch } : m)) }, immediate)
  },
  setMockAnswer(id: string, qid: string, ans: MockAnswer) {
    commit({
      ...db,
      mocks: db.mocks.map((m) => (m.id === id ? { ...m, answers: { ...m.answers, [qid]: ans } } : m)),
    })
  },
  deleteMock(id: string) {
    commit({ ...db, mocks: db.mocks.filter((m) => m.id !== id), attempts: db.attempts.filter((a) => a.mockId !== id) }, true)
  },
  replaceAll(next: Db) {
    commit({ ...EMPTY, ...next }, true)
  },
  async clearAll() {
    await del(DB_KEY)
    commit({ ...EMPTY }, true)
  },
}

// ---------------------------------------------------------------- derived
export function attemptScore(a: Attempt): number | undefined {
  return a.manualScore ?? a.grade?.score
}

export type QStatus = { attempts: number; best?: number; last?: number; max: number; timeSec: number }

export function questionStatus(dbv: Db, qid: string, max: number): QStatus {
  const list = dbv.attempts.filter((a) => a.questionId === qid)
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

export function activeMock(dbv: Db): Mock | undefined {
  return dbv.mocks.find((m) => !m.submittedAt)
}
