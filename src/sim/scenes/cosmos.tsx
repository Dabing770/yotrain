import { useId, type ReactNode } from 'react'
import { fi } from '../format'
import { YEAR } from '../physics/cosmos'
import { dice } from '../physics/noise'
import { heatColour, lightColour } from '../physics/radiation'
import { Stage } from '../player/Svg'
import { Cluster } from './nucleus'

const UP = '⁰¹²³⁴⁵⁶⁷⁸⁹'
const power = (n: number) => `${n < 0 ? '⁻' : ''}${[...String(Math.abs(n))].map((d) => UP[Number(d)]).join('')}`
/** 2,3 · 10⁹ */
export const big = (x: number, digits = 0) => {
  const n = Math.floor(Math.log10(x) + 1e-9)
  const m = Number((x / 10 ** n).toFixed(digits))
  return m === 1 && digits === 0 ? `10${power(n)}` : `${fi(m, digits)} · 10${power(n)}`
}
/** Seconds in the unit that fits */
export const clock = (t: number) => {
  const y = t / YEAR
  if (t < 0.1) return `${big(t)} s`
  if (t < 100) return `${fi(t, t < 10 ? 1 : 0)} s`
  if (t < 5400) return `${fi(t / 60)} min`
  if (y < 1) return `${fi(t / 86400)} vrk`
  if (y < 1e6) return `${fi(Number(y.toPrecision(2)))} vuotta`
  if (y < 1e9) return `${fi(Number((y / 1e6).toPrecision(2)))} milj. vuotta`
  return `${fi(y / 1e9, 1)} mrd vuotta`
}
export const kelvin = (T: number) => (T >= 1e5 ? `${big(T)} K` : `${fi(T, T < 10 ? 1 : 0)} K`)

/** A small spiral galaxy */
function Galaxy({ x, y, r, a = 0, mine }: { x: number; y: number; r: number; a?: number; mine?: boolean }) {
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a})`} className={`galaxy${mine ? ' mine' : ''}`}>
      <ellipse rx={r} ry={r * 0.55} className="disc" />
      <path d={`M${-r} 0Q${-r * 0.4} ${-r * 0.75} ${r * 0.2} ${-r * 0.28}M${r} 0Q${r * 0.4} ${r * 0.75} ${-r * 0.2} ${r * 0.28}`} />
      <circle r={r * 0.24} className="middle" />
    </g>
  )
}
const FIELD = Array.from({ length: 26 }, (_, i) => ({ x: ((i % 7) - 3) * 0.3 + 0.17 * (dice(200, i) - 0.5), y: (Math.floor(i / 7) - 1.5) * 0.3 + 0.17 * (dice(201, i) - 0.5), a: 180 * dice(202, i) }))
export const HOMES = [16, 9]
/** Space stretches: every galaxy moves away from every other. `a`: how many times larger it is, `home`: from where one looks */
export function ExpansionView({ a, home, label }: { a: number; home: number; label: string }) {
  return (
    <Stage height={300} label={label} className="sim-night sim-cosmos">
      {(w, h) => {
        const me = FIELD[HOMES[home] ?? HOMES[0]]
        const k = Math.max(150, Math.min(w / 2.1, 210))
        const at = (g: { x: number; y: number }, s: number): [number, number] => [w / 2 + (g.x - me.x) * k * s, h / 2 + (g.y - me.y) * k * s]
        return (
          <>
            {FIELD.map((g, i) => {
              const [x0, y0] = at(g, 1)
              const [x, y] = at(g, a)
              if (g === me || a < 1.01) return null
              return <path key={i} className="drift" d={`M${x0} ${y0}L${x} ${y}`} />
            })}
            {FIELD.map((g, i) => {
              const [x, y] = at(g, a)
              return <Galaxy key={i} x={x} y={y} r={g === me ? 12 : 9} a={g.a} mine={g === me} />
            })}
            <text className="sim-small strong" x={w / 2 + 16} y={h / 2 + 22}>
              oma galaksi
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** A wave in space that stretches with it. `a`: how many times longer, `lam`: nm now, `most`: the largest a */
export function StretchView({ a, lam, most, label }: { a: number; lam: number; most: number; label: string }) {
  return (
    <Stage height={190} label={label} className="sim-night sim-cosmos">
      {(w, h) => {
        const x0 = 16
        const W = ((w - 32) * a) / most
        const y = h / 2 - 6
        const n = 9
        let d = ''
        const N = 260
        for (let i = 0; i <= N; i++) d += `${i ? 'L' : 'M'}${(x0 + (W * i) / N).toFixed(1)} ${(y - 30 * Math.sin((i / N) * n * 2 * Math.PI)).toFixed(1)}`
        return (
          <>
            <path className="stretch-grid" d={Array.from({ length: n + 1 }, (_, i) => `M${x0 + (W * i) / n} ${y - 56}V${y + 56}`).join('') + [-56, 0, 56].map((dy) => `M${x0} ${y + dy}h${W}`).join('')} />
            <path className="stretch-wave" d={d} style={{ stroke: lam < 390 ? '#b9a4e6' : lam > 740 ? '#c98a7a' : lightColour(lam) }} />
            <path className="ruler" d={`M${x0} ${y + 68}h${W / n}m0-4v8m${-W / n}-8v8`} />
            <text className="sim-small strong" x={x0} y={h - 6}>
              λ = {fi(lam)} nm
            </text>
          </>
        )
      }}
    </Stage>
  )
}

const ease = (x: number) => Math.max(0, Math.min(1, x))
/** What the universe looks like at a place on the time axis, 0…6 */
export function EraView({ p, T, t, label }: { p: number; T: number; t: number; label: string }) {
  const id = useId()
  return (
    <Stage height={290} label={label} className="sim-night sim-cosmos">
      {(w, h) => {
        // glowing fog until the atoms, then it cools and gets dark
        const fog = p < 3 ? 1 : ease(1 - (p - 3) * 1.6)
        const colour = p < 2.6 ? '#fff3d6' : heatColour(Math.max(1000, Math.min(12000, T)))
        const spot = (i: number, s = 0): [number, number] => [w * ((dice(210, 2 * i) + s * 0.05 * Math.sin(t * 2 + i)) % 1), h * ((dice(210, 2 * i + 1) + s * 0.05 * Math.cos(t * 1.7 + i * 2)) % 1)]
        const show = (from: number, to: number, soft = 0.4) => Math.min(ease((p - from) / soft + 1), ease((to - p) / soft + 1))
        const layer = (o: number, body: ReactNode) => (o > 0.01 ? <g style={{ opacity: o }}>{body}</g> : null)
        return (
          <>
            <defs>
              <radialGradient id={id}>
                <stop offset="0" stopColor="#fff" stopOpacity=".95" />
                <stop offset="1" stopColor="#ffd98a" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width={w} height={h} style={{ fill: colour, opacity: fog * 0.92 }} />
            {layer(
              show(-1, 0.6),
              Array.from({ length: 90 }, (_, i) => {
                const [x, y] = spot(i, 1)
                return <circle key={i} cx={x} cy={y} r={3.6} style={{ fill: ['#e0653a', '#2f7fe0', '#3f9e5e'][i % 3] }} />
              }),
            )}
            {layer(
              show(1, 1.5),
              Array.from({ length: 34 }, (_, i) => {
                const [x, y] = spot(i, 0.6)
                return <circle key={i} className={i % 8 ? 'proton' : 'neutron'} cx={x} cy={y} r={7} />
              }),
            )}
            {layer(
              show(2, 2.75),
              Array.from({ length: 26 }, (_, i) => {
                const [x, y] = spot(i, 0.4)
                return i % 9 === 0 ? <Cluster key={i} Z={2} N={2} x={x} y={y} r={7} /> : <circle key={i} className="proton" cx={x} cy={y} r={7} />
              }),
            )}
            {layer(
              show(1.6, 2.75),
              Array.from({ length: 40 }, (_, i) => {
                const [x, y] = spot(100 + i, 1.4)
                return <circle key={i} className="electron" cx={x} cy={y} r={2.6} />
              }),
            )}
            {layer(
              show(3, 3.7),
              Array.from({ length: 22 }, (_, i) => {
                const [x, y] = spot(i, 0.2)
                return (
                  <g key={i} transform={`translate(${x} ${y})`}>
                    <circle className="atom-cloud" r={13} />
                    <circle className="proton" r={3.4} />
                  </g>
                )
              }),
            )}
            {layer(
              show(4, 9, 0.5),
              Array.from({ length: 34 }, (_, i) => {
                const [x, y] = spot(300 + i)
                const r = 3 + 9 * dice(212, i)
                return <circle key={i} cx={x} cy={y} r={r} fill={`url(#${id})`} />
              }),
            )}
            {layer(
              show(4.7, 9, 0.4),
              Array.from({ length: 5 }, (_, i) => {
                const [x, y] = [w * (0.12 + 0.2 * i), h * (0.2 + 0.55 * dice(213, i))]
                return i === 2 ? null : <Galaxy key={i} x={x} y={y} r={17} a={180 * dice(214, i)} />
              }),
            )}
            {layer(
              show(5, 9, 0.25),
              <g transform={`translate(${w / 2} ${h / 2})`}>
                {[34, 52, 74, 100].map((r, i) => (
                  <g key={r}>
                    <ellipse className="planet-path" rx={r} ry={r * 0.36} />
                    <circle className={`planet p${i}`} cx={r * Math.cos(t * (1.6 - 0.35 * i) + i * 2)} cy={r * 0.36 * Math.sin(t * (1.6 - 0.35 * i) + i * 2)} r={[3, 4, 6, 5][i]} />
                  </g>
                ))}
                <circle className="sun-core" r={14} />
              </g>,
            )}
          </>
        )
      }}
    </Stage>
  )
}

/** Protons and neutrons of the first minutes, alone or put together. `t`: 0…1 of the joining */
export function HeliumView({ protons, neutrons, t, label }: { protons: number; neutrons: number; t: number; label: string }) {
  return (
    <Stage height={230} label={label} className="sim-nuclei">
      {(w, h) => {
        const he = Math.floor(neutrons / 2)
        const all = protons + neutrons
        const cols = 8
        const [dx, dy] = [Math.min(38, (w - 40) / cols), 38]
        const rows = Math.ceil(all / cols)
        const home = (i: number): [number, number] => [w / 2 + ((i % cols) - (cols - 1) / 2) * dx, h / 2 + (Math.floor(i / cols) - (rows - 1) / 2) * dy]
        // neutrons are spread among the protons
        const N = Array.from({ length: neutrons }, (_, k) => Math.floor(((k + 0.5) * all) / neutrons))
        const kinds = Array.from({ length: all }, (_, i) => (N.includes(i) ? 'neutron' : 'proton'))
        const P = kinds.map((k, i) => (k === 'proton' ? i : -1)).filter((i) => i >= 0)
        const goal = new Map<number, [number, number]>()
        for (let k = 0; k < he; k++) {
          const cx = w / 2 + (k - (he - 1) / 2) * Math.min(80, (w - 60) / Math.max(1, he))
          const group = [N[2 * k], N[2 * k + 1], P[2 * k], P[2 * k + 1]]
          group.forEach((i, j) => goal.set(i, [cx + [-8, 8, 8, -8][j], 34 + [-8, 8, -8, 8][j]]))
        }
        const rest = kinds.map((_, i) => i).filter((i) => !goal.has(i))
        rest.forEach((i, j) => goal.set(i, [w / 2 + ((j % cols) - (Math.min(cols, rest.length) - 1) / 2) * dx, h - 100 + Math.floor(j / cols) * 34]))
        const s = t * t * (3 - 2 * t)
        return kinds.map((k, i) => {
          const [a, b] = [home(i), goal.get(i)!]
          return <circle key={i} className={k} cx={a[0] + (b[0] - a[0]) * s} cy={a[1] + (b[1] - a[1]) * s} r={11} />
        })
      }}
    </Stage>
  )
}

/** A galaxy whose stars go round with the speeds v(r). `dark`: how much unseen matter is drawn around it */
export function SpinView({ speed, t, dark, label }: { speed: (r: number) => number; t: number; dark: number; label: string }) {
  return (
    <Stage height={230} label={label} className="sim-night sim-cosmos">
      {(w, h) => {
        const [cx, cy] = [w / 2, h / 2]
        const k = Math.min(w / 2 - 12, 190) / 27
        return (
          <>
            {dark > 0 && <ellipse className="dark-halo" cx={cx} cy={cy} rx={Math.min(w / 2 - 4, 27.5 * k)} ry={h / 2 - 6} style={{ opacity: Math.min(0.5, 0.26 * dark) }} />}
            <ellipse className="bulge" cx={cx} cy={cy} rx={4 * k} ry={2.6 * k} />
            {Array.from({ length: 150 }, (_, i) => {
              const r = 2 + 24.5 * dice(220, i) ** 1.15
              const a = 2 * Math.PI * dice(221, i) + (speed(r) / 60 / r) * t
              return <circle key={i} className="orbit-star" cx={cx + r * k * Math.cos(a)} cy={cy - r * k * 0.5 * Math.sin(a)} r={i % 7 ? 1.3 : 2.2} />
            })}
          </>
        )
      }}
    </Stage>
  )
}

/** The life of a star. `t`: 0…1, the last part is its end */
export function LifeView({ M, t, end, label }: { M: number; t: number; end: 'dwarf' | 'neutron' | 'hole'; label: string }) {
  const id = useId()
  return (
    <Stage height={280} label={label} className="sim-night sim-cosmos">
      {(w, h) => {
        const [cx, cy] = [w / 2, h / 2]
        const heavy = end !== 'dwarf'
        const hot = Math.min(32000, 5800 * M ** 0.52)
        const base = 15 + 16 * Math.log10(M + 1)
        const grow = ease((t - 0.7) / 0.14)
        const over = t > 0.88
        const s = ease((t - 0.88) / 0.12)
        const T = hot + (3400 - hot) * grow
        const r = base + (heavy ? 92 - base : 78 - base) * grow
        const colour = heatColour(T)
        return (
          <>
            <defs>
              <radialGradient id={id}>
                <stop offset="0" stopColor={colour} stopOpacity=".8" />
                <stop offset="1" stopColor={colour} stopOpacity="0" />
              </radialGradient>
            </defs>
            {Array.from({ length: 40 }, (_, i) => (
              <circle key={i} className="back-star" cx={dice(230, 2 * i) * w} cy={dice(230, 2 * i + 1) * h} r={i % 5 ? 0.9 : 1.5} />
            ))}
            {!over && (
              <>
                <circle cx={cx} cy={cy} r={r * 1.7} fill={`url(#${id})`} />
                <circle cx={cx} cy={cy} r={r} fill={colour} />
                <circle cx={cx} cy={cy} r={r * 0.7} fill="#fff" opacity={0.28 * (1 - grow)} />
              </>
            )}
            {over && !heavy && (
              <>
                <circle className="shell" cx={cx} cy={cy} r={34 + 70 * s} style={{ opacity: 1 - 0.6 * s, strokeWidth: 20 - 8 * s }} />
                <circle className="white-dwarf" cx={cx} cy={cy} r={5} />
              </>
            )}
            {over && heavy && (
              <>
                <circle className="blast" cx={cx} cy={cy} r={20 + 170 * s} style={{ opacity: 0.95 * (1 - s) }} />
                {Array.from({ length: 60 }, (_, i) => {
                  const a = 2 * Math.PI * dice(231, i)
                  const q = (24 + 130 * s) * (0.45 + 0.75 * dice(232, i))
                  return <circle key={i} className="debris" cx={cx + q * Math.cos(a)} cy={cy + q * Math.sin(a)} r={1.4 + 2 * dice(233, i)} style={{ opacity: 1 - 0.45 * s }} />
                })}
                {end === 'neutron' ? (
                  <circle className="white-dwarf small" cx={cx} cy={cy} r={3.4} />
                ) : (
                  <>
                    <ellipse className="glow-ring" cx={cx} cy={cy} rx={24} ry={9} />
                    <circle className="hole" cx={cx} cy={cy} r={11} />
                  </>
                )}
              </>
            )}
          </>
        )
      }}
    </Stage>
  )
}
