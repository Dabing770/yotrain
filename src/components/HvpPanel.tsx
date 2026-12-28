import type { Exam, Question } from '../data'
import { useT } from '../i18n'
import { BookPage } from './BookPage'
import { Collapsible, ExamHtml } from './ui'

/** The official "hyvän vastauksen piirteet" for one question, folded away (it gives the answer); in Book of Proof the page of the solution. */
export default function HvpPanel({ exam, q, spoiler }: { exam: Exam; q: Question; spoiler?: boolean }) {
  const { t } = useT()
  const info = exam.hvp
  if (q.page)
    return (
      <section className="card hvp-card book-solution">
        {q.solutionPage ? (
          <>
            <BookPage page={q.solutionPage}>{t('bookSolution', { n: q.solutionPage })}</BookPage>
            {spoiler && <span className="pill pill-warn">{t('hvpSpoiler')}</span>}
          </>
        ) : (
          <span className="muted small">{t('bookNoSolution')}</span>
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
