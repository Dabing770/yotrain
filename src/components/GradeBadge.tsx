import type { Boundaries } from '../data'
import { useT } from '../i18n'
import { GRADES, gradeFor, nextGrade, type YoGrade } from '../lib/grades'

export function GradeBadge({ grade, size = 'sm' }: { grade: YoGrade; size?: 'sm' | 'lg' }) {
  return <span className={`yo-grade yo-grade-${grade} yo-grade-${size}`}>{grade}</span>
}

/** Score on a 0–120 scale with the exam's grade boundaries marked. */
export function GradeScale({ score, boundaries }: { score: number; boundaries: Boundaries }) {
  const { t } = useT()
  const g = gradeFor(score, boundaries)
  const next = nextGrade(score, boundaries)
  const pos = (n: number) => `${Math.min(100, (n / 120) * 100)}%`
  return (
    <div className="grade-scale">
      <div className="grade-scale-line">
        <GradeBadge grade={g} size="lg" />
        <span className="muted small">
          {next ? t('gradeNext', { grade: next.grade, n: next.need }) : t('gradeTop')}
        </span>
      </div>
      <div className="grade-scale-bar" role="img" aria-label={`${score}/120 → ${g}`}>
        <span className="grade-scale-fill" style={{ width: pos(score) }} />
        {GRADES.map((x) => (
          <span key={x} className="grade-scale-tick" style={{ left: pos(boundaries[x]) }} title={`${x} ≥ ${boundaries[x]}`}>
            <span className="grade-scale-label">
              {x}
              <small>{boundaries[x]}</small>
            </span>
          </span>
        ))}
      </div>
      <p className="muted small">{t('gradeSource')}</p>
    </div>
  )
}
