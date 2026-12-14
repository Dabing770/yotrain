import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useIndex } from '../data'
import { useT } from '../i18n'
import { attemptScore, useDb } from '../store'
import { ErrorBox, Loading, examTitle } from '../components/ui'
import { topicStats } from '../lib/stats'
import { fmtClock, fmtDate, fmtDuration, pct } from '../lib/format'

export default function History() {
  const { data: index, error } = useIndex()
  const { t, lang } = useT()
  const db = useDb()
  const topics = useMemo(() => (index ? topicStats(index, db) : []), [index, db])
  if (error) return <ErrorBox error={error} />
  if (!index) return <Loading />

  const examById = Object.fromEntries(index.exams.map((e) => [e.id, e]))
  const qById = Object.fromEntries(index.questions.map((q) => [q.id, q]))
  const attempts = [...db.attempts].sort((a, b) => b.submittedAt - a.submittedAt)
  const mocks = [...db.mocks].sort((a, b) => b.startedAt - a.startedAt)

  return (
    <div className="history">
      <header className="page-head">
        <h1>{t('histTitle')}</h1>
      </header>

      {mocks.length > 0 && (
        <section className="part-section">
          <h2>{t('mockHistory')}</h2>
          <div className="qlist card">
            {mocks.map((m) => {
              const ids = Object.values(m.attemptIds ?? {})
              const list = db.attempts.filter((a) => ids.includes(a.id))
              const total = list.reduce((s, a) => s + (attemptScore(a) ?? 0), 0)
              const graded = list.some((a) => attemptScore(a) !== undefined)
              const e = examById[m.examId]
              return (
                <Link key={m.id} to={`/mock/${m.id}`} className="qrow">
                  <span className="qrow-title">{e ? examTitle(e, t, lang) : m.examId}</span>
                  <span className="muted small">{fmtDate(m.startedAt, lang)}</span>
                  <span className="muted small">
                    {m.submittedAt ? `${t('mockSubmitted')} · ${fmtDuration((m.submittedAt - m.startedAt) / 1000, lang)}` : t('mockInProgress')}
                  </span>
                  <span className="badge">{m.submittedAt && graded ? `${total}/120` : '–'}</span>
                  <span className="chev">›</span>
                </Link>
              )
            })}
          </div>
        </section>
      )}

      <section className="part-section">
        <h2>{t('byTopic')}</h2>
        <div className="card topic-table">
          {topics.map((s) => (
            <div key={s.topic.id} className="mastery-row" style={{ '--hue': s.topic.hue } as React.CSSProperties}>
              <span className="mastery-name">{s.topic.name[lang]}</span>
              <span className="mastery-bar">
                {s.avg !== undefined && <span className={`fill tone-${s.avg >= 0.75 ? 'good' : s.avg >= 0.5 ? 'ok' : 'weak'}`} style={{ width: pct(s.avg) }} />}
              </span>
              <span className="mastery-num muted small">
                {s.done}/{s.total}
                {s.avg !== undefined ? ` · ${pct(s.avg)}` : ''}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="part-section">
        <h2>{t('attempts')}</h2>
        {attempts.length === 0 ? (
          <p className="muted">{t('histEmpty')}</p>
        ) : (
          <div className="card table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>{t('colDate')}</th>
                  <th>{t('colQuestion')}</th>
                  <th>{t('colMode')}</th>
                  <th className="num">{t('colTime')}</th>
                  <th className="num">{t('colScore')}</th>
                </tr>
              </thead>
              <tbody>
                {attempts.map((a) => {
                  const q = qById[a.questionId]
                  const s = attemptScore(a)
                  const e = examById[a.examId]
                  return (
                    <tr key={a.id}>
                      <td className="muted">{fmtDate(a.submittedAt, lang)}</td>
                      <td>
                        <Link to={`/practice/${a.examId}/${q?.number}`}>
                          {e ? examTitle(e, t, lang) : a.examId} · {q?.number}. {q?.title}
                        </Link>
                      </td>
                      <td className="muted">{a.mode === 'mock' ? t('modeMock') : t('modePractice')}</td>
                      <td className="num muted">{a.mode === 'mock' ? '–' : fmtClock(a.durationSec)}</td>
                      <td className="num">
                        <strong>{s !== undefined ? `${s}/${a.maxPoints}` : '–'}</strong>
                      </td>
                    </tr>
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
