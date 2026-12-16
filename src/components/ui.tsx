import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { blankLabels, withInputs, type FieldValues } from '../lib/fields'
import type { ExamMeta } from '../data'
import { Spring } from '../lib/spring'
import { useT } from '../i18n'
import { topicName } from '../topics'
import { TOPIC_BY_ID, type TopicId } from '../topics'
import type { QStatus } from '../store'
import { statusTone } from '../store'

/** Answer fields and choices in the question text: values in document order. */
export type Fields = { values: FieldValues; onChange: (values: FieldValues) => void; readOnly?: boolean; numbers?: string[] }

const fitBlank = (el: HTMLInputElement) => {
  el.style.width = `${Math.max(5, el.value.length + 2)}ch`
}

/** Pre-rendered exam HTML (trusted, built from the exam files). Click an image to zoom. */
export function ExamHtml({ html, className = '', fields }: { html: string; className?: string; fields?: Fields }) {
  const { t } = useT()
  const ns = useId()
  const [zoom, setZoom] = useState<HTMLImageElement | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const active = !!fields
  const readOnly = !!fields?.readOnly
  const zoomLabel = t('enlarge')
  const shown = useMemo(() => (active ? withInputs(html, readOnly, ns, zoomLabel) : html), [html, active, readOnly, ns, zoomLabel])
  const values = fields?.values
  // two quick answers may come before the next render: build each one on the latest values
  const latest = useRef(values)
  latest.current = values
  const change = (patch: Partial<FieldValues>) => {
    if (!fields) return
    latest.current = { ...latest.current!, ...patch }
    fields.onChange(latest.current)
  }
  const radios = () => [...(box.current?.querySelectorAll<HTMLInputElement>('input[data-group]') ?? [])]
  const inputs = () => [...(box.current?.querySelectorAll<HTMLInputElement>('input.blank') ?? [])]

  // The fields live in the question's HTML, so fill them by hand when the stored values change.
  useLayoutEffect(() => {
    if (!values) return
    inputs().forEach((el, i) => {
      const v = values.blanks[i] ?? ''
      if (el.value !== v) el.value = v
      fitBlank(el)
    })
    for (const el of radios()) el.checked = values.choices[Number(el.dataset.group)] === Number(el.value)
  }, [values, shown])
  useLayoutEffect(() => {
    if (!active) return
    const labels = blankLabels(html)
    inputs().forEach((el, i) => el.setAttribute('aria-label', `${labels[i]?.number ?? i + 1} ${labels[i]?.latex ?? ''}`.trim()))
    box.current?.querySelectorAll('[data-choice]').forEach((el, i) => el.setAttribute('aria-label', fields?.numbers?.[i] || String(i + 1)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [html, shown, active])

  return (
    <>
      <div
        ref={box}
        className={`exam-html ${className}`}
        dangerouslySetInnerHTML={{ __html: shown }}
        onInput={(e) => {
          const el = e.target as HTMLInputElement
          if (!fields || !el.matches('input.blank')) return
          fitBlank(el)
          change({ blanks: inputs().map((x) => x.value) })
        }}
        onKeyDown={(e) => {
          const el = e.target as HTMLInputElement
          if (fields && !readOnly && el.matches('input[data-group]:checked') && [' ', 'Backspace', 'Delete'].includes(e.key)) {
            // browsers send no click for Space on a chosen radio: clear it like a second tap does
            e.preventDefault()
            el.checked = false
            change({ choices: latest.current!.choices.map((c, i) => (i === Number(el.dataset.group) ? null : c)) })
            return
          }
          if (!fields || e.key !== 'Enter' || e.nativeEvent.isComposing || !el.matches('input.blank')) return
          // Enter moves on to the next field
          e.preventDefault()
          const all = inputs()
          const next = all[all.indexOf(el) + 1]
          if (next) {
            next.focus()
            next.select()
          } else el.blur()
        }}
        onClick={(e) => {
          const el = e.target as HTMLElement
          const zoomBtn = el.closest('.opt-zoom')
          if (zoomBtn) setZoom(zoomBtn.parentElement!.querySelector('img'))
          else if (el.tagName === 'IMG' && !el.closest('.opt')) setZoom(el as HTMLImageElement)
          if (!fields || !el.matches('input[data-group]')) return
          // Taps on the option, Space and the arrow keys all arrive here as a click on the radio.
          const radio = el as HTMLInputElement
          const g = Number(radio.dataset.group)
          const o = Number(radio.value)
          const had = latest.current!.choices
          const n = box.current!.querySelectorAll('[data-choice]').length
          // the chosen option again: take the choice back
          const choices = Array.from({ length: n }, (_, i) => (i !== g ? (had[i] ?? null) : had[g] === o ? null : o))
          if (choices[g] === null) radio.checked = false
          change({ choices })
        }}
      />
      {zoom && <Lightbox source={zoom} onClosed={() => setZoom(null)} />}
    </>
  )
}

/**
 * The picture grows out of the image that was clicked and shrinks back into it (same path in
 * and out). One spring drives the whole transition, so a click mid-flight simply reverses it
 * from where it is.
 */
function Lightbox({ source, onClosed }: { source: HTMLImageElement; onClosed: () => void }) {
  const img = useRef<HTMLImageElement>(null)
  const scrim = useRef<HTMLDivElement>(null)
  const spring = useRef<Spring | null>(null)
  const open = useRef(true)

  useLayoutEffect(() => {
    const el = img.current!
    const from = source.getBoundingClientRect()
    // Final size from the picture itself (the new <img> may not have laid out yet).
    const nw = source.naturalWidth || from.width
    const nh = source.naturalHeight || from.height
    const fit = Math.min((window.innerWidth - 48) / nw, (window.innerHeight - 48) / nh, Math.max(1, from.width / nw) * 2)
    const tw = nw * fit
    const th = nh * fit
    el.style.width = `${tw}px`
    el.style.height = `${th}px`
    const dx = from.left + from.width / 2 - window.innerWidth / 2
    const dy = from.top + from.height / 2 - window.innerHeight / 2
    const sc = from.width / tw
    source.style.visibility = 'hidden'
    const paint = (p: number) => {
      const q = 1 - p
      el.style.transform = `translate(${dx * q}px, ${dy * q}px) scale(${sc + (1 - sc) * p})`
      if (scrim.current) scrim.current.style.opacity = String(Math.max(0, Math.min(1, p)))
    }
    paint(0)
    spring.current = new Spring(0, paint, { damping: 1, response: 0.38, precision: 0.001 })
    spring.current.to(1)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      spring.current?.stop()
      source.style.visibility = ''
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const close = () => {
    if (!open.current) {
      // clicked again while closing: grow back
      open.current = true
      spring.current?.to(1)
      return
    }
    open.current = false
    spring.current?.to(0, () => {
      if (!open.current) onClosed()
    })
  }

  // in <body>: the sticky question card is a stacking context of its own, below the top bar
  return createPortal(
    <div className="lightbox" onClick={close} role="dialog" aria-modal="true">
      <div className="lightbox-scrim" ref={scrim} />
      <img ref={img} src={source.src} alt={source.alt} />
    </div>,
    document.body,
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
  const box = useRef<HTMLDivElement>(null)
  const thumb = useRef<HTMLSpanElement>(null)
  const springs = useRef<{ x: Spring; w: Spring } | null>(null)

  const place = (animate: boolean) => {
    const b = box.current
    const th = thumb.current
    if (!b || !th) return
    if (!springs.current) {
      springs.current = {
        x: new Spring(0, (v) => (th.style.transform = `translateX(${v}px)`), { response: 0.32 }),
        w: new Spring(0, (v) => (th.style.width = `${v}px`), { response: 0.32 }),
      }
    }
    const on = b.querySelector<HTMLElement>('button[aria-selected="true"]')
    if (!on) return
    const { x, w } = springs.current
    th.style.opacity = '1'
    if (animate) {
      x.to(on.offsetLeft)
      w.to(on.offsetWidth)
    } else {
      x.jump(on.offsetLeft)
      w.jump(on.offsetWidth)
    }
  }

  // The selection thumb slides from wherever it is now to the chosen option.
  const placed = useRef(false)
  useLayoutEffect(() => {
    place(placed.current)
    placed.current = true
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, options.length])

  // Only a real change of the control's size (window, language) snaps the thumb into place.
  useEffect(() => {
    const b = box.current
    if (!b) return
    let last = b.offsetWidth
    const ro = new ResizeObserver(() => {
      if (b.offsetWidth === last) return
      last = b.offsetWidth
      // mid-slide (the bold label changed width): retarget, don't snap
      place(!!springs.current?.x.moving)
    })
    ro.observe(b)
    return () => {
      ro.disconnect()
      springs.current?.x.stop()
      springs.current?.w.stop()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="segmented" role="tablist" ref={box}>
      <span className="seg-thumb" ref={thumb} aria-hidden />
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

/**
 * Opens and closes on a critically damped spring of its height. Interruptible: toggling
 * mid-way reverses from the current height instead of finishing first.
 */
export function Collapsible({ title, children, defaultOpen = false }: { title: ReactNode; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  const [mounted, setMounted] = useState(defaultOpen)
  const outer = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const spring = useRef<Spring | null>(null)
  const fresh = useRef(false) // body was just mounted for opening: start from 0
  const first = useRef(true)

  useLayoutEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const o = outer.current
    if (!o) return
    const full = inner.current?.offsetHeight ?? 0
    const now = fresh.current ? 0 : o.getBoundingClientRect().height
    fresh.current = false
    const paint = (v: number) => {
      o.style.height = `${Math.max(0, v)}px`
      o.style.opacity = String(Math.min(1, Math.max(0, v / Math.max(1, Math.min(full, 160)))))
    }
    if (!spring.current) spring.current = new Spring(now, paint, { response: 0.34, precision: 0.5 })
    const sp = spring.current
    sp.onUpdate = paint
    // keep the velocity if it is already moving (reversal), otherwise start here
    if (!sp.moving) sp.jump(now)
    o.style.overflow = 'hidden'
    sp.to(open ? full : 0, () => {
      if (open) {
        o.style.height = ''
        o.style.overflow = ''
        o.style.opacity = ''
      } else setMounted(false)
    })
  }, [open])

  useEffect(() => () => spring.current?.stop(), [])

  const toggle = () => {
    if (!open && !mounted) {
      fresh.current = true
      setMounted(true)
    }
    setOpen(!open)
  }

  return (
    <div className={`collapsible ${open ? 'open' : ''}`}>
      <button className="collapsible-head" onClick={toggle} aria-expanded={open}>
        <span className="chev" aria-hidden>
          ›
        </span>
        {title}
      </button>
      {mounted && (
        <div className="collapsible-clip" ref={outer}>
          <div className="collapsible-body" ref={inner}>
            {children}
          </div>
        </div>
      )}
    </div>
  )
}

export function seasonLabel(season: string, t: ReturnType<typeof useT>['t']) {
  return season === 'kevat' ? t('kevat') : t('syksy')
}

export function examTitle(e: Pick<ExamMeta, 'year' | 'season' | 'practice'>, t: ReturnType<typeof useT>['t'], lang: string) {
  if (e.practice || !e.season) return `${t('harjShort')} ${e.practice?.code ?? ''}`
  return lang === 'fi' ? `${e.year} ${seasonLabel(e.season, t)}` : lang === 'zh' ? `${e.year} ${seasonLabel(e.season, t)}季` : `${seasonLabel(e.season, t)} ${e.year}`
}

export function partLabel(part: string, t: ReturnType<typeof useT>['t']) {
  if (part === 'h1' || part === 'h2' || part === 'h3') return t(`level${part}`)
  return part === 'A' ? t('partA') : part === 'B1' ? t('partB1') : part === 'B2' ? t('partB2') : t('partN', { n: part })
}
