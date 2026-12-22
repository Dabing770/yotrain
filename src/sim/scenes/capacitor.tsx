import { fi } from '../format'
import { STUFF, type Stuff } from '../physics/capacitor'
import { Arrow, Grab, Stage } from '../player/Svg'
import { Ball } from './electro'

const signs = (x: number, y0: number, y1: number, n: number, plus: boolean) =>
  Array.from({ length: n }, (_, i) => {
    const y = y0 + ((i + 0.5) / n) * (y1 - y0)
    return `M${x - 3} ${y}h6${plus ? `M${x} ${y - 3}v6` : ''}`
  }).join('')

/** Two upright plates, plus on the left, and a probe between them. Lengths in cm. */
export function PotentialView({ U, d, x, y, V, mark, told, onProbe, label }: {
  U: number
  d: number
  x: number
  /** 0…1 from the top */
  y: number
  /** what the meter says */
  V: number
  /** cm from the plus plate: the place P */
  mark: number
  /** the lines of equal potential have their numbers */
  told?: boolean
  onProbe?: (p: { x: number; y: number }, live: boolean) => void
  label: string
}) {
  return (
    <Stage height={270} label={label} className="sim-condenser">
      {(w, h) => {
        const px = Math.min(46, (w - 96) / d)
        const [x0, x1] = [w / 2 - (d * px) / 2, w / 2 + (d * px) / 2]
        const [top, low] = [40, h - 34]
        const [X, Y] = [(v: number) => x0 + v * px, (v: number) => top + v * (low - top)]
        const p = { x: X(x), y: Y(y) }
        const right = x < d * 0.62
        return (
          <>
            {[0.14, 0.5, 0.86].map((r) => (
              <g key={r} className="fieldline">
                <path d={`M${x0} ${Y(r)}H${x1}`} />
                <path className="tip" d="M-5-4.500L5 0L-5 4.500z" transform={`translate(${X(d * 0.86)} ${Y(r)})`} />
              </g>
            ))}
            {[1, 2, 3].map((k) => (
              <g key={k} className="equal">
                <path d={`M${X((k * d) / 4)} ${top}V${low}`} />
                {told && (
                  <text className="sim-small strong" x={X((k * d) / 4)} y={low + 18} textAnchor="middle">
                    {fi(U * (1 - k / 4))} V
                  </text>
                )}
              </g>
            ))}
            <rect className="plate plus" x={x0 - 13} y={top - 6} width={13} height={low - top + 12} rx={2} />
            <rect className="plate minus" x={x1} y={top - 6} width={13} height={low - top + 12} rx={2} />
            <path className="mark" d={signs(x0 - 6.5, top, low, 7, true) + signs(x1 + 6.5, top, low, 7, false)} />
            <text className="sim-small strong" x={x0 - 6} y={top - 15} textAnchor="middle">
              {fi(U)} V
            </text>
            <text className="sim-small strong" x={x1 + 6} y={top - 15} textAnchor="middle">
              0 V
            </text>
            <g className="place">
              <circle cx={X(mark)} cy={Y(0.76)} r={5} />
              <text className="sim-small strong" x={X(mark) + 10} y={Y(0.76) + 18}>
                P
              </text>
            </g>
            <path className="lead" d={`M${p.x} ${p.y}L${p.x + (right ? 26 : -26)} ${p.y - 26}`} />
            <g transform={`translate(${p.x + (right ? 24 : -88)} ${p.y - 48})`}>
              <rect className="meter" width={64} height={26} rx={6} />
              <text className="number" x={32} y={18} textAnchor="middle">
                {fi(V)} V
              </text>
            </g>
            <circle className="probe" cx={p.x} cy={p.y} r={6} />
            {onProbe && <Grab x={p.x} y={p.y} r={26} value={{ x, y }} onMove={(now, from, v) => onProbe({ x: v.x + (now.x - from.x) / px, y: Math.max(0.05, Math.min(0.95, v.y + (now.y - from.y) / (low - top))) }, true)} onEnd={() => onProbe({ x, y }, false)} />}
          </>
        )
      }}
    </Stage>
  )
}

/** An electron gun: speeds up between the plates, then flies on to a screen. `s`: 0…1 in the gap, 1…2 behind it. */
export function GunView({ U, s, v, label }: { U: number; s: number; /** share of the greatest speed that fits */ v: number; label: string }) {
  return (
    <Stage height={210} label={label} className="sim-condenser">
      {(w, h) => {
        const [x0, x1, x2] = [44, 44 + (w - 90) * 0.34, w - 28]
        const [top, low] = [40, h - 34]
        const y = (top + low) / 2
        const x = s <= 1 ? x0 + 10 + (x1 - x0 - 10) * s : x1 + (x2 - x1 - 6) * (s - 1)
        return (
          <>
            <rect className="tube-wall" x={16} y={14} width={w - 30} height={h - 28} rx={16} />
            {[0.2, 0.5, 0.8].map((r) => {
              const yy = top + r * (low - top)
              return (
                <g key={r} className="fieldline">
                  <path d={`M${x1} ${yy}H${x0}`} />
                  <path className="tip" d="M5-4.500L-5 0L5 4.500z" transform={`translate(${(x0 + x1) / 2} ${yy})`} />
                </g>
              )
            })}
            <rect className="plate minus" x={x0 - 11} y={top} width={11} height={low - top} rx={2} />
            <path className="plate plus" d={`M${x1} ${top}h11V${y - 9}h-11zM${x1} ${y + 9}h11V${low}h-11z`} />
            <path className="mark" d={signs(x0 - 5.5, top, low, 5, false) + signs(x1 + 5.5, top, y - 9, 2, true) + signs(x1 + 5.5, y + 9, low, 2, true)} />
            <rect className={s >= 2 ? 'screen hit' : 'screen'} x={x2} y={top - 8} width={8} height={low - top + 16} rx={2} />
            {s >= 2 && <circle className="flash" cx={x2 + 2} cy={y} r={13} />}
            <text className="sim-small strong" x={(x0 + x1) / 2} y={top - 11} textAnchor="middle">
              U = {fi(U)} V
            </text>
            {s > 0 && s < 2 && <Arrow x={x} y={y + 24} dx={14 + 66 * v * Math.min(1, Math.sqrt(Math.min(1, s)))} dy={0} kind="v" thin />}
            <Ball x={x} y={y} q={-1} r={8} />
          </>
        )
      }}
    </Stage>
  )
}

/** A plate capacitor seen from the side and a little from above. A in cm², d in mm, Q in nC. */
export function CapacitorView({ A, d, stuff = 'air', Q, joined = true, height = 262, label }: { A: number; d: number; stuff?: Stuff; Q: number; /** the battery is connected */ joined?: boolean; height?: number; label: string }) {
  return (
    <Stage height={height} label={label} className="sim-capacitor">
      {(w, h) => {
        const k = Math.min(1.45, w / 400)
        const half = (24 + 2.9 * Math.sqrt(A)) * k
        const slant = half * 0.44
        const deep = half * 0.3
        const gap = 19 * d * k
        // room for the battery on the left and for the length on the right
        const cx = Math.min(w / 2 + 14, w - half - slant / 2 - 80)
        const [up, down] = [h / 2 - gap / 2, h / 2 + gap / 2]
        const plate = (y: number) => `M${cx - half - slant / 2} ${y + deep / 2}L${cx - half + slant / 2} ${y - deep / 2}H${cx + half + slant / 2}L${cx + half - slant / 2} ${y + deep / 2}z`
        const n = Math.min(24, Math.max(1, Math.round(Q * 1.6)))
        const cols = Math.ceil(n / 2)
        const spots = Array.from({ length: n }, (_, i) => ({ x: cx + (((i % cols) + 0.5) / cols - 0.5) * 1.72 * half + (i < cols ? slant * 0.24 : -slant * 0.24), y: i < cols ? -deep * 0.2 : deep * 0.2 }))
        const bx = Math.max(34, cx - half - slant / 2 - 74)
        const lead = `M${cx - half - 4} ${up}H${bx}V${h / 2 - 9}M${bx} ${h / 2 + 9}V${down}H${cx - half - 4}`
        const s = STUFF[stuff]
        return (
          <>
            {joined && (
              <>
                <path className="wire" d={lead} />
                <path className="cell" d={`M${bx - 16} ${h / 2 - 8}h32`} />
                <path className="cell minus" d={`M${bx - 9} ${h / 2 + 8}h18`} />
              </>
            )}
            <path className="metal back" d={plate(down)} />
            {spots.map((p, i) => (
              <path key={i} className="sign minus" d={`M${p.x - 4} ${down + p.y}h8`} />
            ))}
            {stuff !== 'air' && <path className={`slab ${stuff}`} d={`M${cx - half - slant / 2 + 3} ${up + deep / 2}L${cx - half + slant / 2} ${up - deep / 2}H${cx + half + slant / 2 - 3}V${down - deep / 2}L${cx + half - slant / 2} ${down + deep / 2}H${cx - half - slant / 2 + 3}z`} />}
            {Array.from({ length: 5 }, (_, i) => cx + ((i + 0.5) / 5 - 0.5) * 1.5 * half).map((x, i) => (
              <g key={i} className="fieldline" style={{ opacity: Math.min(1, 0.25 + Q / 12) }}>
                <path d={`M${x} ${up + 4}V${down - 4}`} />
                {gap > 24 && <path className="tip" d="M-4-4L0 4L4-4z" transform={`translate(${x} ${(up + down) / 2})`} />}
              </g>
            ))}
            <path className="metal" d={plate(up)} />
            {spots.map((p, i) => (
              <path key={i} className="sign plus" d={`M${p.x - 4} ${up + p.y}h8M${p.x} ${up + p.y - 4}v8`} />
            ))}
            <path className="measure" d={`M${cx + half + slant / 2 + 12} ${up}V${down}M${cx + half + slant / 2 + 6} ${up}h12M${cx + half + slant / 2 + 6} ${down}h12`} />
            <text className="sim-small strong" x={cx + half + slant / 2 + 22} y={h / 2 + 5}>
              {fi(d, 1)} mm
            </text>
            {stuff !== 'air' && (
              <text className="sim-small strong name" x={cx} y={(up + down) / 2 + 5} textAnchor="middle">
                {s.name}
              </text>
            )}
          </>
        )
      }}
    </Stage>
  )
}

/** A camera that fills its capacitor and flashes. Both 0…1. */
export function FlashView({ full, flash, label }: { full: number; flash: number; label: string }) {
  return (
    <Stage height={220} label={label} className="sim-night sim-camera">
      {(w, h) => {
        const cx = w / 2 - 34
        const y = h / 2 + 12
        const tank = { x: Math.min(w - 78, cx + 150), y: 46, h: h - 88 }
        return (
          <>
            <defs>
              <radialGradient id="flash">
                <stop offset="0" stopColor="#fff" />
                <stop offset=".3" stopColor="#fdfdf2" stopOpacity=".9" />
                <stop offset="1" stopColor="#f6f3d8" stopOpacity="0" />
              </radialGradient>
            </defs>
            <g transform={`translate(${cx} ${y})`} aria-hidden>
              <rect className="case" x={-88} y={-48} width={176} height={104} rx={14} />
              <path className="case" d="M-30-48l8-20h44l8 20z" />
              <rect className="grip" x={-88} y={-30} width={26} height={86} rx={8} />
              <circle className="ring" r={39} cx={6} cy={8} />
              <circle className="lens" r={28} cx={6} cy={8} />
              <circle className="shine" r={7} cx={-4} cy={-3} />
              <rect className="bulb" x={48} y={-40} width={32} height={18} rx={4} style={{ fill: flash > 0.02 ? '#fff' : undefined }} />
            </g>
            <g transform={`translate(${tank.x} ${tank.y})`}>
              <rect className="tank" width={34} height={tank.h} rx={7} />
              <rect className="fill" x={4} y={4 + (tank.h - 8) * (1 - full)} width={26} height={(tank.h - 8) * full} rx={4} />
              <text className="sim-small strong" x={17} y={-12} textAnchor="middle">
                {fi(full * 100)} %
              </text>
              <text className="sim-small strong" x={17} y={tank.h + 20} textAnchor="middle">
                lataus
              </text>
            </g>
            {flash > 0.01 && <circle cx={cx + 64} cy={y - 31} r={34 + 260 * flash} fill="url(#flash)" opacity={Math.min(1, 0.25 + flash)} />}
          </>
        )
      }}
    </Stage>
  )
}

/** A capacitor empties through a resistor. `u`: 0…1 of its voltage. */
export function EmptyingView({ u, R, open, label }: { u: number; R: string; /** the switch is open */ open?: boolean; label: string }) {
  return (
    <Stage height={180} label={label} className="sim-emptying">
      {(w, h) => {
        const [x0, x1, top, low] = [w * 0.2, w * 0.8, 40, h - 34]
        const y = (top + low) / 2
        const n = Math.round(u * 7)
        const row = (yy: number, plus: boolean) => Array.from({ length: n }, (_, i) => `M${x0 + (i - (n - 1) / 2) * 11 - 3} ${yy}h6${plus ? `M${x0 + (i - (n - 1) / 2) * 11} ${yy - 3}v6` : ''}`).join('')
        const I = open ? 0 : u
        return (
          <>
            <path className="wire" d={`M${x0} ${y - 8}V${top}H${w / 2 - 20}M${w / 2 + 20} ${top}H${x1}V${y - 26}M${x1} ${y + 26}V${low}H${x0}V${y + 8}`} />
            <path className="wire" d={open ? `M${w / 2 - 20} ${top}l34-20` : `M${w / 2 - 20} ${top}h40`} />
            <circle className="pin" cx={w / 2 - 20} cy={top} r={4} />
            <circle className="pin" cx={w / 2 + 20} cy={top} r={4} />
            <path className="plate-line" d={`M${x0 - 38} ${y - 8}h76M${x0 - 38} ${y + 8}h76`} />
            <path className="plus" d={row(y - 17, true)} />
            <path className="minus" d={row(y + 18, false)} />
            <rect className="resistor" x={x1 - 11} y={y - 26} width={22} height={52} />
            <text className="sim-small strong" x={x1 - 20} y={y + 5} textAnchor="end">
              {R}
            </text>
            {I > 0.02 && <Arrow x={w / 2 + 34} y={top + 18} dx={10 + 44 * I} dy={0} kind="mu" label="I" bar={false} />}
          </>
        )
      }}
    </Stage>
  )
}

/** Two plates under high voltage, and a spark when the insulation gives way. */
export function SparkView({ d, stuff, spark, t, label }: { /** mm */ d: number; stuff: Stuff; spark: boolean; t: number; label: string }) {
  return (
    <Stage height={230} label={label} className="sim-capacitor">
      {(w, h) => {
        const gap = 13 * d
        const [x0, x1] = [w / 2 - gap / 2, w / 2 + gap / 2]
        const [top, low] = [30, h - 40]
        const y = (top + low) / 2
        const seed = Math.floor(t * 14)
        const bolt = Array.from({ length: 9 }, (_, i) => {
          const r = Math.sin((seed + 1) * 12.99 + i * 78.2) * 43758.5
          const off = i === 0 || i === 8 ? 0 : (r - Math.floor(r) - 0.5) * Math.min(26, gap * 0.5)
          return `${i ? 'L' : 'M'}${(x0 + (gap * i) / 8).toFixed(1)} ${(y + off).toFixed(1)}`
        }).join('')
        return (
          <>
            {stuff !== 'air' && <rect className={`slab ${stuff}`} x={x0} y={top} width={gap} height={low - top} />}
            <rect className="metal hot" x={x0 - 15} y={top} width={15} height={low - top} rx={3} />
            <rect className="metal cold" x={x1} y={top} width={15} height={low - top} rx={3} />
            <path className="wire" d={`M${x0 - 15} ${y}H0M${x1 + 15} ${y}H${w}`} />
            {spark && <path className="bolt glow" d={bolt} />}
            {spark && <path className="bolt" d={bolt} />}
            <path className="measure" d={`M${x0} ${low + 14}H${x1}M${x0} ${low + 8}v12M${x1} ${low + 8}v12`} />
            <text className="sim-small strong" x={x1 + 12} y={low + 19}>
              {fi(d, 1)} mm
            </text>
          </>
        )
      }}
    </Stage>
  )
}
