import { actions, getSettings, uid, type StudySubject } from '../store'

/**
 * Time away from the site: the site cannot see what is done elsewhere (a video, a book), so when the
 * user comes back after 5 minutes or more it asks whether that time was study.
 *
 * "Last seen" is shared by all tabs in localStorage and kept fresh while a page of the site is in view:
 * on leaving or hiding it, every 15 s, and on closing it. A gap is found on coming back to a tab, on
 * opening the site again, and by the 15 s beat itself (a page in view stops while the computer sleeps).
 */

export const AWAY_MIN = 5 * 60_000
/** Longer than this is not asked about (a night, a weekend away). */
export const AWAY_MAX = 12 * 3600_000
/** Longer than this: the dialog asks for the time actually studied. */
export const AWAY_LONG = 2 * 3600_000
const BEAT = 15_000
const SEEN = 'yotrain.seen.v1'
const PENDING = 'yotrain.away.v1'

export type Away = { from: number; to: number; subject: StudySubject }

function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null')
  } catch {
    return null
  }
}
function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* private mode: nothing to remember */
  }
}

let pending: Away | null = null
const subs = new Set<() => void>()
const notify = () => subs.forEach((f) => f())

export const getAway = () => pending
export function onAway(f: () => void) {
  subs.add(f)
  return () => {
    subs.delete(f)
  }
}

const visible = () => document.visibilityState === 'visible'
const markSeen = (now: number) => write(SEEN, { at: now, subject: getSettings().subject })

/** In view: was the site left for a while since it was last seen? Then remember that it is seen now. */
function check(now = Date.now()) {
  if (!visible()) return
  const seen = read<{ at: number; subject?: StudySubject }>(SEEN)
  const gap = seen ? now - seen.at : 0
  if (seen && !pending && getSettings().askAway && gap >= AWAY_MIN && gap <= AWAY_MAX) {
    pending = { from: seen.at, to: now, subject: seen.subject ?? getSettings().subject }
    write(PENDING, pending)
    notify()
  }
  markSeen(now)
}

/**
 * Answer the question: a span of the time away that was study (the user may have cut it to the part
 * actually studied), or nothing if it was not.
 */
export function answerAway(study?: { start: number; end: number; subject: StudySubject; note?: string }) {
  if (study && study.end - study.start >= 60_000) {
    const note = study.note?.trim().slice(0, 200)
    actions.saveStudy(
      {
        id: uid(),
        kind: 'away',
        subject: study.subject,
        start: study.start,
        end: study.end,
        sec: Math.round((study.end - study.start) / 1000),
        ...(note ? { note } : {}),
        updatedAt: Date.now(),
      },
      true,
    )
  }
  pending = null
  write(PENDING, null)
  notify()
}

export function startAway() {
  // a question left unanswered (the page was reloaded or closed while it was open)
  const left = read<Away>(PENDING)
  if (left && Date.now() - left.to < AWAY_MAX) pending = left
  else write(PENDING, null)
  check()
  window.setInterval(check, BEAT)
  document.addEventListener('visibilitychange', () => (visible() ? check() : markSeen(Date.now())))
  window.addEventListener('pagehide', () => visible() && markSeen(Date.now()))
  // answered or asked in another tab
  window.addEventListener('storage', (e) => {
    if (e.key !== PENDING) return
    pending = read<Away>(PENDING)
    notify()
  })
}
