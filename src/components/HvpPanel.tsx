import type { Exam, Question } from '../data'
import { useT } from '../i18n'
import { useBookFile } from '../lib/bookFile'
import { BookPage } from './BookPage'
import { BookPieces } from './BookPieces'
import { Collapsible, ExamHtml } from './ui'

/** The official "hyvän vastauksen piirteet" for one question, folded away (it gives the answer); in a textbook the page of the solution, in Calculus the answer itself too. */
export default function HvpPanel({ exam, q, spoiler }: { exam: Exam; q: Question; spoiler?: boolean }) {
  const { t } = useT()
  const file = useBookFile()
  const info = exam.hvp
  const calc = exam.subject === 'calc'
  const book = calc ? 'calc' : 'bop'
  if (q.page)
    return (
      <section className="card hvp-card book-solution">
        {q.solutionPage ? (
          <>
            <BookPage book={book} page={q.solutionPage} label={(n) => t(calc ? 'bookAnswer' : 'bookSolution', { n })} />
            {spoiler && <span className="pill pill-warn">{t('hvpSpoiler')}</span>}
            {q.answerPlaces && file && (
              <Collapsible title={t('bookAnswerShow')}>
                {q.id === 'calc-2-2-19' && <p className="muted small">{t('calcAnswerTypo')}</p>}
                <div className="book-paper">
                  <BookPieces places={q.answerPlaces} label={t('bookAnswerShow')} />
                </div>
              </Collapsible>
            )}
          </>
        ) : (
          <span className="muted small">{t(!calc ? 'bookNoSolution' : q.number % 2 ? 'calcNoAnswerOdd' : 'calcNoAnswer')}</span>
        )}
      </section>
    )
  if (!info || !q.hvp) return null
  const own = info.kind === 'own'
  const pdfLink = info.pdf && (
    <a href={info.pdf} target="_blank" rel="noreferrer">
      {t('hvpPdf')} ↗
    </a>
  )
  return (
    <section className="card hvp-card">
      <Collapsible
        title={
          <span className="hvp-title">
            {t(own ? 'solTitle' : 'hvpTitle')}
            {spoiler && <span className="pill pill-warn">{t('hvpSpoiler')}</span>}
          </span>
        }
      >
        {q.hvp.html ? (
          <>
            <p className="muted small hvp-note">
              {own ? t('solNote') : info.status === 'preliminary' ? t('hvpPreliminary') : t('hvpFinal')} {pdfLink}
            </p>
            <ExamHtml html={q.hvp.html} className="hvp-html" />
          </>
        ) : (
          <p className="muted small hvp-note">
            {t('hvpPdfOnly')} {pdfLink}
          </p>
        )}
      </Collapsible>
    </section>
  )
}
