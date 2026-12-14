import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useT } from '../i18n'
import { topicName } from '../topics'
import { TOPIC_BY_ID, type TopicId } from '../topics'
import type { QStatus } from '../store'
import { statusTone } from '../store'

/** Pre-rendered exam HTML (trusted, built from the exam files). Click an image to zoom. */
export function ExamHtml({ html, className = '' }: { html: string; className?: string }) {
  const [zoom, setZoom] = useState<string | null>(null)
  return (
    <>
      <div
        className={`exam-html ${className}`}
        dangerouslySetInnerHTML={{ __html: html }}
        onClick={(e) => {
          const el = e.target as HTMLElement
          if (el.tagName === 'IMG') setZoom((el as HTMLImageElement).src)
        }}
      />
      {zoom && (
        <div className="lightbox" onClick={() => setZoom(null)} role="dialog">
          <img src={zoom} alt="" />
        </div>
      )}
    </>
  )
}

export function TopicChips({ topics, small }: { topics: string[]; small?: boolean }) {
  const { lang } = useT()
  return (
    <span className={`chips ${small ? 'small' : ''}`}>
      {topics.map((id) => (
        <span key={id} className="chip" style={{ '--hue': TOPIC_BY_ID[id as TopicId]?.hue ?? 220 } as React.CSSProperties}>
          {topicName(id, lang)}
        </span>
      ))}
    </span>
  )
}

export function StatusBadge({ status }: { status: QStatus }) {
  const tone = statusTone(status)
  if (tone === 'new') return <span className="badge tone-new">–</span>
  if (tone === 'done') return <span className="badge tone-done">✓</span>
  return (
    <span className={`badge tone-${tone}`}>
      {status.best}/{status.max}
    </span>
  )
}

export function ScoreRing({ score, max, size = 88 }: { score: number; max: number; size?: number }) {
  const r = 40
  const c = 2 * Math.PI * r
  const ratio = max ? score / max : 0
  const tone = ratio >= 0.75 ? 'good' : ratio >= 0.5 ? 'ok' : 'weak'
  return (
    <svg className={`ring tone-${tone}`} width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={`${score}/${max}`}>
      <circle cx="50" cy="50" r={r} className="ring-track" />
      <circle
        cx="50"
        cy="50"
        r={r}
        className="ring-value"
        strokeDasharray={`${c * ratio} ${c}`}
        transform="rotate(-90 50 50)"
      />
      <text x="50" y="49" textAnchor="middle" className="ring-score">
        {score}
      </text>
      <text x="50" y="66" textAnchor="middle" className="ring-max">
        / {max}
      </text>
    </svg>
  )
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T
  options: { value: T; label: ReactNode }[]
  onChange: (v: T) => void
}) {
  return (
    <div className="segmented" role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={o.value === value}
          className={o.value === value ? 'on' : ''}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** Re-render every `ms` milliseconds; returns Date.now(). */
export function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), ms)
    return () => window.clearInterval(id)
  }, [ms])
  return now
}

export function Loading() {
  const { t } = useT()
  return <div className="loading">{t('loading')}</div>
}

export function ErrorBox({ error }: { error: unknown }) {
  const { t } = useT()
  return (
    <div className="card error-box">
      <strong>{t('loadError')}</strong>
      <div className="muted">{String((error as Error)?.message ?? error)}</div>
    </div>
  )
}

export function Collapsible({ title, children, defaultOpen = false }: { title: ReactNode; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  const ref = useRef<HTMLDivElement>(null)
  return (
    <div className={`collapsible ${open ? 'open' : ''}`}>
      <button className="collapsible-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="chev" aria-hidden>
          ›
        </span>
        {title}
      </button>
      {open && (
        <div className="collapsible-body" ref={ref}>
          {children}
        </div>
      )}
    </div>
  )
}

export function seasonLabel(season: string, t: ReturnType<typeof useT>['t']) {
  return season === 'kevat' ? t('kevat') : t('syksy')
}

export function examTitle(e: { year: number; season: string }, t: ReturnType<typeof useT>['t'], lang: string) {
  return lang === 'fi' ? `${e.year} ${seasonLabel(e.season, t)}` : lang === 'zh' ? `${e.year} ${seasonLabel(e.season, t)}季` : `${seasonLabel(e.season, t)} ${e.year}`
}

export function partLabel(part: string, t: ReturnType<typeof useT>['t']) {
  return part === 'A' ? t('partA') : part === 'B1' ? t('partB1') : part === 'B2' ? t('partB2') : part
}
