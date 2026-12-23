import { useMemo } from 'react'
import { actions, getDb, onDbChange, useDb } from '../store'
import { useNow } from '../components/ui'
import { dayKey, FLAME_GOAL, flameDays, recordedSec, streakOf, type Streak } from './activity'

/**
 * The streak keeps itself: every second counted on an answer page or in a mock goes through
 * `studyTick`, and the day is lit once it has an hour. Days found in the records (work done
 * before this existed, imported backups, other devices, time away the user counted) are lit as well.
 */

const KEY = 'yotrain.today.v1'

/** Seconds counted on this device on that day. */
function countedSec(day: string) {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}')
    return saved.day === day ? Number(saved.sec) || 0 : 0
  } catch {
    return 0
  }
}
/**
 * Study time of that day so far. The records hold what other devices did, the counter what has no
 * record yet; most of the time is in both, so the larger one counts, not the sum.
 */
const soFar = (day: string) => Math.max(countedSec(day), recordedSec(getDb(), day))

/** One second of study. */
export function studyTick() {
  const now = Date.now()
  const day = dayKey(now)
  if ((getDb().lit[day]?.goal ?? 0) >= FLAME_GOAL) return
  const sec = soFar(day) + 1
  if (sec >= FLAME_GOAL) {
    localStorage.removeItem(KEY)
    actions.lightDays({ [day]: now }, FLAME_GOAL)
  } else localStorage.setItem(KEY, JSON.stringify({ day, sec }))
}

/** Take seconds back: they may not have been study (see answerClock.ts). Those from before midnight are not in here. */
export function untick(sec: number) {
  const day = dayKey(Date.now())
  const had = countedSec(day)
  if (had) localStorage.setItem(KEY, JSON.stringify({ day, sec: Math.max(0, had - sec) }))
}

/** Light the days in the records: at start and whenever answers, mocks or study spans (time away too) come in. */
export function startStreak() {
  let { attempts, mocks, study } = getDb()
  actions.lightDays(flameDays(getDb()), FLAME_GOAL)
  onDbChange(() => {
    const db = getDb()
    if (db.attempts === attempts && db.mocks === mocks && db.study === study) return
    ;({ attempts, mocks, study } = db)
    actions.lightDays(flameDays(db), FLAME_GOAL)
  })
}

/** Both subjects together, with today's whole minutes; follows the clock. */
export function useStreak(): Streak & { minutes: number } {
  const { lit, rests } = useDb()
  const day = dayKey(useNow(20000))
  const minutes = Math.floor(soFar(day) / 60)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => ({ ...streakOf(lit, rests, Date.now()), minutes }), [lit, rests, day, minutes])
}
