import { useEffect, useRef } from 'react'
import { clamp, fi } from '../format'
import { dice } from '../physics/noise'
import { Arrow, Stage } from '../player/Svg'
import { calm } from '../player/useRun'

/** px a second, of a middling particle at 300 K */
const PACE = 105
type Dot = { x: number; y: number; dx: number; dy: number; hit: number }

/** blue when cold, red when hot */
export const heatColour = (T: number, cold = 200, hot = 600) => `color-mix(in oklab, #e2452a ${Math.round(clamp((T - cold) / (hot - cold), 0, 1) * 100)}%, #2f7fd0)`

/**
 * Gas: dots that fly straight and bounce off the walls of their box, the faster the warmer. A dot lights up when it
 * hits. They live in shares of the box, so its size may change under way. Without motion (the system setting) they
 * stand still.
 */
export function Particles({ n, T, x, y, w, h, r = 4, seed = 1, colour }: { n: number; T: number; x: number; y: number; w: number; h: number; r?: number; seed?: number; colour?: string }) {
  const group = useRef<SVGGElement>(null)
  const dots = useRef<Dot[]>([])
  for (let i = dots.current.length; i < n; i++) {
    const a = 2 * Math.PI * dice(seed, i * 4 + 2)
    const v = 0.55 + 0.9 * dice(seed, i * 4 + 3)
    dots.current.push({ x: dice(seed, i * 4), y: dice(seed, i * 4 + 1), dx: Math.cos(a) * v, dy: Math.sin(a) * v, hit: 0 })
  }
  const now = useRef({ n, T, x, y, w, h, r })
  now.current = { n, T, x, y, w, h, r }
  useEffect(() => {
    if (calm()) return
    let last = performance.now()
    let id = requestAnimationFrame(function tick(at) {
      const dt = Math.min(Math.max(at - last, 0) / 1000, 0.05)
      last = at
      const b = now.current
      const pace = PACE * Math.sqrt(Math.max(0, b.T) / 300) * dt
      const [wide, high] = [Math.max(1, b.w - 2 * b.r), Math.max(1, b.h - 2 * b.r)]
      const list = group.current?.children
      if (list && pace > 0)
        for (let i = 0; i < Math.min(b.n, list.length); i++) {
          const d = dots.current[i]
          d.x += (d.dx * pace) / wide
          d.y += (d.dy * pace) / high
          if (d.x < 0 || d.x > 1) {
            d.x = clamp(d.x < 0 ? -d.x : 2 - d.x, 0, 1)
            d.dx = -d.dx
            d.hit = at
          }
          if (d.y < 0 || d.y > 1) {
            d.y = clamp(d.y < 0 ? -d.y : 2 - d.y, 0, 1)
            d.dy = -d.dy
            d.hit = at
          }
          const c = list[i]
          c.setAttribute('cx', (b.x + b.r + d.x * wide).toFixed(1))
          c.setAttribute('cy', (b.y + b.r + d.y * high).toFixed(1))
          c.classList.toggle('hit', d.hit > 0 && at - d.hit < 130)
        }
      id = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(id)
  }, [])
  return (
    <g ref={group} className="sim-dots" style={{ fill: colour ?? heatColour(T) }} aria-hidden>
      {dots.current.slice(0, n).map((d, i) => (
        <circle key={i} cx={(x + r + d.x * Math.max(1, w - 2 * r)).toFixed(1)} cy={(y + r + d.y * Math.max(1, h - 2 * r)).toFixed(1)} r={r} />
      ))}
    </g>
  )
}

type Grain = { x: number; y: number; dx: number; dy: number; phase: number }
const COLS = 8
const ROWS = 6
/** Where a particle has its place in the solid, px from the lower left corner of the box; the top ones get loose first */
const place = (i: number, w: number): [number, number] => {
  const gap = (w - 14) / COLS
  const row = ROWS - 1 - Math.floor(i / COLS)
  return [7 + gap * ((i % COLS) + 0.5 + (row % 2 ? 0.2 : -0.2)), 9 + row * 16]
}

/**
 * The same 48 particles as a solid, a liquid and a gas: each trembles in its place, slides past the others near the
 * bottom, or flies. `solid` and `gas` are shares of them, the rest is liquid.
 */
export function Matter({ solid, gas, T, x, y, w, h }: { solid: number; gas: number; /** K */ T: number; x: number; y: number; w: number; h: number }) {
  const n = COLS * ROWS
  const group = useRef<SVGGElement>(null)
  const dots = useRef<Grain[]>([])
  if (!dots.current.length)
    for (let i = 0; i < n; i++) {
      const a = 2 * Math.PI * dice(9, i * 2)
      const [px, py] = place(i, w)
      dots.current.push({ x: px, y: py, dx: Math.cos(a), dy: Math.sin(a), phase: 2 * Math.PI * dice(9, i * 2 + 1) })
    }
  const loose = Math.round((1 - solid) * n)
  const flying = Math.round(gas * n)
  // the liquid fills the bottom as high as there is of it
  const pool = Math.max(16, ((n - flying) / n) * ROWS * 16)
  const now = useRef({ T, loose, flying, pool, w, h, x, y })
  const jumped = Math.abs(loose - now.current.loose) + Math.abs(flying - now.current.flying) > 6
  now.current = { T, loose, flying, pool, w, h, x, y }
  /** a place where a particle in that state may be: when the picture starts there, or the experiment jumps */
  const settle = (d: Grain, i: number) => {
    if (i >= loose) [d.x, d.y] = place(i, w)
    else {
      d.x = 6 + dice(4, i * 2) * (w - 12)
      d.y = i < flying ? pool + 8 + dice(4, i * 2 + 1) * Math.max(4, h - pool - 14) : 6 + dice(4, i * 2 + 1) * (pool - 6)
    }
  }
  const first = useRef(true)
  if (first.current || jumped) {
    dots.current.forEach(settle)
    first.current = false
  }
  useEffect(() => {
    if (calm()) return
    let last = performance.now()
    let id = requestAnimationFrame(function tick(at) {
      const dt = Math.min(Math.max(at - last, 0) / 1000, 0.05)
      last = at
      const b = now.current
      const list = group.current?.children
      const warm = Math.sqrt(Math.max(0, b.T) / 300)
      if (list)
        for (let i = 0; i < Math.min(n, list.length); i++) {
          const d = dots.current[i]
          let [sx, sy] = [0, 0]
          if (i >= b.loose) {
            // back to its place, trembling
            const [px, py] = place(i, b.w)
            d.x += (px - d.x) * Math.min(1, dt * 6)
            d.y += (py - d.y) * Math.min(1, dt * 6)
            const amp = 2.6 * warm ** 2
            sx = Math.sin(at / 55 + d.phase) * amp
            sy = Math.cos(at / 47 + d.phase * 2) * amp
          } else {
            const fly = i < b.flying
            const pace = (fly ? 130 : 34) * warm * dt
            if (!fly && Math.random() < dt * 2.5) {
              const a = Math.random() * 2 * Math.PI
              d.dx = Math.cos(a)
              d.dy = Math.sin(a)
            }
            d.x += d.dx * pace
            d.y += d.dy * pace
            const [low, high] = fly ? [Math.min(b.pool, b.h - 20), b.h - 6] : [6, b.pool]
            if (d.x < 6 || d.x > b.w - 6) {
              d.x = clamp(d.x, 6, b.w - 6)
              d.dx = -d.dx
            }
            if (d.y < low || d.y > high) {
              // a particle that has just come free rises at its own pace
              if (fly && d.y < low) d.dy = Math.abs(d.dy) || 1
              else d.y += (clamp(d.y, low, high) - d.y) * Math.min(1, dt * 8)
              if (d.y > high) d.dy = -Math.abs(d.dy)
              if (!fly && d.y < low) d.dy = Math.abs(d.dy)
            }
          }
          list[i].setAttribute('cx', (b.x + d.x + sx).toFixed(1))
          list[i].setAttribute('cy', (b.y + b.h - d.y - sy).toFixed(1))
        }
      id = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(id)
  }, [n])
  return (
    <g className="sim-matter" aria-hidden>
      {pool > 17 && solid < 0.98 && flying < n && <rect className="pool" x={x} y={y + h - pool - 5} width={w} height={pool + 5} />}
      <g ref={group}>
        {dots.current.map((d, i) => (
          <circle key={i} className={i >= loose ? 'solid' : i < flying ? 'gas' : 'liquid'} cx={(x + d.x).toFixed(1)} cy={(y + h - d.y).toFixed(1)} r={5.4} />
        ))}
      </g>
    </g>
  )
}

/** A round pressure gauge in a picture. */
export function PressureGauge({ x, y, r = 36, value, max, unit = 'kPa', digits = 0, hidden }: { x: number; y: number; r?: number; value: number; max: number; unit?: string; digits?: number; hidden?: boolean }) {
  const turn = (v: number) => (-225 + clamp(v / max, 0, 1.04) * 270) * (Math.PI / 180)
  const at = (v: number, k: number) => `${(x + Math.cos(turn(v)) * k).toFixed(1)} ${(y + Math.sin(turn(v)) * k).toFixed(1)}`
  return (
    <g className="sim-pgauge">
      <circle className="face" cx={x} cy={y} r={r} />
      {Array.from({ length: 11 }, (_, i) => (
        <path key={i} className={i % 5 ? 'small' : 'big'} d={`M${at((max * i) / 10, r - 4)}L${at((max * i) / 10, r - (i % 5 ? 8 : 11))}`} />
      ))}
      {!hidden && <path className="needle" d={`M${x} ${y}L${at(value, r - 9)}`} />}
      <circle className="hub" cx={x} cy={y} r={3.5} />
      <text className="sim-small strong" x={x} y={y + r + 17} textAnchor="middle">
        {hidden ? `? ${unit}` : `${fi(value, digits)} ${unit}`}
      </text>
    </g>
  )
}

/** A thermometer that stands upright between y0 (`max`) and y1 (`min`), both in kelvins; degrees on the left, kelvins on the right. */
export function Thermometer({ x, y0, y1, T, min, max, by = 100, celsius = true, kelvins }: { x: number; y0: number; y1: number; T: number; min: number; max: number; by?: number; celsius?: boolean; kelvins?: boolean }) {
  const Y = (k: number) => y1 - (clamp((k - min) / (max - min), 0, 1) * (y1 - y0))
  const list = (from: number) => {
    const out: number[] = []
    for (let v = Math.ceil((min - from) / by - 1e-6) * by; v + from <= max + 0.2; v += by) out.push(v)
    return out
  }
  return (
    <g className="sim-thermo">
      <rect className="tube" x={x - 6} y={y0 - 9} width={12} height={y1 - y0 + 14} rx={6} />
      <circle className="tube" cx={x} cy={y1 + 11} r={11} />
      <path className="column" d={`M${x} ${y1 + 8}V${Y(T)}`} />
      <circle className="column-end" cx={x} cy={y1 + 11} r={7.5} />
      {celsius && (
        <>
          <text className="sim-small" x={x - 14} y={y0 - 14} textAnchor="end">
            °C
          </text>
          {list(273.15).map((v) => (
            <g key={v}>
              <path className="tick" d={`M${x - 6} ${Y(v + 273.15)}h-6`} />
              <text className="sim-small" x={x - 15} y={Y(v + 273.15) + 4.5} textAnchor="end">
                {fi(v)}
              </text>
            </g>
          ))}
        </>
      )}
      {kelvins && (
        <>
          <text className="sim-small" x={x + 14} y={y0 - 14}>
            K
          </text>
          {list(0).map((v) => (
            <g key={v}>
              <path className="tick" d={`M${x + 6} ${Y(v)}h6`} />
              <text className="sim-small" x={x + 15} y={Y(v) + 4.5}>
                {fi(v)}
              </text>
            </g>
          ))}
        </>
      )}
    </g>
  )
}

/**
 * Gas under a piston, with its pressure gauge and thermometer. `fill`: how high the gas reaches, 0…1 of the cylinder.
 * `push`: a hand on the piston, down or up. `weight`: a load on it. `under`: what warms or cools the bottom.
 */
export function Cylinder({ fill, T, n = 24, p, pmax, push, weight, pinned, under, tmin = 200, tmax = 600, by = 100, celsius = true, kelvins, height = 318, label }: {
  fill: number
  T: number
  n?: number
  /** Pa */
  p?: number
  /** kPa, of the gauge */
  pmax?: number
  push?: 'down' | 'up'
  weight?: string
  /** the piston cannot move */
  pinned?: boolean
  under?: 'flame' | 'ice'
  tmin?: number
  tmax?: number
  by?: number
  celsius?: boolean
  kelvins?: boolean
  height?: number
  label: string
}) {
  return (
    <Stage height={height} label={label} className="sim-gas cylinder">
      {(w, h) => {
        const half = 56
        const cx = Math.round(w / 2 - (celsius && kelvins ? 6 : 0))
        const [top, low] = [66, h - 54]
        const y = low - clamp(fill, 0.08, 1) * (low - top)
        return (
          <>
            <Particles n={n} T={T} x={cx - half + 3} y={y + 2} w={half * 2 - 6} h={low - y - 4} seed={3} colour={heatColour(T, 230, 480)} />
            <path className="wall" d={`M${cx - half} ${top - 12}V${low}H${cx + half}V${top - 12}`} />
            <rect className="piston" x={cx - half + 2} y={y - 13} width={half * 2 - 4} height={13} rx={2} />
            <path className="rod" d={`M${cx} ${y - 13}V${Math.min(y - 24, 30)}`} />
            {weight ? (
              <g className="sim-weight">
                <rect className="block" x={cx - 30} y={y - 45} width={60} height={32} rx={4} />
                <text x={cx} y={y - 24} textAnchor="middle">
                  {weight}
                </text>
              </g>
            ) : (
              <path className="grip" d={`M${cx - 20} ${Math.min(y - 24, 30)}h40`} />
            )}
            {pinned && <path className="pin" d={`M${cx - half - 9} ${y - 18}h20M${cx + half + 9} ${y - 18}h-20`} />}
            {push && <Arrow x={cx + 34} y={push === 'down' ? 8 : 52} dx={0} dy={push === 'down' ? 40 : -40} kind="pull" />}
            {under === 'flame' &&
              [-30, 0, 30].map((d, i) => (
                <path key={d} className="flame" style={{ animationDelay: `${i * -0.23}s` }} d={`M${cx + d} ${low + 8}q-15 17-8 28 4 7 8 7t8-7q7-11-8-28z`} />
              ))}
            {under === 'ice' && [-34, 2].map((d) => <rect key={d} className="ice" x={cx + d} y={low + 8} width={32} height={26} rx={5} />)}
            {p !== undefined && (
              <>
                <path className="pipe" d={`M${cx - half} ${low - 44}h-24`} />
                <PressureGauge x={cx - half - 56} y={low - 44} r={34} value={p / 1000} max={pmax ?? 400} />
              </>
            )}
            <Thermometer x={cx + half + (celsius ? 58 : 28)} y0={44} y1={low - 14} T={T} min={tmin} max={tmax} by={by} celsius={celsius} kelvins={kelvins} />
          </>
        )
      }}
    </Stage>
  )
}
