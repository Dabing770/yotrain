import { useMemo } from 'react'
import { actions, getDb, onDbChange, useDb } from '../store'
import { useNow } from '../components/ui'
import { dayKey, streakOf, studiedDays, STUDIED, type Streak } from './activity'

/**
 * The streak keeps itself: every second counted on an answer page or in a mock goes through
 * `studyTick`, and the day is lit once it has a minute. Days found in the records (work done
 * before this existed, imported backups, other devices) are lit as well.
 */

const KEY = 'yotrain.today.v1'

/** One second of study. */
export function studyTick() {
  const now = Date.now()
  const day = dayKey(now)
  if (getDb().lit[day]) return
  let sec = 0
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}')
    if (saved.day === day) sec = saved.sec
  } catch {
    /* start over */
  }
  sec++
  if (sec >= STUDIED) {
    localStorage.removeItem(KEY)
    actions.lightDays({ [day]: now })
  } else localStorage.setItem(KEY, JSON.stringify({ day, sec }))
}

/** Light the days in the records: at start and whenever answers or mocks come in. */
export function startStreak() {
  let { attempts, mocks } = getDb()
  actions.lightDays(studiedDays(getDb()))
  onDbChange(() => {
    const db = getDb()
    if (db.attempts === attempts && db.mocks === mocks) return
    ;({ attempts, mocks } = db)
    actions.lightDays(studiedDays(db))
  })
}

/** Both subjects together; follows the clock past midnight. */
export function useStreak(): Streak {
  const { lit } = useDb()
  const day = dayKey(useNow(20000))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => streakOf(lit, Date.now()), [lit, day])
}
