import { useMemo, useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import { useT } from '../i18n'
import { useDb } from '../store'
import { dayStart, sessionsByDay } from '../lib/activity'
import { onSpan, openSpan } from '../lib/studylog'
import { fmtDuration, fmtHm } from '../lib/format'
import { useNow } from './ui'
import Icon from './Icon'

/** Study time today, all subjects and time away included, with the span being counted right now. */
export function useTodaySec() {
  const db = useDb()
  const open = useSyncExternalStore(onSpan, openSpan)
  const today = dayStart(useNow(30_000))
  const list = useMemo(() => sessionsByDay(db).get(today) ?? [], [db, today])
  // the open span may be in the records already, an older and shorter copy of it
  const saved = list.reduce((n, s) => (open && s.seg === open.id ? n : n + s.sec), 0)
  return saved + (open && dayStart(open.start) === today ? open.sec : 0)
}

/** In the top bar, beside the flame: how long today so far; opens the records. */
export function TodayChip() {
  const { t, lang } = useT()
  const sec = useTodaySec()
  const label = t('todayChip', { d: fmtDuration(sec, lang) })
  return (
    <Link to="/history" className="today-chip" title={label} aria-label={label}>
      <Icon name="clock" />
      <span>{fmtHm(sec)}</span>
    </Link>
  )
}
