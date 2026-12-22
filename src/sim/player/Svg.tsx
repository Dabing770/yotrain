import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { fi, turn } from '../format'

/**
 * A picture as wide as its place, drawn in real pixels: text stays readable and fingers find the handles on a
 * phone too. `height` may depend on the width.
 */
export function Stage({ height, label, className = '', note, mild, children }: {
  height: number | ((w: number) => number)
  /** what it shows, for those who do not see it */
  label: string
  className?: string
  /** what just happened, over the picture */
  note?: string
  /** the note says what happens, not that something went wrong */
  mild?: boolean
  children: (w: number, h: number) => ReactNode
}) {
  const box = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(0)
  useLayoutEffect(() => {
    const el = box.current!
    setW(Math.round(el.clientWidth))
    const ro = new ResizeObserver(() => setW(Math.round(el.clientWidth)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const h = Math.round(typeof height === 'number' ? height : height(w || 600))
  return (
    <div ref={box} className={`sim-view ${className}`} style={{ height: h }}>
      {w > 0 && (
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="group" aria-label={label}>
          {children(w, h)}
        </svg>
      )}
      <p className={`sim-event${mild ? ' mild' : ''}`} role="status">
        {note}
      </p>
    </div>
  )
}

/** Width of a letter in the formula font, in ems: enough to put a line over it. */
const WIDE: Record<string, number> = { F: 0.64, G: 0.79, N: 0.8, v: 0.49, a: 0.53, g: 0.48, r: 0.45, s: 0.47, U: 0.68, I: 0.44, R: 0.76 }

/**
 * A quantity in a picture, set like in a formula: "F_μ0", "Δv", "v_1". `bar`: a vector, with the line that Finnish
 * textbooks put over it.
 */
export function Sym({ x, y, s, bar, size = 17, anchor = 'start', className = '', children }: {
  x: number
  y: number
  s: string
  bar?: boolean
  size?: number
  anchor?: 'start' | 'middle' | 'end'
  className?: string
  /** more text after it, upright */
  children?: ReactNode
}) {
  const [main, sub] = s.split('_')
  const delta = main.startsWith('Δ')
  const letter = delta ? main.slice(1) : main
  const wide = [...letter].reduce((n, c) => n + (WIDE[c] ?? 0.55), 0) * size
  const before = delta ? 0.83 * size : 0
  const whole = before + wide + (sub ? sub.length * 0.5 * size * 0.72 : 0)
  const left = anchor === 'middle' ? x - whole / 2 : anchor === 'end' ? x - whole : x
  return (
    <g className={`sim-label ${className}`}>
      {/* the width of what follows is not known here */}
      <text x={children && anchor === 'end' ? x : left} y={y} fontSize={size} textAnchor={children && anchor === 'end' ? 'end' : undefined}>
        {delta && <tspan className="up">Δ</tspan>}
        <tspan>{letter}</tspan>
        {sub && (
          <tspan dy={size * 0.22} fontSize={size * 0.72} className={/^\d/.test(sub) || main === 'E' ? 'up' : ''}>
            {sub}
          </tspan>
        )}
        {children && (
          <tspan dy={sub ? -size * 0.22 : 0} className="up" fontSize={size * 0.88}>
            {' '}
            {children}
          </tspan>
        )}
      </text>
      {bar && <path className="bar" d={`M${left + before + size * 0.06} ${y - size * 0.8}h${wide}`} />}
    </g>
  )
}

/** v: velocity (thin, open head), a: acceleration (hollow), p: momentum, the rest are forces (solid). */
export type ArrowKind = 'v' | 'a' | 'dv' | 'p' | 'G' | 'N' | 'mu' | 'pull' | 'wrong'

/** An arrow from (x, y) by (dx, dy) in pixels. `need`: a force that would be needed but is not there. */
export function Arrow({ x, y, dx, dy, kind, label, bar = true, need, thin, at = 'tip', gap = 13, className = '' }: {
  x: number
  y: number
  dx: number
  dy: number
  kind: ArrowKind
  label?: string
  bar?: boolean
  need?: boolean
  thin?: boolean
  /** where the label stands */
  at?: 'tip' | 'side' | 'other'
  /** from the tip to the label */
  gap?: number
  className?: string
}) {
  const len = Math.hypot(dx, dy)
  if (len < 2) return null
  const [ux, uy] = [dx / len, dy / len]
  const half = thin ? 5 : 7
  const head = Math.min(thin ? 11 : 15, len * 0.7)
  const [tx, ty] = [x + dx, y + dy]
  const [bx, by] = [tx - ux * head, ty - uy * head]
  const p = (along: number, side: number) => `${(bx + ux * along - uy * side).toFixed(1)} ${(by + uy * along + ux * side).toFixed(1)}`
  const open = kind === 'v'
  const side = at === 'other' ? -1 : 1
  // over or beside the arrow, never on it
  const [lx, ly] =
    at === 'tip' ? [tx + ux * gap - (ux > 0.4 ? 0 : ux < -0.4 ? 12 : 6), ty + uy * gap + 6 + (uy > 0.4 ? 5 : 0)] : [x + dx * 0.6 + uy * 18 * side - 5, y + dy * 0.6 - ux * 18 * side + 6]
  return (
    <g className={`sim-arrow ${kind}${need ? ' need' : ''}${thin ? ' thin' : ''} ${className}`}>
      <path className="shaft" d={`M${x} ${y}L${open ? `${tx} ${ty}` : `${bx + ux} ${by + uy}`}`} />
      {open ? <path className="head open" d={`M${p(0, half)}L${tx} ${ty}L${p(0, -half)}`} /> : <path className="head" d={`M${p(0, half)}L${tx} ${ty}L${p(0, -half)}Z`} />}
      {label && <Sym x={lx} y={ly} s={label} bar={bar} />}
    </g>
  )
}

const WORDS = ['oikealle', 'oikealle ylös', 'ylös', 'vasemmalle ylös', 'vasemmalle', 'vasemmalle alas', 'alas', 'oikealle alas']
/** "ylös, 90 astetta" */
export const wayOf = (deg: number) => `${WORDS[Math.round((((deg % 360) + 360) % 360) / 45) % 8]}, ${Math.round(((deg % 360) + 360) % 360)} astetta`

/**
 * An arrow to aim: drag its tip, tap where it should point, or turn it with the arrow keys. `deg` is counted
 * anticlockwise from the right; null: not drawn yet.
 */
export function AimArrow({ x, y, deg, len = 90, kind, label, name, snap = 1, fixed, onAim }: {
  x: number
  y: number
  deg: number | null
  len?: number
  kind: ArrowKind
  label?: string
  /** what is aimed, in words */
  name: string
  /** it stops at multiples of this, or only at these directions */
  snap?: number | number[]
  fixed?: boolean
  onAim: (deg: number, live: boolean) => void
}) {
  const group = useRef<SVGGElement>(null)
  const last = useRef(deg)
  const at = (e: PointerEvent) => {
    const m = group.current!.ownerSVGElement!.getScreenCTM()!
    const [px, py] = [(e.clientX - m.e) / m.a - x, (e.clientY - m.f) / m.d - y]
    const raw = (Math.atan2(-py, px) * 180) / Math.PI
    if (typeof snap !== 'number') return snap.reduce((best, d) => (turn(d, raw) < turn(best, raw) ? d : best))
    return (Math.round(raw / snap) * snap + 360) % 360
  }
  const drag = {
    onPointerDown: (e: PointerEvent<SVGElement>) => {
      if (fixed || e.button) return
      e.currentTarget.setPointerCapture(e.pointerId)
      last.current = at(e)
      onAim(last.current, true)
    },
    onPointerMove: (e: PointerEvent<SVGElement>) => {
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
      const next = at(e)
      if (next === last.current) return
      last.current = next
      onAim(next, true)
    },
    onLostPointerCapture: () => last.current !== null && onAim(last.current, false),
  }
  const key = (e: KeyboardEvent) => {
    const way = { ArrowLeft: 1, ArrowUp: 1, ArrowRight: -1, ArrowDown: -1 }[e.key]
    if (!way || fixed) return
    e.preventDefault()
    if (typeof snap !== 'number') {
      const list = [...snap].sort((a, b) => a - b)
      return onAim(deg === null ? list[0] : list[(list.indexOf(deg) + way + list.length) % list.length], false)
    }
    const by = snap > 1 ? snap : e.shiftKey ? 1 : 5
    onAim(deg === null ? 0 : (deg + way * by + 360) % 360, false)
  }
  const rad = ((deg ?? 0) * Math.PI) / 180
  const [dx, dy] = [Math.cos(rad) * len, -Math.sin(rad) * len]
  return (
    <g
      ref={group}
      className={`sim-aim${fixed ? ' fixed' : ''}${deg === null ? ' empty' : ''}`}
      tabIndex={fixed ? undefined : 0}
      role={fixed ? undefined : 'slider'}
      aria-label={name}
      aria-valuemin={0}
      aria-valuemax={359}
      aria-valuenow={Math.round(deg ?? 0)}
      aria-valuetext={deg === null ? 'ei vielä piirretty' : wayOf(deg)}
      onKeyDown={key}
    >
      {!fixed && (
        <>
          <circle className="sim-ring" cx={x} cy={y} r={len} />
          {/* a tap anywhere near it, and the drag of the tip */}
          <circle className="sim-reach" cx={x} cy={y} r={len + 24} {...drag} />
        </>
      )}
      {deg !== null && <Arrow x={x} y={y} dx={dx} dy={dy} kind={kind} label={label} gap={fixed ? 13 : 21} />}
      {!fixed && deg !== null && <circle className="sim-knob" cx={x + dx} cy={y + dy} r={9} />}
    </g>
  )
}

export type Spot = { x: number; y: number }
/**
 * A place in the picture that can be dragged: `onMove` gets where the pointer is, where it was put down and the
 * `value` from then. Keyboards and screen readers use the slider that every such value has, too.
 */
export function Grab<T>({ x, y, w, h, r, way = '', value, onMove, onEnd }: {
  x: number
  y: number
  w?: number
  h?: number
  /** round, with its middle at (x, y) */
  r?: number
  /** the pointer shows which ways it goes */
  way?: '' | 'ew' | 'ns'
  value: T
  onMove: (now: Spot, from: Spot, value: T) => void
  onEnd: () => void
}) {
  const start = useRef<{ from: Spot; value: T }>()
  const at = (e: PointerEvent<SVGElement>): Spot => {
    const m = e.currentTarget.ownerSVGElement!.getScreenCTM()!
    return { x: (e.clientX - m.e) / m.a, y: (e.clientY - m.f) / m.d }
  }
  const on = {
    className: `sim-reach ${way}`,
    onPointerDown: (e: PointerEvent<SVGElement>) => {
      if (e.button) return
      e.currentTarget.setPointerCapture(e.pointerId)
      start.current = { from: at(e), value }
    },
    onPointerMove: (e: PointerEvent<SVGElement>) => start.current && e.currentTarget.hasPointerCapture(e.pointerId) && onMove(at(e), start.current.from, start.current.value),
    onLostPointerCapture: () => {
      if (!start.current) return
      start.current = undefined
      onEnd()
    },
  }
  return r ? <circle cx={x} cy={y} r={r} {...on} /> : <rect x={x} y={y} width={w} height={h} {...on} />
}

export type Axis = { min?: number; max: number; /** "v", "v²" */ sym: string; unit: string; ticks?: number[]; digits?: number }

/** 0, 2, 4, … : about `n` round steps */
export function ticksFor(min: number, max: number, n = 5): number[] {
  const raw = (max - min) / n
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((k) => k >= raw - 1e-9)!
  const out: number[] = []
  for (let x = Math.ceil(min / step - 1e-9) * step; x <= max + 1e-9; x += step) out.push(Number(x.toFixed(10)))
  return out
}

export type Box = { left: number; right: number; top: number; bottom: number }

/** Axes with their quantities and units, a grid, and what `children` draw on it. */
export function Plot({ w, h, x, y, pad = {}, children }: {
  w: number
  h: number
  x: Axis
  y: Axis
  pad?: Partial<Box>
  children: (X: (v: number) => number, Y: (v: number) => number, box: Box) => ReactNode
}) {
  const id = useId()
  const box: Box = { left: pad.left ?? 46, right: w - (pad.right ?? 16), top: pad.top ?? 30, bottom: h - (pad.bottom ?? 38) }
  const X = (v: number) => box.left + ((v - (x.min ?? 0)) / (x.max - (x.min ?? 0))) * (box.right - box.left)
  const Y = (v: number) => box.bottom - ((v - (y.min ?? 0)) / (y.max - (y.min ?? 0))) * (box.bottom - box.top)
  const xs = x.ticks ?? ticksFor(x.min ?? 0, x.max, Math.max(3, Math.floor((box.right - box.left) / 62)))
  const ys = y.ticks ?? ticksFor(y.min ?? 0, y.max, Math.max(3, Math.floor((box.bottom - box.top) / 40)))
  const dig = (a: Axis, list: number[]) => a.digits ?? Math.max(...list.map((v) => (String(v).split('.')[1] ?? '').length))
  const zero = Y(Math.max(y.min ?? 0, Math.min(0, y.max)))
  return (
    <g className="sim-plot">
      <clipPath id={id}>
        {/* a dot on an axis is whole */}
        <rect x={box.left - 7} y={box.top - 6} width={box.right - box.left + 13} height={box.bottom - box.top + 13} />
      </clipPath>
      {xs.map((v) => (
        <g key={`x${v}`}>
          <path className="grid" d={`M${X(v)} ${box.top}V${box.bottom}`} />
          <text className="tick" x={X(v)} y={box.bottom + 16} textAnchor="middle">
            {fi(v, dig(x, xs))}
          </text>
        </g>
      ))}
      {ys.map((v) => (
        <g key={`y${v}`}>
          <path className="grid" d={`M${box.left} ${Y(v)}H${box.right}`} />
          <text className="tick" x={box.left - 7} y={Y(v) + 4} textAnchor="end">
            {fi(v, dig(y, ys))}
          </text>
        </g>
      ))}
      <path className="axis" d={`M${box.left} ${box.top - 8}V${box.bottom}M${box.left} ${zero}H${box.right + 8}`} />
      <Sym x={Math.max(2, box.left - 34)} y={box.top - 14} s={y.sym} size={15}>
        {y.unit && `(${y.unit})`}
      </Sym>
      <Sym x={box.right + 8} y={box.bottom + 32} s={x.sym} size={15} anchor="end">
        {x.unit && `(${x.unit})`}
      </Sym>
      <g clipPath={`url(#${id})`}>{children(X, Y, box)}</g>
    </g>
  )
}

/** The path of y = f(x) between two values. */
export function curve(f: (x: number) => number, from: number, to: number, X: (v: number) => number, Y: (v: number) => number, n = 80) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const x = from + ((to - from) * i) / n
    return `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(f(x)).toFixed(1)}`
  }).join('')
}
