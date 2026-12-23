import { useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { useT } from '../i18n'
import { dayKey } from '../lib/activity'
import { localDate } from '../lib/calendar'
import { fmtDay, fmtWeekday } from '../lib/format'
import { actions, useDb, validExamDate } from '../store'
import Icon from './Icon'

/** Plan rest days: the same weekday every week, or certain dates. Only from today on: a missed day stays missed. */
export default function RestDays({ close }: { close: () => void }) {
  const { t, lang } = useT()
  const { rests } = useDb()
  const ref = useRef<HTMLDialogElement>(null)
  const today = dayKey(Date.now())
  const [from, setFrom] = useState(today)
  const [to, setTo] = useState(today)
  const [error, setError] = useState(false)
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])

  const open = Object.values(rests).filter((r) => !r.to || r.to >= today)
  const dates = open.filter((r) => r.weekday === undefined).sort((a, b) => a.from.localeCompare(b.from))
  const weekly = (weekday: number) => open.filter((r) => r.weekday === weekday)
  const toggle = (weekday: number) => {
    const on = weekly(weekday)
    if (on.length) on.forEach((r) => actions.endRest(r.id, today))
    else actions.addRest({ from: today, weekday })
  }
  const add = (e: FormEvent) => {
    e.preventDefault()
    if (!validExamDate(from) || !validExamDate(to) || from < today || to < from) return setError(true)
    if (!dates.some((r) => r.from === from && r.to === to)) actions.addRest({ from, to })
  }
  const day = (date: string) => fmtDay(+localDate(date), lang)

  return (
    <dialog ref={ref} className="card glass exam-dialog rest-dialog" aria-labelledby="rest-title" onCancel={close}>
      <h2 id="rest-title">{t('restDays')}</h2>
      <p className="muted small">{t('restDaysHelp')}</p>

      <h3 id="rest-weekly">{t('restWeekly')}</h3>
      <div className="rest-weekdays" role="group" aria-labelledby="rest-weekly">
        {/* 1 January 2024 was a Monday. */}
        {Array.from({ length: 7 }, (_, i) => (
          <button key={i} type="button" aria-pressed={weekly(i).length > 0} onClick={() => toggle(i)}>
            {fmtWeekday(+new Date(2024, 0, i + 1), lang)}
          </button>
        ))}
      </div>

      <h3>{t('restDates')}</h3>
      <form className="exam-form rest-dates" noValidate onSubmit={add} onChange={() => setError(false)}>
        <label>
          {t('restFrom')}
          <input
            type="date"
            min={today}
            value={from}
            onChange={(e) => {
              setFrom(e.target.value)
              if (to < e.target.value) setTo(e.target.value)
            }}
          />
        </label>
        <label>
          {t('restTo')}
          <input type="date" min={from} value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        {error && <span className="warn small" role="alert">{t('restInvalid')}</span>}
        <button className="btn" type="submit">
          <Icon name="plus" /> {t('restAdd')}
        </button>
      </form>
      {dates.length > 0 && (
        <ul className="rest-list">
          {dates.map((r) => {
            const label = r.to === r.from ? day(r.from) : `${day(r.from)} – ${r.to ? day(r.to) : ''}`
            return (
              <li key={r.id}>
                {label}
                <button className="icon-btn" aria-label={t('restRemove', { d: label })} title={t('restRemove', { d: label })} onClick={() => actions.endRest(r.id, today)}>
                  <Icon name="close" size={17} />
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <div className="exam-dialog-actions">
        <button className="btn primary" onClick={close}>{t('close')}</button>
      </div>
    </dialog>
  )
}
