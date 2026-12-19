import { useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { useExamSchedule } from '../components/ExamCountdown'
import Icon from '../components/Icon'
import { useT } from '../i18n'
import { daysUntil, examMonth, examTone, localDate } from '../lib/calendar'
import { fmtDay, fmtWeekday } from '../lib/format'
import { actions, validExamDate, type ExamEvent } from '../store'

type Panel = { view: 'day'; date: string } | { view: 'form'; date: string; event?: ExamEvent }

export default function Calendar() {
  const { t, lang } = useT()
  const { today, upcoming, past, byDay, next, remaining, extra } = useExamSchedule()
  const [pickedMonth, setMonth] = useState<string>()
  const month = pickedMonth ?? (next?.date ?? today).slice(0, 7)
  const grid = examMonth(month)
  const [focusedDate, setFocusedDate] = useState('')
  const focusDay = [focusedDate, today].find((date) => grid.days.includes(date)) ?? grid.days[0]
  const [panel, setPanel] = useState<Panel>()
  const add = (date: string) => setPanel({ view: 'form', date })
  const edit = (event: ExamEvent) => setPanel({ view: 'form', date: event.date, event })
  const select = (date: string) => byDay.has(date) ? setPanel({ view: 'day', date }) : add(date)
  const locale = lang === 'zh' ? 'zh-CN' : lang === 'fi' ? 'fi-FI' : 'en-GB'

  return (
    <div className="exam-calendar">
      <header className="page-head">
        <h1>{t('examCalendar')}</h1>
        <button className="btn primary" aria-label={t('examAdd')} onClick={() => add(month === today.slice(0, 7) ? today : grid.days[0])}>
          <Icon name="plus" /> <span>{t('examAdd')}</span>
        </button>
      </header>

      {next && remaining !== null && (
        <section className={`card glass exam-feature ${examTone(remaining)}`}>
          <h2>
            {next.name}
            {extra > 0 && <span className="small"> · {t('examMore', { n: extra })}</span>}
          </h2>
          <div className="exam-feature-number">
            {remaining ? (
              <>{remaining}<span>{t(remaining === 1 ? 'examDayOne' : 'examDayMany')}</span></>
            ) : t('studyToday')}
          </div>
          <button className="btn ghost small" onClick={() => select(next.date)}>
            <Icon name="calendar" />
            {fmtDay(+localDate(next.date), lang)} · {fmtWeekday(+localDate(next.date), lang)}
          </button>
        </section>
      )}

      <div className="exam-calendar-body">
        <section className="card exam-month">
          <div className="exam-month-head">
            <h2 aria-live="polite">{grid.first.toLocaleDateString(locale, { month: 'long', year: 'numeric' })}</h2>
            <div className="exam-month-buttons">
              <button className="icon-btn" disabled={month === '1000-01'} aria-label={t('examPrevMonth')} onClick={() => setMonth(grid.prev)}>
                <Icon name="left" size={18} />
              </button>
              <button className="btn small" onClick={() => setMonth(today.slice(0, 7))}>{t('studyToday')}</button>
              <button className="icon-btn" disabled={month === '9999-12'} aria-label={t('examNextMonth')} onClick={() => setMonth(grid.next)}>
                <Icon name="right" size={18} />
              </button>
            </div>
          </div>
          <div className="exam-month-grid" onKeyDown={moveDayFocus}>
            {/* 1 January 2024 was a Monday. */}
            {Array.from({ length: 7 }, (_, i) => <span key={i}>{fmtWeekday(+new Date(2024, 0, i + 1), lang)}</span>)}
            {grid.offset > 0 && <i aria-hidden style={{ gridColumn: `span ${grid.offset}` }} />}
            {grid.days.map((date, i) => {
              const events = byDay.get(date) ?? []
              const names = events.map((e) => e.name).join(', ')
              return (
                <button
                  key={date}
                  className="exam-day"
                  tabIndex={date === focusDay ? 0 : -1}
                  onFocus={() => setFocusedDate(date)}
                  aria-current={date === today ? 'date' : undefined}
                  aria-label={`${fmtDay(+localDate(date), lang)} · ${names || t('examAdd')}`}
                  title={names || undefined}
                  onClick={() => select(date)}
                >
                  <span>{i + 1}</span>
                  <span className="exam-dots">{events.slice(0, 3).map((e) => <EventDot key={e.id} event={e} />)}</span>
                </button>
              )
            })}
            {grid.trailing > 0 && <i aria-hidden style={{ gridColumn: `span ${grid.trailing}` }} />}
          </div>
        </section>

        <section className="card exam-agenda">
          <h2>{t('examUpcoming')}</h2>
          {upcoming.length ? <EventList events={upcoming} today={today} edit={edit} /> : (
            <div className="exam-agenda-empty">
              <Icon name="calendar" size={36} />
              <p>{t(past.length ? 'examFinished' : 'examEmpty')}</p>
            </div>
          )}
          {past.length > 0 && (
            <details>
              <summary>{t('examPast')} ({past.length})</summary>
              <EventList events={past} today={today} edit={edit} />
            </details>
          )}
        </section>
      </div>

      {panel && (
        <CalendarDialog close={() => setPanel(undefined)}>
          {panel.view === 'day' ? (
            <>
              <h2 id="exam-dialog-label">{fmtDay(+localDate(panel.date), lang)}</h2>
              <EventList events={byDay.get(panel.date) ?? []} today={today} edit={edit} />
              <div className="exam-dialog-actions">
                <button className="btn" onClick={() => setPanel(undefined)}>{t('close')}</button>
                <button className="btn primary" onClick={() => add(panel.date)}><Icon name="plus" /> {t('examAdd')}</button>
              </div>
            </>
          ) : (
            <EventForm date={panel.date} event={panel.event} finish={(date) => {
              if (date) setMonth(date.slice(0, 7))
              setPanel(undefined)
            }} />
          )}
        </CalendarDialog>
      )}
    </div>
  )
}

// A single tab stop keeps the agenda within reach on the keyboard.
function moveDayFocus(e: KeyboardEvent<HTMLDivElement>) {
  const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }
  const step = steps[e.key]
  if (!step || e.altKey || e.ctrlKey || e.metaKey) return
  const days = [...e.currentTarget.querySelectorAll('button')]
  const current = days.indexOf(e.target as HTMLButtonElement)
  if (current < 0) return
  e.preventDefault()
  days[current + step]?.focus()
}

function EventDot({ event }: { event: ExamEvent }) {
  // Use the site's subject colours when possible. Other names keep a stable colour across months.
  const key = Array.from(event.name).reduce((sum, ch) => sum + ch.charCodeAt(0), 0)
  let ink = ['--harj', '--ok', '--ma', '--fy'][key % 4]
  if (/数学|matematiikka|\bmath(s|ematics)?\b/i.test(event.name)) ink = '--ma'
  if (/物理|fysiikka|\bphysics\b/i.test(event.name)) ink = '--fy'
  return <i className="exam-dot" style={{ backgroundColor: `var(${ink})` }} aria-hidden />
}

function EventList({ events, today, edit }: { events: ExamEvent[]; today: string; edit: (event: ExamEvent) => void }) {
  const { t, lang } = useT()
  return (
    <ul className="exam-event-list">
      {events.map((event) => {
        const remaining = daysUntil(event.date, today)
        const date = fmtDay(+localDate(event.date), lang)
        return (
          <li key={event.id}>
            <button onClick={() => edit(event)}>
              <EventDot event={event} />
              <span className="exam-event-info">
                <strong>{event.name}</strong>
                <time dateTime={event.date}>{date}</time>
              </span>
              {remaining >= 0 && (
                <span className={`exam-event-in ${examTone(remaining)}`}>{remaining ? t('studyDays', { n: remaining }) : t('studyToday')}</span>
              )}
              <Icon name="pencil" size={16} />
              <span className="sr-only">{t('examEdit')}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

function CalendarDialog({ close, children }: { close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog ref={ref} className="card glass exam-dialog" aria-labelledby="exam-dialog-label" onCancel={close}>
      {children}
    </dialog>
  )
}

function EventForm({ date, event, finish }: { date: string; event?: ExamEvent; finish: (date?: string) => void }) {
  const { t } = useT()
  const [name, setName] = useState(event?.name ?? '')
  const [day, setDay] = useState(date)
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState(false)
  const save = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !validExamDate(day)) return setError(t('examInvalid'))
    const saved = actions.saveExamEvent({ id: event?.id, name, date: day })
    if (!saved) return setError(t('examGone'))
    finish(saved.date)
  }
  if (event && deleting) {
    return (
      <>
        <h2 id="exam-dialog-label">{t('examDeleteConfirm')}</h2>
        <p>{event.name}</p>
        <div className="exam-dialog-actions">
          <button autoFocus className="btn" onClick={() => setDeleting(false)}>{t('cancel')}</button>
          <button className="btn danger" onClick={() => {
            actions.deleteExamEvent(event.id)
            finish()
          }}>{t('examDelete')}</button>
        </div>
      </>
    )
  }
  return (
    <form onSubmit={save} className="exam-form" noValidate onChange={() => setError('')}>
      <h2 id="exam-dialog-label">{t(event ? 'examEdit' : 'examAdd')}</h2>
      <label>
        {t('examName')}
        <input autoFocus required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label>
        {t('examDate')}
        <input type="date" required min="1000-01-01" max="9999-12-31" value={day} onChange={(e) => setDay(e.target.value)} />
      </label>
      {error && <span className="warn small" role="alert">{error}</span>}
      <div className="exam-dialog-actions">
        {event && <button className="btn danger ghost" type="button" onClick={() => setDeleting(true)}>{t('examDelete')}</button>}
        <button className="btn" type="button" onClick={() => finish()}>{t('cancel')}</button>
        <button className="btn primary" type="submit">{t('saveScore')}</button>
      </div>
    </form>
  )
}
