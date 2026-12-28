import { actions, getSettings, STUDY_SUBJECTS, uid, type StudySubject } from '../store'
import { logSpan, type Target } from './studylog'

/**
 * Time the site knows nothing about, so the user has to say what it was: study or a break. It asks after
 * five minutes, in two cases:
 *
 * - away: the user was somewhere else (another tab or window, the site closed, the computer asleep) and is back;
 * - idle: an answer page is in view with its clock running, and nobody touches it (work on paper, a video in
 *   the window beside it, a break). Its clock finds that out: see answerClock.ts.
 *
 * There is one question at a time, about everything from when the user was last known to be here until it is
 * answered. Until then none of that time counts.
 *
 * "Last seen" is shared by all tabs in localStorage and kept fresh while a page of the site is in use: on
 * leaving or hiding it, every 15 s, and on closing it. A gap is found on coming back to a tab or window, on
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

export type Away = {
  from: number
  subject: StudySubject
  /** the question, set or mock whose clock was running at the time */
  ref?: string
  /** its page stayed in view, untouched */
  idle?: boolean
}

/** The answer page open in this tab. */
export type AnswerPage = Target & {
  /** put seconds on its own clock, or take some off */
  count: (sec: number) => void
  /** on a break: the user has already said what this time is */
  paused?: () => boolean
  /** handed in: its own clock has stopped, but going through the results is study */
  done?: () => boolean
  /** write its time into the records: the page may be gone before the user is back */
  keep?: () => void
}

function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null')
  } catch {
    return null
  }
}
/** The same for time away; nothing is asked about a subject that the site no longer has. */
function readAway<T extends { subject?: StudySubject }>(key: string): T | null {
  const q = read<T>(key)
  return q?.subject && !STUDY_SUBJECTS.includes(q.subject) ? null : q
}
function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* private mode: nothing to remember */
  }
}

/** Asked in every tab of the site; the first answer counts. */
let away: Away | null = null
/** Asked in this tab only, and only while it is in view: leaving it turns the question into the other one. */
let idle: Away | null = null
let page: AnswerPage | null = null
let touchedAt = Date.now()
/** The page may be in view, but the user has gone to another window. */
let elsewhere = false
/** Leaving a page comes as two events, in either order: only the first one counts. */
let left = false

const subs = new Set<() => void>()
const notify = () => subs.forEach((f) => f())
export function onAway(f: () => void) {
  subs.add(f)
  return () => {
    subs.delete(f)
  }
}
export const getAway = () => idle ?? away
export const getPage = () => page

const visible = () => document.visibilityState === 'visible'
const running = () => !!page && !page.paused?.()
const markSeen = (now: number) => write(SEEN, { at: now, subject: getSettings().subject, ref: running() ? page!.ref : undefined })

/** An answer page opens; the returned function closes it. */
export function openPage(p: AnswerPage) {
  page = p
  touchedAt = Date.now()
  notify()
  return () => {
    if (page !== p) return
    page = null
    notify()
  }
}

/** When the user last did something here. */
export const lastTouch = () => touchedAt

/** Untouched for so long that the user has to be asked, but not for so long that it was a night. */
export function due(now = Date.now()) {
  const gap = now - touchedAt
  return getSettings().askAway && gap >= AWAY_MIN && gap <= AWAY_MAX
}

/** Nobody has touched the answer page since `from`: ask. */
export function askIdle(from: number) {
  if (!page || getAway()) return
  idle = { from, subject: page.subject, ref: page.ref, idle: true }
  notify()
}

/** A mock must not run out meanwhile: if the user was on a break, it gets that time back. */
export const undecided = () => !visible() || !!getAway() || due()

/** Still worth asking: not left unanswered for half a day, nor from the future (the computer's clock was set back). */
const fresh = (q: Away, now: number) => now >= q.from && now - q.from <= AWAY_MAX

/** In use: was the site left for a while since it was last seen? Then remember that it is seen now. */
function check(now = Date.now()) {
  if (!visible()) return
  const old = getAway()
  if (old && !fresh(old, now)) {
    if (old === away) write(PENDING, null)
    idle = away = null
    notify()
  }
  const seen = readAway<{ at: number; subject?: StudySubject; ref?: string }>(SEEN)
  const gap = seen ? now - seen.at : 0
  if (seen && !getAway() && !page?.paused?.() && getSettings().askAway && gap >= AWAY_MIN && gap <= AWAY_MAX) {
    away = { from: seen.at, subject: seen.subject ?? getSettings().subject, ref: seen.ref }
    write(PENDING, away)
    notify()
  }
  markSeen(now)
}

/** Out of view, or closed. */
function leave() {
  if (left) return
  left = true
  if (page?.paused?.()) write(SEEN, null) // a break: nothing to ask about
  else if (idle) {
    // nobody was here before that either: it all becomes one question for when the user is back
    write(SEEN, { at: idle.from, subject: idle.subject, ref: idle.ref })
    idle = null
    notify()
  } else if (running() || !elsewhere) markSeen(Date.now())
}

let x = NaN
let y = NaN
/** Something the user did on this page. */
function touch(e: Event) {
  if (e.type === 'pointermove') {
    const p = e as PointerEvent
    const still = p.screenX === x && p.screenY === y
    x = p.screenX
    y = p.screenY
    // the page moves under a still pointer too; and one on its way through from another window does nothing here
    if (still || elsewhere) return
  }
  touchedAt = Date.now()
  if (!elsewhere) return
  // scrolling works in a window without the focus: the user looks here, but has not come back for good
  if (e.type !== 'wheel' && e.type !== 'scroll') elsewhere = false
  check()
}

/**
 * Answer the question: a part of that time (or all of it) was study, on the page itself ('here') or on
 * something else, or none of it was.
 */
export function answerAway(study?: { start: number; end: number; subject: StudySubject | 'here'; note?: string }) {
  const q = getAway()
  if (!q) return
  const now = Date.now()
  let onPage = 0
  if (study && study.end - study.start >= 60_000) {
    if (study.subject !== 'here') {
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
          updatedAt: now,
        },
        true,
      )
    } else if (page && page.ref === q.ref) {
      onPage = study.end - study.start
      logSpan(page, study.start, study.end)
      page.count(Math.round(onPage / 1000))
    }
  }
  // the countdown of a mock only runs for what was spent on it, as if the break button had been pressed
  if (q.ref) actions.restMock(q.ref, now - q.from - onPage)
  if (q === away) write(PENDING, null)
  idle = away = null
  touchedAt = now
  markSeen(now)
  notify()
}

export function startAway() {
  // a question left unanswered (the page was reloaded or closed while it was open)
  const open = readAway<Away>(PENDING)
  if (open && fresh(open, Date.now())) away = open
  else write(PENDING, null)
  check()
  // a window left in view beside another one is not in use, unless its clock is running
  window.setInterval(() => (running() || !elsewhere) && check(), BEAT)
  document.addEventListener('visibilitychange', () => {
    if (!visible()) return leave()
    left = false
    touchedAt = Date.now()
    check()
  })
  window.addEventListener('pagehide', leave)
  window.addEventListener('pageshow', () => (left = false))
  window.addEventListener('blur', () => {
    if (!visible()) return
    // going to another window is something the user does, too
    touchedAt = Date.now()
    markSeen(touchedAt)
    elsewhere = true
  })
  window.addEventListener('focus', touch)
  for (const type of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchmove', 'scroll', 'input']) window.addEventListener(type, touch, { capture: true, passive: true })
  // answered or asked in another tab
  window.addEventListener('storage', (e) => {
    if (e.key !== PENDING) return
    away = readAway<Away>(PENDING)
    // the user has just been there: nothing more to ask about that time here
    if (!away) touchedAt = Date.now()
    notify()
  })
}
