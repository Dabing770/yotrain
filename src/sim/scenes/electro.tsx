import { useMemo } from 'react'
import { fi } from '../format'
import { fieldAt, linesOf, type Charge } from '../physics/electro'
import { Arrow, Grab, Stage } from '../player/Svg'

/** A charge: a ball with its sign; no sign when it is not told. */
export const Ball = ({ x, y, q, r = 15, name }: { x: number; y: number; q?: number; r?: number; name?: string }) => (
  <g className={`sim-charge${q === undefined ? '' : q > 0 ? ' plus' : q < 0 ? ' minus' : ''}`} transform={`translate(${x} ${y})`}>
    <circle r={r} />
    {q !== undefined && q !== 0 && <path className="sign" d={`M${-r * 0.5} 0h${r}${q > 0 ? `M0 ${-r * 0.5}v${r}` : ''}`} />}
    {name && (
      <text className="sim-small strong" x={0} y={q === undefined ? 5 : r + 17} textAnchor="middle">
        {name}
      </text>
    )}
  </g>
)

const Plus = ({ x, y }: { x: number; y: number }) => (
  <g className="sim-sign plus" transform={`translate(${x} ${y})`}>
    <circle r={5.8} />
    <path d="M-3.200 0h6.400M0-3.200v6.400" />
  </g>
)
const Minus = ({ x, y }: { x: number; y: number }) => (
  <g className="sim-sign minus" transform={`translate(${x} ${y})`}>
    <circle r={5.8} />
    <path d="M-3.200 0h6.400" />
  </g>
)
/** Places for the signs on a balloon, and which of them the plus signs take */
const SPOTS: [number, number][] = [[-8, -25], [7, -25], [-20, -11], [-6.5, -11], [7, -11], [20, -11], [-22, 4], [-7.5, 4], [7.5, 4], [22, 4], [-15, 18], [0, 18], [15, 18]]
const PLUS = [3, 5, 7]

/** A balloon hangs from a thread and leans by `lean` degrees. */
function Balloon({ x, y, l, lean, n }: { x: number; y: number; l: number; lean: number; /** extra electrons */ n: number }) {
  const a = (lean * Math.PI) / 180
  const [bx, by] = [x + l * Math.sin(a), y + l * Math.cos(a)]
  return (
    <g>
      <path className="thread" d={`M${x} ${y}L${bx} ${by}`} />
      <g transform={`translate(${bx} ${by + 34}) rotate(${-lean * 0.6})`}>
        <ellipse className="balloon" rx={33} ry={39} />
        <path className="knot" d="M-4-40h8l-2 6h-4z" />
        {PLUS.map((k) => (
          <Plus key={k} x={SPOTS[k][0]} y={SPOTS[k][1]} />
        ))}
        {SPOTS.filter((_, k) => !PLUS.includes(k))
          .slice(0, PLUS.length + n)
          .map(([px, py], i) => (
            <Minus key={i} x={px} y={py} />
          ))}
      </g>
    </g>
  )
}

/** Rubbing a balloon on hair, and what it does to other things. `n`: electrons that went over, 0…6. */
export function BalloonView({ n, pair, show, label }: { n: number; pair: 'hair' | 'balloon' | 'wall'; /** the forces are seen */ show: boolean; label: string }) {
  return (
    <Stage height={270} label={label} className="sim-balloons">
      {(w, h) => {
        const cx = w / 2
        const pull = show && n > 0
        const strands = [-34, -24, -14, -4, 6, 16, 26, 34]
        return (
          <>
            {pair === 'hair' && (
              <>
                <path className="floor" d={`M0 ${h - 1}H${w}`} />
                <g transform={`translate(${cx - 62} ${h - 74})`} aria-hidden>
                  <path className="shirt" d="M-46 74c0-26 18-36 46-36s46 10 46 36z" />
                  <circle className="skin" r={38} />
                  <circle className="eye" cx={-12} cy={5} r={3.2} />
                  <circle className="eye" cx={14} cy={5} r={3.2} />
                  <path className="mouth" d="M-10 19q11 9 22 0" />
                  {strands.map((x, i) => {
                    const top = -Math.sqrt(38 * 38 - x * x)
                    // towards the balloon when it is charged
                    const up = pull ? 34 + 2.5 * n - Math.abs(x - 14) * 0.35 : 9
                    const over = pull ? x + 16 + (14 - x) * 0.25 : x * 1.22
                    return <path key={i} className="hair" d={`M${x} ${top + 3}Q${(x + over) / 2 - 3} ${top - up * 0.6} ${over} ${top - up}`} />
                  })}
                  {Array.from({ length: 6 }, (_, i) => (
                    <Plus key={i} x={-31 + i * 12.4} y={-13} />
                  ))}
                  {Array.from({ length: 6 - n }, (_, i) => (
                    <Minus key={i} x={-31 + i * 12.4} y={-26} />
                  ))}
                </g>
                <Balloon x={cx + 34} y={0} l={26 + (show ? 14 : 0)} lean={pull ? -10 : 0} n={n} />
              </>
            )}
            {pair === 'balloon' &&
              [-1, 1].map((q) => (
                <g key={q}>
                  <Balloon x={cx + q * 38} y={0} l={96} lean={pull ? q * 24 : 0} n={n} />
                </g>
              ))}
            {pair === 'wall' && (
              <>
                <rect className="wall" x={cx + 74} y={0} width={w} height={h} />
                {Array.from({ length: 8 }, (_, i) => {
                  const [x, y] = [cx + 98 + (i % 2) * 42, 66 + Math.floor(i / 2) * 44]
                  const gap = pull ? 11 : 0
                  return (
                    <g key={i}>
                      <ellipse className="grain" cx={x} cy={y} rx={13 + gap * 0.7} ry={11} />
                      {gap ? (
                        <>
                          <Plus x={x - gap} y={y} />
                          <Minus x={x + gap} y={y} />
                        </>
                      ) : (
                        <>
                          <Plus x={x - 6} y={y - 1} />
                          <Minus x={x + 6} y={y + 1} />
                        </>
                      )}
                    </g>
                  )
                })}
                <Balloon x={cx - 26} y={0} l={96} lean={pull ? 34 : 0} n={n} />
              </>
            )}
          </>
        )
      }}
    </Stage>
  )
}

/** Two charged balls over a kitchen scale that was set to zero before the upper ball came. */
export function ScaleBalls({ r, far, reading, label }: { /** m, between the middles */ r: number; far: number; /** mN; left out: not measured */ reading?: number; label: string }) {
  return (
    <Stage height={330} label={label} className="sim-chargescale">
      {(w, h) => {
        const cx = w / 2 - 16
        const low = h - 96
        const px = (low - 34) / far
        const y = low - r * px
        const x = cx + 104
        return (
          <>
            <path className="table" d={`M0 ${h - 14}H${w}V${h}H0z`} />
            <g transform={`translate(${cx} ${h - 14})`} aria-hidden>
              <path className="case" d="M-74 0l8-34H66L74 0z" />
              <rect className="pan" x={-58} y={-42} width={116} height={8} rx={3} />
              <rect className="screen" x={-40} y={-26} width={80} height={20} rx={3} />
              <text className="digits" x={34} y={-11} textAnchor="end">
                {reading === undefined ? '?' : fi(reading, 2)} mN
              </text>
              <path className="rod" d={`M0-42V${low - h + 14 + 12}`} />
            </g>
            <path className="rod" d={`M${cx - 96} ${h - 14}V${y}H${cx - 12}`} />
            <path className="foot" d={`M${cx - 116} ${h - 14}h40`} />
            <Ball x={cx} y={low} q={1} />
            <Ball x={cx} y={y} q={1} />
            <path className="measure" d={`M${x} ${low}V${y}M${x - 6} ${low}h12M${x - 6} ${y}h12M${cx + 22} ${y}H${x - 12}M${cx + 22} ${low}H${x - 12}`} />
            <text className="sim-small strong" x={x + 10} y={(low + y) / 2 + 5}>
              {fi(r * 100, 1)} cm
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** Two charges and a small one that can be moved. Lengths in units of the picture: 6 wide, 4.4 high, (0, 0) in the middle. */
export const FIELD = { w: 6, h: 4.4 }
export function FieldMap({ list, names, hidden, test, onTest, lines, height = 320, marks, label }: {
  list: Charge[]
  names?: string[]
  /** the signs are not told */
  hidden?: boolean
  test?: { x: number; y: number; q: number }
  onTest?: (at: { x: number; y: number }, live: boolean) => void
  lines?: boolean
  height?: number | ((w: number) => number)
  /** where the force has been looked at */
  marks?: { x: number; y: number }[]
  label: string
}) {
  const key = list.map((c) => `${c.x},${c.y},${c.q}`).join()
  const paths = useMemo(() => (lines ? linesOf(list, { x0: -FIELD.w / 2, x1: FIELD.w / 2, y0: -FIELD.h / 2, y1: FIELD.h / 2 }) : []), [key, lines])
  return (
    <Stage height={height} label={label} className="sim-fieldmap">
      {(w, h) => {
        const px = Math.min(w / FIELD.w, h / FIELD.h)
        const [X, Y] = [(x: number) => w / 2 + x * px, (y: number) => h / 2 + y * px]
        const arrow = (p: { x: number; y: number }, q: number) => {
          const f = fieldAt(list, p.x, p.y)
          const n = Math.hypot(f.x, f.y)
          // strong and weak in one picture: the length grows slowly
          const L = n < 1e-6 ? 0 : 20 + 34 * Math.log10(1 + 6 * n)
          return n < 1e-6 ? { dx: 0, dy: 0 } : { dx: ((q * f.x) / n) * L, dy: ((q * f.y) / n) * L }
        }
        const t = test && { ...test, ...arrow(test, test.q) }
        return (
          <>
            {paths.map((p, i) => {
              const m = Math.min(p.length - 2, Math.round(Math.min(p.length * 0.5, 34)))
              const [a, b] = [p[m], p[m + 1]]
              const turn = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI
              return (
                <g key={i} className="fieldline">
                  <path d={p.map(([x, y], k) => `${k ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`).join('')} />
                  <path className="tip" d="M-5-4.500L5 0L-5 4.500z" transform={`translate(${X(a[0])} ${Y(a[1])}) rotate(${turn})`} />
                </g>
              )
            })}
            {marks?.map((m, i) => {
              const a = arrow(m, 1)
              return <Arrow key={i} x={X(m.x)} y={Y(m.y)} dx={a.dx * 0.62} dy={a.dy * 0.62} kind="pull" thin />
            })}
            {list.map((c, i) => (
              <Ball key={i} x={X(c.x)} y={Y(c.y)} q={hidden ? undefined : c.q} name={names?.[i]} r={hidden ? 17 : 15} />
            ))}
            {t && (
              <>
                {(t.dx || t.dy) && <Arrow x={X(t.x)} y={Y(t.y)} dx={t.dx} dy={t.dy} kind="pull" />}
                <Ball x={X(t.x)} y={Y(t.y)} q={t.q} r={9} />
                {onTest && <Grab x={X(t.x)} y={Y(t.y)} r={26} value={{ x: t.x, y: t.y }} onMove={(p, from, v) => onTest({ x: Math.max(-2.8, Math.min(2.8, v.x + (p.x - from.x) / px)), y: Math.max(-2, Math.min(2, v.y + (p.y - from.y) / px)) }, true)} onEnd={() => onTest({ x: t.x, y: t.y }, false)} />}
              </>
            )}
          </>
        )
      }}
    </Stage>
  )
}

/** Two upright plates, minus on the left, and an electron between them. `x`: 0…1 of the way. */
export function PlatesView({ d, U, x, v, force = true, height = 250, label }: { /** cm */ d: number; U: number; x: number; /** 0…1 of the end speed */ v?: number; force?: boolean; height?: number; label: string }) {
  return (
    <Stage height={height} label={label} className="sim-condenser">
      {(w, h) => {
        // the widest gap, 6 cm, fills the picture
        const px = (w - 84) / 6
        const [x0, x1] = [w / 2 - (d * px) / 2, w / 2 + (d * px) / 2]
        const [top, low] = [30, h - 46]
        const at = x0 + 12 + (x1 - x0 - 24) * x
        const y = (top + low) / 2
        const rows = 5
        return (
          <>
            {Array.from({ length: rows }, (_, i) => {
              const yy = top + ((i + 0.5) / rows) * (low - top)
              return (
                <g key={i} className="fieldline">
                  <path d={`M${x1} ${yy}H${x0}`} />
                  <path className="tip" d="M5-4.500L-5 0L5 4.500z" transform={`translate(${(x0 + x1) / 2 + (i % 2 ? 30 : -30)} ${yy})`} />
                </g>
              )
            })}
            <rect className="plate minus" x={x0 - 12} y={top} width={12} height={low - top} rx={2} />
            <rect className="plate plus" x={x1} y={top} width={12} height={low - top} rx={2} />
            {Array.from({ length: 5 }, (_, i) => {
              const yy = top + ((i + 0.5) / 5) * (low - top)
              return <path key={i} className="mark" d={`M${x0 - 9} ${yy}h6M${x1 + 3} ${yy}h6M${x1 + 6} ${yy - 3}v6`} />
            })}
            {force && <Arrow x={at} y={y} dx={Math.min(70, 16 + (U / d) * 0.45)} dy={0} kind="pull" label="F" at="side" />}
            {!!v && v > 0.02 && <Arrow x={at} y={y + 30} dx={12 + 52 * v} dy={0} kind="v" label="v" thin />}
            <Ball x={at} y={y} q={-1} r={9} />
            <path className="measure" d={`M${x0} ${low + 16}H${x1}M${x0} ${low + 10}v12M${x1} ${low + 10}v12`} />
            <text className="sim-small strong" x={(x0 + x1) / 2} y={low + 36} textAnchor="middle">
              d = {fi(d, 1)} cm
            </text>
            <text className="sim-small strong" x={w / 2} y={18} textAnchor="middle">
              U = {fi(U)} V
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** A drop of oil between level plates. `y`: mm above the middle. */
export function DropView({ U, plusUp, y, half, up, weight, label }: { U: number; /** left out: not chosen yet */ plusUp?: boolean; y: number; half: number; /** forces, 1 = the weight */ up: number; weight: number; label: string }) {
  return (
    <Stage height={280} label={label} className="sim-oildrop">
      {(w, h) => {
        const [x0, x1] = [Math.max(24, w / 2 - 210), Math.min(w - 24, w / 2 + 210)]
        const [top, low] = [44, h - 44]
        const mid = (top + low) / 2
        const px = (low - top - 26) / (2 * half)
        const [cx, cy] = [w / 2, mid - y * px]
        const sign = (plus: boolean, yy: number) =>
          Array.from({ length: 9 }, (_, i) => {
            const x = x0 + ((i + 0.5) / 9) * (x1 - x0)
            return `M${x - 4} ${yy}h8${plus ? `M${x} ${yy - 4}v8` : ''}`
          }).join('')
        const L = 46
        const on = plusUp !== undefined && U > 0
        return (
          <>
            {on &&
              Array.from({ length: 7 }, (_, i) => {
                const x = x0 + ((i + 0.5) / 7) * (x1 - x0)
                return (
                  <g key={i} className="fieldline">
                    <path d={`M${x} ${top}V${low}`} />
                    <path className="tip" d={plusUp ? 'M-4.500-5L0 5L4.500-5z' : 'M-4.500 5L0-5L4.500 5z'} transform={`translate(${x} ${mid + (i % 2 ? 34 : -34)})`} />
                  </g>
                )
              })}
            <path className="scale-line" d={`M${x0 + 8} ${mid}H${x1 - 8}`} />
            <rect className={`plate ${!on ? '' : plusUp ? 'plus' : 'minus'}`} x={x0} y={top - 16} width={x1 - x0} height={16} rx={2} />
            <rect className={`plate ${!on ? '' : plusUp ? 'minus' : 'plus'}`} x={x0} y={low} width={x1 - x0} height={16} rx={2} />
            {on && <path className="mark" d={sign(!!plusUp, top - 8) + sign(!plusUp, low + 8)} />}
            {on && up !== 0 && <Arrow x={cx - 7} y={cy - (up > 0 ? 9 : -9)} dx={0} dy={-Math.sign(up) * Math.min(92, L * Math.abs(up))} kind="pull" label="F" />}
            <Arrow x={cx + 7} y={cy + 9} dx={0} dy={L * weight} kind="G" label="G" />
            <circle className="oil" cx={cx} cy={cy} r={10} />
            <Minus x={cx} y={cy} />
          </>
        )
      }}
    </Stage>
  )
}

