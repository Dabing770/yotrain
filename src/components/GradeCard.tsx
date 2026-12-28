import { useMemo, useState } from 'react'
import type { Grade, PartScore } from '../store'
import { useT } from '../i18n'
import { renderMd } from '../lib/markdown'
import { ScoreRing, Segmented } from './ui'

function Md({ src, inline }: { src: string; inline?: boolean }) {
  const html = useMemo(() => {
    const h = renderMd(src)
    return inline ? h.replace(/^<p>|<\/p>\s*$/g, '') : h
  }, [src, inline])
  return inline ? <span className="md" dangerouslySetInnerHTML={{ __html: html }} /> : <div className="md" dangerouslySetInnerHTML={{ __html: html }} />
}

export function PartsTable({ parts }: { parts: PartScore[] }) {
  return (
    <table className="parts-table">
      <tbody>
        {parts.map((p, i) => (
          <tr key={i}>
            <td className="pl">{p.label}</td>
            <td className={`ps ${p.score >= p.max ? 'ok' : p.score <= 0 ? 'warn' : ''}`}>
              {p.score}/{p.max}
            </td>
            <td className="pc">{p.comment && <Md src={p.comment} inline />}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export default function GradeCard({ grade, onRegrade }: { grade: Grade; onRegrade?: () => void }) {
  const { t } = useT()
  const [showSol, setShowSol] = useState(false)
  const [solIdx, setSolIdx] = useState(0)
  const alts = grade.alternatives ?? []
  return (
    <section className="card grade-card">
      <div className="grade-head">
        <ScoreRing score={grade.score} max={grade.max} />
        <div className="grade-head-text">
          <div className="eyebrow">{t(grade.key !== 'full' ? 'aiScore' : grade.hvp === 'own' ? 'keyScoreOwn' : 'keyScore')}</div>
          {grade.key === 'part' && <div className="grade-source small ok">✓ {t('keyInside')}</div>}
          {grade.hvp && grade.key !== 'full' && (
            <div className={`grade-source small ${grade.hvp === 'xml' ? 'ok' : 'muted'}`}>
              {grade.hvp === 'xml' ? `✓ ${t('hvpUsed')}` : grade.hvp === 'own' ? t('hvpUsedOwn') : grade.hvp === 'book' ? t('hvpUsedBook') : grade.hvp === 'answer' ? t('hvpUsedAnswer') : grade.hvp === 'similar' ? t('hvpUsedSimilar') : grade.hvp === 'pdf' ? t('hvpUsedPdf') : t('hvpNone')}
            </div>
          )}
          {grade.images && (
            <div className={`grade-source small ${grade.images.sent >= grade.images.total ? 'ok' : 'warn'}`}>
              {grade.images.sent >= grade.images.total
                ? `✓ ${t('imagesSeen', { n: grade.images.sent })}`
                : grade.images.sent
                  ? t('imagesPartly', { n: grade.images.sent, m: grade.images.total })
                  : t('imagesNotSeen', { n: grade.images.total })}
            </div>
          )}
          <div className="grade-summary">
            {grade.summary || grade.key !== 'full' ? (
              <Md src={grade.summary} />
            ) : (
              <p>{t('keySummary', { n: grade.parts.filter((p) => p.score >= p.max).length, m: grade.parts.length })}</p>
            )}
          </div>
        </div>
      </div>

      {grade.parts.length > 0 && (
        <div className="grade-block">
          <h4>{t('partScores')}</h4>
          <PartsTable parts={grade.parts} />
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
              {alts.length > 0 ? (
                <>
                  <h4>{t('solutionsN', { n: alts.length + 1 })}</h4>
                  <div className="sol-tabs">
                    <Segmented
                      value={String(solIdx)}
                      onChange={(v) => setSolIdx(Number(v))}
                      options={[
                        { value: '0', label: `${t('method')} 1` },
                        ...alts.map((x, i) => ({ value: String(i + 1), label: x.title || `${t('method')} ${i + 2}` })),
                      ]}
                    />
                  </div>
                  <Md src={solIdx === 0 ? grade.solution : alts[solIdx - 1].solution} />
                </>
              ) : (
                <>
                  <h4>{t('solution')}</h4>
                  <Md src={grade.solution} />
                </>
              )}
            </div>
          )}
        </div>
      )}

      <div className="grade-foot">
        <span className="muted small">
          {grade.key === 'full' ? t(grade.hvp === 'own' ? 'keyNoteOwn' : 'keyNote') : t('aiDisclaimer')}
          {grade.model && ` · ${grade.model}`}
        </span>
        {onRegrade && (
          <button className="btn ghost small" onClick={onRegrade}>
            {t(grade.key === 'full' && !grade.model ? 'keyExplain' : 'regrade')}
          </button>
        )}
      </div>
    </section>
  )
}
