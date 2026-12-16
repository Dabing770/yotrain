import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useIndex } from '../data'
import { pickGroup, subjectOf, SUBJECT_NAME, useSubject, useSubjectDb, useSubjectIndex } from '../subjects'
import { useT } from '../i18n'
import { activeMock, attemptScore, mockLeft, useDb } from '../store'
import { ErrorBox, Loading, TopicChips, examTitle, useNow } from '../components/ui'
import { overallStats, topicStats } from '../lib/stats'
import { getSkipped, recommendations, saveSkipped } from '../lib/recommend'
import { topicName } from '../topics'
import { fmtClock, fmtDate, fmtDuration, pct } from '../lib/format'
import TopicStatsList from '../components/TopicStatsList'
import { wrongItems } from '../lib/review'

export default function Home() {
  const { data: index, error } = useSubjectIndex()
  const { data: all } = useIndex()
  const subject = useSubject()
  const { t, lang } = useT()
  const db = useSubjectDb()
  const fullDb = useDb()
  const now = useNow(1000)

  // the overview is about the past exams; the basic exercises have their own card
  const exams = useMemo(() => index && pickGroup(index, false), [index])
  const stats = useMemo(() => (exams ? overallStats(exams, db) : null), [exams, db])
  const harj = useMemo(() => (index ? overallStats(pickGroup(index, true), db) : null), [index, db])
  const topics = useMemo(() => (exams ? topicStats(exams, db) : []), [exams, db])
  const wrong = useMemo(() => wrongItems(db), [db])
  const recs = useMemo(() => (exams ? recommendations(exams, db) : []), [exams, db])
  const [skipped, setSkipped] = useState(getSkipped)
  const rec = recs.find((r) => !skipped.includes(r.q.id)) ?? recs[0]
  const anotherOne = () => {
    // after the last one, start again from the top
    const next = recs.filter((r) => !skipped.includes(r.q.id)).length > 1 ? [...skipped, rec.q.id] : []
    setSkipped(next)
    saveSkipped(next)
  }

  if (error) return <ErrorBox error={error} />
  if (!index || !stats) return <Loading />

  const examById = Object.fromEntries(index.exams.map((e) => [e.id, e]))
  const qById = Object.fromEntries(index.questions.map((q) => [q.id, q]))
  // the running mock exam shows up whichever subject is chosen
  const mock = activeMock(fullDb)
  const mockExam = all?.exams.find((e) => e.id === mock?.examId)
  const drafts = Object.entries(db.drafts)
    .filter(([, d]) => d.text.trim())
    .sort((a, b) => b[1].updatedAt - a[1].updatedAt)
  const lastDraft = drafts[0]
  const recent = [...db.attempts].sort((a, b) => b.submittedAt - a.submittedAt).slice(0, 6)

  return (
    <div className="home">
      <header className="hero">
        <h1>{t('homeTitle')}</h1>
        <p className="muted">{t(subject === 'fy' ? 'homeSubFy' : 'homeSub')}</p>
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
          {mock && mockExam && (
            <Link to={`/mock/${mock.id}`} className="card action-card accent">
              <div>
                <div className="eyebrow">{mock.pausedAt ? `${t('continueMock')} · ${t('resting')}` : t('continueMock')}</div>
                <strong>
                  {SUBJECT_NAME[subjectOf(mock.examId)][lang]} · {examTitle(mockExam, t, lang)}
                </strong>
              </div>
              <span className="countdown-value">{fmtClock(mockLeft(mock, now))}</span>
            </Link>
          )}
          {wrong.length > 0 && (
            <Link to="/review" className="card action-card accent-soft">
              <div>
                <div className="eyebrow">{t('navReview')}</div>
                <strong>{t('reviewHomeCard', { n: wrong.length })}</strong>
              </div>
              <span className="chev">›</span>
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
            <div className="card action-card rec-card">
              <Link to={`/practice/${rec.q.examId}/${rec.q.number}`} className="rec-link">
                <div className="eyebrow">{t('recommend')}</div>
                <strong>
                  {examTitle(examById[rec.q.examId], t, lang)} · {rec.q.number}. {rec.q.title}
                </strong>
                <div className="rec-why small">
                  {rec.reason.kind === 'weak'
                    ? t('recWeak', { topic: topicName(rec.topic, lang), n: rec.reason.n, p: pct(rec.reason.avg) })
                    : rec.reason.done
                      ? t('recFew', { topic: topicName(rec.topic, lang), n: rec.reason.done, m: rec.reason.total })
                      : t('recNone', { topic: topicName(rec.topic, lang) })}
                </div>
                <TopicChips topics={rec.q.topics} small />
              </Link>
              {recs.length > 1 && (
                <button className="btn ghost small" onClick={anotherOne}>
                  {t('recAnother')}
                </button>
              )}
            </div>
          )}

          {!!harj?.total && (
            <Link to="/library?group=harj" className="card action-card">
              <div>
                <div className="eyebrow">{t('groupHarj')}</div>
                <strong>{t('harjCard')}</strong>
                <span className="muted small">
                  {harj.done}/{harj.total} {t('questions')}
                </span>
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
          <TopicStatsList stats={topics} linked />
        </section>
      </div>
    </div>
  )
}
