import { Link, useNavigate, useParams } from 'react-router-dom'
import { useExam } from '../data'
import { useT } from '../i18n'
import { fmtClock } from '../lib/format'
import { actions, activeMock, questionStatus, useDb } from '../store'
import { Collapsible, ErrorBox, ExamHtml, Loading, StatusBadge, TopicChips, examTitle, partLabel } from '../components/ui'
import { fmtDate } from '../lib/format'
import { SUBJECT_EXAM } from '../subjects'
import { GradeBadge } from '../components/GradeBadge'
import { gradeFor, mockTotal } from '../lib/grades'

export default function ExamPage() {
  const { examId } = useParams()
  const { data: exam, error } = useExam(examId)
  const { t, lang } = useT()
  const db = useDb()
  const navigate = useNavigate()
  if (error) return <ErrorBox error={error} />
  if (!exam) return <Loading />

  const set = exam.practice
  const running = activeMock(db)
  const mocks = db.mocks.filter((m) => m.examId === exam.id && m.submittedAt).sort((a, b) => b.startedAt - a.startedAt)

  const startMock = () => {
    if (running) return navigate(`/mock/${running.id}`)
    const m = actions.startMock(exam.id)
    navigate(`/mock/${m.id}`)
  }

  return (
    <div className="exam-page">
      <Link to={set ? '/library?group=harj' : '/library'} className="crumb">
        ‹ {t(set ? 'groupHarj' : 'navLibrary')}
      </Link>
      <header className="page-head">
        <div>
          <div className="eyebrow">{set ? set.moduleTitle : SUBJECT_EXAM[exam.subject]}</div>
          <h1>{set ? exam.label : examTitle(exam, t, lang)}</h1>
          <p className="muted">
            {set && t('harjNote')}
            {exam.date && (
              <>
                {t('examDate')} {exam.date} ·{' '}
              </>
            )}
            {exam.source && (
              <a href={exam.source} target="_blank" rel="noreferrer">
                {t('source')}: Yle Abitreenit ↗
              </a>
            )}
          </p>
        </div>
        <div className="head-actions">
          {set ? null : running && running.examId !== exam.id ? (
            <Link className="btn" to={`/mock/${running.id}`}>
              {t('mockActive')} ›
            </Link>
          ) : (
            <button className="btn primary" onClick={startMock}>
              {running ? t('continueMock') : t('mockStart')}
            </button>
          )}
        </div>
      </header>

      {!running && !set && <p className="muted small">{t(exam.subject === 'fy' ? 'mockIntroFy' : 'mockIntro')}</p>}
      {exam.boundaries && (
        <p className="boundary-strip small">
          <span className="muted">{t('boundaries')}</span>
          {(['L', 'E', 'M', 'C', 'B', 'A'] as const).map((g) => (
            <span key={g}>
              <GradeBadge grade={g} /> {exam.boundaries![g]}
            </span>
          ))}
        </p>
      )}

      <Collapsible title={t(set ? 'keywords' : 'instructions')} defaultOpen={!!set}>
        <ExamHtml html={exam.introHtml} />
      </Collapsible>

      {exam.parts.map((p) => (
        <section key={p.id} className="part-section">
          <div className="part-head">
            <h2>{partLabel(p.id, t)}</h2>
            {p.answerCount && <span className="muted">{t('answerN', { n: p.answerCount })} / {p.questions.length}</span>}
          </div>
          <div className="qlist card">
            {p.questions.map((q) => {
              const st = questionStatus(db, q.id, q.points)
              return (
                <Link key={q.id} to={`/practice/${exam.id}/${q.number}`} className="qrow">
                  <span className="qrow-num">{q.number}</span>
                  <span className="qrow-title">
                    <span dangerouslySetInnerHTML={{ __html: q.titleHtml }} />
                    {db.favorites.includes(q.id) && <span className="star"> ★</span>}
                  </span>
                  <TopicChips topics={q.topics} small />
                  {st.timeSec > 0 && <span className="qrow-time muted small" title={t('totalTime')}>⏱ {fmtClock(st.timeSec)}</span>}
                  <StatusBadge status={st} />
                  <span className="chev" aria-hidden>
                    ›
                  </span>
                </Link>
              )
            })}
          </div>
        </section>
      ))}

      {mocks.length > 0 && (
        <section className="part-section">
          <h2>{t('mockHistory')}</h2>
          <div className="qlist card">
            {mocks.map((m) => {
              const { total, graded } = mockTotal(db, m)
              return (
                <Link key={m.id} to={`/mock/${m.id}`} className="qrow">
                  <span className="qrow-title">{fmtDate(m.startedAt, lang)}</span>
                  <span className="muted">{t('mockSubmitted')}</span>
                  {graded > 0 && exam.boundaries && <GradeBadge grade={gradeFor(total, exam.boundaries)} />}
                  <span className="badge">{graded ? `${total}/120` : '–'}</span>
                  <span className="chev">›</span>
                </Link>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}
