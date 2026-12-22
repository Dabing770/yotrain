import { useMemo } from 'react'
import { fi } from '../format'
import { magnetLines } from '../physics/magnet'
import { wireField, type Wire } from '../physics/wire'
import { Arrow, Grab, Stage } from '../player/Svg'
import { Compass } from './magnet'
import { Marks } from './particle'

/** The end of a wire: a cross when the current goes away from the viewer, a dot when it comes nearer. */
export const WireEnd = ({ x, y, I, r = 13, name }: { x: number; y: number; /** its sign: + comes nearer */ I: number; r?: number; name?: string }) => (
  <g className="wire-end" transform={`translate(${x} ${y})`}>
    <circle className="copper" r={r} />
    {I > 0 && <circle className="tip" r={r * 0.32} />}
    {I < 0 && <path className="tail" d={`M${-r * 0.5} ${-r * 0.5}L${r * 0.5} ${r * 0.5}M${r * 0.5} ${-r * 0.5}L${-r * 0.5} ${r * 0.5}`} />}
    {name && (
      <text className="sim-small strong" x={r + 5} y={5}>
        {name}
      </text>
    )}
  </g>
)

/** cm across the picture: at least 22 by 16 */
const SIZE = { w: 22, h: 16 }
/** A straight wire seen from its end, with a compass to move around it. Lengths in cm, y up. */
export function WireView({ I, at, onMove, rings, P, label }: {
  I: number
  at: { x: number; y: number }
  onMove?: (p: { x: number; y: number }, live: boolean) => void
  /** the lines of the field are seen */
  rings?: boolean
  P?: { x: number; y: number }
  label: string
}) {
  return (
    <Stage height={(w) => Math.min(330, Math.max(240, (w / SIZE.w) * SIZE.h))} label={label} className="sim-magnet sim-current">
      {(w, h) => {
        const px = Math.min(w / SIZE.w, h / SIZE.h)
        const [X, Y] = [(x: number) => w / 2 + x * px, (y: number) => h / 2 - y * px]
        const f = wireField([{ x: 0, y: 0, I }], at.x, at.y)
        const way = (Math.atan2(-f.y, f.x) * 180) / Math.PI
        const turn = I > 0 ? -1 : 1
        return (
          <>
            {rings &&
              I !== 0 &&
              [2, 3.2, 5, 7.6].map((r) => (
                <g key={r} className="fieldline">
                  <circle cx={X(0)} cy={Y(0)} r={r * px} />
                  {[40, 220].map((a) => {
                    const b = (a * Math.PI) / 180
                    return <path key={a} className="tip" d="M-5-4.500L5 0L-5 4.500z" transform={`translate(${X(r * Math.cos(b))} ${Y(r * Math.sin(b))}) rotate(${-a + turn * 90})`} />
                  })}
                </g>
              ))}
            {P && (
              <g className="place">
                <circle cx={X(P.x)} cy={Y(P.y)} r={13} />
                <text className="sim-small strong" x={X(P.x)} y={Y(P.y) + 5} textAnchor="middle">
                  P
                </text>
              </g>
            )}
            <path className="measure" d={`M${X(0)} ${Y(0)}L${X(at.x)} ${Y(at.y)}`} />
            <WireEnd x={X(0)} y={Y(0)} I={I} r={15} />
            <Compass x={X(at.x)} y={Y(at.y)} r={19} a={way} loose={I === 0} />
            {onMove && <Grab x={X(at.x)} y={Y(at.y)} r={27} value={at} onMove={(p, from, v) => onMove({ x: v.x + (p.x - from.x) / px, y: v.y - (p.y - from.y) / px }, true)} onEnd={() => onMove(at, false)} />}
          </>
        )
      }}
    </Stage>
  )
}

/**
 * A coil from the side. `way`: 1, the current goes up in the front of the turns; the N end is then on the left.
 * `l`: 0…1 of the greatest length
 */
export function CoilView({ way, l, core, lines, told, label }: { way: number; l: number; core: boolean; lines: boolean; /** N and S stand at the ends */ told: boolean; label: string }) {
  const north = way > 0 ? -1 : 1
  const half = 0.55 + 1.05 * l
  const paths = useMemo(() => (lines ? magnetLines([{ x: 0, y: 0, a: north > 0 ? 0 : 180, l: half }], { x0: -3, x1: 3, y0: -2.2, y1: 2.2 }, 10) : []), [lines, north, half])
  return (
    <Stage height={270} label={label} className="sim-magnet sim-current">
      {(w, h) => {
        const px = Math.min(w / 6, h / 4.4)
        const [X, Y] = [(x: number) => w / 2 + x * px, (y: number) => h / 2 + y * px]
        const [x0, x1] = [X(-half), X(half)]
        const n = 11
        const ry = 0.52 * px
        const rx = 7
        const turns = Array.from({ length: n }, (_, i) => x0 + ((i + 0.5) / n) * (x1 - x0))
        return (
          <>
            {paths.map((p, i) => {
              const m = Math.min(p.length - 2, Math.round(Math.min(p.length * 0.5, 34)))
              const [a, b] = [p[m], p[m + 1]]
              return (
                <g key={i} className="fieldline">
                  <path d={p.map(([x, y], k) => `${k ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`).join('')} />
                  <path className="tip" d="M-5-4.500L5 0L-5 4.500z" transform={`translate(${X(a[0])} ${Y(a[1])}) rotate(${(Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI})`} />
                </g>
              )
            })}
            {/* the back of the turns, what is inside, then the front */}
            <rect className="inside" x={x0 - 4} y={Y(0) - ry} width={x1 - x0 + 8} height={2 * ry} rx={6} />
            {turns.map((x) => (
              <path key={x} className="winding back" d={`M${x} ${Y(0) - ry}A${rx} ${ry} 0 0 1 ${x + 8} ${Y(0) + ry}`} />
            ))}
            {core && <rect className="core" x={x0 - 16} y={Y(0) - ry * 0.56} width={x1 - x0 + 32} height={ry * 1.12} rx={4} />}
            {lines && !core && (
              <g className="fieldline">
                {[-0.5, 0, 0.5].map((k) => (
                  <g key={k}>
                    <path d={`M${x0} ${Y(0) + k * ry}H${x1}`} />
                    <path className="tip" d="M-5-4.500L5 0L-5 4.500z" transform={`translate(${X(0.3)} ${Y(0) + k * ry}) rotate(${north > 0 ? 0 : 180})`} />
                  </g>
                ))}
              </g>
            )}
            {turns.map((x, i) => (
              <g key={x}>
                <path className="winding" d={`M${x} ${Y(0) - ry}A${rx} ${ry} 0 0 0 ${x + 2} ${Y(0) + ry}`} />
                {i % 3 === 1 && <path className="flowtip" d={way > 0 ? 'M-6 5L0-6L6 5z' : 'M-6-5L0 6L6-5z'} transform={`translate(${x - rx + 1} ${Y(0)})`} />}
              </g>
            ))}
            <path className="lead" d={`M${x0 + 4} ${Y(0) + ry}V${h - 14}M${x1 - 4} ${Y(0) + ry}V${h - 14}`} />
            <text className="sim-small strong end-name" x={x0 - (core ? 30 : 16)} y={Y(0) + 6} textAnchor="middle">
              {told ? (north < 0 ? 'N' : 'S') : 'A'}
            </text>
            <text className="sim-small strong end-name" x={x1 + (core ? 30 : 18)} y={Y(0) + 6} textAnchor="middle">
              {told ? (north > 0 ? 'N' : 'S') : 'B'}
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** A wire between the poles of a magnet, seen from its end. `lift`: −1…1, how far it has been pushed */
export function GapView({ I, flipped, lift, force, label }: { I: number; /** S on the left */ flipped: boolean; lift: number; force: boolean; label: string }) {
  const up = I > 0 !== flipped
  return (
    <Stage height={250} label={label} className="sim-magnet sim-current">
      {(w, h) => {
        const cx = w / 2
        const gap = Math.min(92, w * 0.27)
        const [top, low] = [58, 162]
        const mid = (top + low) / 2
        const y = mid - lift * 74
        const block = (left: boolean) => {
          const north = left !== flipped
          const x = left ? cx - gap - 74 : cx + gap
          return (
            <g className="bar-magnet">
              <rect className={north ? 'north' : 'south'} x={x} y={top} width={74} height={low - top} />
              <rect className="rim" x={x} y={top} width={74} height={low - top} rx={2} />
              <text className={`pole${north ? '' : ' dark'}`} x={x + 37} y={mid + 6} textAnchor="middle">
                {north ? 'N' : 'S'}
              </text>
            </g>
          )
        }
        return (
          <>
            <path className="yoke" d={`M${cx - gap - 74} ${low}v44h${2 * gap + 148}v-44h-74v14h${-2 * gap}v-14z`} />
            {[-34, -12, 12, 34].map((d) => (
              <g key={d} className="fieldline">
                <path d={`M${cx - gap} ${mid + d}H${cx + gap}`} />
                <path className="tip" d="M-5-4.500L5 0L-5 4.500z" transform={`translate(${cx - gap * 0.6} ${mid + d}) rotate(${flipped ? 180 : 0})`} />
              </g>
            ))}
            {block(true)}
            {block(false)}
            <WireEnd x={cx} y={y} I={I} r={14} />
            {force && I !== 0 && <Arrow x={cx} y={y} dx={0} dy={up ? -58 : 58} kind="pull" label="F" at="side" />}
          </>
        )
      }}
    </Stage>
  )
}

/** A magnet on a scale and a wire that is held between its poles. */
export function MagnetScale({ mN, I, l, label }: { mN: number; I: number; /** cm of the wire in the field */ l: number; label: string }) {
  return (
    <Stage height={250} label={label} className="sim-chargescale sim-magnet sim-current">
      {(w, h) => {
        const cx = w / 2
        const y = h - 62
        return (
          <>
            <path className="table" d={`M0 ${h - 14}H${w}V${h}H0z`} />
            <g transform={`translate(${cx} ${h - 14})`} aria-hidden>
              <path className="case" d="M-88 0l8-34H80L88 0z" />
              <rect className="pan" x={-72} y={-42} width={144} height={8} rx={3} />
              <rect className="screen" x={-46} y={-26} width={92} height={20} rx={3} />
              <text className="digits" x={40} y={-11} textAnchor="end">
                {fi(mN, 1)} mN
              </text>
            </g>
            {/* the back pole, the wire, the front pole */}
            <path className="yoke" d={`M${cx - 62} ${y + 6}h124v-22h-124z`} />
            <g className="bar-magnet">
              <rect className="south" x={cx - 46} y={y - 94} width={104} height={78} rx={2} />
              <rect className="rim" x={cx - 46} y={y - 94} width={104} height={78} rx={2} />
            </g>
            <path className="stick" d={`M${w * 0.05} ${h - 14}V${y - 62}M${w * 0.95} ${h - 14}V${y - 62}`} />
            <path className="copper-line" d={`M${w * 0.05} ${y - 62}H${w * 0.95}`} />
            {I > 0 && <Arrow x={w * 0.07} y={y - 76} dx={18 + 5 * I} dy={0} kind="mu" label="I" bar={false} thin at="side" />}
            <g className="bar-magnet see">
              <rect className="north" x={cx - 58} y={y - 82} width={104} height={82} rx={2} />
              <rect className="rim" x={cx - 58} y={y - 82} width={104} height={82} rx={2} />
              <text className="pole" x={cx - 6} y={y - 18} textAnchor="middle">
                N
              </text>
            </g>
            <path className="measure" d={`M${cx - 58} ${y - 104}h104m0-5v10m-104-10v10`} />
            <text className="sim-small strong" x={cx - 6} y={y - 112} textAnchor="middle">
              l = {fi(l, 1)} cm
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** Two long wires side by side, and the field that the left one makes. `I1`, `I2`: + upwards; `pull`: −1…1, how they bend */
export function TwoWires({ I1, I2, r, pull, field, label }: { I1: number; I2: number; /** cm */ r: number; pull: number; field: boolean; label: string }) {
  return (
    <Stage height={270} label={label} className="sim-magnet sim-current sim-vacuum">
      {(w, h) => {
        const d = Math.min(w * 0.5, 60 + r * 14)
        const [x1, x2] = [w / 2 - d / 2, w / 2 + d / 2]
        const bend = pull * Math.min(30, d * 0.26)
        const wire = (x: number, side: 1 | -1) => `M${x} 8Q${x + side * bend * 2} ${h / 2} ${x} ${h - 34}`
        const arrow = (x: number, side: 1 | -1, I: number) => <path className="flowtip" d={I > 0 ? 'M-8 7L0-8L8 7z' : 'M-8-7L0 8L8-7z'} transform={`translate(${x + side * bend * 0.75} ${h * 0.24})`} />
        // one over the other, so that they do not meet
        const F = (x: number, side: 1 | -1) => pull !== 0 && <Arrow x={x + side * bend * 0.97} y={h / 2 - side * 20 - 12} dx={side * Math.sign(pull) * 42} dy={0} kind="pull" label="F" at={side * pull > 0 === side > 0 ? 'side' : 'other'} />
        return (
          <>
            {field && I1 !== 0 && (
              <>
                <Marks x0={x1 + 18} y0={10} x1={w - 8} y1={h - 40} into={I1 > 0} step={38} />
                <Marks x0={8} y0={10} x1={x1 - 18} y1={h - 40} into={I1 < 0} step={38} />
              </>
            )}
            <path className="copper-line thick" d={wire(x1, 1)} />
            <path className="copper-line thick" d={wire(x2, -1)} />
            {I1 !== 0 && arrow(x1, 1, I1)}
            {I2 !== 0 && arrow(x2, -1, I2)}
            {F(x1, 1)}
            {F(x2, -1)}
            <text className="sim-small strong" x={x1} y={h - 14} textAnchor="middle">
              {fi(Math.abs(I1))} A
            </text>
            <text className="sim-small strong" x={x2} y={h - 14} textAnchor="middle">
              {fi(Math.abs(I2))} A
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** The coil of a motor between two poles, seen along its axis. `a`: radians, the side that starts on the right */
export function MotorView({ a, flips, turned, label }: { a: number; /** a commutator turns the current round */ flips?: boolean; /** something turns it from outside: −1…1, the current that comes from it; no forces are drawn */ turned?: number; label: string }) {
  return (
    <Stage height={260} label={label} className="sim-magnet sim-current">
      {(w, h) => {
        const [cx, cy] = [w / 2, h / 2]
        const R = Math.min(66, w * 0.19)
        const gap = R + 26
        const wide = Math.min(74, w / 2 - gap - 8)
        const c = Math.cos(a)
        // out of the page on the side that starts on the right
        const I = turned !== undefined ? (Math.abs(turned) < 0.04 ? 0 : turned) : flips && c < 0 ? -1 : 1
        const p = { x: cx + R * Math.cos(a), y: cy - R * Math.sin(a) }
        const q = { x: cx - R * Math.cos(a), y: cy + R * Math.sin(a) }
        return (
          <>
            {[-54, -27, 0, 27, 54].map((d) => (
              <g key={d} className="fieldline">
                <path d={`M${cx - gap} ${cy + d}H${cx + gap}`} />
                <path className="tip" d="M-5-4.500L5 0L-5 4.500z" transform={`translate(${cx - gap + 16} ${cy + d})`} />
              </g>
            ))}
            <g className="bar-magnet">
              <path className="north" d={`M${cx - gap - wide} ${cy - 76}h${wide}Q${cx - gap - 14} ${cy} ${cx - gap} ${cy + 76}h${-wide}z`} />
              <path className="rim" d={`M${cx - gap - wide} ${cy - 76}h${wide}Q${cx - gap - 14} ${cy} ${cx - gap} ${cy + 76}h${-wide}z`} />
              <path className="south" d={`M${cx + gap + wide} ${cy - 76}h${-wide}Q${cx + gap + 14} ${cy} ${cx + gap} ${cy + 76}h${wide}z`} />
              <path className="rim" d={`M${cx + gap + wide} ${cy - 76}h${-wide}Q${cx + gap + 14} ${cy} ${cx + gap} ${cy + 76}h${wide}z`} />
              <text className="pole" x={cx - gap - wide / 2 - 4} y={cy + 6} textAnchor="middle">
                N
              </text>
              <text className="pole dark" x={cx + gap + wide / 2 + 4} y={cy + 6} textAnchor="middle">
                S
              </text>
            </g>
            <path className="coil-side" d={`M${p.x} ${p.y}L${q.x} ${q.y}`} />
            <circle className="axle" cx={cx} cy={cy} r={7} />
            {turned === undefined && (
              <>
                <Arrow x={p.x} y={p.y} dx={0} dy={-52 * I} kind="pull" />
                <Arrow x={q.x} y={q.y} dx={0} dy={52 * I} kind="pull" />
              </>
            )}
            <WireEnd x={p.x} y={p.y} I={I} r={12} />
            <WireEnd x={q.x} y={q.y} I={-I} r={12} />
          </>
        )
      }}
    </Stage>
  )
}

/** Many small needles around wires that are seen from their ends. Lengths in cm, y up. */
export function NeedleField({ list, label }: { list: Wire[]; label: string }) {
  return (
    <Stage height={(w) => Math.min(340, Math.max(250, w * 0.72))} label={label} className="sim-magnet sim-current">
      {(w, h) => {
        const px = Math.min(w / 20, h / 14)
        const [X, Y] = [(x: number) => w / 2 + x * px, (y: number) => h / 2 - y * px]
        const step = 31
        const [nx, ny] = [Math.floor(w / step), Math.floor(h / step)]
        const at = []
        for (let i = 0; i < nx; i++) for (let k = 0; k < ny; k++) at.push({ x: ((i + 0.5) / nx) * w, y: ((k + 0.5) / ny) * h })
        const metres = list.map((c) => ({ ...c, x: c.x / 100, y: c.y / 100 }))
        return (
          <>
            {at.map((p) => {
              const [x, y] = [(p.x - w / 2) / px, (h / 2 - p.y) / px]
              if (list.some((c) => Math.hypot(c.x - x, c.y - y) * px < 25)) return null
              const f = wireField(metres, x / 100, y / 100)
              const n = Math.hypot(f.x, f.y) * 1e6
              return (
                <g key={`${p.x} ${p.y}`} className="small-needle" transform={`translate(${p.x} ${p.y}) rotate(${(Math.atan2(-f.y, f.x) * 180) / Math.PI})`} style={{ opacity: n < 1 ? 0.1 : Math.min(1, 0.22 + n / 190) }}>
                  <path className="red" d="M0-4L12 0L0 4z" />
                  <path className="grey" d="M0-4L-12 0L0 4z" />
                </g>
              )
            })}
            {list.map((c, i) => (
              <WireEnd key={i} x={X(c.x)} y={Y(c.y)} I={c.I} r={14} />
            ))}
          </>
        )
      }}
    </Stage>
  )
}
