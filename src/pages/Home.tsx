import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useIndex } from '../data'
import { isBook, pickGroup, subjectOf, SUBJECT_NAME, useSubject, useSubjectDb, useSubjectIndex } from '../subjects'
import { useT } from '../i18n'
import { activeMock, attemptScore, mockLeft, useDb } from '../store'
import { ErrorBox, Loading, TopicChips, examTitle, useNow } from '../components/ui'
import { overallStats, topicStats } from '../lib/stats'
import { getSkipped, recommendations, saveSkipped } from '../lib/recommend'
import { topicName } from '../topics'
import { fmtClock, fmtDate, fmtDuration, pct } from '../lib/format'
import Icon, { Chev, type IconName } from '../components/Icon'
import { StreakCard } from '../components/Streak'
import { ExamCountdown } from '../components/ExamCountdown'
import studyOwl from '../assets/study-owl.svg'
import TopicStatsList from '../components/TopicStatsList'
import { wrongItems } from '../lib/review'
import { quizList, quizScore } from '../lib/quiz'

export default function Home() {
  const { data: index, error } = useSubjectIndex()
  const { data: all } = useIndex()
  const subject = useSubject()
  const book = isBook(subject)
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
  const draftQ = drafts.length ? qById[drafts[0][0]] : undefined
  const lastQuiz = quizList(fullDb, subject === 'fy' ? 'fy' : 'ma').find((z) => z.submittedAt)
  const quiz = lastQuiz && quizScore(lastQuiz)
  const recent = [...db.attempts].sort((a, b) => b.submittedAt - a.submittedAt).slice(0, 6)

  return (
    <div className="home">
      <header className="hero">
        <div>
          <h1>{t('homeTitle')}</h1>
          <p className="muted">{t(subject === 'calc' ? 'calcSub' : book ? 'bookSub' : subject === 'fy' ? 'homeSubFy' : 'homeSub')}</p>
        </div>
        <ExamCountdown />
      </header>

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
          {rec && (
            <section className="card glass rec-card">
              <img src={studyOwl} className="rec-owl" alt="" />
              <Link to={`/practice/${rec.q.examId}/${rec.q.number}`} className="rec-link">
                <div className="eyebrow">
                  <span><Icon name="star" fill /> {t('recommend')}</span>
                  {examTitle(examById[rec.q.examId], t, lang)}
                </div>
                <h2>
                  {rec.q.number}. {rec.q.title}
                </h2>
                <p className="rec-why">
                  {rec.reason.kind === 'next'
                    ? t('recNext')
                    : rec.reason.kind === 'weak'
                    ? t('recWeak', { topic: topicName(rec.topic, lang), n: rec.reason.n, p: pct(rec.reason.avg) })
                    : rec.reason.done
                      ? t('recFew', { topic: topicName(rec.topic, lang), n: rec.reason.done, m: rec.reason.total })
                      : t('recNone', { topic: topicName(rec.topic, lang) })}
                </p>
                <TopicChips topics={rec.q.topics} small />
              </Link>
              <div className="rec-actions">
                <Link to={`/practice/${rec.q.examId}/${rec.q.number}`} className="btn primary">
                  {t('recStart')} <Icon name="right" />
                </Link>
                {recs.length > 1 && (
                  <button className="btn" onClick={anotherOne}>
                    <Icon name="shuffle" /> {t('recAnother')}
                  </button>
                )}
              </div>
            </section>
          )}

          <div className="card go-list">
            {draftQ && (
              <GoRow to={`/practice/${draftQ.examId}/${draftQ.number}`} icon="pencil" tint="amber" title={`${draftQ.number}. ${draftQ.title}`}>
                {t('continueDraft')} · {examTitle(examById[draftQ.examId], t, lang)}
              </GoRow>
            )}
            {wrong.length > 0 && (
              <GoRow to="/review" icon="wrong" tint="red" title={t('reviewHomeCard', { n: wrong.length })}>
                {t('navReview')}
              </GoRow>
            )}
            {book ? (
              <GoRow to="/library" icon="library" tint={subject === 'calc' ? 'olive' : 'brown'} title={t('bookHome')}>
                {stats.done}/{stats.total} {t('questions')}
              </GoRow>
            ) : (
              <GoRow to="/quiz" icon="choice" tint={subject === 'fy' ? 'violet' : 'magenta'} title={t('quizHome')}>
                {t(subject === 'fy' ? 'quizHomeSubFy' : 'quizHomeSubMa')}
                {quiz && ` · ${t('quizLast', { s: `${quiz.score}/${quiz.max}` })}`}
              </GoRow>
            )}
            {!!harj?.total && (
              <GoRow to="/library?group=harj" icon="layers" tint="pink" title={t('harjCard')}>
                {t('groupHarj')} · {harj.done}/{harj.total} {t('questions')}
              </GoRow>
            )}
          </div>

          <section className="card recent-card">
            <div className="section-head">
              <h2>{t('recent')}</h2>
              {recent.length > 0 && <Link to="/history">{t('seeAll')}</Link>}
            </div>
            {recent.length === 0 ? (
              <div className="empty">
                <span className="books"><Icon name="library" /></span>
                <p className="muted">{t('noAttemptsYet')}</p>
                <Link to="/library" className="btn">
                  {t('openLibrary')} <Icon name="right" />
                </Link>
              </div>
            ) : (
              <div className="qlist recent">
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

        <div className="home-side">
          <StreakCard />
          <div className="card stat-grid">
            <div className="stat">
              <span className="stat-label"><Icon name="layers" />{t('statDone')}</span>
              <span className="stat-value">
                {stats.done}
                <small> / {stats.total}</small>
              </span>
              <div className="bar">
                <span style={{ width: pct(stats.done / stats.total) }} />
              </div>
            </div>
            <div className="stat">
              <span className="stat-label"><Icon name="chart" />{t('statAvg')}</span>
              <span className="stat-value">{stats.avg !== undefined ? pct(stats.avg) : '–'}</span>
            </div>
            <div className="stat">
              <span className="stat-label"><Icon name="clock" />{t('statTime')}</span>
              <span className="stat-value">{fmtDuration(stats.timeSec, lang)}</span>
            </div>
            {!book && (
              <div className="stat">
                <span className="stat-label"><Icon name="pencil" />{t('statMocks')}</span>
                <span className="stat-value">{stats.mocks}</span>
              </div>
            )}
          </div>
          <section className="card mastery">
            <h2>{t('topicMastery')}</h2>
            <TopicStatsList stats={topics} linked />
          </section>
        </div>
      </div>
    </div>
  )
}

/** One way to go on; the whole row is the link. */
function GoRow({ to, icon, tint, title, children }: { to: string; icon: IconName; tint: string; title: string; children: ReactNode }) {
  return (
    <Link to={to} className="go-row">
      <span className={`go-icon ${tint}`}>
        <Icon name={icon} />
      </span>
      <span className="go-text">
        <strong>{title}</strong>
        <span className="muted small">{children}</span>
      </span>
      <Chev />
    </Link>
  )
}
