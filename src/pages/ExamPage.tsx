import { Link, useNavigate, useParams } from 'react-router-dom'
import { useExam } from '../data'
import { useT } from '../i18n'
import { actions, activeMock, questionStatus, useDb } from '../store'
import Icon, { Chev } from '../components/Icon'
import { Clock, Collapsible, Crumb, ErrorBox, ExamHtml, Loading, StatusBadge, TopicChips, examTitle, partLabel } from '../components/ui'
import { fmtDate } from '../lib/format'
import { isBook, SUBJECT_EXAM } from '../subjects'
import { BookCredit, BookPage } from '../components/BookPage'
import { BookFileCard, BookPieces } from '../components/BookPieces'
import { pageLabel } from '../lib/book'
import { useBookFile } from '../lib/bookFile'
import { GradeBadge } from '../components/GradeBadge'
import { SimLinksFor } from '../components/SimLinks'
import { gradeFor, mockTotal } from '../lib/grades'

export default function ExamPage() {
  const { examId } = useParams()
  const { data: exam, error } = useExam(examId)
  const { t, lang } = useT()
  const db = useDb()
  const navigate = useNavigate()
  const file = useBookFile()
  if (error) return <ErrorBox error={error} />
  if (!exam) return <Loading />

  const set = exam.practice
  const book = exam.book
  const bookOf = isBook(exam.subject) ? exam.subject : 'bop'
  const calc = exam.subject === 'calc'
  const running = activeMock(db)
  const mocks = db.mocks.filter((m) => m.examId === exam.id && m.submittedAt).sort((a, b) => b.startedAt - a.startedAt)

  const startMock = () => {
    if (running) return navigate(`/mock/${running.id}`)
    const m = actions.startMock(exam.id)
    navigate(`/mock/${m.id}`)
  }

  return (
    <div className="exam-page">
      <Crumb to={set ? '/library?group=harj' : '/library'}>{t(set ? 'groupHarj' : 'navLibrary')}</Crumb>
      <header className="page-head">
        <div>
          <div className="eyebrow">{set ? set.moduleTitle : book ? `${SUBJECT_EXAM[exam.subject]} · ${book.chapterTitle === 'Appendixes' ? '' : `${book.chapter} `}${book.chapterTitle}` : SUBJECT_EXAM[exam.subject]}</div>
          <h1>{set || book ? exam.label : examTitle(exam, t, lang)}</h1>
          <p className="muted">
            {set && t('harjNote')}
            {book && (
              <span className="book-links">
                {book.page !== book.exercisePage && <BookPage book={bookOf} page={book.page} label={(n) => t('bookText', { n })} />}
                <BookPage book={bookOf} page={book.exercisePage} label={(n) => t('bookExercises', { n })} />
              </span>
            )}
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
          {set || book ? null : running && running.examId !== exam.id ? (
            <Link className="btn" to={`/mock/${running.id}`}>
              {t('mockActive')} <Chev />
            </Link>
          ) : (
            <button className="btn primary" onClick={startMock}>
              {running ? t('continueMock') : t('mockStart')}
            </button>
          )}
        </div>
      </header>

      {!running && !set && !book && <p className="muted small">{t(exam.subject === 'fy' ? 'mockIntroFy' : 'mockIntro')}</p>}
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

      {!book && (
        <Collapsible title={t(set ? 'keywords' : 'instructions')} defaultOpen={!!set}>
          <ExamHtml html={exam.introHtml} />
        </Collapsible>
      )}

      {set && <SimLinksFor code={set.code} />}

      {calc && file === null && <BookFileCard />}
      {exam.parts.map((p) => (
        <section key={p.id} className="part-section">
          {book ? (
            p.instruction?.length ? (
              file && (
                <div className="book-paper book-instruction">
                  <BookPieces places={p.instruction} label={t('bookPiecesLead')} />
                </div>
              )
            ) : (
              p.instructionHtml && <ExamHtml html={p.instructionHtml} className="book-instruction" />
            )
          ) : (
            <div className="part-head">
              <h2>{partLabel(p.id, t)}</h2>
              {p.answerCount && <span className="muted">{t('answerN', { n: p.answerCount })} / {p.questions.length}</span>}
            </div>
          )}
          <div className={`qlist card${calc && file ? ' book-paper-list' : ''}`}>
            {p.questions.map((q) => {
              const st = questionStatus(db, q.id, q.points)
              return (
                <Link key={q.id} to={`/practice/${exam.id}/${q.number}`} className="qrow">
                  <span className="qrow-num">{q.number}</span>
                  <span className="qrow-title">
                    {q.places ? file ? <BookPieces places={q.places.slice(p.instruction?.length)} label={t('bookExercise', { n: q.number })} /> : t('bookExercise', { n: q.number }) : <span dangerouslySetInnerHTML={{ __html: q.titleHtml }} />}
                    {db.favorites.includes(q.id) && <Icon name="star" fill />}
                  </span>
                  {q.page ? <span className="muted small qrow-page">{t('bookPage', { n: pageLabel(q.page, bookOf) })}</span> : <TopicChips topics={q.topics} small />}
                  {st.timeSec > 0 && <Clock sec={st.timeSec} className="qrow-time muted small" title={t('totalTime')} />}
                  <StatusBadge status={st} />
                  <Chev />
                </Link>
              )
            })}
          </div>
        </section>
      ))}

      {book && <BookCredit book={bookOf} />}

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
                  <Chev />
                </Link>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}
