import type { ReactNode } from 'react'
import { fi } from '../format'
import { friction, most, ramp, sliding, weight, type Floor } from '../physics/pull'
import { Arrow, Plot, Stage } from '../player/Svg'

/** A sled with its load. The middle of the runners is at x = 0, the snow at y = 0; the rope is tied at HOOK. */
export const HOOK: [number, number] = [56, -17]
export const Sled = ({ k = 1 }: { k?: number }) => (
  <g className="sim-sled" transform={`scale(${k})`} aria-hidden>
    <rect className="load" x={-40} y={-62} width={70} height={38} rx={6} />
    <path className="strap" d="M-18-62v38M8-62v38" />
    <path className="plank" d="M-52-22H44" />
    <path className="leg" d="M-36-20V-2M26-20V-2" />
    <path className="runner" d="M-56-1H38q18 0 19-17" />
  </g>
)

/**
 * The sled on the snow with its rope, larger where there is room. `children` draw the forces: `at` turns places on
 * the sled into the picture, `k` is how much larger everything is.
 */
export function SledView({ deg, height = 270, ground = 190, x: share = 0.42, scale, label, children }: {
  deg: number
  height?: number
  /** the snow, from the top */
  ground?: number
  /** the middle of the sled, as a share of the width */
  x?: number
  /** a scale under the sled, and what it reads */
  scale?: string
  label: string
  children?: (at: (x: number, y: number) => [number, number], k: number) => ReactNode
}) {
  const a = (deg * Math.PI) / 180
  const size = (w: number) => Math.min(1.35, Math.max(1, w / 440))
  return (
    <Stage height={(w) => height * size(w)} label={label} className="sim-snow">
      {(w, h) => {
        const k = size(w)
        const cx = Math.round(w * share)
        const y0 = Math.round(ground * k)
        const lift = scale === undefined ? 0 : 22
        const at = (x: number, y: number): [number, number] => [cx + x * k, y0 - lift + y * k]
        const [hx, hy] = at(...HOOK)
        const far = Math.min((w - hx - 10) / Math.max(0.2, Math.cos(a)), 190 * k)
        return (
          <>
            <rect className="snow" x={-4} y={y0} width={w + 8} height={h} />
            {scale !== undefined && (
              <g className="sim-scale">
                <rect className="plate" x={cx - 84 * k} y={y0 - 22} width={168 * k} height={7} rx={3} />
                <rect className="base" x={cx - 70 * k} y={y0 - 15} width={140 * k} height={17} rx={3} />
                <text className="reading" x={cx + 42 * k} y={y0 - 2} textAnchor="middle">
                  {scale}
                </text>
              </g>
            )}
            <path className="rope" d={`M${hx} ${hy}l${Math.cos(a) * far} ${-Math.sin(a) * far}`} />
            <g transform={`translate(${at(0, 0).join(' ')})`}>
              <Sled k={k} />
            </g>
            {children?.(at, k)}
          </>
        )
      }}
    </Stage>
  )
}

/** An angle between the ground and the rope. */
export const Angle = ({ x, y, deg, r = 44 }: { x: number; y: number; deg: number; r?: number }) => {
  if (deg < 4) return null
  const a = (deg * Math.PI) / 180
  return (
    <g className="sim-angle">
      <path d={`M${x} ${y}h${r + 14}M${x + r} ${y}A${r} ${r} 0 0 0 ${x + Math.cos(a) * r} ${y - Math.sin(a) * r}`} />
      <text className="sim-small" x={x + Math.cos(a / 2) * (r + 8)} y={y - Math.sin(a / 2) * (r + 8) + 4}>
        {fi(deg)}°
      </text>
    </g>
  )
}

// ------------------------------------------------------------------ a box on a floor
/** newtons to pixels, the same for every force in the picture */
const N_PX = 0.8
const FLOOR = 176
const SIZE = 78

/**
 * The box, the force gauge that pulls it, and its forces; larger where there is room. `x`: how far it has slid, m.
 */
export function BoxView({ f, P, F, x = 0, floor = 'wood', boxes = 1, vertical = true, height = 288, label, note }: {
  f: Floor
  /** the pull and the friction, N */
  P: number
  F: number
  x?: number
  floor?: 'wood' | 'rubber'
  boxes?: number
  /** draw the weight and the force of the floor */
  vertical?: boolean
  height?: number
  label: string
  note?: string
}) {
  const large = (w: number) => Math.min(1.3, Math.max(1, w / 470))
  // without the weight there is nothing under the floor
  const cut = vertical ? 0 : 28
  const head = boxes > 1 ? 46 : 0
  return (
    <Stage height={(w) => (height + head) * large(w)} label={label} note={note} mild className={`sim-floor ${floor}`}>
      {(w) => {
        const k = large(w)
        const [size, ground] = [SIZE * k, (FLOOR - cut + head) * k]
        const start = Math.min(w * 0.3, w - 206 * k)
        const cx = Math.max(size / 2 + 34, start) + x * Math.min(170, Math.max(20, (w - start - 172 * k) / 1.15))
        const right = cx + size / 2
        const G = weight(f.m) * N_PX * k
        const mid = ground - 30 * k
        const small = size * 0.62
        return (
          <>
            <rect className="floor" x={-4} y={ground} width={w + 8} height={12} />
            {Array.from({ length: Math.ceil(w / 46) }, (_, i) => (
              <path key={i} className="joint" d={`M${i * 46 + 20} ${ground}v12`} />
            ))}
            <g className="sim-box">
              {boxes > 1 && <rect x={cx - size / 2} y={ground - size - small} width={size} height={small} rx={3} />}
              <rect x={cx - size / 2} y={ground - size} width={size} height={size} rx={3} />
              <path d={`M${cx - size / 2} ${ground - size + 15}h${size}M${cx - size / 2} ${ground - 15}h${size}M${cx - size * 0.24} ${ground - size + 15}v${size - 30}M${cx + size * 0.24} ${ground - size + 15}v${size - 30}`} />
            </g>
            <text className="sim-small strong" x={cx - size / 2} y={ground - size - (boxes > 1 ? small : 0) - 8}>
              {fi(f.m)} kg
            </text>
            <Gauge x={right} y={mid} P={P} k={k} />
            {vertical && (
              <>
                <Arrow x={cx - 10 * k} y={ground - size / 2 + 10} dx={0} dy={G} kind="G" label="G" />
                <Arrow x={cx + 10 * k} y={ground} dx={0} dy={-G} kind="N" label="N" />
              </>
            )}
            {P > 0 && <Arrow x={right} y={mid - 26 * k} dx={Math.max(P * N_PX * k, 3)} dy={0} kind="pull" label="F" />}
            {F > 0 && <Arrow x={cx - size / 2 + 4} y={ground - 3} dx={-Math.max(F * N_PX * k, 3)} dy={0} kind="mu" label="F_μ" at="other" />}
          </>
        )
      }}
    </Stage>
  )
}

/** A spring balance between the box and the hand: its spring gets longer with the pull. */
function Gauge({ x, y, P, k }: { x: number; y: number; P: number; k: number }) {
  const long = 16 + Math.min(P, 80) * 0.6
  const n = 9
  return (
    <g className="sim-gauge" transform={`translate(${x} ${y}) scale(${k})`} aria-hidden>
      <path className="rope" d="M0 0h16" />
      <rect className="tube" x={16} y={-9} width={74} height={18} rx={6} />
      <path className="coil" d={`M20 0${Array.from({ length: n }, (_, i) => `L${(20 + ((i + 0.5) / n) * long).toFixed(1)} ${i % 2 ? 5 : -5}`).join('')}L${20 + long} 0`} />
      <path className="rope" d="M90 0h16" />
      <circle className="ring" cx={113} cy={0} r={7} />
    </g>
  )
}

/** Friction against the pull: up with it while the box stands, then down to the friction of sliding. */
export function FrictionPlot({ f, P, upTo, max = 80, marks, height = 250, label }: {
  f: Floor
  /** the pull now */
  P: number
  /** the strongest pull so far: the graph is drawn up to it */
  upTo: number
  max?: number
  /** name the two sizes in the graph */
  marks?: boolean
  height?: number
  label: string
}) {
  const [peak, low] = [most(f), sliding(f)]
  const end = Math.min(upTo, max)
  const ticks = Array.from({ length: max / 10 + 1 }, (_, i) => i * 10)
  return (
    <Stage height={height} label={label}>
      {(w, h) => (
        <Plot w={w} h={h} x={{ max, sym: 'F', unit: 'N', ticks: w < 420 ? ticks.filter((x) => x % 20 === 0) : ticks }} y={{ max, sym: 'F_μ', unit: 'N', ticks: ticks.filter((x) => x % 20 === 0 || h > 280) }}>
          {(X, Y) => (
            <>
              {marks && (
                <>
                  <path className="line part" d={`M${X(0)} ${Y(peak)}H${X(peak)}V${Y(0)}`} />
                  <text className="sim-small strong" x={X(0) + 8} y={Y(peak) - 7}>
                    täysi lepokitka
                  </text>
                  <text className="sim-small strong" x={X(max) - 4} y={Y(low) + 18} textAnchor="end">
                    liukukitka
                  </text>
                </>
              )}
              {end > 0 && <path className="line need" d={`M${X(0)} ${Y(0)}L${X(Math.min(end, peak))} ${Y(Math.min(end, peak))}${end > peak ? `V${Y(low)}H${X(end)}` : ''}`} />}
              <circle className="dot" cx={X(Math.min(P, max))} cy={Y(friction(f, P))} r={6} />
            </>
          )}
        </Plot>
      )}
    </Stage>
  )
}

/** What one sees while the pull grows. */
export const rampWords = (f: Floor, k: number, t: number) => {
  const r = ramp(f, k, t)
  return `Laatikkoa vedetään ${fi(r.P)} newtonin voimalla. ${r.slides ? 'Laatikko liukuu.' : 'Laatikko on paikallaan.'}`
}
