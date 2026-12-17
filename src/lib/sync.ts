// Sync records between devices through one secret GitHub Gist owned by the user.
// The token (Gists: read & write) stays in this browser's localStorage; the DeepSeek key is never uploaded.
import { actions, getDb, getSettings, onDbChange, updateSettings, type Attempt, type Db, type Mock } from '../store'

const API = 'https://api.github.com'
const FILE = 'yotrain-data.json'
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
const BLANK: Db = { attempts: [], mocks: [], drafts: {}, favorites: [], hints: {}, deleted: {}, dismissed: {}, lit: {} }
const canon = (x: Partial<Db>) => stable(mergeDb({ ...BLANK, ...x } as Db, {}))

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
  const text = f.truncated && f.raw_url ? await (await fetch(f.raw_url)).text() : (f.content ?? '')
  if (!text.trim()) return null
  const j = JSON.parse(text)
  return j.db ?? j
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
  running = (async () => {
    if (!getSettings().syncToken.trim()) return
    setState({ status: 'syncing' })
    try {
      let gist = await findGist()
      const remote = gist ? await readFile(gist.files[FILE]) : null
      const merged = mergeDb(getDb(), remote ?? {})
      if (canon(merged) !== canon(getDb())) actions.replaceAll(merged)
      const body = JSON.stringify({ app: 'yotrain', version: 1, savedAt: Date.now(), db: merged })
      if (!gist) {
        gist = (await gh('/gists', {
          method: 'POST',
          body: JSON.stringify({ description: DESC, public: false, files: { [FILE]: { content: body } } }),
        })) as Gist
      } else if (!remote || canon(remote) !== canon(merged)) {
        await gh(`/gists/${gist.id}`, { method: 'PATCH', body: JSON.stringify({ files: { [FILE]: { content: body } } }) })
      }
      lastSynced = canon(getDb())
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
    timer = window.setTimeout(() => {
      if (canon(getDb()) !== lastSynced) quiet()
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
