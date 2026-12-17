import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useSubject, useSubjectDb, useSubjectIndex } from '../subjects'
import { useT } from '../i18n'
import { actions } from '../store'
import { getLevel, reviewUrl, saveLevel, setQueue, wrongItems, WRONG_LEVELS, type WrongItem, type WrongLevel } from '../lib/review'
import Icon from '../components/Icon'
import { ErrorBox, Loading, Segmented, TopicChips, examTitle } from '../components/ui'
import { topicName, TOPICS } from '../topics'
import { fmtDate } from '../lib/format'

/** The wrong-answer book: every question whose latest graded answer lost points, worst first. */
export default function Review() {
  // a fresh page for each subject: the topic filter belongs to one of them
  return <WrongBook key={useSubject()} />
}

function WrongBook() {
  const { t, lang } = useT()
  const db = useSubjectDb()
  const navigate = useNavigate()
  const { data: index, error } = useSubjectIndex()
  const [level, setLevelState] = useState<WrongLevel>(getLevel)
  const [topic, setTopic] = useState('')
  const setLevel = (l: WrongLevel) => {
    setLevelState(l)
    saveLevel(l)
  }

  const counts = useMemo(() => Object.fromEntries(WRONG_LEVELS.map((l) => [l, wrongItems(db, l).length])), [db])
  const qById = useMemo(() => Object.fromEntries((index?.questions ?? []).map((q) => [q.id, q])), [index])
  const items = useMemo(
    () => wrongItems(db, level).filter((w) => qById[w.questionId] && (!topic || qById[w.questionId].topics.includes(topic as never))),
    [db, level, topic, qById],
  )
  const topicsHere = useMemo(() => {
    const set = new Set<string>()
    for (const w of wrongItems(db, level)) for (const tp of qById[w.questionId]?.topics ?? []) set.add(tp)
    return TOPICS.filter((x) => set.has(x.id))
  }, [db, level, qById])
  const removed = useMemo(() => {
    const all = wrongItems({ ...db, dismissed: {} })
    return all.filter((w) => (db.dismissed?.[w.questionId]?.at ?? 0) >= w.lastAt)
  }, [db])

  if (error) return <ErrorBox error={error} />
  if (!index) return <Loading />
  const examById = Object.fromEntries(index.exams.map((e) => [e.id, e]))

  const open = (from: number) => {
    const ids = items.map((w) => w.questionId)
    setQueue(ids)
    navigate(reviewUrl(ids[from]))
  }

  const Row = ({ w, i }: { w: WrongItem; i: number }) => {
    const q = qById[w.questionId]
    const e = examById[q.examId]
    const tone = w.lastRatio >= 0.75 ? 'tone-good' : w.lastRatio >= 0.5 ? 'tone-ok' : 'tone-weak'
    return (
      <div
        className="qrow wrong-row"
        role="link"
        tabIndex={0}
        onClick={() => open(i)}
        onKeyDown={(ev) => (ev.key === 'Enter' || ev.key === ' ') && (ev.preventDefault(), open(i))}
      >
        <span className="qrow-num">{q.number}</span>
        <span className="qrow-title">
          <span className="muted small">{e ? examTitle(e, t, lang) : q.examId} · </span>
          <span dangerouslySetInnerHTML={{ __html: q.titleHtml }} />
        </span>
        <TopicChips topics={q.topics} small />
        <span className="muted small wrong-meta">
          {fmtDate(w.lastAt, lang)}
          {w.tries > 1 && ` · ${t('reviewTries', { n: w.tries })}`}
          {w.best > w.lastScore && ` · ${t('reviewBest', { s: `${w.best}/${w.max}` })}`}
        </span>
        <span className={`badge ${tone}`} title={t('reviewLastHint')}>
          {w.lastScore}/{w.max}
        </span>
        <button
          className="btn ghost small wrong-remove"
          title={t('reviewRemoveHint')}
          onClick={(ev) => {
            ev.stopPropagation()
            actions.dismissWrong(w.questionId, w.lastAt)
          }}
        >
          {t('reviewRemove')}
        </button>
      </div>
    )
  }

  return (
    <div className="review">
      <header className="page-head page-head-row">
        <div>
          <h1>{t('reviewTitle')}</h1>
          <p className="muted">{t('reviewIntro')}</p>
        </div>
        {items.length > 0 && (
          <button className="btn primary" onClick={() => open(0)}>
            {t('reviewStart', { n: items.length })}
          </button>
        )}
      </header>

      {counts.all === 0 ? (
        <div className="card empty-card">
          <Icon name="wrong" />
          <p>{t('reviewEmpty')}</p>
          <Link className="btn" to="/library">
            {t('openLibrary')}
          </Link>
        </div>
      ) : (
        <>
          <div className="filter-row compact wrong-filters">
            <Segmented
              value={level}
              onChange={setLevel}
              options={WRONG_LEVELS.map((l) => ({
                value: l,
                label: (
                  <>
                    {t(l === 'all' ? 'wrongAll' : l === 'lt75' ? 'wrongLt75' : 'wrongLt50')} <span className="muted">{counts[l]}</span>
                  </>
                ),
              }))}
            />
            {topicsHere.length > 1 && (
              <select value={topic} onChange={(e) => setTopic(e.target.value)} aria-label={t('topic')}>
                <option value="">{t('reviewAllTopics')}</option>
                {topicsHere.map((x) => (
                  <option key={x.id} value={x.id}>
                    {topicName(x.id, lang)}
                  </option>
                ))}
              </select>
            )}
          </div>

          {items.length === 0 ? (
            <p className="muted">{t('reviewNoneHere')}</p>
          ) : (
            <div className="qlist card">
              {items.map((w, i) => (
                <Row key={w.questionId} w={w} i={i} />
              ))}
            </div>
          )}
        </>
      )}

      {removed.length > 0 && (
        <details className="wrong-removed">
          <summary className="muted small">{t('reviewRemoved', { n: removed.length })}</summary>
          <div className="qlist card">
            {removed.map((w) => {
              const q = qById[w.questionId]
              if (!q) return null
              const e = examById[q.examId]
              return (
                <div key={w.questionId} className="qrow">
                  <span className="qrow-num">{q.number}</span>
                  <span className="qrow-title">
                    <span className="muted small">{e ? examTitle(e, t, lang) : q.examId} · </span>
                    <span dangerouslySetInnerHTML={{ __html: q.titleHtml }} />
                  </span>
                  <span className="badge">
                    {w.lastScore}/{w.max}
                  </span>
                  <button className="btn ghost small" onClick={() => actions.undismissWrong(w.questionId)}>
                    {t('reviewRestore')}
                  </button>
                </div>
              )
            })}
          </div>
        </details>
      )}
    </div>
  )
}
