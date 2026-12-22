import type { ReactNode } from 'react'
import { fi } from '../format'
import { dice } from '../physics/noise'
import { anti, charge, hadron, pair, PARTS, plain, sumOf, type Quark, type Reaction } from '../physics/quarks'
import { Stage } from '../player/Svg'
import { Cluster } from './nucleus'
import { Packet } from './photon'

const TINT: { [k: string]: string } = { u: '#e0653a', d: '#2f7fe0', s: '#3f9e5e' }
/** One quark. An antiquark has a line above its letter. */
function Ball({ q, x, y, r = 20 }: { q: Quark; x: number; y: number; r?: number }) {
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
      <circle className={`quark${anti(q) ? ' anti' : ''}`} r={r} style={anti(q) ? { stroke: TINT[plain(q)] } : { fill: TINT[plain(q)] }} />
      <text className={`quark-name${anti(q) ? ' anti' : ''}`} y={r * 0.33} textAnchor="middle" style={{ fontSize: r * 1.05 }}>
        {plain(q)}
      </text>
      {anti(q) && <path className="overline" d={`M${-r * 0.32} ${-r * 0.42}h${r * 0.64}`} />}
    </g>
  )
}
/** A wavy line between two places: what carries a force */
const spring = (x1: number, y1: number, x2: number, y2: number, phase = 0, size = 5) => {
  const L = Math.hypot(x2 - x1, y2 - y1)
  const [ux, uy] = [(x2 - x1) / L, (y2 - y1) / L]
  let d = ''
  const n = Math.max(8, Math.round(L / 3))
  for (let i = 0; i <= n; i++) {
    const s = (i / n) * L
    const a = size * Math.sin((s / 11) * 2 * Math.PI + phase) * Math.min(1, (4 * i) / n, (4 * (n - i)) / n)
    d += `${i ? 'L' : 'M'}${(x1 + ux * s - uy * a).toFixed(1)} ${(y1 + uy * s + ux * a).toFixed(1)}`
  }
  return d
}
const SEATS = [
  [-34, 18],
  [34, 18],
  [0, -36],
]

/** Quarks in a bag. `room`: how many belong into it */
export function HadronView({ list, room, label }: { list: Quark[]; room: number; label: string }) {
  const full = list.length === room
  const name = full ? hadron(list) : undefined
  const Q = charge(list)
  return (
    <Stage height={230} label={label} className="sim-quarks">
      {(w, h) => {
        const [cx, cy] = [w * 0.36, h / 2 + 2]
        const seats = room === 2 ? [[-36, 0], [36, 0]] : SEATS
        return (
          <>
            <circle className={`bag${full ? ' full' : ''}`} cx={cx} cy={cy} r={84} />
            {full &&
              seats.map((a, i) => {
                const b = seats[(i + 1) % seats.length]
                return room === 2 && i ? null : <path key={i} className="glue" d={spring(cx + a[0], cy + a[1], cx + b[0], cy + b[1])} />
              })}
            {seats.map(([dx, dy], i) => (list[i] ? <Ball key={i} q={list[i]} x={cx + dx} y={cy + dy} /> : <circle key={i} className="seat" cx={cx + dx} cy={cy + dy} r={20} />))}
            <text className="sim-small" x={w * 0.66} y={h / 2 - 34}>
              varaus
            </text>
            <text className="big-charge" x={w * 0.66} y={h / 2 - 2}>
              {list.length ? thirds(Q * 3) : '–'}
            </text>
            <text className="sim-small strong" x={w * 0.66} y={h / 2 + 30}>
              {full ? (name ?? 'ei hiukkasta') : `${list.length} / ${room} kvarkkia`}
            </text>
          </>
        )
      }}
    </Stage>
  )
}
/** thirds of e in words: +1, −1/3, … */
export const thirds = (n: number) => (n % 3 === 0 ? `${n > 0 ? '+' : ''}${fi(n / 3)}` : `${n > 0 ? '+' : '−'}${Math.abs(n)}/3`)

export const LEVELS = [
  { name: 'vesipisara', size: '2 mm' },
  { name: 'vesimolekyyli', size: '0,3 nm' },
  { name: 'happiatomi', size: '0,1 nm' },
  { name: 'happiydin', size: '6 · 10⁻¹⁵ m' },
  { name: 'protoni', size: '1,7 · 10⁻¹⁵ m' },
  { name: 'kvarkki', size: 'alle 10⁻¹⁸ m' },
]
/** From a drop of water to a quark. `x`: 0…5, whole numbers are the stops */
export function ZoomView({ x, label }: { x: number; label: string }) {
  return (
    <Stage height={280} label={label} className="sim-quarks sim-zoom">
      {(w, h) => {
        const [cx, cy] = [w / 2, h / 2 - 10]
        const show = (i: number, body: ReactNode) => {
          const d = x - i
          if (Math.abs(d) >= 1) return null
          // what is inside starts small in the middle and grows; what has been passed grows out of the picture
          const k = d < 0 ? 0.12 + 0.88 * (1 + d) ** 2 : 1 + 7 * d * d
          return (
            <g key={i} transform={`translate(${cx} ${cy}) scale(${k.toFixed(3)})`} style={{ opacity: d < 0 ? Math.min(1, (1 + d) * 1.7) : Math.max(0, 1 - 1.5 * d) }}>
              {body}
            </g>
          )
        }
        const near = Math.round(x)
        return (
          <>
            {show(
              0,
              <>
                <path className="waterdrop" d="M0-98C34-46 62-14 62 26A62 62 0 0 1-62 26C-62-14-34-46 0-98z" />
                <path className="shine" d="M-38 30A40 40 0 0 0-12 66" />
              </>,
            )}
            {show(
              1,
              <>
                <circle className="atom-h" cx={-58} cy={46} r={36} />
                <circle className="atom-h" cx={58} cy={46} r={36} />
                <circle className="atom-o" r={62} />
                <text className="on-atom" y={9} textAnchor="middle">
                  O
                </text>
                <text className="on-atom h" x={-72} y={62} textAnchor="middle">
                  H
                </text>
                <text className="on-atom h" x={72} y={62} textAnchor="middle">
                  H
                </text>
              </>,
            )}
            {show(
              2,
              <>
                {Array.from({ length: 260 }, (_, i) => {
                  const r = 104 * Math.abs(dice(170, 3 * i) + dice(170, 3 * i + 1) - 1)
                  const a = 2 * Math.PI * dice(170, 3 * i + 2)
                  return <circle key={i} className="haze" cx={r * Math.cos(a)} cy={r * Math.sin(a)} r={2} />
                })}
                <circle className="core-dot" r={3.4} />
              </>,
            )}
            {show(3, <Cluster Z={8} N={8} x={0} y={0} r={24} />)}
            {show(
              4,
              <>
                <circle className="bag full" r={100} />
                {SEATS.map((a, i) => {
                  const b = SEATS[(i + 1) % 3]
                  return <path key={i} className="glue" d={spring(a[0] * 1.25, a[1] * 1.25, b[0] * 1.25, b[1] * 1.25)} />
                })}
                <Ball q="u" x={-42} y={22} r={21} />
                <Ball q="d" x={42} y={22} r={21} />
                <Ball q="u" x={0} y={-45} r={21} />
              </>,
            )}
            {show(
              5,
              <>
                <circle className="quark-glow" r={70} />
                <Ball q="u" x={0} y={0} r={13} />
              </>,
            )}
            <text className="sim-small strong" x={cx} y={h - 12} textAnchor="middle">
              {LEVELS[near].name}: {LEVELS[near].size}
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** Four places where a force is needed, and what carries it once it has been named. */
export function ForceView({ kind, on, t, label }: { kind: number; on: boolean; t: number; label: string }) {
  return (
    <Stage height={220} label={label} className={`sim-quarks${kind === 3 ? ' sim-night' : ''}`}>
      {(w, h) => {
        const [cx, cy] = [w / 2, h / 2]
        const s = (t * 0.7) % 1
        if (kind === 0) {
          const [a, b] = [cx - 78, cx + 82]
          return (
            <>
              <circle className="cloudy" cx={cx} cy={cy} r={100} />
              <circle className="plus-core" cx={a + 78} cy={cy} r={11} />
              <text className="on-core" x={a + 78} y={cy + 5} textAnchor="middle">
                +
              </text>
              <circle className="electron" cx={b} cy={cy - 30} r={8} />
              {on && <Packet x={cx + (b - cx) * s} y={cy - 30 * s} nm={560} a={-20} size={0.9} />}
            </>
          )
        }
        if (kind === 1) {
          const seat = (i: number) => [cx + SEATS[i][0] * 1.3 + 3 * Math.sin(t * 5 + i * 2), cy + 4 + SEATS[i][1] * 1.3 + 3 * Math.cos(t * 4 + i * 3)]
          return (
            <>
              <circle className="bag full" cx={cx} cy={cy} r={98} />
              {on &&
                [0, 1, 2].map((i) => {
                  const [a, b] = [seat(i), seat((i + 1) % 3)]
                  return <path key={i} className="glue" d={spring(a[0], a[1], b[0], b[1], t * 9)} />
                })}
              {(['u', 'd', 'u'] as Quark[]).map((q, i) => (
                <Ball key={i} q={q} x={seat(i)[0]} y={seat(i)[1]} r={20} />
              ))}
            </>
          )
        }
        if (kind === 2) {
          const k = (t * 0.28) % 1
          const done = k > 0.35
          return (
            <>
              <circle className="bag full" cx={cx - 60} cy={cy} r={74} />
              <Ball q="u" x={cx - 90} y={cy + 16} r={17} />
              <Ball q="d" x={cx - 32} y={cy + 16} r={17} />
              <Ball q={done ? 'u' : 'd'} x={cx - 60} y={cy - 30} r={17} />
              {on && done && k < 0.62 && <path className="heavy-boson" d={spring(cx - 42, cy - 34, cx - 42 + 100 * Math.min(1, (k - 0.35) / 0.2), cy - 44, t * 8, 6)} />}
              {done && k > (on ? 0.55 : 0.4) && (
                <>
                  <circle className="electron" cx={cx + 60 + 130 * (k - 0.55)} cy={cy - 46 - 60 * (k - 0.55)} r={7} />
                  <circle className="ghostly" cx={cx + 60 + 130 * (k - 0.55)} cy={cy - 40 + 90 * (k - 0.55)} r={5} />
                </>
              )}
            </>
          )
        }
        const a = t * 0.8
        return (
          <>
            <circle className="orbit-line" cx={cx} cy={cy} r={86} />
            <circle className="earth-ball" cx={cx} cy={cy} r={26} />
            <circle className="moon-ball" cx={cx + 86 * Math.cos(a)} cy={cy - 86 * Math.sin(a)} r={9} />
            {on && <path className="unknown-link" d={`M${cx + 30 * Math.cos(a)} ${cy - 30 * Math.sin(a)}L${cx + 74 * Math.cos(a)} ${cy - 74 * Math.sin(a)}`} />}
          </>
        )
      }}
    </Stage>
  )
}

/** A neutron becomes a proton: one quark changes. `t`: 0…1, `plus`: a proton becomes a neutron instead */
export function BetaView({ t, plus = false, label }: { t: number; plus?: boolean; label: string }) {
  return (
    <Stage height={250} label={label} className="sim-quarks">
      {(w, h) => {
        const cx = w * 0.32
        const cy = h * 0.55
        const [from, to]: [Quark, Quark] = plus ? ['u', 'd'] : ['d', 'u']
        const done = t > 0.3
        const s1 = Math.max(0, Math.min(1, (t - 0.3) / 0.3))
        const s2 = Math.max(0, (t - 0.6) / 0.4)
        const [bx, by] = [cx + 22 + s1 * w * 0.24, cy - 44 - s1 * 24]
        return (
          <>
            <circle className="bag full" cx={cx} cy={cy} r={84} />
            {SEATS.map((a, i) => {
              const b = SEATS[(i + 1) % 3]
              return <path key={i} className="glue" d={spring(cx + a[0], cy + a[1], cx + b[0], cy + b[1])} />
            })}
            <Ball q="u" x={cx - 34} y={cy + 18} />
            <Ball q="d" x={cx + 34} y={cy + 18} />
            <Ball q={done ? to : from} x={cx} y={cy - 36} />
            {done && t < 0.42 && <circle className="flip-ring" cx={cx} cy={cy - 36} r={27} />}
            {done && t < 0.62 && (
              <g transform={`translate(${bx} ${by})`}>
                <circle className="w-boson" r={17} />
                <text className="on-boson" y={5} textAnchor="middle">
                  {plus ? 'W⁺' : 'W⁻'}
                </text>
              </g>
            )}
            {t >= 0.62 && t < 1 && (
              <>
                <g transform={`translate(${bx + s2 * w * 0.34} ${by - 34 * s2})`}>
                  <circle className={plus ? 'positron' : 'electron'} r={7} />
                  <text className="sim-small strong" y={-12} textAnchor="middle">
                    {plus ? 'e⁺' : 'e⁻'}
                  </text>
                </g>
                <g transform={`translate(${bx + s2 * w * 0.34} ${by + 54 * s2 + 14})`}>
                  <circle className="ghostly" r={5} />
                  <text className="sim-small" y={19} textAnchor="middle">
                    {bx + s2 * w * 0.34 < w - 44 ? (plus ? 'neutriino' : 'antineutriino') : ''}
                  </text>
                </g>
              </>
            )}
            <text className="sim-small strong" x={cx} y={18} textAnchor="middle">
              {done !== plus ? 'protoni' : 'neutroni'}
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** The numbers of a reaction in rows. The sums come once an answer has been given. */
export function Ledger({ r, told, label }: { r: Reaction; told: boolean; label: string }) {
  const ROWS = [
    ['Q', 'varaus'],
    ['B', 'baryoni\u00adluku'],
    ['L', 'leptoni\u00adluku'],
  ] as const
  const n = (x: number) => (x > 0 ? `+${x}` : x < 0 ? `−${-x}` : '0')
  return (
    <div className="sim-data">
      <div className="sim-data-box">
        <table className="sim-table sim-tally" aria-label={label}>
          <thead>
            <tr>
              <th scope="col" aria-label="suure" />
              {r.before.map((k, i) => (
                <th key={`b${i}`} scope="col">
                  {PARTS[k].sign}
                </th>
              ))}
              <th scope="col">→</th>
              {r.after.map((k, i) => (
                <th key={`a${i}`} scope="col">
                  {PARTS[k].sign}
                </th>
              ))}
              {told && <th scope="col">yht.</th>}
            </tr>
          </thead>
          <tbody>
            {ROWS.map(([k, name]) => {
              const [a, b] = [sumOf(r.before, k), sumOf(r.after, k)]
              return (
                <tr key={k}>
                  <th scope="row">{name}</th>
                  {r.before.map((x, i) => (
                    <td key={`b${i}`}>{n(PARTS[x][k])}</td>
                  ))}
                  <td />
                  {r.after.map((x, i) => (
                    <td key={`a${i}`}>{n(PARTS[x][k])}</td>
                  ))}
                  {told && (
                    <td className={a === b ? 'good' : 'bad'}>
                      {n(a)} → {n(b)}
                    </td>
                  )}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/** A ring of detectors around a patient. Each pair of photons gives a line. `n`: pairs so far, `mark`: where the student thinks the tumour is */
export function PetView({ n, at, mark, solved, children, label }: { n: number; at: [number, number]; mark: [number, number]; solved: boolean; children?: (X: (x: number) => number, Y: (y: number) => number, R: number) => ReactNode; label: string }) {
  return (
    <Stage height={(w) => Math.min(340, w * 0.92)} label={label} className="sim-night sim-quarks">
      {(w, h) => {
        const R = Math.min(w, h) / 2 - 16
        const [cx, cy] = [w / 2, h / 2]
        const X = (x: number) => cx + x * R
        const Y = (y: number) => cy - y * R
        return (
          <>
            <circle className="detector-ring" cx={cx} cy={cy} r={R + 5} />
            <ellipse className="head" cx={cx} cy={cy} rx={R * 0.62} ry={R * 0.76} />
            <path className="head-line" d={`M${cx} ${cy - R * 0.7}V${cy + R * 0.7}`} />
            {Array.from({ length: n }, (_, i) => {
              const [a, b] = pair(i, at[0], at[1])
              return <path key={i} className={`hit-line${i === n - 1 ? ' last' : ''}`} d={`M${X(a[0]).toFixed(1)} ${Y(a[1]).toFixed(1)}L${X(b[0]).toFixed(1)} ${Y(b[1]).toFixed(1)}`} />
            })}
            {solved && <circle className="tumour" cx={X(at[0])} cy={Y(at[1])} r={8} />}
            <g transform={`translate(${X(mark[0])} ${Y(mark[1])})`}>
              <circle className="marker" r={15} />
              <path className="marker" d="M-22 0h12M10 0h12M0-22v12M0 10v12" />
            </g>
            {children?.(X, Y, R)}
          </>
        )
      }}
    </Stage>
  )
}

export type Guest = 'e' | 'ep' | 'g' | 'p' | 'n' | 'mu' | 'nu'
/** What a particle leaves in the layers of a detector. `t`: 0…1 */
export function DetectorView({ who, t, label }: { who: Guest; t: number; label: string }) {
  return (
    <Stage height={300} label={label} className="sim-quarks">
      {(w, h) => {
        const L = [0.05, 0.38, 0.54, 0.78, 0.97].map((k) => k * w)
        const y0 = h / 2 + 6
        const names = ['rata', 'sähkö', 'hadronit', 'myonit']
        const charged = { e: -1, ep: 1, g: 0, p: 1, n: 0, mu: -1, nu: 0 }[who]
        const end = { e: L[1] + 34, ep: L[1] + 34, g: L[1] + 34, p: L[2] + 62, n: L[2] + 62, mu: L[4], nu: L[4] }[who]
        const x = L[0] + (L[4] - L[0]) * Math.min(1, t * 1.25)
        const bend = who === 'p' ? 0.00042 : 0.0009
        const y = (v: number) => {
          const s = Math.min(v, L[1]) - L[0]
          const base = y0 - charged * bend * s * s
          const slope = -2 * charged * bend * (L[1] - L[0])
          return v > L[1] ? base + slope * (v - L[1]) : base
        }
        const shown = Math.min(x, end)
        let d = ''
        for (let v = L[0]; v <= Math.min(shown, L[1]); v += 3) d += `${d ? 'L' : 'M'}${v.toFixed(1)} ${y(v).toFixed(1)}`
        const cascade = who === 'mu' || who === 'nu' ? null : who === 'p' || who === 'n' ? [L[2] + 6, 62, 26] : [L[1] + 5, 30, 20]
        return (
          <>
            {names.map((name, i) => (
              <g key={name}>
                <rect className={`layer l${i}`} x={L[i]} y={34} width={L[i + 1] - L[i] - 4} height={h - 62} rx={4} />
                <text className="sim-small" x={(L[i] + L[i + 1]) / 2 - 2} y={22} textAnchor="middle">
                  {name}
                </text>
              </g>
            ))}
            {charged !== 0 && t > 0 && <path className="trail" d={d || `M${L[0]} ${y0}h0`} />}
            {who === 'mu' && x > L[1] && <path className="trail faint" d={`M${L[1]} ${y(L[1])}L${shown} ${y(shown)}`} />}
            {who === 'mu' && [0.82, 0.88, 0.94].map((k) => (x > k * w ? <circle key={k} className="trail-hit" cx={k * w} cy={y(k * w)} r={5} /> : null))}
            {charged === 0 && who !== 'nu' && t > 0 && <path className="trail none" d={`M${L[0]} ${y0}H${Math.min(x, cascade![0])}`} />}
            {who === 'nu' && t > 0 && <path className="trail none" d={`M${L[0]} ${y0}H${x}`} />}
            {cascade &&
              x > cascade[0] &&
              Array.from({ length: 34 }, (_, i) => {
                const s = dice(180, 2 * i) ** 1.2
                if (cascade[0] + s * cascade[1] > x) return null
                return <circle key={i} className="shower" cx={cascade[0] + s * cascade[1]} cy={y(cascade[0]) + (dice(180, 2 * i + 1) - 0.5) * 2 * cascade[2] * (0.25 + s)} r={3} />
              })}
            <circle className="core-dot" cx={L[0]} cy={y0} r={5} />
            <text className="sim-small" x={L[0]} y={h - 8}>
              törmäys
            </text>
          </>
        )
      }}
    </Stage>
  )
}
