import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type FormEvent, type MouseEvent } from 'react'
import { useT } from '../i18n'
import { AWAY_LONG, answerAway, getAway, getPage, onAway, type AnswerPage, type Away } from '../lib/away'
import { fmtDuration } from '../lib/format'
import { quizIdOf } from '../lib/quiz'
import { simIdOf } from '../sim/progress'
import { STUDY_SUBJECTS, type StudySubject } from '../store'
import { useSubjectName } from './DailyLog'
import { Segmented, useNow } from './ui'

const ANSWER_PAGE = /^#\/(practice|mock|quiz|sim)\/./

/** Time without the user: was it study or a break? Shown over any page of the site. */
export default function AwayDialog() {
  const away = useSyncExternalStore(onAway, getAway)
  const page = useSyncExternalStore(onAway, getPage)
  // The site opened again on an answer page: the question about it waits until that page is there.
  const [opening, setOpening] = useState(() => ANSWER_PAGE.test(location.hash))
  useEffect(() => {
    const id = window.setTimeout(() => setOpening(false), 4000)
    return () => window.clearTimeout(id)
  }, [])
  if (!away || (opening && away.ref && !page)) return null
  return <Question key={away.from} away={away} page={page && page.ref === away.ref ? page : null} />
}

/** One click answers it on the answer page it is about; the form is for everything else. */
function Question({ away, page }: { away: Away; page: AnswerPage | null }) {
  const now = useNow(5000)
  const [more, setMore] = useState(false)
  const quick = page && now - away.from <= AWAY_LONG ? page : null
  return quick && !more ? (
    <QuickForm away={away} page={quick} now={now} onMore={() => setMore(true)} />
  ) : (
    <AwayForm away={away} page={page} now={now} onBack={quick ? () => setMore(false) : undefined} />
  )
}

/** The question comes up by itself: a click (or Enter) on its way to the page just then is no answer. */
function useCalm() {
  const since = useRef(performance.now())
  return (e: MouseEvent) => {
    if (e.timeStamp - since.current > 500) return
    e.preventDefault()
    e.stopPropagation()
  }
}

/**
 * Shows the dialog. The returned function closes it and puts the caret back, so that the user can type on:
 * the browser only gives the answer editor its focus back.
 */
function openDialog(dialog: HTMLDialogElement, show: () => void) {
  const editor = document.activeElement
  const selection = getSelection()
  const caret = editor instanceof HTMLElement && editor.isContentEditable && selection?.rangeCount ? selection.getRangeAt(0).cloneRange() : null
  show()
  return () => {
    dialog.close()
    if (!caret || document.activeElement !== editor) return
    selection!.removeAllRanges()
    selection!.addRange(caret)
  }
}

const whatIs = (page: AnswerPage) => (page.done?.() ? 'Done' : page.kind === 'mock' ? 'Mock' : quizIdOf(page.ref) ? 'Quiz' : simIdOf(page.ref) ? 'Sim' : 'Q')

function QuickForm({ away, page, now, onMore }: { away: Away; page: AnswerPage; now: number; onMore: () => void }) {
  const { t, lang } = useT()
  const subjectName = useSubjectName()
  const ref = useRef<HTMLDialogElement>(null)
  const calm = useCalm()
  const show = () => {
    const dialog = ref.current
    if (!dialog) return
    if (!dialog.open) dialog.showModal()
    // no button has the focus: it can come up while the user starts to type, and a key must not answer it
    dialog.focus()
  }
  useLayoutEffect(() => {
    const dialog = ref.current!
    // The user may be reading the question for work on paper: cover the answer beside it instead.
    const place = () => {
      const question = document.querySelector('.question-card, .sim-stage')?.getBoundingClientRect()
      const answer = document.querySelector('.answer-col, .mock-main > .answer-card, .sim-panel')?.getBoundingClientRect()
      const beside = away.idle && question && answer && answer.left >= question.right
      dialog.style.width = beside ? `${Math.min(560, answer.width)}px` : ''
      dialog.style.marginRight = beside ? `${document.documentElement.clientWidth - answer.right}px` : ''
    }
    place()
    window.addEventListener('resize', place)
    const close = openDialog(dialog, show)
    return () => {
      window.removeEventListener('resize', place)
      close()
    }
  }, [away.idle])
  // The page behind it scrolls, but a long question does so in a box of its own, which an open dialog shuts
  // off: pass the wheel on.
  useEffect(() => {
    const dialog = ref.current
    if (!away.idle || !dialog) return
    const wheel = (e: WheelEvent) => {
      const over = (el: Element) => {
        const r = el.getBoundingClientRect()
        return e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom
      }
      const box = document.querySelector('.question-card')
      if (!box || !over(box) || over(dialog)) return
      const was = box.scrollTop
      box.scrollTop += e.deltaY * (e.deltaMode ? 20 : 1)
      if (box.scrollTop !== was) e.preventDefault()
    }
    dialog.addEventListener('wheel', wheel, { passive: false })
    return () => dialog.removeEventListener('wheel', wheel)
  }, [away.idle])
  const study = (subject: StudySubject | 'here') => answerAway({ start: away.from, end: Date.now(), subject })
  const what = whatIs(page)
  const d = fmtDuration((now - away.from) / 1000, lang)
  return (
    <dialog
      ref={ref}
      tabIndex={-1}
      className={`card glass exam-dialog quick-form${away.idle ? ' docked' : ''}`}
      aria-labelledby="away-title"
      aria-describedby="away-ask"
      onClickCapture={calm}
      // Esc is no answer
      onKeyDown={(e) => e.key === 'Escape' && e.preventDefault()}
      onCancel={(e) => e.preventDefault()}
      onClose={show}
    >
      <h2 id="away-title">{t(away.idle ? 'idleTitle' : 'awayTitle', { d })}</h2>
      <p id="away-ask" className="muted">
        {t('quickAsk')}
      </p>
      <div className="quick-answers">
        <button type="button" className="btn" onClick={() => study('here')}>
          <strong>{t(`quick${what}`)}</strong>
          <span className="small">{t(`quick${what}Note`)}</span>
        </button>
        <button type="button" className="btn" onClick={() => study(away.subject)}>
          <strong>{t('quickAway')}</strong>
          <span className="small">
            {t('dailyAway')} · {subjectName(away.subject)}
          </span>
        </button>
        <button type="button" className="btn" onClick={() => answerAway()}>
          <strong>{t('quickRest')}</strong>
          <span className="small">{t(what === 'Mock' ? 'quickRestMock' : 'quickRestNote')}</span>
        </button>
      </div>
      <button type="button" className="btn ghost small quick-more" onClick={onMore}>
        {t('quickMore')}
      </button>
    </dialog>
  )
}

const pad = (n: number) => String(n).padStart(2, '0')
/** "HH:MM" of a moment, as a time field holds it */
const hm = (ts: number) => {
  const d = new Date(ts)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** The moment in [lo, hi] (less than a day) that the clock reading "HH:MM" means, if any. */
function inWindow(value: string, lo: number, hi: number): number | undefined {
  const m = /^(\d{2}):(\d{2})$/.exec(value)
  if (!m) return
  const d0 = new Date(lo)
  for (let i = 0; i <= 1; i++) {
    const ts = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + i, Number(m[1]), Number(m[2])).getTime()
    // the minute in which the user left counts from that moment
    if (ts > lo - 60_000 && ts <= hi) return Math.max(ts, lo)
  }
}

function AwayForm({ away, page, now, onBack }: { away: Away; page: AnswerPage | null; now: number; onBack?: () => void }) {
  const { t, lang } = useT()
  const subjectName = useSubjectName(true)
  const ref = useRef<HTMLDialogElement>(null)
  const calm = useCalm()
  useLayoutEffect(() => {
    const dialog = ref.current!
    return openDialog(dialog, () => dialog.showModal())
  }, [])
  const [subject, setSubject] = useState<StudySubject | 'here'>(away.subject)
  // the page may be gone by now (the browser's Back button)
  const here = subject === 'here' && !!page
  const [from, setFrom] = useState(hm(away.from))
  /** untouched: until now, whenever that is */
  const [to, setTo] = useState<string>()
  const [note, setNote] = useState('')
  const long = now - away.from > AWAY_LONG
  // untouched fields keep the exact moments
  const start = from === hm(away.from) ? away.from : inWindow(from, away.from, now)
  const end = to === undefined || to === hm(now) ? now : inWindow(to, away.from, now)
  const ok = start !== undefined && end !== undefined && end - start >= 60_000
  const save = (e: FormEvent) => {
    e.preventDefault()
    if (ok) answerAway({ start: start!, end: end === now ? Date.now() : end!, subject: here ? 'here' : subject === 'here' ? away.subject : subject, note })
  }
  const back = onBack ?? (() => answerAway())
  return (
    <dialog
      ref={ref}
      className="card glass exam-dialog away-dialog"
      aria-labelledby="away-title"
      onClickCapture={calm}
      onCancel={(e) => {
        e.preventDefault()
        back()
      }}
    >
      <form onSubmit={save} className="exam-form away-form" noValidate>
        <div>
          <h2 id="away-title">{t(away.idle ? 'idleTitle' : 'awayTitle', { d: fmtDuration((now - away.from) / 1000, lang) })}</h2>
          <p className="muted">{t('awayAsk')}</p>
        </div>
        <Segmented
          value={here ? 'here' : subject === 'here' ? away.subject : subject}
          onChange={setSubject}
          options={[
            ...(page ? [{ value: 'here' as const, label: t(`here${whatIs(page)}`) }] : []),
            ...STUDY_SUBJECTS.map((s) => ({ value: s, label: subjectName(s) })),
          ]}
        />
        <div className="away-times">
          <label>
            {t('awayFrom')}
            <input type="time" required value={from} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label>
            {t('awayTo')}
            <input type="time" required value={to ?? hm(now)} autoFocus={long} onChange={(e) => setTo(e.target.value)} />
          </label>
          <strong className="away-total" aria-live="polite">
            {ok ? t('awayTotal', { d: fmtDuration((end! - start!) / 1000, lang) }) : ''}
          </strong>
        </div>
        {long && ok && <p className="warn small">{t('awayLong')}</p>}
        {!ok && (
          <p className="warn small" role="alert">
            {t('awayBad', { a: hm(away.from), b: hm(now) })}
          </p>
        )}
        {!here && (
          <label>
            {t('awayNote')}
            <input value={note} maxLength={200} placeholder={t('awayNotePh')} onChange={(e) => setNote(e.target.value)} />
          </label>
        )}
        <p className="muted small">{t(here && !page.done?.() ? 'awayHelpHere' : 'awayHelp')}</p>
        <div className="exam-dialog-actions">
          <button type="button" className="btn" onClick={back}>
            {t(onBack ? 'back' : 'awayNo')}
          </button>
          <button type="submit" className="btn primary" disabled={!ok} autoFocus={!long}>
            {t('awayYes')}
          </button>
        </div>
      </form>
    </dialog>
  )
}
