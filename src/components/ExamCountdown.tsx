import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useT } from '../i18n'
import { dayKey, dayStart } from '../lib/activity'
import { daysUntil, examSchedule, examTone } from '../lib/calendar'
import { useDb, useSettings } from '../store'
import Icon from './Icon'

export function useExamSchedule() {
  const { examEvents } = useDb()
  const [today, setToday] = useState(() => dayKey(Date.now()))
  useEffect(() => {
    let timer: number
    const refresh = () => {
      window.clearTimeout(timer)
      const now = Date.now()
      setToday(dayKey(now))
      timer = window.setTimeout(refresh, dayStart(now, 1) - now)
    }
    refresh()
    // Cover a sleeping device and a time-zone change while the tab was in the background.
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [])
  return useMemo(() => examSchedule(examEvents, today), [examEvents, today])
}

/** The exam chosen in the settings while it is still ahead; otherwise the next one. */
export function ExamCountdown() {
  const { t } = useT()
  const [{ homeExam }] = useSettings()
  const schedule = useExamSchedule()
  const { past, today } = schedule
  const pinned = homeExam ? schedule.upcoming.find((e) => e.id === homeExam) : undefined
  const next = pinned ?? schedule.next
  const remaining = pinned ? daysUntil(pinned.date, today) : schedule.remaining
  // "+n more that day" belongs to the automatic choice; a chosen exam stands alone
  const extra = pinned ? 0 : schedule.extra
  if (homeExam === 'none') return null
  return (
    <Link className={`exam-countdown glass ${examTone(remaining)}`} to="/calendar">
      <Icon name="calendar" size={18} />
      {next && remaining !== null ? (
        <>
          {remaining === 0 && <strong>{t('examToday')}</strong>}
          <span className="exam-count-name">{next.name}</span>
          {extra > 0 && <span className="small">{t('examMore', { n: extra })}</span>}
          {remaining > 0 && <strong>{t(remaining === 1 ? 'examTomorrow' : 'examUntil', { n: remaining })}</strong>}
        </>
      ) : (
        <span>{t(past.length ? 'examFinished' : 'examSetDate')}</span>
      )}
      <Icon name="right" size={13} />
    </Link>
  )
}
