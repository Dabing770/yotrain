import { useId, useMemo } from 'react'
import { fi } from '../format'
import { lightColour } from '../physics/radiation'
import { film } from '../physics/slits'
import { Arrow, Stage } from '../player/Svg'

/** What light draws on a wall. `f`: 0…1 at x (in `unit`s) from the middle; `half`: how far the picture goes */
export function WallView({ f, nm, half, unit, step, digits = 0, height = 118, marks, label }: {
  f: (x: number) => number
  nm: number
  half: number
  unit: string
  /** between two numbers of the ruler */
  step: number
  digits?: number
  height?: number
  /** places that have been pointed at */
  marks?: number[]
  label: string
}) {
  const id = useId()
  return (
    <Stage height={height} label={label} className="sim-night sim-wall">
      {(w, h) => {
        const n = Math.min(420, Math.round(w / 1.6))
        const X = (x: number) => w / 2 + (x / half) * (w / 2)
        const low = h - 32
        const c = lightColour(nm)
        const list = []
        for (let v = -Math.floor(half / step) * step; v <= half; v += step) list.push(v)
        return (
          <>
            <defs>
              <linearGradient id={id}>
                {Array.from({ length: n + 1 }, (_, i) => {
                  const v = f((i / n - 0.5) * 2 * half)
                  // an eye sees weak light, too
                  return <stop key={i} offset={i / n} stopColor={c} stopOpacity={Math.min(1, v ** 0.55)} />
                })}
              </linearGradient>
            </defs>
            <rect x={0} y={12} width={w} height={low - 24} fill={`url(#${id})`} />
            <path className="ruler" d={`M0 ${low}H${w}${list.map((v) => `M${X(v)} ${low}v8`).join('')}${list.slice(1).map((v) => [1, 2, 3, 4].map((q) => `M${X(v - (q * step) / 5)} ${low}v4`).join('')).join('')}`} />
            {list.map((v) => (
              <text key={v} className="sim-small" x={X(v)} y={low + 23} textAnchor="middle">
                {X(v) > w - 40 || X(v) < 14 ? '' : fi(Math.abs(v), digits)}
              </text>
            ))}
            <text className="sim-small" x={w - 6} y={h - 4} textAnchor="end">
              {unit}
            </text>
            {marks?.map((v) => (
              <path key={v} className="pointer" d={`M${X(v)} 6V${low}`} />
            ))}
          </>
        )
      }}
    </Stage>
  )
}

/** The slits much enlarged: opaque where there is no hole. `holes`: [middle, width] in µm */
export function SlitView({ holes, across, note, label }: { holes: [number, number][]; /** µm over the picture */ across: number; note: string; label: string }) {
  return (
    <Stage height={92} label={label} className="sim-slitplate">
      {(w, h) => (
        <>
          <rect className="metal" width={w} height={h} />
          {holes.map(([x, a]) => (
            <rect key={x} className="hole" x={w / 2 + ((x - a / 2) / across) * w} y={6} width={Math.max(1.5, (a / across) * w)} height={h - 36} />
          ))}
          <text className="sim-small" x={w / 2} y={h - 10} textAnchor="middle">
            {note}
          </text>
        </>
      )}
    </Stage>
  )
}

/** From above: a laser, a grating and a screen `L` metres away. `x`: metres to the first spot */
export function GratingBench({ L, x, nm, angle, orders = 1, label }: { L: number; x: number; nm: number; /** what the angle is; left out: not known */ angle?: string; orders?: number; label: string }) {
  return (
    <Stage height={230} label={label} className="sim-night sim-wall">
      {(w, h) => {
        const cy = h / 2
        // the first spots stay in the picture on a wide screen, too
        const px = Math.min((w - 122) / L, (h / 2 - 30) / x)
        const x0 = 96 + (w - 122 - L * px) / 2
        const x1 = x0 + L * px
        const y = (k: number) => cy - k * x * px
        const c = lightColour(nm)
        const list = Array.from({ length: 2 * orders + 1 }, (_, i) => i - orders)
        const a = Math.atan2(x, L)
        return (
          <>
            <rect className="laser" x={x0 - 86} y={cy - 10} width={50} height={20} rx={4} />
            <path className="ray" style={{ stroke: c }} d={`M${x0 - 36} ${cy}H${x0}`} />
            {list.map((k) => (
              <path key={k} className={k ? 'ray soft' : 'ray'} style={{ stroke: c }} d={`M${x0} ${cy}L${x1} ${y(k)}`} />
            ))}
            <path className="grating" d={`M${x0} ${cy - 34}V${cy + 34}`} />
            <path className="screen" d={`M${x1} 10V${h - 26}`} />
            {list.map((k) => (
              <circle key={k} cx={x1} cy={y(k)} r={6} fill={c} />
            ))}
            <path className="arc" d={`M${x0 + 74} ${cy}A74 74 0 0 0 ${x0 + 74 * Math.cos(a)} ${cy - 74 * Math.sin(a)}`} />
            <text className="sim-small strong" x={x0 + 84} y={cy - 8}>
              {angle ?? 'α = ?'}
            </text>
            <path className="ruler" d={`M${x0} ${h - 18}H${x1}M${x0} ${h - 23}v10M${x1} ${h - 23}v10`} />
            <text className="sim-small strong" x={(x0 + x1) / 2} y={h - 24} textAnchor="middle">
              L = {fi(L, 2)} m
            </text>
            <text className="sim-small" x={x0} y={cy + 52} textAnchor="middle">
              hila
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** A round screen around a grating: every order can be seen. `colours`: the wavelengths in the light, nm */
export function RoundScreen({ d, colours, shown, label }: { /** m */ d: number; colours: number[]; /** how many orders are drawn */ shown: number; label: string }) {
  return (
    <Stage height={(w) => Math.min(300, w * 0.56 + 40)} label={label} className="sim-night sim-wall">
      {(w, h) => {
        const [cx, cy] = [w / 2, h - 42]
        const R = Math.min(cy - 28, w / 2 - 34)
        const list = []
        for (const nm of colours) for (let k = -shown; k <= shown; k++) {
          const s = (k * nm * 1e-9) / d
          if (Math.abs(s) < 1) list.push({ nm, k, a: Math.asin(s) })
        }
        const at = (a: number, r: number) => ({ x: cx + r * Math.sin(a), y: cy - r * Math.cos(a) })
        const white = colours.length > 1
        return (
          <>
            <path className="screen round" d={`M${cx - R} ${cy}A${R} ${R} 0 0 1 ${cx + R} ${cy}`} />
            {list.map((p) => {
              const e = at(p.a, R)
              const tint = white && p.k === 0 ? '#ffffff' : lightColour(p.nm)
              return (
                <g key={`${p.nm} ${p.k}`}>
                  <path className={white ? 'ray hair' : 'ray soft'} style={{ stroke: tint }} d={`M${cx} ${cy}L${e.x} ${e.y}`} />
                  <circle cx={e.x} cy={e.y} r={white ? 3 : 5.5} fill={tint} />
                </g>
              )
            })}
            {list
              .filter((p) => p.nm === colours[colours.length - 1])
              .map((p) => {
                const e = at(p.a, R + 15)
                return (
                  <text key={p.k} className="sim-small strong" x={e.x} y={e.y + 5} textAnchor="middle">
                    {Math.abs(p.k)}
                  </text>
                )
              })}
            <path className="grating" d={`M${cx - 30} ${cy}H${cx + 30}`} />
            <path className="ray" style={{ stroke: white ? '#fff' : lightColour(colours[0]) }} d={`M${cx} ${h}V${cy}`} />
          </>
        )
      }}
    </Stage>
  )
}

/** Light goes through one or two filters. `a`: how far the second one is turned, degrees; `turn`: the picture from the side */
export function PolarView({ a, show, middle, label }: { a: number; /** the light behind the second filter is told */ show: boolean; /** a third filter between them, degrees */ middle?: number; label: string }) {
  return (
    <Stage height={250} label={label} className="sim-night sim-polar">
      {(w, h) => {
        const y = h / 2 - 8
        const at = (k: number) => ({ x: w * (0.08 + 0.84 * k), y: y + (k - 0.5) * 26 })
        const s = Math.min(1, w / 520)
        // seen a little from the side: across is short
        const arrow = (p: { x: number; y: number }, deg: number, L: number, key: string) => {
          const r = (deg * Math.PI) / 180
          const [dx, dy] = [Math.sin(r) * L * 0.42, -Math.cos(r) * L]
          return <path key={key} className="swing" d={`M${p.x - dx} ${p.y - dy}L${p.x + dx} ${p.y + dy}`} />
        }
        const filter = (k: number, deg: number, name: string) => {
          const p = at(k)
          const [rx, ry] = [30 * (0.6 + 0.4 * s), 72 * (0.7 + 0.3 * s)]
          const r = (deg * Math.PI) / 180
          return (
            <g key={name} className="filter">
              <ellipse cx={p.x} cy={p.y} rx={rx} ry={ry} />
              {[-0.6, -0.3, 0, 0.3, 0.6].map((q) => {
                const half = Math.sqrt(1 - q * q) * 0.94
                const [ux, uy] = [Math.sin(r), -Math.cos(r)]
                const [vx, vy] = [Math.cos(r), Math.sin(r)]
                const pt = (e: number) => `${(p.x + rx * (q * vx + e * half * ux)).toFixed(1)} ${(p.y + ry * (q * vy + e * half * uy)).toFixed(1)}`
                return <path key={q} d={`M${pt(-1)}L${pt(1)}`} />
              })}
              <text className="sim-small strong" x={p.x} y={h - 14} textAnchor="middle">
                {name}
              </text>
            </g>
          )
        }
        const [k1, k2] = middle === undefined ? [0.36, 0.7] : [0.3, 0.76]
        const I1 = middle === undefined ? 1 : Math.cos((middle * Math.PI) / 180) ** 2
        const last = middle === undefined ? Math.cos((a * Math.PI) / 180) ** 2 : I1 * Math.cos(((a - middle) * Math.PI) / 180) ** 2
        const beam = (from: number, to: number, I: number) => {
          const [p, q] = [at(from), at(to)]
          return I > 0.004 && <path key={from} className="light" style={{ strokeWidth: 26 * s + 6, opacity: 0.08 + 0.75 * I }} d={`M${p.x} ${p.y}L${q.x} ${q.y}`} />
        }
        const L = 46 * (0.7 + 0.3 * s)
        return (
          <>
            {beam(-0.1, k1, 1)}
            {[0, 45, 90, 135].map((d) => arrow(at(0.12), d, L, `free${d}`))}
            {beam(k1, middle === undefined ? k2 : 0.53, 0.55)}
            {middle !== undefined && beam(0.53, k2, 0.55 * I1)}
            {show && beam(k2, 1.12, 0.55 * last)}
            {filter(k1, 0, '1')}
            {middle !== undefined && filter(0.53, middle, 'väli')}
            {arrow(at((k1 + (middle === undefined ? k2 : 0.53)) / 2), 0, L, 'one')}
            {middle !== undefined && arrow(at((0.53 + k2) / 2), middle, L * Math.sqrt(I1), 'two')}
            {filter(k2, a, '2')}
            {show ? last > 0.004 && arrow(at((k2 + 1.02) / 2 + 0.02), a, L * Math.sqrt(last), 'three') : null}
            {!show && (
              <text className="sim-small strong" x={at(0.92).x} y={at(0.92).y + 6} textAnchor="middle">
                ?
              </text>
            )}
          </>
        )
      }}
    </Stage>
  )
}

/** A fish under water that shines. `glare`: 0…1; `a`: degrees, how the filter is turned (0: it lets upright light through) */
export function FishView({ glare, a, label }: { glare: number; a: number; label: string }) {
  return (
    <Stage height={230} label={label} className="sim-fishpond">
      {(w, h) => {
        const [cx, cy, r] = [w / 2, h / 2, Math.min(96, w * 0.3)]
        const id = 'fish-lens'
        const stripes = (k: number) =>
          Array.from({ length: 9 }, (_, i) => {
            const y = 18 + i * 25
            return <path key={i} d={`M0 ${y}q${w * 0.12}-13 ${w * 0.25} 0t${w * 0.25} 0 ${w * 0.25} 0 ${w * 0.25} 0`} style={{ opacity: k }} />
          })
        const rad = (a * Math.PI) / 180
        return (
          <>
            <defs>
              <clipPath id={id}>
                <circle cx={cx} cy={cy} r={r} />
              </clipPath>
            </defs>
            <rect className="deep" width={w} height={h} />
            <g className="fish" transform={`translate(${cx - 4} ${cy + 6})`}>
              <path d="M-46 0C-24-30 22-28 44 0C22 28-24 30-46 0z" />
              <path d="M-40 0l-28-20 8 20-8 20z" />
              <circle cx={28} cy={-6} r={3.6} />
              <path className="line" d="M12-14q-8 14 0 28" />
            </g>
            <g className="shine">
              <rect width={w} height={h} opacity={0.62} />
              {stripes(0.9)}
            </g>
            {/* the same place through the filter */}
            <g clipPath={`url(#${id})`}>
              <rect className="deep" width={w} height={h} />
              <g className="fish" transform={`translate(${cx - 4} ${cy + 6})`}>
                <path d="M-46 0C-24-30 22-28 44 0C22 28-24 30-46 0z" />
                <path d="M-40 0l-28-20 8 20-8 20z" />
                <circle cx={28} cy={-6} r={3.6} />
                <path className="line" d="M12-14q-8 14 0 28" />
              </g>
              <g className="shine">
                <rect width={w} height={h} opacity={0.62 * glare} />
                {stripes(0.9 * glare)}
              </g>
              <rect width={w} height={h} fill="#1b2a33" opacity={0.2} />
            </g>
            <circle className="lens-rim" cx={cx} cy={cy} r={r} />
            {/* a mark shows which way the filter lets light through */}
            <Arrow x={cx} y={cy} dx={(r + 20) * Math.sin(rad)} dy={-(r + 20) * Math.cos(rad)} kind="N" className="axis-mark" />
            <Arrow x={cx} y={cy} dx={-(r + 20) * Math.sin(rad)} dy={(r + 20) * Math.cos(rad)} kind="N" className="axis-mark" />
          </>
        )
      }}
    </Stage>
  )
}

const hex = (v: number) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')
/** The colour of white light from a soap film of `t` nm */
export function filmColour(t: number): string {
  const sum = [0, 0, 0]
  const all = [0, 0, 0]
  for (let nm = 400; nm <= 700; nm += 10) {
    const k = film(t * 1e-9, nm * 1e-9)
    const c = lightColour(nm)
    for (let i = 0; i < 3; i++) {
      const v = parseInt(c.slice(1 + 2 * i, 3 + 2 * i), 16)
      sum[i] += v * k
      all[i] += v
    }
  }
  return `#${sum.map((v, i) => hex(255 * (v / all[i]) ** 0.75)).join('')}`
}
/** A soap film in a ring: it is thin at the top and thick at the bottom. `low`, `high`: nm */
export function FilmView({ high, low, at, label }: { /** at the top */ high: number; /** at the bottom */ low: number; /** 0…1 from the top: the place that is looked at */ at: number; label: string }) {
  const id = useId()
  const stops = useMemo(() => Array.from({ length: 81 }, (_, i) => ({ k: i / 80, c: filmColour(high + (low - high) * (i / 80)) })), [high, low])
  return (
    <Stage height={280} label={label} className="sim-night sim-wall">
      {(w, h) => {
        const [cx, cy, r] = [w / 2, h / 2 - 6, 112]
        const y = cy - r + 2 * r * at
        return (
          <>
            <defs>
              <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                {stops.map((s) => (
                  <stop key={s.k} offset={s.k} stopColor={s.c} />
                ))}
              </linearGradient>
            </defs>
            <circle cx={cx} cy={cy} r={r} fill={`url(#${id})`} />
            <circle className="hoop" cx={cx} cy={cy} r={r + 3} />
            <path className="hoop" d={`M${cx} ${cy + r + 3}V${h}`} />
            <path className="ruler" d={`M${cx - r - 34} ${y}H${cx + r + 34}`} strokeDasharray="4 6" />
            <circle cx={cx + r + 24} cy={y} r={11} fill={filmColour(high + (low - high) * at)} stroke="#fff" strokeWidth={2} />
          </>
        )
      }}
    </Stage>
  )
}
