import type { ReactNode } from 'react'
import { fi } from '../format'
import { BOUND } from '../physics/binding'
import { dice } from '../physics/noise'
import { symbol } from '../physics/nucleus'
import { MeasurePlot } from './bench'
import { Stage } from '../player/Svg'
import { Cluster } from './nucleus'

/** Something on a scale that shows u with six decimals. `parts`: the nucleons apart from each other */
export function MassView({ Z, N, parts, shown, label }: { Z: number; N: number; parts: boolean; shown?: string; label: string }) {
  return (
    <Stage height={250} label={label} className="sim-nuclei">
      {(w, h) => {
        const cx = w / 2
        const top = h - 86
        const A = Z + N
        const cols = Math.min(A, Math.max(6, Math.floor(Math.min(w - 40, 420) / 27)))
        const rows = Math.ceil(A / cols)
        return (
          <>
            {parts ? (
              Array.from({ length: A }, (_, i) => {
                const row = Math.floor(i / cols)
                const inRow = row === rows - 1 ? A - row * cols : cols
                return <circle key={i} className={i < Z ? 'proton' : 'neutron'} cx={cx + ((i % cols) - (inRow - 1) / 2) * 27} cy={top - 14 - (rows - 1 - row) * 27} r={10.5} />
              })
            ) : (
              <Cluster Z={Z} N={N} x={cx} y={top - 12 - 10.5 * Math.sqrt(A)} r={A > 30 ? 8.5 : 10.5} />
            )}
            <rect className="scale-pan" x={cx - 120} y={top} width={240} height={9} rx={3} />
            <path className="scale-body" d={`M${cx - 80} ${top + 9}h160l14 58h-188z`} />
            <rect className="scale-screen" x={cx - 66} y={top + 20} width={132} height={34} rx={5} />
            <text className="scale-digits" x={cx} y={top + 44} textAnchor="middle">
              {shown ?? '?'} u
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** The binding energy of nucleons in all kinds of nuclei. `mark`: one of them; `moves`: from where to where a reaction leads */
export function BindingCurve({ mark, moves = [], children, label }: { mark?: [A: number, E: number]; moves?: [from: [number, number], to: [number, number]][]; children?: ReactNode; label: string }) {
  return (
    <MeasurePlot x={{ max: 246, sym: 'A', unit: '', ticks: [0, 50, 100, 150, 200] }} y={{ max: 9.6, sym: 'E/A', unit: 'MeV', ticks: [0, 2, 4, 6, 8] }} cursor={mark} height={280} label={label}>
      {(X, Y) => (
        <>
          <path className="line other" d={BOUND.map(([, A, E], i) => `${i ? 'L' : 'M'}${X(A).toFixed(1)} ${Y(E).toFixed(1)}`).join('')} />
          {BOUND.map(([name, A, E]) => (
            <circle key={name} className="nuclide-dot" cx={X(A)} cy={Y(E)} r={2.6} />
          ))}
          {moves.map(([a, b], i) => {
            const [ax, ay, bx, by] = [X(a[0]), Y(a[1]), X(b[0]), Y(b[1])]
            const up = b[1] > a[1]
            return (
              <g key={i} className={up ? 'climb' : 'climb down'}>
                <path d={`M${ax} ${ay}Q${(ax + bx) / 2} ${Math.min(ay, by) - 26} ${bx} ${by}`} />
                <circle className="start" cx={ax} cy={ay} r={5} />
                <circle cx={bx} cy={by} r={6} />
              </g>
            )
          })}
          {children}
        </>
      )}
    </MeasurePlot>
  )
}

/** The masses before and after a reaction. The difference is drawn far too large, or nobody would see it. */
export function MassBars({ before, after, parts, told, name, label }: { before: number; after: number; parts: [[string, number][], [string, number][]]; told: boolean; name: string; label: string }) {
  return (
    <Stage height={262} label={label} className="sim-nuclei">
      {(w, h) => {
        const wide = Math.min(150, w * 0.36)
        const base = h - 30
        const tall = 96
        const d = (after - before) * 7000
        const top = [base - tall, base - tall - d]
        return (
          <>
            <text className="sim-small strong" x={w / 2} y={16} textAnchor="middle">
              {name}
            </text>
            {[0, 1].map((k) => {
              const cx = w * (k ? 0.73 : 0.27)
              const y = told ? top[k] : base - tall
              return (
                <g key={k}>
                  <text className="sim-small" x={cx} y={36} textAnchor="middle">
                    {parts[k].map(([n]) => n).join(' + ')}
                  </text>
                  {parts[k].map(([n, m], i) => (
                    <text key={n} className="sim-small" x={cx} y={54 + 15 * i} textAnchor="middle">
                      {fi(m, 6)} u
                    </text>
                  ))}
                  <rect className="mass-bar" x={cx - wide / 2} y={y} width={wide} height={base - y} />
                  {told && k === 1 && d < 0 && <rect className="mass-gone" x={cx - wide / 2} y={top[0]} width={wide} height={-d} />}
                  {told && k === 1 && d > 0 && <rect className="mass-new" x={cx - wide / 2} y={top[1]} width={wide} height={d} />}
                  <text className="mass-says" x={cx} y={base - 34} textAnchor="middle">
                    {told ? `${fi(k ? after : before, 6)} u` : '?'}
                  </text>
                  <text className="sim-small strong" x={cx} y={h - 10} textAnchor="middle">
                    {k ? 'jälkeen' : 'ennen'}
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

export type Piece = { Z: number; A: number; many?: number }
/** A particle with its numbers, in a line of text */
export function Nuc({ p, blank }: { p?: Piece; blank?: boolean }) {
  if (blank || !p) return <span className="sim-nuc blank">?</span>
  const sym = p.A === 1 && p.Z === 0 ? 'n' : p.A === 1 && p.Z === 1 ? 'p' : p.A === 0 ? 'e' : symbol(p.Z)
  return (
    <span className="sim-nuc">
      {p.many && p.many > 1 && <b>{p.many}</b>}
      <span className="numbers">
        <sup>{p.A}</sup>
        <sub>{p.Z}</sub>
      </span>
      {sym}
    </span>
  )
}
/** A reaction as a line. The last particle may be missing. */
export function Reaction({ before, after, pick, label }: { before: Piece[]; after: Piece[]; pick?: Piece; label: string }) {
  const sum = (list: Piece[], k: 'A' | 'Z') => list.reduce((n, p) => n + p[k] * (p.many ?? 1), 0)
  const all = pick ? [...after, pick] : after
  return (
    <div className="sim-reaction" role="img" aria-label={label}>
      <div className="equation">
        {before.map((p, i) => (
          <span key={i} className="term">
            {i > 0 && <i>+</i>}
            <Nuc p={p} />
          </span>
        ))}
        <i className="arrow">→</i>
        {after.map((p, i) => (
          <span key={i} className="term">
            {i > 0 && <i>+</i>}
            <Nuc p={p} />
          </span>
        ))}
        <span className="term">
          <i>+</i>
          <Nuc p={pick} blank={!pick} />
        </span>
      </div>
      <div className="sums">
        <span>
          yläluvut: {sum(before, 'A')} → <b className={pick ? (sum(all, 'A') === sum(before, 'A') ? 'good' : 'bad') : ''}>{pick ? sum(all, 'A') : `${sum(after, 'A')} + ?`}</b>
        </span>
        <span>
          alaluvut: {sum(before, 'Z')} → <b className={pick ? (sum(all, 'Z') === sum(before, 'Z') ? 'good' : 'bad') : ''}>{pick ? sum(all, 'Z') : `${sum(after, 'Z')} + ?`}</b>
        </span>
      </div>
    </div>
  )
}

/** Fuel rods in water, control rods between them, and neutrons. `level`: % of the starting power */
export function ReactorView({ rods, water, level, t, label }: { rods: number; water: boolean; level: number; t: number; label: string }) {
  return (
    <Stage height={250} label={label} className="sim-reactor">
      {(w, h) => {
        const [x0, x1] = [w * 0.08, w * 0.92]
        const [top, low] = [56, h - 22]
        const n = 5
        const dx = (x1 - x0 - 30) / (n - 0.0)
        const fuel = Array.from({ length: n }, (_, i) => x0 + 15 + (i + 0.5) * dx)
        const depth = top + 6 + ((low - top - 16) * rods) / 100
        const many = Math.min(90, Math.round((level / 100) * 22))
        const beat = Math.floor(t * 4)
        const k = t * 4 - beat
        return (
          <>
            <rect className="vessel" x={x0 - 8} y={top - 16} width={x1 - x0 + 16} height={low - top + 28} rx={16} />
            {water && <rect className="coolant" x={x0} y={top} width={x1 - x0} height={low - top + 4} rx={10} />}
            {fuel.map((x, i) => (
              <rect key={i} className="fuel" x={x - 9} y={top + 14} width={18} height={low - top - 22} rx={3} style={{ opacity: 0.55 + 0.45 * Math.min(1, level / 200) }} />
            ))}
            {fuel.slice(0, -1).map((x, i) => (
              <g key={i}>
                <path className="hanger" d={`M${x + dx / 2} 8V${top}`} />
                <rect className="absorber" x={x + dx / 2 - 5} y={14} width={10} height={depth - 14} rx={2} />
              </g>
            ))}
            {t > 0 &&
              Array.from({ length: many }, (_, i) => {
                const from = Math.floor(dice(80, beat * 97 + i) * n)
                const way = dice(81, beat * 97 + i) < 0.5 ? -1 : 1
                const y = top + 24 + dice(82, beat * 97 + i) * (low - top - 40)
                const long = dx * (0.75 + 0.5 * dice(83, beat * 97 + i))
                const x = fuel[from] + way * (9 + (long - 9) * k)
                // a control rod takes it
                const wall = fuel[from] + (way * dx) / 2
                if (y < depth && (way > 0 ? x > wall - 5 : x < wall + 5)) return null
                if (x < x0 + 3 || x > x1 - 3) return null
                return <circle key={i} className={`free-neutron${water ? '' : ' quick'}`} cx={x} cy={y} r={3.4} />
              })}
          </>
        )
      }}
    </Stage>
  )
}

/** Hot gas of deuterium and tritium. `n`: fusions in the whole run, `t`: 0…1 of it, `T`: million degrees */
export function PlasmaView({ T, n, t, label }: { T: number; n: number; t: number; label: string }) {
  return (
    <Stage height={260} label={label} className="sim-night sim-nuclei">
      {(w, h) => {
        const pad = 16
        const speed = 5.5 * Math.sqrt(T)
        const fold = (x: number, L: number) => {
          const m = ((x % (2 * L)) + 2 * L) % (2 * L)
          return m < L ? m : 2 * L - m
        }
        const list = Array.from({ length: 26 }, (_, i) => {
          const a = 2 * Math.PI * dice(90, i)
          const v = speed * (0.5 + 1.1 * dice(91, i))
          return { x: pad + fold(dice(92, i) * 4000 + v * Math.cos(a) * t * 10, w - 2 * pad), y: pad + fold(dice(93, i) * 4000 + v * Math.sin(a) * t * 10, h - 2 * pad), heavy: i % 2 === 0 }
        })
        const events = Array.from({ length: n }, (_, i) => ({ at: (i + 0.3 + 0.6 * dice(94, i)) / (n + 0.3), x: pad + 20 + dice(95, i) * (w - 2 * pad - 40), y: pad + 20 + dice(96, i) * (h - 2 * pad - 40), a: 2 * Math.PI * dice(97, i) }))
        return (
          <>
            <rect className="coil-wall" x={4} y={4} width={w - 8} height={h - 8} rx={22} />
            {list.map((p, i) => (
              <Cluster key={i} Z={1} N={p.heavy ? 2 : 1} x={p.x} y={p.y} r={5} />
            ))}
            {events
              .filter((e) => e.at <= t && t - e.at < 0.09)
              .map((e, i) => {
                const s = (t - e.at) / 0.09
                return (
                  <g key={i}>
                    <circle className="fusion-flash" cx={e.x} cy={e.y} r={12 + 26 * s} style={{ opacity: 0.9 * (1 - s) }} />
                    <Cluster Z={2} N={2} x={e.x - Math.cos(e.a) * 34 * s} y={e.y - Math.sin(e.a) * 34 * s} r={5} />
                    <circle className="neutron" cx={e.x + Math.cos(e.a) * 130 * s} cy={e.y + Math.sin(e.a) * 130 * s} r={5} />
                  </g>
                )
              })}
            <text className="sim-small strong" x={18} y={26}>
              {fi(T)} milj. °C
            </text>
          </>
        )
      }}
    </Stage>
  )
}
