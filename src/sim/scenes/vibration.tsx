import { fi } from '../format'
import { Arrow, curve, Grab, Plot, Stage } from '../player/Svg'
import { Someone } from './lever'

/** A spring drawn from one place to another. */
export function Coil({ x0, y0, x1, y1, n = 9, wide = 9, end = 9 }: { x0: number; y0: number; x1: number; y1: number; n?: number; wide?: number; end?: number }) {
  const L = Math.hypot(x1 - x0, y1 - y0) || 1
  const [ux, uy] = [(x1 - x0) / L, (y1 - y0) / L]
  const at = (s: number, d: number) => `${(x0 + ux * s - uy * d).toFixed(1)} ${(y0 + uy * s + ux * d).toFixed(1)}`
  const inner = Math.max(2, L - 2 * end)
  return <path className="sim-coil" d={`M${at(0, 0)}L${at(end, 0)}${Array.from({ length: 2 * n }, (_, i) => `L${at(end + ((i + 0.5) / (2 * n)) * inner, i % 2 ? wide : -wide)}`).join('')}L${at(L - end, 0)}L${at(L, 0)}`} />
}

/**
 * A weight on a spring, or a pendulum, and the graph it draws, on the same scale. Centimetres and seconds.
 * `whole`: the curve is there from the start. Two markers can be dragged along it.
 */
export function SpringGraph({ x, now, end, most, m, whole, marks, onMark, pendulum, height = 270, label }: {
  x: (t: number) => number
  now: number
  end: number
  /** cm, up and down */
  most: number
  /** kg, makes it bigger */
  m: number
  whole?: boolean
  marks?: [number, number]
  onMark?: (i: 0 | 1, t: number, live: boolean) => void
  /** drawn as a pendulum of so many metres */
  pendulum?: number
  height?: number
  label: string
}) {
  return (
    <Stage height={height} label={label} className="sim-swinger">
      {(w, h) => {
        const pad = { left: w < 420 ? 128 : 190, top: 32, bottom: 38 }
        const cx = w < 420 ? 44 : 74
        const Yy = (v: number) => h - pad.bottom - ((v + most) / (2 * most)) * (h - pad.bottom - pad.top)
        const y = Yy(x(now))
        const r = 13 + Math.min(12, m * 12)
        const top = 8
        const long = Math.min(h - 70, 60 + (pendulum ?? 0) * 90)
        const a = (x(now) / most) * 0.42
        return (
          <>
            <path className="ceiling" d={`M${cx - 34} ${top}h68`} />
            {pendulum ? (
              <>
                <path className="line zero" d={`M${cx} ${top}v${long + 24}`} />
                <path className="string" d={`M${cx} ${top}L${cx + long * Math.sin(a)} ${top + long * Math.cos(a)}`} />
                <circle className="ball" cx={cx + long * Math.sin(a)} cy={top + long * Math.cos(a)} r={Math.min(15, 8 + m * 6)} />
              </>
            ) : (
              <>
                <path className="line zero" d={`M${cx - 34} ${Yy(0)}h${pad.left - cx + 8}`} />
                <Coil x0={cx} y0={top} x1={cx} y1={y - r} />
                <rect className="weight" x={cx - r} y={y - r} width={2 * r} height={2 * r} rx={4} />
              </>
            )}
            <Plot w={w} h={h} x={{ max: end, sym: 't', unit: 's' }} y={{ min: -most, max: most, sym: 'x', unit: 'cm' }} pad={pad}>
              {(X, Y, box) => {
                return (
                  <>
                    <path className="line zero" d={`M${X(0)} ${Y(0)}H${box.right}`} />
                    {(whole || now > 0) && <path className="line fit" d={curve(x, 0, whole ? end : now, X, Y, 240)} />}
                    {(whole || now > 0) && (!marks || now > 0) && <circle className={`dot ${marks ? '' : 'read'}`} cx={X(now)} cy={y} r={marks ? 4 : 5.5} />}
                    {marks?.map((t, i) => (
                      <g key={i} className={`mark m${i}`}>
                        <path className="line gap" d={`M${X(t)} ${box.top}V${box.bottom}`} />
                        <circle className="dot read" cx={X(t)} cy={Y(x(t))} r={7} />
                      </g>
                    ))}
                  </>
                )
              }}
            </Plot>
            {marks?.map((t, i) => {
              const px = (w - 16 - pad.left) / end
              const X = pad.left + t * px
              return (
                <g key={i}>
                  <text className="sim-small strong of-mark" x={X} y={pad.top - 6} textAnchor="middle">
                    {i + 1}
                  </text>
                  {onMark && <Grab x={X - 22} y={pad.top - 24} w={44} h={h - pad.bottom - pad.top + 24} way="ew" value={t} onMove={(p, from, t0) => onMark(i as 0 | 1, Math.max(0, Math.min(end, t0 + (p.x - from.x) / px)), true)} onEnd={() => onMark(i as 0 | 1, marks[i], false)} />}
                </g>
              )
            })}
          </>
        )
      }}
    </Stage>
  )
}

/** A cart between a wall and nothing, on a spring. Metres from the place where the spring pulls and pushes nothing. */
export function SpringCart({ x, most, F, v, scale, onDrag, height = 164, names = true, label }: {
  x: number
  most: number
  /** N, to the right */
  F?: number
  /** m/s, to the right */
  v?: number
  /** px for one newton and for one metre per second */
  scale: [number, number]
  onDrag?: (x: number, live: boolean) => void
  height?: number
  names?: boolean
  label: string
}) {
  return (
    <Stage height={height} label={label} className="sim-springcart">
      {(w, h) => {
        const mid = w / 2 + 34
        const px = Math.min(2600, (w / 2 - 78) / most)
        const floor = h - 40
        const cx = mid + x * px
        return (
          <>
            <path className="floor" d={`M0 ${floor}H${w}V${h}H0z`} />
            <path className="wall" d={`M0 ${floor - 74}h12v74H0z`} />
            <path className="line zero" d={`M${mid} ${floor - 66}V${floor + 9}`} />
            {[-1, -0.5, 0, 0.5, 1].map((k) => (
              <g key={k}>
                <path className="line tick" d={`M${mid + k * most * px} ${floor + 3}v7`} />
                <text className="sim-small" x={mid + k * most * px} y={floor + 25} textAnchor="middle">
                  {fi(k * most * 100, Number.isInteger(k * most * 100) ? 0 : 1)}
                </text>
              </g>
            ))}
            <text className="sim-small" x={w - 6} y={floor + 25} textAnchor="end">
              cm
            </text>
            <Coil x0={12} y0={floor - 24} x1={cx - 30} y1={floor - 24} n={11} wide={10} />
            <g transform={`translate(${cx} ${floor})`}>
              <rect className="crate" x={-30} y={-38} width={60} height={28} rx={5} />
              <circle className="tyre" cx={-16} cy={-7} r={7} />
              <circle className="tyre" cx={16} cy={-7} r={7} />
            </g>
            {F !== undefined && Math.abs(F * scale[0]) > 3 && <Arrow x={cx} y={floor - 48} dx={F * scale[0]} dy={0} kind="mu" label={names ? 'F' : undefined} />}
            {v !== undefined && Math.abs(v * scale[1]) > 3 && <Arrow x={cx} y={floor - 68} dx={v * scale[1]} dy={0} kind="v" label={names ? 'v' : undefined} />}
            {onDrag && <Grab x={cx - 36} y={floor - 56} w={72} h={60} way="ew" value={x} onMove={(p, from, x0) => onDrag(Math.max(-most, Math.min(most, x0 + (p.x - from.x) / px)), true)} onEnd={() => onDrag(x, false)} />}
          </>
        )
      }}
    </Stage>
  )
}

/** Two weights on springs side by side, let go together. */
export function SpringPair({ list, most, height = 250, label }: { list: { name: string; x: number; m: number; k: number; A: number }[]; /** cm */ most: number; height?: number; label: string }) {
  return (
    <Stage height={height} label={label} className="sim-swinger">
      {(w, h) => {
        const y0 = h * 0.56
        const px = (h * 0.5 - 34) / most
        return (
          <>
            {list.map(({ name, x, m, k, A }, i) => {
              const cx = w * (i ? 0.72 : 0.28)
              const r = 14 + Math.min(15, m * 14)
              const y = y0 - x * px
              return (
                <g key={name} className={i ? 'second' : 'first'}>
                  <path className="ceiling" d={`M${cx - 40} 10h80`} />
                  <path className="line zero" d={`M${cx - 58} ${y0}h116`} />
                  <path className="line end" d={`M${cx - 48} ${y0 - A * px}h96M${cx - 48} ${y0 + A * px}h96`} />
                  <Coil x0={cx} y0={10} x1={cx} y1={y - r} n={k > 40 ? 6 : k > 20 ? 9 : 12} />
                  <rect className="weight" x={cx - r} y={y - r} width={2 * r} height={2 * r} rx={4} />
                  <text className="sim-small strong" x={cx} y={h - 10} textAnchor="middle">
                    {name}
                  </text>
                </g>
              )
            })}
          </>
        )
      }}
    </Stage>
  )
}

/** A child on a swing, and someone who pushes. `deg`: from hanging straight down, to the right. */
export function PlaySwing({ deg, l, push, best, height = 280, label }: { deg: number; /** m */ l: number; /** −1…1: how hard the push is now */ push: number; /** degrees it has reached */ best?: number; height?: number; label: string }) {
  return (
    <Stage height={height} label={label} className="sim-swing-set">
      {(w, h) => {
        const [cx, top] = [w / 2 + 14, 20]
        const floor = h - 26
        const long = Math.min(floor - top - 34, 60 * l + 20)
        const a = (deg * Math.PI) / 180
        const [x, y] = [cx + long * Math.sin(a), top + long * Math.cos(a)]
        const arc = (d: number) => {
          const b = (d * Math.PI) / 180
          return `${(cx + long * Math.sin(b)).toFixed(1)} ${(top + long * Math.cos(b)).toFixed(1)}`
        }
        return (
          <>
            <path className="floor" d={`M0 ${floor}H${w}V${h}H0z`} />
            <path className="beam" d={`M${cx - 70} ${floor}L${cx - 46} ${top - 6}M${cx + 70} ${floor}L${cx + 46} ${top - 6}M${cx - 52} ${top - 4}h104`} />
            {best !== undefined && best > 1 && <path className="reach" d={`M${arc(-best)}A${long} ${long} 0 0 0 ${arc(best)}`} />}
            <path className="line zero" d={`M${cx} ${top}V${top + long + 16}`} />
            <path className="string" d={`M${cx} ${top}L${x} ${y}`} />
            <g transform={`translate(${x} ${y}) rotate(${-deg})`}>
              <path className="seat" d="M-15 2h30" />
              <Someone k={0.72} sit child />
            </g>
            <g transform={`translate(${Math.max(26, cx - 128) + push * 7} ${floor})`}>
              <Someone k={0.92} />
              <path className="pushing" d={`M8-46L${22 + push * 9}-44`} />
            </g>
          </>
        )
      }}
    </Stage>
  )
}
