import { actions, getDb, uid, type StudySeg, type StudySubject } from '../store'
import { dayKey, dayStart } from './activity'

/**
 * The study log on answer pages and in mocks: every counted second extends the open span, so that a
 * day shows when and on what it was studied, on the day it happened (not the day the answer went in).
 *
 * The open span lives here and in localStorage (a closed or crashed tab leaves it there for the next
 * start); it is written to the records every two minutes and whenever it ends, not every second, so
 * that sync is not set off all the time.
 */

/** No counted second for this long ends the span; the next one starts a new span. */
const GAP = 90_000
const SAVE_EVERY = 120_000
const KEY = 'yotrain.span.'

/** What an answer page counts for: a question or a multiple-choice set ('q'), or a mock. */
export type Target = { kind: 'q' | 'mock'; ref: string; subject: StudySubject }

let open: StudySeg | null = null
let savedAt = 0
const subs = new Set<() => void>()
const notify = () => subs.forEach((f) => f())

function keep(seg: StudySeg) {
  try {
    localStorage.setItem(KEY + seg.id, JSON.stringify(seg))
  } catch {
    /* private mode or full: the span is still written to the records */
  }
}
function drop(id: string) {
  try {
    localStorage.removeItem(KEY + id)
  } catch {
    /* ignore */
  }
}

/** One counted second on an answer page or in a mock. */
export function logSecond(t: Target, now = Date.now()) {
  if (open && (open.kind !== t.kind || open.ref !== t.ref || now - open.end > GAP || dayKey(open.start) !== dayKey(now))) cut()
  if (!open) {
    open = { id: uid(), kind: t.kind, ref: t.ref, subject: t.subject, start: Math.max(dayStart(now), now - 1000), end: now, sec: 1, updatedAt: now }
    savedAt = now
  } else open = { ...open, end: now, sec: open.sec + 1, updatedAt: now }
  keep(open)
  if (now - savedAt >= SAVE_EVERY) {
    savedAt = now
    actions.saveStudy(open)
  }
  notify()
}

/**
 * End the open span and write it down: on leaving or hiding the page, a break, or handing an answer in.
 * The copy in localStorage goes once the records are saved; a page being closed may not get that far,
 * and then the next start finds it.
 */
export function cut() {
  if (!open) return
  const seg = open
  open = null
  actions.saveStudy(seg, true)?.then(() => drop(seg.id))
  notify()
}

const spansOf = (t: Target) => Object.values(getDb().study).filter((g) => g.kind === t.kind && g.ref === t.ref)

/**
 * The last `sec` counted seconds may not have been study: nobody had touched the page since `from`. Take
 * them out again (midnight may have put them into two spans).
 */
export function takeBack(t: Target, sec: number, from: number) {
  cut()
  const tail = spansOf(t)
    .filter((g) => g.end > from)
    .sort((a, b) => b.end - a.end)
  for (const g of tail) {
    const n = Math.min(sec, g.sec)
    if (!n) return
    sec -= n
    if (n === g.sec) actions.deleteStudy(g.id)
    else actions.saveStudy({ ...g, end: Math.max(g.start, Math.min(g.end, from)), sec: g.sec - n, updatedAt: Math.max(Date.now(), g.updatedAt + 1) }, true)
  }
}

/** Uncounted time that was spent on the page after all: it goes on the span before it, if that ended there. */
export function logSpan(t: Target, from: number, to: number) {
  cut()
  const now = Date.now()
  const sec = Math.round((to - from) / 1000)
  const before = spansOf(t).find((g) => Math.abs(g.end - from) < 1500)
  const seg: StudySeg = before
    ? { ...before, end: to, sec: before.sec + sec, updatedAt: Math.max(now, before.updatedAt + 1) }
    : { id: uid(), kind: t.kind, ref: t.ref, subject: t.subject, start: from, end: to, sec, updatedAt: now }
  actions.saveStudy(seg, true)
  if (now - to > GAP) return
  // the page counts on from here
  open = seg
  savedAt = now
  notify()
}

/** The span being counted in this tab, not yet (fully) in the records. */
export const openSpan = () => open
export function onSpan(f: () => void) {
  subs.add(f)
  return () => {
    subs.delete(f)
  }
}

/** Spans that a closed or crashed tab left open; those of tabs still counting are left alone. */
function recover(now: number) {
  const keys: string[] = []
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)
    if (k?.startsWith(KEY)) keys.push(k)
  }
  for (const k of keys) {
    try {
      const seg = JSON.parse(localStorage.getItem(k) || 'null') as StudySeg | null
      if (seg && now - seg.end < GAP) continue
      const have = seg && getDb().study[seg.id]
      if (seg && seg.sec > 0 && !(have && have.sec >= seg.sec)) actions.saveStudy(seg, true)
    } catch {
      /* a broken entry: just drop it */
    }
    localStorage.removeItem(k)
  }
}

export function startStudyLog() {
  try {
    recover(Date.now())
  } catch {
    /* no localStorage */
  }
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && cut())
  window.addEventListener('pagehide', cut)
}
