import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { useT } from '../i18n'
import { fmtClock } from '../lib/format'
import { Spring } from '../lib/spring'
import { useNow } from './ui'

export function RestButton({ buttonRef, onClick }: { buttonRef: RefObject<HTMLButtonElement>; onClick: () => void }) {
  const { t } = useT()
  return (
    <button ref={buttonRef} className="btn ghost small rest-btn" onClick={onClick} title={t('restHint')}>
      <svg width="10" height="12" viewBox="0 0 10 12" aria-hidden>
        <rect x="0.5" width="3" height="12" rx="1" fill="currentColor" />
        <rect x="6.5" width="3" height="12" rx="1" fill="currentColor" />
      </svg>
      {t('rest')}
    </button>
  )
}

type Props = {
  /** when the break began; undefined = not resting */
  since: number | undefined
  /** the break button: the panel grows out of it and returns to it */
  source: RefObject<HTMLButtonElement>
  /** what the stopped clock shows */
  clock: string
  onResume: () => void
}

/**
 * Covers the question while the clock is stopped. One spring drives it, so "continue" (or a new
 * break) during the animation turns it around from where it is. The page is usable again the
 * moment the user continues, not when the panel has finished leaving.
 */
export function RestOverlay({ since, source, clock, onResume }: Props) {
  const open = since !== undefined
  const [mounted, setMounted] = useState(open)
  if (open && !mounted) setMounted(true)
  // keep the last values while the panel leaves
  const last = useRef({ since: since ?? 0, clock })
  if (open) last.current = { since, clock }
  return mounted
    ? createPortal(
        <RestPanel open={open} since={last.current.since} clock={last.current.clock} source={source} onResume={onResume} onGone={() => setMounted(false)} />,
        document.body,
      )
    : null
}

function RestPanel({
  open,
  since,
  clock,
  source,
  onResume,
  onGone,
}: {
  open: boolean
  since: number
  clock: string
  source: RefObject<HTMLButtonElement>
  onResume: () => void
  onGone: () => void
}) {
  const { t } = useT()
  const now = useNow(1000)
  const scrim = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const resume = useRef<HTMLButtonElement>(null)
  const spring = useRef<Spring | null>(null)
  const gone = useRef(onGone)
  gone.current = onGone
  const cont = useRef(onResume)
  cont.current = onResume

  useLayoutEffect(() => {
    const el = panel.current!
    spring.current ??= new Spring(
      0,
      (p) => {
        if (scrim.current) scrim.current.style.opacity = String(Math.max(0, Math.min(1, p)))
        if (panel.current) {
          panel.current.style.opacity = String(Math.max(0, Math.min(1, p * 1.4)))
          panel.current.style.transform = `scale(${0.7 + 0.3 * p})`
        }
      },
      { response: 0.36, precision: 0.002 },
    )
    const s = spring.current
    if (open) {
      const b = source.current?.getBoundingClientRect()
      if (b) el.style.transformOrigin = `${b.left + b.width / 2 - el.offsetLeft}px ${b.top + b.height / 2 - el.offsetTop}px`
      s.to(1)
    } else s.to(0, () => gone.current())
    return () => s.stop()
  }, [open, source])

  // While resting, the page behind can be neither clicked, typed into nor read out.
  useEffect(() => {
    if (!open) return
    const root = document.getElementById('root')
    const btn = source.current
    root?.setAttribute('inert', '')
    resume.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && cont.current()
    window.addEventListener('keydown', onKey)
    return () => {
      root?.removeAttribute('inert')
      window.removeEventListener('keydown', onKey)
      btn?.focus({ preventScroll: true })
    }
  }, [open, source])

  return (
    <div className={`rest${open ? '' : ' leaving'}`} role="dialog" aria-modal="true" aria-labelledby="rest-title">
      <div className="rest-scrim" ref={scrim} style={{ opacity: 0 }} />
      <div className="rest-panel" ref={panel} style={{ opacity: 0 }}>
        <h2 id="rest-title">{t('resting')}</h2>
        <div className="rest-clock" role="timer">
          {fmtClock(Math.max(0, now - since) / 1000)}
        </div>
        <p className="muted">{clock}</p>
        <button ref={resume} className="btn primary" onClick={onResume}>
          {t('restResume')}
        </button>
      </div>
    </div>
  )
}
