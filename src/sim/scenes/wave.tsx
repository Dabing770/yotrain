import { useId } from 'react'
import { fi } from '../format'
import { Arrow, Grab, Stage } from '../player/Svg'

const line = (n: number, f: (i: number) => [number, number]) => Array.from({ length: n + 1 }, (_, i) => f(i)).map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')

/** A rope, or a long soft spring, held by a hand on the left. One place on it is marked red. */
export function RopeView({ L, A, u, along, mark, end, height = 190, label }: {
  /** m, its length and the greatest swing */
  L: number
  A: number
  /** m, how far the place x is from where it rests */
  u: (x: number) => number
  /** the pulse runs in a spring, to and fro in the direction of the wave */
  along?: boolean
  /** m from the hand */
  mark?: number
  end: 'tied' | 'free' | 'far'
  height?: number
  label: string
}) {
  return (
    <Stage height={height} label={label} className="sim-rope">
      {(w, h) => {
        const [x0, x1] = [44, w - (end === 'far' ? 14 : 40)]
        const px = (x1 - x0) / L
        const y0 = h * 0.52
        const tall = (h * 0.36) / A
        const X = (x: number) => x0 + x * px
        // sideways in a rope; to the right in a spring, and enough to see
        const push = along ? 26 / A : 0
        const hand = u(0)
        const n = Math.round((x1 - x0) / 7)
        return (
          <>
            {end === 'tied' && <path className="wall" d={`M${x1} ${y0 - 60}h16v120h-16z`} />}
            {end === 'free' && (
              <>
                <path className="pole" d={`M${x1} ${y0 - 74}V${y0 + 74}`} />
                <circle className="eye" cx={x1} cy={y0 - (along ? 0 : u(L) * tall)} r={7} />
              </>
            )}
            <path className="line zero" d={`M${x0} ${y0}H${x1}`} />
            {along ? (
              <path
                className="coils"
                d={Array.from({ length: n + 1 }, (_, i) => (i / n) * L)
                  .map((x) => `M${(X(x) + u(x) * push).toFixed(1)} ${y0 - 17}v34`)
                  .join('')}
              />
            ) : (
              <path className="rope" d={line(180, (i) => [X((i / 180) * L), y0 - u((i / 180) * L) * tall])} />
            )}
            {mark !== undefined && (
              <>
                {along ? <path className="swing" d={`M${X(mark)} ${y0 + 30}h${26}`} /> : <path className="swing" d={`M${X(mark)} ${y0}V${y0 - A * tall}`} />}
                <circle className="bead" cx={X(mark) + u(mark) * push} cy={y0 - (along ? 0 : u(mark) * tall)} r={7} />
              </>
            )}
            <g className="hand" transform={`translate(${x0 + hand * push} ${y0 - (along ? 0 : hand * tall)})`} aria-hidden>
              <path className="sleeve" d="M-44-9h22v18h-22z" />
              <path className="fist" d="M-24-9q24-5 27 4q3 10-9 13l-18 1z" />
            </g>
          </>
        )
      }}
    </Stage>
  )
}

/** A long wave on a rope at one moment, with a scale in metres and two markers. */
export function WaveRuler({ L, lambda, phase, marks, onMark, A = 1, height = 220, label }: {
  L: number
  lambda: number
  /** waves that have gone past */
  phase: number
  marks: [number, number]
  onMark?: (i: 0 | 1, x: number, live: boolean) => void
  A?: number
  height?: number
  label: string
}) {
  return (
    <Stage height={height} label={label} className="sim-rope">
      {(w, h) => {
        const [x0, x1] = [40, w - 14]
        const px = (x1 - x0) / L
        const y0 = h * 0.44
        const tall = h * 0.27 * A
        const X = (x: number) => x0 + x * px
        const f = (x: number) => Math.sin(2 * Math.PI * (phase - x / lambda))
        const foot = h - 34
        const every = px > 100 ? 0.25 : 0.5
        return (
          <>
            <path className="line zero" d={`M${x0} ${y0}H${x1}`} />
            <path className="rope" d={line(300, (i) => [X((i / 300) * L), y0 - f((i / 300) * L) * tall])} />
            <g className="hand" transform={`translate(${x0} ${y0 - f(0) * tall})`} aria-hidden>
              <path className="sleeve" d="M-44-9h22v18h-22z" />
              <path className="fist" d="M-24-9q24-5 27 4q3 10-9 13l-18 1z" />
            </g>
            <path className="line" d={`M${x0} ${foot}H${x1}`} />
            {Array.from({ length: Math.floor(L / every + 0.01) + 1 }, (_, i) => i * every).map((x) => (
              <g key={x}>
                <path className="line" d={`M${X(x)} ${foot}v${Number.isInteger(x) ? 9 : 5}`} />
                {Number.isInteger(x) && (
                  <text className="sim-small" x={X(x)} y={foot + 24} textAnchor="middle">
                    {fi(x)} m
                  </text>
                )}
              </g>
            ))}
            {marks.map((x, i) => (
              <g key={i} className="mark">
                <path className="line gap" d={`M${X(x)} 18V${foot}`} />
                <circle className="dot read" cx={X(x)} cy={y0 - f(x) * tall} r={6.5} />
                <text className="sim-small strong of-mark" x={X(x)} y={13} textAnchor="middle">
                  {i + 1}
                </text>
                {onMark && <Grab x={X(x) - 22} y={0} w={44} h={foot + 6} way="ew" value={x} onMove={(p, from, at) => onMark(i as 0 | 1, Math.max(0, Math.min(L, at + (p.x - from.x) / px)), true)} onEnd={() => onMark(i as 0 | 1, marks[i], false)} />}
              </g>
            ))}
          </>
        )
      }}
    </Stage>
  )
}

/** A boat that sends a click to the bottom of a lake. `s`: how far the sound has gone, m. */
export function Sonar({ depth, wide, deep, x, s, hits, label }: {
  depth: (x: number) => number
  /** m */
  wide: number
  deep: number
  x: number
  s: number
  /** places measured so far, with the depth when it may be shown */
  hits: { x: number; d?: number }[]
  label: string
}) {
  const id = useId()
  return (
    <Stage height={290} label={label} className="sim-sonar">
      {(w, h) => {
        const top = 58
        const px = w / wide
        const py = (h - top - 26) / deep
        const X = (m: number) => m * px
        const Y = (d: number) => top + d * py
        const d = depth(x)
        const back = s > d
        const gone = back ? s - d : s
        const at = back ? d - gone : s
        const wave = Math.min(1, gone / 9) * 24
        return (
          <>
            <clipPath id={id}>
              <path d={`M0 ${top}H${w}V${h}H0z`} />
            </clipPath>
            <path className="sky" d={`M0 0H${w}V${top}H0z`} />
            <path className="water" d={`M0 ${top}H${w}V${h}H0z`} />
            <path className="bed" d={`${line(120, (i) => [(i / 120) * w, Y(depth(((i / 120) * w) / px))])}V${h}H0z`} />
            {hits.map((p) => (
              <g key={p.x}>
                <path className="line part" d={`M${X(p.x)} ${top}V${Y(depth(p.x))}`} />
                <circle className="dot" cx={X(p.x)} cy={Y(depth(p.x))} r={4.5} />
              </g>
            ))}
            {s > 0 && s < 2 * d && (
              <g clipPath={`url(#${id})`}>
                {[0, 7, 14].map((q) => {
                  const y = Y(at) + (back ? q : -q)
                  const c = Math.max(4, wave)
                  return y > top && y < Y(d) + 2 && <path key={q} className={`ping${back ? ' back' : ''}`} d={back ? `M${X(x) - c} ${y + c * 0.4}Q${X(x)} ${y - c * 0.5} ${X(x) + c} ${y + c * 0.4}` : `M${X(x) - c} ${y - c * 0.4}Q${X(x)} ${y + c * 0.5} ${X(x) + c} ${y - c * 0.4}`} />
                })}
              </g>
            )}
            <g transform={`translate(${Math.max(34, Math.min(w - 34, X(x)))} ${top})`} aria-hidden>
              <path className="hull" d="M-32-8h64l-9 16h-46z" />
              <path className="cabin" d="M-14-8v-16h24v16z" />
              <path className="mast" d="M4-24v-14" />
            </g>
            <text className="sim-small" x={X(x) > w / 2 ? 8 : w - 8} y={top - 8} textAnchor={X(x) > w / 2 ? 'start' : 'end'}>
              järven pinta
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** Waves on water seen from above; the lower part is shallow. Lengths in cm. */
export function Tank({ l1, l2, deg, out, phase, hidden, height = 300, label }: {
  l1: number
  l2: number
  /** from the normal */
  deg: number
  out: number
  /** waves that have gone past */
  phase: number
  /** the length in the shallow part is a secret */
  hidden?: boolean
  height?: number
  label: string
}) {
  const id = useId()
  return (
    <Stage height={height} label={label} className="sim-pond">
      {(w, h) => {
        const mid = h / 2
        const px = w < 420 ? 10 : 13
        const cx = w / 2
        const a = (deg * Math.PI) / 180
        const b = (out * Math.PI) / 180
        // lines of equal phase: u·x + v·y = n − phase, in waves; both parts agree along the boundary
        const fronts = (u: number, v: number, from: number, to: number) => {
          const at = (x: number, y: number) => u * x + v * y
          const all = [at(-cx, from), at(cx, from), at(-cx, to), at(cx, to)]
          const [lo, hi] = [Math.floor(Math.min(...all) - phase) - 1, Math.ceil(Math.max(...all) - phase) + 1]
          return Array.from({ length: hi - lo + 1 }, (_, i) => lo + i + phase)
            .map((c) => {
              // the point nearest to the middle of the boundary, and the direction of the line
              const k = u * u + v * v
              const [x, y] = [(c * u) / k, (c * v) / k]
              const [dx, dy] = [(-v / Math.sqrt(k)) * 900, (u / Math.sqrt(k)) * 900]
              return `M${(cx + x - dx).toFixed(1)} ${(mid + y - dy).toFixed(1)}L${(cx + x + dx).toFixed(1)} ${(mid + y + dy).toFixed(1)}`
            })
            .join('')
        }
        const [L1, L2] = [l1 * px, l2 * px]
        return (
          <>
            <clipPath id={`${id}a`}>
              <path d={`M0 0H${w}V${mid}H0z`} />
            </clipPath>
            <clipPath id={`${id}b`}>
              <path d={`M0 ${mid}H${w}V${h}H0z`} />
            </clipPath>
            <path className="deep" d={`M0 0H${w}V${mid}H0z`} />
            <path className="shallow" d={`M0 ${mid}H${w}V${h}H0z`} />
            <path className="front" clipPath={`url(#${id}a)`} d={fronts(Math.sin(a) / L1, Math.cos(a) / L1, -mid, 0)} />
            <path className="front" clipPath={`url(#${id}b)`} d={fronts(Math.sin(a) / L1, Math.cos(b) / L2, 0, mid)} />
            <path className="rim" d={`M0 ${mid}H${w}`} />
            {deg > 2 && <path className="line zero" d={`M${cx} 14V${h - 14}`} />}
            <Arrow x={cx - 92 * Math.sin(a)} y={mid - 92 * Math.cos(a)} dx={74 * Math.sin(a)} dy={74 * Math.cos(a)} kind="pull" />
            <Arrow x={cx + 14 * Math.sin(b)} y={mid + 14 * Math.cos(b)} dx={74 * Math.sin(b)} dy={74 * Math.cos(b)} kind="pull" />
            <text className="sim-small strong" x={12} y={22}>
              syvä vesi
            </text>
            <text className="sim-small strong" x={12} y={h - 12}>
              matala vesi
            </text>
            <text className="sim-small strong" x={w - 12} y={22} textAnchor="end">
              λ = {fi(l1, 1)} cm
            </text>
            <text className="sim-small strong" x={w - 12} y={h - 12} textAnchor="end">
              λ = {hidden ? '?' : fi(l2, 1)} cm
            </text>
          </>
        )
      }}
    </Stage>
  )
}
