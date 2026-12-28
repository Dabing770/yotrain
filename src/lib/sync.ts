// Sync records between devices through one secret GitHub Gist owned by the user.
// The token (Gists: read & write) stays in this browser's localStorage; the DeepSeek key is never uploaded.
import { mergeSims, readSims } from '../sim/progress'
import { actions, getDb, getSettings, onDbChange, updateSettings, validExamDate, type Attempt, type Db, type Mock, type Quiz, type Rest, type StudySeg } from '../store'

const API = 'https://api.github.com'
const FILE = 'yotrain-data.json'
const CALENDAR_FILE = 'yotrain-calendar.json'
const STUDY_FILE = 'yotrain-study.json'
const QUIZ_FILE = 'yotrain-quiz.json'
const SIM_FILE = 'yotrain-sim.json'
const REST_FILE = 'yotrain-rest.json'
const DESC = 'Yotrain sync (YO practice records)'

type SyncState = { status: 'idle' | 'syncing' | 'ok' | 'error'; error?: string; at?: number }
let state: SyncState = { status: 'idle' }
const subs = new Set<() => void>()
const setState = (s: SyncState) => {
  state = s
  subs.forEach((f) => f())
}
export const getSyncState = () => state
export const onSyncState = (f: () => void) => (subs.add(f), () => subs.delete(f))

// ------------------------------------------------------------------ merge
const stamp = (x: { updatedAt?: number; submittedAt?: number; startedAt?: number }) =>
  x.updatedAt ?? x.submittedAt ?? x.startedAt ?? 0

function mergeList<T extends { id: string }>(a: T[], b: T[], kind: string, deleted: Record<string, number>, time: (x: T) => number) {
  const map = new Map<string, T>()
  for (const x of [...a, ...b]) {
    const cur = map.get(x.id)
    if (!cur || time(x) > time(cur)) map.set(x.id, x)
  }
  return [...map.values()]
    .filter((x) => !(deleted[`${kind}:${x.id}`] >= time(x)))
    .sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0))
}

function mergeRecord<T>(a: Record<string, T>, b: Record<string, T>, kind: string, deleted: Record<string, number>, time: (x: T) => number) {
  const out: Record<string, T> = {}
  for (const src of [a, b])
    for (const [k, v] of Object.entries(src)) if (!out[k] || time(v) > time(out[k])) out[k] = v
  for (const k of Object.keys(out)) if (deleted[`${kind}:${k}`] >= time(out[k])) delete out[k]
  return out
}

/** JSON with sorted object keys, for comparing two copies. */
function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`
  if (v && typeof v === 'object')
    return `{${Object.keys(v as object)
      .sort()
      .filter((k) => (v as Record<string, unknown>)[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${stable((v as Record<string, unknown>)[k])}`)
      .join(',')}}`
  return JSON.stringify(v)
}
const BLANK: Db = { attempts: [], mocks: [], drafts: {}, favorites: [], hints: {}, deleted: {}, dismissed: {}, lit: {}, examEvents: {}, study: {}, quizzes: {}, sims: {}, rests: {} }
const canon = (x: Partial<Db>) => stable(mergeDb({ ...BLANK, ...x } as Db, {}))

/** Old backups omit the calendar. Reject malformed entries before changing local data. */
function readExamEvents(events: Db['examEvents'] = {}) {
  if (!events || typeof events !== 'object' || Array.isArray(events)) throw new Error('Invalid exam calendar')
  const out: Db['examEvents'] = {}
  for (const [id, event] of Object.entries(events)) {
    if (
      !/^[a-zA-Z0-9_-]+$/.test(id) || id in Object.prototype || event?.id !== id ||
      typeof event.name !== 'string' || !event.name.trim() || event.name.length > 80 ||
      typeof event.date !== 'string' || !validExamDate(event.date) ||
      !Number.isSafeInteger(event.updatedAt) || event.updatedAt < 0
    ) {
      throw new Error('Invalid exam calendar entry')
    }
    out[id] = { id, name: event.name.trim(), date: event.date, updatedAt: event.updatedAt }
  }
  return out
}

const KINDS = new Set(['q', 'mock', 'away'])
const SUBJECTS = new Set(['ma', 'fy', 'bop', 'calc', 'other'])
const time = (x: unknown) => typeof x === 'number' && Number.isFinite(x) && x >= 0

/** Spans of the study log from another copy: what is not a plausible span is left out. */
function readStudy(study: Db['study'] = {}) {
  const out: Db['study'] = {}
  if (!study || typeof study !== 'object' || Array.isArray(study)) return out
  for (const [id, g] of Object.entries(study) as [string, StudySeg][]) {
    if (
      !/^[a-zA-Z0-9_-]+$/.test(id) || id in Object.prototype || g?.id !== id ||
      !KINDS.has(g.kind) || !SUBJECTS.has(g.subject) || (g.ref !== undefined && typeof g.ref !== 'string') ||
      !time(g.start) || !time(g.end) || g.end < g.start || !time(g.sec) || g.sec > (g.end - g.start) / 1000 + 60 ||
      !time(g.updatedAt) || (g.note !== undefined && typeof g.note !== 'string')
    )
      continue
    out[id] = g
  }
  return out
}

const text = (x: unknown): x is string => typeof x === 'string'

/** Multiple-choice sets from another copy: what is not a complete set is left out. */
function readQuizzes(quizzes: Db['quizzes'] = {}) {
  const out: Db['quizzes'] = {}
  if (!quizzes || typeof quizzes !== 'object' || Array.isArray(quizzes)) return out
  for (const [id, z] of Object.entries(quizzes) as [string, Quiz][]) {
    if (
      !/^[a-zA-Z0-9_-]+$/.test(id) || id in Object.prototype || z?.id !== id ||
      !time(z.createdAt) || !time(z.updatedAt) || !time(z.elapsedSec) || (z.submittedAt !== undefined && !time(z.submittedAt)) ||
      !Array.isArray(z.items) || !z.items.length || !Array.isArray(z.picks) || z.picks.length !== z.items.length ||
      !z.picks.every((p) => p === null || Number.isInteger(p)) ||
      !z.items.every(
        (x) =>
          x && text(x.id) && text(x.topic) && text(x.code) && text(x.title) && text(x.q) && text(x.why) &&
          Array.isArray(x.options) && x.options.length > 1 && x.options.every(text) && Number.isInteger(x.answer) && x.answer >= 0 && x.answer < x.options.length,
      )
    )
      continue
    out[id] = z
  }
  return out
}

/** Rest days from another copy: what is not a valid one is left out. */
function readRests(rests: Db['rests'] = {}) {
  const out: Db['rests'] = {}
  if (!rests || typeof rests !== 'object' || Array.isArray(rests)) return out
  for (const [id, r] of Object.entries(rests) as [string, Rest][]) {
    if (
      !/^[a-zA-Z0-9_-]+$/.test(id) || id in Object.prototype || r?.id !== id || !time(r.updatedAt) ||
      !text(r.from) || !validExamDate(r.from) || (r.to !== undefined && (!text(r.to) || !validExamDate(r.to) || r.to < r.from)) ||
      (r.weekday !== undefined && !(Number.isInteger(r.weekday) && r.weekday >= 0 && r.weekday <= 6))
    )
      continue
    out[id] = r
  }
  return out
}

/** Merge two copies of the records: newer item wins, deletions win over older items. */
export function mergeDb(local: Db, remote: Partial<Db>): Db {
  const deleted: Record<string, number> = { ...(remote.deleted ?? {}) }
  for (const [k, v] of Object.entries(local.deleted ?? {})) deleted[k] = Math.max(deleted[k] ?? 0, v)
  const favLocal = local.favoritesAt ?? 0
  const favRemote = remote.favoritesAt ?? 0
  return {
    attempts: mergeList<Attempt>(local.attempts, remote.attempts ?? [], 'attempt', deleted, stamp),
    mocks: mergeList<Mock>(local.mocks, remote.mocks ?? [], 'mock', deleted, stamp),
    drafts: mergeRecord(local.drafts, remote.drafts ?? {}, 'draft', deleted, (d) => d.updatedAt),
    hints: mergeRecord(local.hints ?? {}, remote.hints ?? {}, 'hints', deleted, (h) => h.updatedAt),
    dismissed: mergeRecord(local.dismissed ?? {}, remote.dismissed ?? {}, 'dismiss', deleted, (d) => d.updatedAt),
    lit: mergeRecord(local.lit ?? {}, remote.lit ?? {}, 'lit', deleted, (d) => d.updatedAt),
    examEvents: mergeRecord(local.examEvents ?? {}, readExamEvents(remote.examEvents), 'examEvent', deleted, (d) => d.updatedAt),
    study: mergeRecord(local.study ?? {}, readStudy(remote.study), 'study', deleted, (g) => g.updatedAt),
    quizzes: mergeRecord(local.quizzes ?? {}, readQuizzes(remote.quizzes), 'quiz', deleted, (z) => z.updatedAt),
    sims: mergeSims(local.sims ?? {}, readSims(remote.sims), deleted),
    rests: mergeRecord(local.rests ?? {}, readRests(remote.rests), 'rest', deleted, (r) => r.updatedAt),
    favorites: favRemote > favLocal ? (remote.favorites ?? []) : local.favorites,
    favoritesAt: Math.max(favLocal, favRemote) || undefined,
    deleted,
  }
}

// ------------------------------------------------------------------ GitHub
async function gh(path: string, init: RequestInit = {}) {
  const token = getSettings().syncToken.trim()
  const res = await fetch(API + path, {
    ...init,
    // GitHub lets browsers keep API answers for 60 s: a cached copy of the Gist would miss what
    // another device just uploaded, and the next upload would overwrite it.
    cache: 'no-store',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    },
  })
  if (!res.ok) {
    let msg = res.statusText
    try {
      msg = (await res.json()).message || msg
    } catch {
      /* ignore */
    }
    throw new Error(`GitHub ${res.status}: ${msg}`)
  }
  return res.status === 204 ? null : res.json()
}

type GistFile = { content?: string; truncated?: boolean; raw_url?: string }
type Gist = { id: string; description: string; html_url: string; files: Record<string, GistFile> }

async function readFile(f: GistFile | undefined): Promise<Partial<Db> | null> {
  if (!f) return null
  let text = f.content
  if (f.truncated) {
    if (!f.raw_url) throw new Error('Missing Gist file URL')
    const res = await fetch(f.raw_url)
    if (!res.ok) throw new Error(`GitHub ${res.status}: ${res.statusText}`)
    text = await res.text()
  }
  if (!text?.trim()) throw new Error('Empty Gist file')
  const j = JSON.parse(text)
  return j.db ?? j
}

// Older clients rewrite the main file with only the fields they know. Keep calendar entries, the study log,
// the multiple-choice sets, the simulations and the rest days, AND their deletion markers together in sibling files in the same Gist.
function splitDb({ examEvents, study, quizzes, sims, rests, deleted, ...rest }: Db) {
  const recordsDeleted: Db['deleted'] = {}
  const calendarDeleted: Db['deleted'] = {}
  const studyDeleted: Db['deleted'] = {}
  const quizDeleted: Db['deleted'] = {}
  const simDeleted: Db['deleted'] = {}
  const restDeleted: Db['deleted'] = {}
  for (const [k, t] of Object.entries(deleted)) {
    if (k.startsWith('examEvent:')) calendarDeleted[k] = t
    else if (k.startsWith('study:')) studyDeleted[k] = t
    else if (k.startsWith('quiz:')) quizDeleted[k] = t
    else if (k.startsWith('sim:')) simDeleted[k] = t
    else if (k.startsWith('rest:')) restDeleted[k] = t
    else recordsDeleted[k] = t
  }
  return {
    records: { ...rest, deleted: recordsDeleted },
    calendar: { examEvents, deleted: calendarDeleted },
    log: { study, deleted: studyDeleted },
    sets: { quizzes, deleted: quizDeleted },
    lessons: { sims, deleted: simDeleted },
    off: { rests, deleted: restDeleted },
  }
}

/** A sibling file holds one field and only the deletion markers that start with `prefix`. */
function validSide(file: Partial<Db> | null, field: 'examEvents' | 'study' | 'quizzes' | 'sims' | 'rests', prefix: string) {
  return (
    !file ||
    (!!file[field] && !!file.deleted && typeof file.deleted === 'object' && !Array.isArray(file.deleted) &&
      Object.entries(file.deleted).every(([k, t]) => k.startsWith(prefix) && Number.isSafeInteger(t) && t >= 0))
  )
}

function packed(db: Partial<Db>) {
  return { content: JSON.stringify({ app: 'yotrain', version: 1, savedAt: Date.now(), db }) }
}

async function findGist(): Promise<Gist | null> {
  const id = getSettings().syncGistId
  if (id) {
    try {
      return (await gh(`/gists/${id}`)) as Gist
    } catch (e) {
      if (!/ 404:/.test(String(e))) throw e
    }
  }
  // Look for an existing Yotrain gist (e.g. created on another device).
  for (let page = 1; page <= 5; page++) {
    const list = (await gh(`/gists?per_page=100&page=${page}`)) as Gist[]
    const hit = list.find((g) => g.files[FILE] && g.description === DESC)
    if (hit) return (await gh(`/gists/${hit.id}`)) as Gist
    if (list.length < 100) break
  }
  return null
}

let lastSynced = ''
let running: Promise<void> | null = null

/** Pull, merge and push. Safe to call often; concurrent calls share one run. */
export function syncNow(): Promise<void> {
  if (running) return running
  if (!getSettings().syncToken.trim()) return Promise.resolve()
  running = (async () => {
    setState({ status: 'syncing' })
    try {
      let gist = await findGist()
      const [remote, dates, log, choice, sim, free] = await Promise.all([
        readFile(gist?.files[FILE]),
        readFile(gist?.files[CALENDAR_FILE]),
        readFile(gist?.files[STUDY_FILE]),
        readFile(gist?.files[QUIZ_FILE]),
        readFile(gist?.files[SIM_FILE]),
        readFile(gist?.files[REST_FILE]),
      ])
      if (!validSide(dates, 'examEvents', 'examEvent:')) throw new Error('Invalid exam calendar')
      if (!validSide(log, 'study', 'study:')) throw new Error('Invalid study log')
      if (!validSide(choice, 'quizzes', 'quiz:')) throw new Error('Invalid multiple-choice sets')
      if (!validSide(sim, 'sims', 'sim:')) throw new Error('Invalid simulation progress')
      if (!validSide(free, 'rests', 'rest:')) throw new Error('Invalid rest days')
      const merged = mergeDb(getDb(), {
        ...remote,
        examEvents: dates?.examEvents,
        study: log?.study,
        quizzes: choice?.quizzes,
        sims: sim?.sims,
        rests: free?.rests,
        deleted: { ...remote?.deleted, ...dates?.deleted, ...log?.deleted, ...choice?.deleted, ...sim?.deleted, ...free?.deleted },
      })
      if (canon(merged) !== canon(getDb())) actions.replaceAll(merged)
      const { records, calendar, log: study, sets, lessons, off } = splitDb(merged)
      const files: Record<string, GistFile> = {}
      if (!remote || canon(remote) !== canon(records)) files[FILE] = packed(records)
      const hasDates = Object.keys(calendar.examEvents).length || Object.keys(calendar.deleted).length
      if (dates ? stable(dates) !== stable(calendar) : hasDates) files[CALENDAR_FILE] = packed(calendar)
      const hasLog = Object.keys(study.study).length || Object.keys(study.deleted).length
      if (log ? stable(log) !== stable(study) : hasLog) files[STUDY_FILE] = packed(study)
      const hasSets = Object.keys(sets.quizzes).length || Object.keys(sets.deleted).length
      if (choice ? stable(choice) !== stable(sets) : hasSets) files[QUIZ_FILE] = packed(sets)
      const hasLessons = Object.keys(lessons.sims).length || Object.keys(lessons.deleted).length
      if (sim ? stable(sim) !== stable(lessons) : hasLessons) files[SIM_FILE] = packed(lessons)
      const hasRests = Object.keys(off.rests).length || Object.keys(off.deleted).length
      if (free ? stable(free) !== stable(off) : hasRests) files[REST_FILE] = packed(off)
      if (!gist) {
        gist = (await gh('/gists', {
          method: 'POST',
          body: JSON.stringify({ description: DESC, public: false, files }),
        })) as Gist
      } else if (Object.keys(files).length) {
        await gh(`/gists/${gist.id}`, { method: 'PATCH', body: JSON.stringify({ files }) })
      }
      // Local edits during the request still need to be sent.
      lastSynced = canon(merged)
      updateSettings({ syncGistId: gist.id, lastSyncAt: Date.now() })
      setState({ status: 'ok', at: Date.now() })
    } catch (e) {
      setState({ status: 'error', error: String((e as Error).message || e) })
      throw e
    } finally {
      running = null
    }
  })()
  return running
}

export function gistUrl() {
  const id = getSettings().syncGistId
  return id ? `https://gist.github.com/${id}` : null
}

/** Background sync: at start, 8 s after changes, when the tab regains focus, when the network returns. */
export function startAutoSync() {
  const enabled = () => getSettings().syncAuto && !!getSettings().syncToken.trim()
  const quiet = () => syncNow().catch(() => {})
  let timer: number | undefined
  onDbChange(() => {
    if (!enabled()) return
    window.clearTimeout(timer)
    timer = window.setTimeout(async () => {
      // Recheck after a slow in-flight upload rather than losing edits made during it.
      if (running) await running.catch(() => {})
      if (enabled() && canon(getDb()) !== lastSynced) quiet()
    }, 8000)
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && enabled()) quiet()
  })
  window.addEventListener('online', () => {
    if (enabled()) quiet()
  })
  if (enabled()) quiet()
}
