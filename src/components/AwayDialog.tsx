import { useLayoutEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react'
import { useT } from '../i18n'
import { AWAY_LONG, answerAway, getAway, onAway, type Away } from '../lib/away'
import { fmtDuration } from '../lib/format'
import { STUDY_SUBJECTS, type StudySubject } from '../store'
import { SUBJECT_NAME } from '../subjects'
import { Segmented } from './ui'

/** Back after a while away: was that study? Shown over any page of the site. */
export default function AwayDialog() {
  const away = useSyncExternalStore(onAway, getAway)
  return away ? <AwayForm key={away.from} away={away} /> : null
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

function AwayForm({ away }: { away: Away }) {
  const { t, lang } = useT()
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    if (!dialog.open) dialog.showModal()
    return () => dialog.close()
  }, [])
  const [subject, setSubject] = useState<StudySubject>(away.subject)
  const [from, setFrom] = useState(hm(away.from))
  const [to, setTo] = useState(hm(away.to))
  const [note, setNote] = useState('')
  const long = away.to - away.from > AWAY_LONG
  // untouched fields keep the exact moments
  const start = from === hm(away.from) ? away.from : inWindow(from, away.from, away.to)
  const end = to === hm(away.to) ? away.to : inWindow(to, away.from, away.to)
  const ok = start !== undefined && end !== undefined && end - start >= 60_000
  const save = (e: FormEvent) => {
    e.preventDefault()
    if (ok) answerAway({ start: start!, end: end!, subject, note })
  }
  return (
    <dialog
      ref={ref}
      className="card glass exam-dialog away-dialog"
      aria-labelledby="away-title"
      onCancel={(e) => {
        e.preventDefault()
        answerAway()
      }}
    >
      <form onSubmit={save} className="exam-form away-form" noValidate>
        <div>
          <h2 id="away-title">{t('awayTitle', { d: fmtDuration((away.to - away.from) / 1000, lang) })}</h2>
          <p className="muted">{t('awayAsk')}</p>
        </div>
        <Segmented
          value={subject}
          onChange={setSubject}
          options={STUDY_SUBJECTS.map((s) => ({ value: s, label: s === 'other' ? t('subjectOther') : SUBJECT_NAME[s][lang] }))}
        />
        <div className="away-times">
          <label>
            {t('awayFrom')}
            <input type="time" required value={from} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label>
            {t('awayTo')}
            <input type="time" required value={to} autoFocus={long} onChange={(e) => setTo(e.target.value)} />
          </label>
          <strong className="away-total" aria-live="polite">
            {ok ? t('awayTotal', { d: fmtDuration((end! - start!) / 1000, lang) }) : ''}
          </strong>
        </div>
        {long && ok && <p className="warn small">{t('awayLong')}</p>}
        {!ok && (
          <p className="warn small" role="alert">
            {t('awayBad', { a: hm(away.from), b: hm(away.to) })}
          </p>
        )}
        <label>
          {t('awayNote')}
          <input value={note} maxLength={200} placeholder={t('awayNotePh')} onChange={(e) => setNote(e.target.value)} />
        </label>
        <p className="muted small">{t('awayHelp')}</p>
        <div className="exam-dialog-actions">
          <button type="button" className="btn" onClick={() => answerAway()}>
            {t('awayNo')}
          </button>
          <button type="submit" className="btn primary" disabled={!ok} autoFocus={!long}>
            {t('awayYes')}
          </button>
        </div>
      </form>
    </dialog>
  )
}
