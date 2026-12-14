import { useMemo, useState } from 'react'
import type { Grade } from '../store'
import { useT } from '../i18n'
import { renderMd } from '../lib/markdown'
import { ScoreRing } from './ui'

function Md({ src, inline }: { src: string; inline?: boolean }) {
  const html = useMemo(() => {
    const h = renderMd(src)
    return inline ? h.replace(/^<p>|<\/p>\s*$/g, '') : h
  }, [src, inline])
  return inline ? <span className="md" dangerouslySetInnerHTML={{ __html: html }} /> : <div className="md" dangerouslySetInnerHTML={{ __html: html }} />
}

export default function GradeCard({ grade, onRegrade }: { grade: Grade; onRegrade?: () => void }) {
  const { t } = useT()
  const [showSol, setShowSol] = useState(false)
  return (
    <section className="card grade-card">
      <div className="grade-head">
        <ScoreRing score={grade.score} max={grade.max} />
        <div className="grade-head-text">
          <div className="eyebrow">{t('aiScore')}</div>
          {grade.hvp && (
            <div className={`grade-source small ${grade.hvp === 'xml' ? 'ok' : 'muted'}`}>
              {grade.hvp === 'xml' ? `✓ ${t('hvpUsed')}` : grade.hvp === 'pdf' ? t('hvpUsedPdf') : t('hvpNone')}
            </div>
          )}
          <div className="grade-summary">
            <Md src={grade.summary} />
          </div>
        </div>
      </div>

      {grade.parts.length > 0 && (
        <div className="grade-block">
          <h4>{t('partScores')}</h4>
          <table className="parts-table">
            <tbody>
              {grade.parts.map((p, i) => (
                <tr key={i}>
                  <td className="pl">{p.label}</td>
                  <td className="ps">
                    {p.score}/{p.max}
                  </td>
                  <td className="pc">{p.comment && <Md src={p.comment} inline />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {grade.mistakes.length > 0 && (
        <div className="grade-block">
          <h4>{t('mistakes')}</h4>
          <ul>
            {grade.mistakes.map((m, i) => (
              <li key={i}>
                <Md src={m} inline />
              </li>
            ))}
          </ul>
        </div>
      )}

      {grade.suggestions.length > 0 && (
        <div className="grade-block">
          <h4>{t('suggestions')}</h4>
          <ul>
            {grade.suggestions.map((m, i) => (
              <li key={i}>
                <Md src={m} inline />
              </li>
            ))}
          </ul>
        </div>
      )}

      {grade.solution && (
        <div className="grade-block">
          <button className="btn ghost" onClick={() => setShowSol(!showSol)}>
            {showSol ? t('hideSolution') : t('showSolution')}
          </button>
          {showSol && (
            <div className="solution">
              <h4>{t('solution')}</h4>
              <Md src={grade.solution} />
            </div>
          )}
        </div>
      )}

      <div className="grade-foot">
        <span className="muted small">
          {t('aiDisclaimer')} · {grade.model}
        </span>
        {onRegrade && (
          <button className="btn ghost small" onClick={onRegrade}>
            {t('regrade')}
          </button>
        )}
      </div>
    </section>
  )
}
