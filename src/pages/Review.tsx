import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useIndex } from '../data'
import { useT } from '../i18n'
import { useDb } from '../store'
import { daysUntil, INTERVALS, isDue, reviewItems, type ReviewItem } from '../lib/review'
import { ErrorBox, Loading, TopicChips, examTitle } from '../components/ui'
import { pct } from '../lib/format'

export default function Review() {
  const { t, lang } = useT()
  const db = useDb()
  const { data: index, error } = useIndex()
  const { active, cleared } = useMemo(() => reviewItems(db), [db])
  if (error) return <ErrorBox error={error} />
  if (!index) return <Loading />
  const qById = Object.fromEntries(index.questions.map((q) => [q.id, q]))
  const examById = Object.fromEntries(index.exams.map((e) => [e.id, e]))
  const due = active.filter((r) => isDue(r))
  const later = active.filter((r) => !isDue(r))

  const Row = ({ r }: { r: ReviewItem }) => {
    const q = qById[r.questionId]
    if (!q) return null
    const e = examById[q.examId]
    const days = daysUntil(r)
    return (
      <Link to={`/practice/${q.examId}/${q.number}`} className="qrow">
        <span className="qrow-num">{q.number}</span>
        <span className="qrow-title">
          <span className="muted small">{e ? examTitle(e, t, lang) : q.examId} · </span>
          <span dangerouslySetInnerHTML={{ __html: q.titleHtml }} />
        </span>
        <TopicChips topics={q.topics} small />
        <span className="review-stage small" title={t('reviewStageHint')}>
          {INTERVALS.map((_, i) => (
            <i key={i} className={i < r.stage ? 'on' : ''} />
          ))}
        </span>
        <span className="muted small">{t('reviewLast', { p: pct(r.lastRatio) })}</span>
        <span className={`badge ${isDue(r) ? 'badge-due' : ''}`}>{isDue(r) ? t('reviewDueNow') : t('reviewInDays', { n: days })}</span>
        <span className="chev">›</span>
      </Link>
    )
  }

  return (
    <div className="review">
      <header className="page-head">
        <h1>{t('reviewTitle')}</h1>
        <p className="muted">{t('reviewIntro')}</p>
      </header>

      {active.length === 0 && (
        <div className="card empty-card">
          <p>{cleared.length ? t('reviewAllDone') : t('reviewEmpty')}</p>
          <Link className="btn" to="/library">
            {t('openLibrary')}
          </Link>
        </div>
      )}

      {due.length > 0 && (
        <section className="part-section">
          <h2>
            {t('reviewToday')} <span className="muted">{due.length}</span>
          </h2>
          <div className="qlist card">
            {due.map((r) => (
              <Row key={r.questionId} r={r} />
            ))}
          </div>
        </section>
      )}

      {later.length > 0 && (
        <section className="part-section">
          <h2>
            {t('reviewLater')} <span className="muted">{later.length}</span>
          </h2>
          <div className="qlist card">
            {later.map((r) => (
              <Row key={r.questionId} r={r} />
            ))}
          </div>
        </section>
      )}

      {cleared.length > 0 && (
        <p className="muted small">{t('reviewCleared', { n: cleared.length })}</p>
      )}
    </div>
  )
}
