import { useEffect, useReducer, useRef, useSyncExternalStore } from 'react'
import { AWAY_MAX, askIdle, due, getAway, lastTouch, onAway, openPage, type AnswerPage } from './away'
import { getSettings } from '../store'
import { studyTick, untick } from './streak'
import { cut, logSecond, takeBack } from './studylog'

/**
 * The clock of an answer page: a question, a mock or a multiple-choice set. Every second with the page in
 * view counts, on the page's own clock, in the study log and for the flame. When nobody has touched the page
 * for five minutes, those minutes are taken back everywhere and the user is asked what they were (away.ts);
 * the clock stands still until the answer.
 */
export function runClock(page: AnswerPage) {
  const close = openPage(page)
  let last = Date.now()
  /** the last second in which the page was touched, and how many have counted since */
  let firm = last
  let loose = 0

  const id = window.setInterval(() => {
    if (document.visibilityState !== 'visible' || page.paused?.() || getAway()) return
    const now = Date.now()
    const touched = lastTouch() >= last
    if (due(now)) {
      const from = Math.max(firm, lastTouch())
      if (loose && !touched) {
        page.count(-loose)
        untick(loose)
        takeBack(page, loose, from)
      }
      loose = 0
      askIdle(from)
      return
    }
    // away for so long that nothing is asked: wait for the user
    if (getSettings().askAway && now - lastTouch() > AWAY_MAX) return
    page.count(1)
    studyTick()
    logSecond(page, now)
    last = now
    if (touched) {
      firm = now
      loose = 0
    } else loose++
  }, 1000)
  const hide = () => document.visibilityState === 'hidden' && page.keep?.()
  document.addEventListener('visibilitychange', hide)

  return () => {
    window.clearInterval(id)
    document.removeEventListener('visibilitychange', hide)
    cut()
    close()
  }
}

/** Runs the clock while the page is open. Returns the seconds the user is being asked about: to show, not counted yet. */
export function useAnswerClock(page: AnswerPage): number {
  const latest = useRef(page)
  latest.current = page
  const { kind, ref, subject } = page
  useEffect(
    () =>
      runClock({
        kind,
        ref,
        subject,
        count: (sec) => latest.current.count(sec),
        paused: () => !!latest.current.paused?.(),
        done: () => !!latest.current.done?.(),
        keep: () => latest.current.keep?.(),
      }),
    [kind, ref, subject],
  )

  const asked = useSyncExternalStore(onAway, getAway)
  const since = asked?.idle && asked.ref === ref ? asked.from : undefined
  const [, again] = useReducer((n: number) => n + 1, 0)
  useEffect(() => {
    if (since === undefined) return
    const id = window.setInterval(again, 1000)
    return () => window.clearInterval(id)
  }, [since])
  return since === undefined ? 0 : Math.max(0, Math.floor((Date.now() - since) / 1000))
}
