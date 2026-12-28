import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useIndex } from '../data'
import { useT, type TKey } from '../i18n'
import { actions, type Db, type StudySubject, STUDY_SUBJECTS } from '../store'
import { dayStart, sessionsByDay, totals, type Session } from '../lib/activity'
import { fmtDuration, fmtShortDay, fmtSpan, fmtTime, fmtWeekday } from '../lib/format'
import { quizIdOf, QUIZ_TITLE } from '../lib/quiz'
import { lessonById, lessonUrl } from '../sim/catalogue'
import { simIdOf } from '../sim/progress'
import { SUBJECT_NAME, SUBJECT_SHORT, subjectOf } from '../subjects'
import { examTitle } from './ui'
import Icon from './Icon'

const STEP = 14

/** "Today", "Yesterday", or "18 Dec Fri" */
export function useDayName() {
  const { t, lang } = useT()
  return (day: number, now: number) =>
    day === dayStart(now) ? t('studyToday') : day === dayStart(now, -1) ? t('dailyYesterday') : `${fmtShortDay(day, lang)} ${fmtWeekday(day, lang)}`
}

/** `short`: where they stand side by side. */
export function useSubjectName(short = false) {
  const { t, lang } = useT()
  return (s: StudySubject) => (s === 'other' ? t('subjectOther') : (short ? SUBJECT_SHORT : SUBJECT_NAME)[s][lang])
}

const KINDS: { kind: 'q' | 'sim' | 'mock' | 'away'; key: TKey }[] = [
  { kind: 'q', key: 'dailyQ' },
  { kind: 'sim', key: 'dailySim' },
  { kind: 'mock', key: 'dailyMock' },
  { kind: 'away', key: 'dailyAway' },
]

/**
 * Day by day, newest first: how long, on what, and when. Days without study are listed too (a gap is
 * worth seeing), back to the first day with any.
 */
export function DailyLog({ db, now }: { db: Db; now: number }) {
  const { t, lang } = useT()
  const dayName = useDayName()
  const subjectName = useSubjectName()
  const { data: index } = useIndex()
  const byDay = useMemo(() => sessionsByDay(db), [db])
  const first = useMemo(() => Math.min(...byDay.keys()), [byDay])
  const [shown, setShown] = useState(STEP)
  const days: number[] = []
  for (let i = 0; i < shown; i++) {
    const day = dayStart(now, -i)
    if (day < first) break
    days.push(day)
  }
  const more = dayStart(now, -shown) >= first
  const sums = days.map((d) => totals(byDay.get(d) ?? []))
  const most = Math.max(...sums.map((x) => x.sec), 1)

  const qById = useMemo(() => new Map(index?.questions.map((q) => [q.id, q])), [index])
  const examById = useMemo(() => new Map(index?.exams.map((e) => [e.id, e])), [index])
  /** What a piece of time was spent on, and where to find it. */
  const what = (s: Session): { text: string; to?: string } => {
    if (s.kind === 'away') return { text: [`${t('dailyAway')} · ${subjectName(s.subject)}`, s.note].filter(Boolean).join(' · ') }
    if (s.kind === 'mock' && s.old !== 'answer') {
      const m = db.mocks.find((x) => x.id === s.ref)
      const e = m && examById.get(m.examId)
      return { text: `${t('dailyMock')} · ${e ? examTitle(e, t, lang) : (m?.examId ?? '')}`, to: m ? `/mock/${m.id}` : undefined }
    }
    const quiz = quizIdOf(s.ref)
    if (quiz) return { text: t(QUIZ_TITLE[subjectOf(s.ref!) === 'fy' ? 'fy' : 'ma']), to: db.quizzes[quiz] ? `/quiz/${quiz}` : '/quiz' }
    const sim = simIdOf(s.ref)
    if (sim) {
      const lesson = lessonById(sim)
      return { text: [t('dailySim'), lesson?.title].filter(Boolean).join(' · '), to: lesson && lessonUrl(lesson) }
    }
    const q = s.ref ? qById.get(s.ref) : undefined
    const e = q && examById.get(q.examId)
    if (!q) return { text: s.ref ?? '' }
    const text = `${e ? examTitle(e, t, lang) : q.examId} · ${q.number}. ${q.title}`
    return { text: s.old === 'draft' ? `${t('dailyDraft')} · ${text}` : text, to: `/practice/${q.examId}/${q.number}` }
  }
  const hasOld = days.some((d) => byDay.get(d)?.some((s) => s.old))

  return (
    <div className="daily">
      <ol className="daily-days">
        {days.map((day, i) => {
          const list = byDay.get(day) ?? []
          const sum = sums[i]
          const name = dayName(day, now)
          if (sum.sec < 1)
            return (
              <li key={day} className="daily-day empty">
                <div className="daily-sum">
                  <span className="daily-date">{name}</span>
                  <span className="muted small">{t('dailyNone')}</span>
                </div>
              </li>
            )
          const parts = KINDS.filter((k) => sum[k.kind] >= 30).map((k) => `${t(k.key)} ${fmtDuration(sum[k.kind], lang)}`)
          return (
            <li key={day} className="daily-day">
              <details open={i === 0}>
                <summary className="daily-sum">
                  <span className="daily-date">{name}</span>
                  <span className="daily-bar" aria-hidden>
                    <span style={{ width: `${(sum.sec / most) * 100}%` }}>
                      {STUDY_SUBJECTS.map((s) => sum.by[s] > 0 && <i key={s} className={`bars-seg ${s}`} style={{ flexGrow: sum.by[s] }} />)}
                    </span>
                  </span>
                  <strong className="daily-total">{fmtDuration(sum.sec, lang)}</strong>
                  <span className="daily-parts muted small">{parts.join(' · ')}</span>
                </summary>
                <ul className="daily-items">
                  {list.map((s, j) => {
                    const w = what(s)
                    return (
                      <li key={`${s.seg ?? s.ref}-${s.at}-${j}`}>
                        <span className={`daily-time small${s.old ? ' muted' : ''}`}>
                          {s.start !== undefined && s.end !== undefined && fmtTime(s.start, lang) !== fmtTime(s.end, lang)
                            ? `${fmtTime(s.start, lang)}–${fmtTime(s.end, lang)}`
                            : fmtTime(s.start ?? s.at, lang)}
                        </span>
                        <i className={`sub-dot ${s.subject}`} aria-hidden />
                        <span className="daily-what">
                          {w.to ? <Link to={w.to}>{w.text}</Link> : w.text}
                          {s.old && s.old !== 'draft' && (
                            <span className="muted small" title={t('dailyOldNote')}>
                              {' '}
                              ({s.old === 'mock' ? t('dailyOldMock') : t('dailyOld')})
                            </span>
                          )}
                        </span>
                        <span className="daily-sec small">{fmtSpan(s.sec, lang)}</span>
                        {s.kind === 'away' && s.seg && (
                          <button
                            className="icon-btn small daily-del"
                            title={t('dailyDelete')}
                            aria-label={t('dailyDelete')}
                            onClick={() => confirm(t('dailyDeleteConfirm')) && actions.deleteStudy(s.seg!)}
                          >
                            <Icon name="close" size={14} />
                          </button>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </details>
            </li>
          )
        })}
      </ol>
      {more && (
        <button className="btn ghost small daily-more" onClick={() => setShown(shown + STEP)}>
          {t('dailyMore')}
        </button>
      )}
      {hasOld && <p className="muted small">{t('dailyOldNote')}</p>}
    </div>
  )
}
