import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useIndex } from '../data'
import { useT } from '../i18n'
import { activeMock, attemptScore, useDb } from '../store'
import { ErrorBox, Loading, TopicChips, examTitle, useNow } from '../components/ui'
import { overallStats, recommend, topicStats } from '../lib/stats'
import { fmtClock, fmtDate, fmtDuration, pct } from '../lib/format'

export default function Home() {
  const { data: index, error } = useIndex()
  const { t, lang } = useT()
  const db = useDb()
  const now = useNow(1000)

  const stats = useMemo(() => (index ? overallStats(index, db) : null), [index, db])
  const topics = useMemo(() => (index ? topicStats(index, db) : []), [index, db])
  const rec = useMemo(() => (index ? recommend(index, db) : undefined), [index, db])

  if (error) return <ErrorBox error={error} />
  if (!index || !stats) return <Loading />

  const examById = Object.fromEntries(index.exams.map((e) => [e.id, e]))
  const qById = Object.fromEntries(index.questions.map((q) => [q.id, q]))
  const mock = activeMock(db)
  const drafts = Object.entries(db.drafts)
    .filter(([, d]) => d.text.trim())
    .sort((a, b) => b[1].updatedAt - a[1].updatedAt)
  const lastDraft = drafts[0]
  const recent = [...db.attempts].sort((a, b) => b.submittedAt - a.submittedAt).slice(0, 6)

  return (
    <div className="home">
      <header className="hero">
        <h1>{t('homeTitle')}</h1>
        <p className="muted">{t('homeSub')}</p>
      </header>

      <div className="stat-grid">
        <div className="card stat">
          <span className="stat-label">{t('statDone')}</span>
          <span className="stat-value">
            {stats.done}
            <small> / {stats.total}</small>
          </span>
          <div className="bar">
            <span style={{ width: pct(stats.done / stats.total) }} />
          </div>
        </div>
        <div className="card stat">
          <span className="stat-label">{t('statAvg')}</span>
          <span className="stat-value">{stats.avg !== undefined ? pct(stats.avg) : '–'}</span>
        </div>
        <div className="card stat">
          <span className="stat-label">{t('statTime')}</span>
          <span className="stat-value">{fmtDuration(stats.timeSec, lang)}</span>
        </div>
        <div className="card stat">
          <span className="stat-label">{t('statMocks')}</span>
          <span className="stat-value">{stats.mocks}</span>
        </div>
      </div>

      <div className="home-grid">
        <div className="home-main">
          {mock && examById[mock.examId] && (
            <Link to={`/mock/${mock.id}`} className="card action-card accent">
              <div>
                <div className="eyebrow">{t('continueMock')}</div>
                <strong>{examTitle(examById[mock.examId], t, lang)}</strong>
              </div>
              <span className="countdown-value">{fmtClock((mock.endsAt - now) / 1000)}</span>
            </Link>
          )}
          {lastDraft && qById[lastDraft[0]] && (
            <Link to={`/practice/${qById[lastDraft[0]].examId}/${qById[lastDraft[0]].number}`} className="card action-card">
              <div>
                <div className="eyebrow">{t('continueDraft')}</div>
                <strong>
                  {examTitle(examById[qById[lastDraft[0]].examId], t, lang)} · {qById[lastDraft[0]].number}. {qById[lastDraft[0]].title}
                </strong>
              </div>
              <span className="chev">›</span>
            </Link>
          )}
          {rec && (
            <Link to={`/practice/${rec.q.examId}/${rec.q.number}`} className="card action-card">
              <div>
                <div className="eyebrow">
                  {t('recommend')} · {rec.reason === 'weak' ? t('recommendWhy') : t('recommendNew')}
                </div>
                <strong>
                  {examTitle(examById[rec.q.examId], t, lang)} · {rec.q.number}. {rec.q.title}
                </strong>
                <div>
                  <TopicChips topics={rec.q.topics} small />
                </div>
              </div>
              <span className="chev">›</span>
            </Link>
          )}

          <section className="card">
            <div className="section-head">
              <h2>{t('recent')}</h2>
              {recent.length > 0 && <Link to="/history">{t('seeAll')} ›</Link>}
            </div>
            {recent.length === 0 ? (
              <div className="empty">
                <p className="muted">{t('noAttemptsYet')}</p>
                <Link to="/library" className="btn primary">
                  {t('openLibrary')}
                </Link>
              </div>
            ) : (
              <div className="qlist">
                {recent.map((a) => {
                  const q = qById[a.questionId]
                  const s = attemptScore(a)
                  return (
                    <Link key={a.id} to={`/practice/${a.examId}/${q?.number}`} className="qrow">
                      <span className="qrow-exam muted small">{examById[a.examId] && examTitle(examById[a.examId], t, lang)}</span>
                      <span className="qrow-title">
                        {q?.number}. {q?.title}
                      </span>
                      <span className="muted small">{fmtDate(a.submittedAt, lang)}</span>
                      <span className="badge">{s !== undefined ? `${s}/${a.maxPoints}` : '✓'}</span>
                    </Link>
                  )
                })}
              </div>
            )}
          </section>
        </div>

        <section className="card mastery">
          <h2>{t('topicMastery')}</h2>
          <div className="mastery-list">
            {topics.map((s) => (
              <Link key={s.topic.id} to={`/library?view=question&topic=${s.topic.id}`} className="mastery-row" style={{ '--hue': s.topic.hue } as React.CSSProperties}>
                <span className="mastery-name">{s.topic.name[lang]}</span>
                <span className="mastery-bar">
                  {s.avg !== undefined && <span className={`fill tone-${s.avg >= 0.75 ? 'good' : s.avg >= 0.5 ? 'ok' : 'weak'}`} style={{ width: pct(s.avg) }} />}
                </span>
                <span className="mastery-num muted small">
                  {s.done}/{s.total}
                  {s.avg !== undefined ? ` · ${pct(s.avg)}` : ''}
                </span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
