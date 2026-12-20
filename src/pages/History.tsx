import { Fragment, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { pickGroup, SUBJECT_NAME, useSubject, useSubjectDb, useSubjectIndex } from '../subjects'
import { useT } from '../i18n'
import { attemptScore, mockDuration, useDb } from '../store'
import { Chev } from '../components/Icon'
import { ErrorBox, Loading, examTitle, useNow } from '../components/ui'
import { topicStats } from '../lib/stats'
import { fmtClock, fmtDate, fmtDuration, fmtTime } from '../lib/format'
import TopicStatsList from '../components/TopicStatsList'
import Weakness from '../components/Weakness'
import TimeAnalysis from '../components/TimeAnalysis'
import { ScoreTrend, StudyCalendars, StudyTime } from '../components/StudyCharts'
import { StreakCard } from '../components/Streak'
import Icon from '../components/Icon'
import { dayStart, sessionsByDay, totalStudySec } from '../lib/activity'
import { DailyLog, useDayName } from '../components/DailyLog'
import { GradeBadge } from '../components/GradeBadge'
import { gradeFor, mockTotal } from '../lib/grades'

export default function History() {
  const { data: index, error } = useSubjectIndex()
  const { t, lang } = useT()
  const db = useSubjectDb()
  const fullDb = useDb() // study time and calendar: both subjects
  const now = useNow(60000)
  const subject = useSubject()
  const dayName = useDayName()
  // study time per day, for the day rows of the answer list: this subject, and all together
  const mine = useMemo(() => sessionsByDay(db), [db])
  const all = useMemo(() => sessionsByDay(fullDb), [fullDb])
  // basic exercises are easier and worth less: they get a list of their own and stay out of the exam charts
  const exams = useMemo(() => index && pickGroup(index, false), [index])
  const topics = useMemo(() => (exams ? topicStats(exams, db) : []), [exams, db])
  const practiceTopics = useMemo(() => (index ? topicStats(pickGroup(index, true), db) : []), [index, db])
  if (error) return <ErrorBox error={error} />
  if (!index || !exams) return <Loading />

  const examById = Object.fromEntries(index.exams.map((e) => [e.id, e]))
  const qById = Object.fromEntries(index.questions.map((q) => [q.id, q]))
  const attempts = [...db.attempts].sort((a, b) => b.submittedAt - a.submittedAt)
  const mocks = [...db.mocks].sort((a, b) => b.startedAt - a.startedAt)

  // study time and the calendars show both subjects side by side; the rest follows the switch
  const only = <span className="muted small h-note">{SUBJECT_NAME[subject][lang]}</span>

  return (
    <div className="history">
      <header className="page-head">
        <h1>{t('histTitle')}</h1>
        <Link to="/calendar" className="btn glass"><Icon name="calendar" /> {t('examCalendar')}</Link>
      </header>

      <StreakCard />

      <section className="part-section">
        <h2>{t('studyTitle')}</h2>
        <div className="card">
          {totalStudySec(fullDb) > 0 ? <StudyTime db={fullDb} now={now} /> : <p className="muted small">{t('studyEmpty')}</p>}
        </div>
      </section>

      {totalStudySec(fullDb) > 0 && (
        <section className="part-section" id="daily">
          <h2>{t('dailyTitle')}</h2>
          <div className="card">
            <DailyLog db={fullDb} now={now} />
          </div>
        </section>
      )}

      {totalStudySec(fullDb) > 0 && (
        <section className="part-section">
          <h2>{t('calTitle')}</h2>
          <div className="card">
            <StudyCalendars db={fullDb} now={now} />
          </div>
        </section>
      )}

      <section className="part-section">
        <h2>
          {t('weakTitle')} {only}
        </h2>
        <div className="card">
          <Weakness index={index} db={db} subject={subject} />
        </div>
      </section>

      <section className="part-section">
        <h2>
          {t('trendTitle')} {only}
        </h2>
        <div className="card">
          <ScoreTrend index={exams} db={db} />
        </div>
      </section>

      {mocks.length > 0 && (
        <section className="part-section">
          <h2>
          {t('mockHistory')} {only}
        </h2>
          <div className="qlist card">
            {mocks.map((m) => {
              const { total, graded } = mockTotal(db, m)
              const e = examById[m.examId]
              return (
                <Link key={m.id} to={`/mock/${m.id}`} className="qrow">
                  <span className="qrow-title">{e ? examTitle(e, t, lang) : m.examId}</span>
                  <span className="muted small">{fmtDate(m.startedAt, lang)}</span>
                  <span className="muted small">
                    {m.submittedAt ? `${t('mockSubmitted')} · ${fmtDuration(mockDuration(m), lang)}` : t('mockInProgress')}
                  </span>
                  {m.submittedAt && graded > 0 && e?.boundaries && <GradeBadge grade={gradeFor(total, e.boundaries)} />}
                  <span className="badge">{m.submittedAt && graded ? `${total}/120` : '–'}</span>
                  <Chev />
                </Link>
              )
            })}
          </div>
        </section>
      )}

      <section className="part-section">
        <h2>
          {t('byTopic')} {only}
        </h2>
        <div className="card topic-table">
          <TopicStatsList stats={topics} />
        </div>
      </section>

      {practiceTopics.some((s) => s.done > 0) && (
        <section className="part-section">
          <h2>{t('groupHarj')}</h2>
          <div className="card topic-table">
            <TopicStatsList stats={practiceTopics} />
          </div>
        </section>
      )}

      <section className="part-section">
        <h2>
          {t('timeTitle')} {only}
        </h2>
        <div className="card">
          <TimeAnalysis index={exams} db={db} />
        </div>
      </section>

      <section className="part-section">
        <h2>
          {t('attempts')} {only}
        </h2>
        {attempts.length === 0 ? (
          <p className="muted">{t('histEmpty')}</p>
        ) : (
          <div className="card table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>{t('colClock')}</th>
                  <th>{t('colQuestion')}</th>
                  <th>{t('colMode')}</th>
                  <th className="num">{t('colTime')}</th>
                  <th className="num">{t('colScore')}</th>
                </tr>
              </thead>
              <tbody>
                {attempts.map((a, i) => {
                  const q = qById[a.questionId]
                  const s = attemptScore(a)
                  const e = examById[a.examId]
                  // a row for each day: how long was studied that day, and how many answers went in
                  const day = dayStart(a.submittedAt)
                  const newDay = i === 0 || dayStart(attempts[i - 1].submittedAt) !== day
                  const sec = (m: typeof mine) => (m.get(day) ?? []).reduce((n, x) => n + x.sec, 0)
                  const answers = newDay ? attempts.filter((x) => dayStart(x.submittedAt) === day).length : 0
                  return (
                    <Fragment key={a.id}>
                    {newDay && (
                      <tr className="day-row">
                        <th colSpan={5} scope="rowgroup">
                          <strong>{dayName(day, now)}</strong>
                          <span className="muted small">
                            {t('histDay', { d: fmtDuration(sec(mine), lang) })}
                            {sec(all) - sec(mine) >= 60 && ` · ${t('studyTotal')} ${fmtDuration(sec(all), lang)}`}
                            {` · ${t('dailyAnswers', { n: answers })}`}
                          </span>
                        </th>
                      </tr>
                    )}
                    <tr>
                      <td className="muted" title={fmtDate(a.submittedAt, lang)}>{fmtTime(a.submittedAt, lang)}</td>
                      <td>
                        <Link to={`/practice/${a.examId}/${q?.number}`}>
                          {e ? examTitle(e, t, lang) : a.examId} · {q?.number}. {q?.title}
                        </Link>
                      </td>
                      <td className="muted">{a.mode === 'mock' ? t('modeMock') : t('modePractice')}</td>
                      <td className="num muted">{a.durationSec ? fmtClock(a.durationSec) : '–'}</td>
                      <td className="num">
                        <strong>{s !== undefined ? `${s}/${a.maxPoints}` : '–'}</strong>
                      </td>
                    </tr>
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
