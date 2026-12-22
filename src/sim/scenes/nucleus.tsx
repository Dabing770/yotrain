import { useMemo } from 'react'
import { fi } from '../format'
import { daughter, flight, scattered, stable, STABLES, symbol, turned, type Decay } from '../physics/nucleus'
import { clamp } from '../format'
import { Stage } from '../player/Svg'
import { Packet } from './photon'

const GOLDEN = 2.39996
/** Protons (red) and neutrons (grey) packed together. `flip`: this one is just changing */
export function Cluster({ Z, N, x, y, r, flip, most }: { Z: number; N: number; x: number; y: number; /** radius of one ball */ r: number; flip?: boolean; /** balls of the nucleus before it lost some */ most?: number }) {
  const A = Z + N
  const all = Math.max(A, most ?? 0)
  const list = Array.from({ length: A }, (_, i) => {
    const s = A < 2 ? 0 : 0.92 * r * Math.sqrt(i + 0.45) * (A < 5 ? 1.12 : 1)
    return { x: s * Math.cos(i * GOLDEN), y: s * Math.sin(i * GOLDEN), plus: Math.floor(((i + 1) * Z) / A + 1e-9) > Math.floor((i * Z) / A + 1e-9) }
  }).reverse()
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} className="cluster" data-all={all}>
      {list.map((b, i) => (
        <circle key={i} className={b.plus ? 'proton' : 'neutron'} cx={b.x.toFixed(1)} cy={b.y.toFixed(1)} r={r} />
      ))}
      {flip && <circle className="flip" r={r * 1.9} />}
    </g>
  )
}

/** ^A_Z X as it is written, drawn large */
export function Sign({ Z, A, x, y, size = 40, hide }: { Z: number; A: number; x: number; y: number; size?: number; hide?: boolean }) {
  const wide = size * 0.62 * Math.max(String(A).length, String(Z).length) * 0.5
  return (
    <g className="nuclide-sign" transform={`translate(${x} ${y})`}>
      <text x={wide + 2} style={{ fontSize: size }}>
        {hide ? '?' : symbol(Z)}
      </text>
      <text x={wide - 2} y={-size * 0.45} textAnchor="end" style={{ fontSize: size * 0.5 }}>
        {hide ? '?' : A}
      </text>
      <text x={wide - 2} y={size * 0.16} textAnchor="end" style={{ fontSize: size * 0.5 }}>
        {hide ? '?' : Z}
      </text>
    </g>
  )
}

/** A nucleus made of Z protons and N neutrons, with its sign */
export function BuildView({ Z, N, told, label }: { Z: number; N: number; /** say whether it holds together */ told: boolean; label: string }) {
  return (
    <Stage height={236} label={label} className="sim-nuclei">
      {(w, h) => (
        <>
          <Cluster Z={Z} N={N} x={w * 0.36} y={h / 2} r={13} />
          <Sign Z={Z} A={Z + N} x={w * 0.68} y={h / 2} />
          <text className={`sim-small strong${told && !stable(Z, Z + N) ? ' bad' : ''}`} x={w * 0.8} y={h / 2 + 46} textAnchor="middle">
            {told ? (stable(Z, Z + N) ? 'pysyvä ydin' : 'epävakaa') : ''}
          </text>
        </>
      )}
    </Stage>
  )
}

/** The chart of light nuclei: protons to the right, neutrons up. Filled: stable. */
export function LightChart({ Z, N, label }: { Z: number; N: number; label: string }) {
  return (
    <Stage height={286} label={label} className="sim-nuclei">
      {(w, h) => {
        const s = Math.min((w - 50) / 11, (h - 44) / 13)
        const [x0, y0] = [(w - 11 * s) / 2 + 12, h - 32]
        return (
          <>
            {Array.from({ length: 11 * 13 }, (_, i) => {
              const [z, n] = [i % 11, Math.floor(i / 11)]
              if (z + n === 0) return null
              const on = z === Z && n === N
              return <rect key={i} className={`cellbox${z > 0 && stable(z, z + n) ? ' firm' : ''}${on ? ' here' : ''}`} x={x0 + z * s + 0.75} y={y0 - (n + 1) * s + 0.75} width={s - 1.5} height={s - 1.5} rx={2.5} />
            })}
            <path className="even" d={`M${x0} ${y0}L${x0 + 11 * s} ${y0 - 11 * s}`} />
            <rect className="cellbox ring" x={x0 + Z * s - 1} y={y0 - (N + 1) * s - 1} width={s + 2} height={s + 2} rx={4} />
            {[0, 2, 4, 6, 8, 10].map((z) => (
              <text key={z} className="sim-small" x={x0 + (z + 0.5) * s} y={y0 + 13} textAnchor="middle">
                {z}
              </text>
            ))}
            {[2, 4, 6, 8, 10, 12].map((n) => (
              <text key={n} className="sim-small" x={x0 - 6} y={y0 - (n + 0.5) * s + 4} textAnchor="end">
                {n}
              </text>
            ))}
            <text className="sim-small" x={x0 + 11 * s} y={h - 4} textAnchor="end">
              protoneja Z
            </text>
            <text className="sim-small" x={x0 - 6} y={10}>
              neutroneja N
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** All stable nuclei as dots, and the line of equal numbers */
export function WholeChart({ at, label }: { /** a nucleus to show: [protons, neutrons] */ at?: [number, number]; label: string }) {
  return (
    <Stage height={286} label={label} className="sim-nuclei">
      {(w, h) => {
        const [x0, x1, y0, y1] = [36, w - 12, h - 32, 18]
        const X = (z: number) => x0 + (z / 96) * (x1 - x0)
        const Y = (n: number) => y0 - (n / 150) * (y0 - y1)
        return (
          <>
            <path className="grid" d={[20, 40, 60, 80].map((z) => `M${X(z)} ${y0}V${y1}`).join('') + [50, 100, 150].map((n) => `M${x0} ${Y(n)}H${x1}`).join('')} />
            <path className="even" d={`M${X(0)} ${Y(0)}L${X(96)} ${Y(96)}`} />
            <text className="sim-small" x={X(80)} y={Y(66)} textAnchor="middle">
              N = Z
            </text>
            {STABLES.map(([z, n]) => (
              <circle key={`${z}-${n}`} className="firm-dot" cx={X(z)} cy={Y(n)} r={1.9} />
            ))}
            {at && <circle className="here-dot" cx={X(at[0])} cy={Y(at[1])} r={5} />}
            <path className="line axis" d={`M${x0} ${y1 - 6}V${y0}H${x1}`} />
            {[0, 20, 40, 60, 80].map((z) => (
              <text key={z} className="sim-small" x={X(z)} y={y0 + 13} textAnchor="middle">
                {z}
              </text>
            ))}
            {[50, 100, 150].map((n) => (
              <text key={n} className="sim-small" x={x0 - 5} y={Y(n) + 4} textAnchor="end">
                {n}
              </text>
            ))}
            <text className="sim-small" x={x1} y={h - 4} textAnchor="end">
              protoneja Z
            </text>
            <text className="sim-small" x={x0 + 5} y={11}>
              neutroneja N
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** A nucleus throws something out. `t`: 0…1 */
export function DecayView({ Z, A, d, t, label }: { Z: number; A: number; d: Decay; t: number; label: string }) {
  return (
    <Stage height={230} label={label} className="sim-nuclei">
      {(w, h) => {
        const r = clamp(68 / (0.92 * Math.sqrt(A)), 3.9, 11)
        const [cx, cy] = [Math.min(w * 0.32, 130), h / 2]
        const done = t > 0.3
        const [z, a] = done ? daughter(Z, A, d) : [Z, A]
        const s = clamp((t - 0.3) / 0.7, 0, 1)
        const shake = !done && t > 0.05 ? 2 * Math.sin(t * 160) : 0
        const far = w - cx + 40
        return (
          <>
            {done && t < 1 && d === 'a' && <Cluster Z={2} N={2} x={cx + 50 + far * s * 0.9} y={cy - 26 - 34 * s} r={r} />}
            {done && t < 1 && (d === 'b-' || d === 'b+') && (
              <>
                <g transform={`translate(${cx + 40 + far * s * 1.1} ${cy - 22 - 50 * s})`}>
                  <circle className={d === 'b-' ? 'electron' : 'positron'} r={6} />
                  {cx + 40 + far * s * 1.1 < w - 14 && (
                    <text className="sim-small strong" y={-12} textAnchor="middle">
                      {d === 'b-' ? 'e⁻' : 'e⁺'}
                    </text>
                  )}
                </g>
                <g transform={`translate(${cx + 40 + far * s * 1.3} ${cy + 26 + 50 * s})`}>
                  <circle className="ghostly" r={4.5} />
                  {cx + 40 + far * s * 1.3 < w - 42 && (
                    <text className="sim-small" y={18} textAnchor="middle">
                      {d === 'b-' ? 'antineutriino' : 'neutriino'}
                    </text>
                  )}
                </g>
              </>
            )}
            {done && t < 1 && d === 'g' && <Packet x={cx + 60 + far * s} y={cy - 6} nm={395} size={1.4} />}
            {d === 'g' && !done && <circle className="excited" cx={cx} cy={cy} r={r * 0.92 * Math.sqrt(A) + 8} />}
            <Cluster Z={z} N={a - z} x={cx + shake} y={cy} r={r} flip={(d === 'b-' || d === 'b+') && t > 0.2 && t < 0.42} />
            <Sign Z={z} A={a} x={cx - 24} y={h - 14} size={26} hide={false} />
          </>
        )
      }}
    </Stage>
  )
}

/** The part of the chart around a nucleus, with the step that a decay makes. `t`: 0…1 */
export function StepChart({ Z, A, d, t, label }: { Z: number; A: number; d: Decay; t: number; label: string }) {
  return (
    <Stage height={230} label={label} className="sim-nuclei">
      {(w, h) => {
        const N = A - Z
        const [cols, rows] = [5, 5]
        const s = Math.min((w - 40) / cols, (h - 34) / rows)
        const [x0, y0] = [(w - cols * s) / 2 + 12, h - 22]
        const [z0, n0] = [Z - 3, N - 3]
        const at = (z: number, n: number): [number, number] => [x0 + (z - z0 + 0.5) * s, y0 - (n - n0 + 0.5) * s]
        const [dz, da] = daughter(Z, A, d)
        const [a, b] = [at(Z, N), at(dz, da - dz)]
        const k = clamp((t - 0.3) / 0.35, 0, 1)
        const shown = t >= 0.65
        const cell = (z: number, n: number, kind: string, text: boolean) => {
          const [x, y] = at(z, n)
          return (
            <g key={kind}>
              <rect className={`cellbox ${kind}`} x={x - s / 2 + 1} y={y - s / 2 + 1} width={s - 2} height={s - 2} rx={4} />
              {text && (
                <text className="sim-small strong" x={x} y={y + 4} textAnchor="middle">
                  {symbol(z)}-{z + n}
                </text>
              )}
            </g>
          )
        }
        return (
          <>
            {Array.from({ length: cols * rows }, (_, i) => (
              <rect key={i} className="cellbox" x={x0 + (i % cols) * s + 1} y={y0 - (Math.floor(i / cols) + 1) * s + 1} width={s - 2} height={s - 2} rx={4} />
            ))}
            {cell(Z, N, 'from', true)}
            {d !== 'g' && shown && cell(dz, da - dz, 'to', true)}
            {d !== 'g' && k > 0 && (
              <g transform={`translate(${a[0]} ${a[1]}) rotate(${(Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI})`}>
                <path className="leap" d={`M14 0H${14 + (Math.hypot(b[0] - a[0], b[1] - a[1]) - 28) * k}m-7-5l7 5-7 5`} />
              </g>
            )}
            {Array.from({ length: cols }, (_, i) => (
              <text key={i} className="sim-small" x={x0 + (i + 0.5) * s} y={y0 + 13} textAnchor="middle">
                {z0 + i}
              </text>
            ))}
            {Array.from({ length: rows }, (_, i) => (
              <text key={i} className="sim-small" x={x0 - 5} y={y0 - (i + 0.5) * s + 4} textAnchor="end">
                {n0 + i}
              </text>
            ))}
            <text className="sim-small" x={x0 + cols * s + 6} y={y0 + 13}>
              Z
            </text>
            <text className="sim-small" x={x0 - 5} y={10} textAnchor="end">
              N
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** A decay chain on the chart, up to its k-th nucleus */
export function ChainView({ chain, k, label }: { chain: { Z: number; A: number; d?: Decay; half: string }[]; k: number; label: string }) {
  return (
    <Stage height={330} label={label} className="sim-nuclei">
      {(w, h) => {
        const [x0, x1, y0, y1] = [44, w - 36, h - 34, 30]
        const X = (Z: number) => x0 + ((Z - 81) / 10) * (x1 - x0)
        const Y = (A: number) => y0 - ((A - 206) / 28) * (y0 - y1)
        return (
          <>
            <path className="grid" d={[82, 84, 86, 88, 90].map((z) => `M${X(z)} ${y0}V${y1 - 8}`).join('') + [208, 212, 216, 220, 224, 228, 232].map((a) => `M${x0} ${Y(a)}H${x1}`).join('')} />
            {chain.slice(0, k).map((n, i) => {
              const m = chain[i + 1]
              const [ax, ay, bx, by] = [X(n.Z), Y(n.A), X(m.Z), Y(m.A)]
              const L = Math.hypot(bx - ax, by - ay)
              const [ux, uy] = [(bx - ax) / L, (by - ay) / L]
              return <path key={i} className={`leap ${n.d === 'a' ? 'alpha' : 'beta'}`} d={`M${ax + ux * 8} ${ay + uy * 8}L${bx - ux * 9} ${by - uy * 9}`} />
            })}
            {chain.slice(0, k + 1).map((n, i) => {
              // a phone has room for the names of the ends and of the present nucleus only
              const narrow = w < 480
              const left = !!n.d && chain[i - 1]?.d === 'a'
              return (
                <g key={i}>
                  <circle className={`station${i === k ? ' here' : ''}`} cx={X(n.Z)} cy={Y(n.A)} r={i === k ? 7 : 5} />
                  {(!narrow || i === k || i === 0) && (
                    <text className="sim-small strong" x={X(n.Z) + (left ? -9 : 9)} y={Y(n.A) + (n.d ? -8 : 15)} textAnchor={left ? 'end' : 'start'}>
                      {symbol(n.Z)}-{n.A}
                    </text>
                  )}
                </g>
              )
            })}
            <path className="line axis" d={`M${x0} ${y1 - 12}V${y0}H${x1}`} />
            {[82, 84, 86, 88, 90].map((z) => (
              <text key={z} className="sim-small" x={X(z)} y={y0 + 14} textAnchor="middle">
                {z}
              </text>
            ))}
            {[208, 216, 224, 232].map((a) => (
              <text key={a} className="sim-small" x={x0 - 6} y={Y(a) + 4} textAnchor="end">
                {a}
              </text>
            ))}
            <text className="sim-small" x={x1} y={h - 4} textAnchor="end">
              järjestysluku Z
            </text>
            <text className="sim-small" x={4} y={12}>
              massaluku A
            </text>
          </>
        )
      }}
    </Stage>
  )
}

const FOIL = 560
/** Alpha particles hit a thin gold foil in the middle of a ring that shows where they go. `n`: how many so far */
export function FoilView({ n, label }: { n: number; label: string }) {
  const all = useMemo(() => Array.from({ length: 700 }, (_, i) => scattered(i, FOIL, 5.5)), [])
  return (
    <Stage height={290} label={label} className="sim-night sim-quanta">
      {(w, h) => {
        const R = Math.min(w / 2 - 26, h / 2 - 18)
        const [cx, cy] = [w / 2 + 6, h / 2]
        const spot = (deg: number): [number, number] => {
          const a = (deg * Math.PI) / 180
          return [cx + R * Math.cos(a), cy - R * Math.sin(a)]
        }
        return (
          <>
            <circle className="ringwall" cx={cx} cy={cy} r={R + 4} />
            <rect className="gun" x={cx - R - 24} y={cy - 13} width={34} height={26} rx={4} />
            <path className="beam" d={`M${cx - R + 12} ${cy}H${cx - 5}`} />
            {n > 0 &&
              all.slice(Math.max(0, n - 14), n).map((deg, i) => {
                const [x, y] = spot(deg)
                return <path key={i} className="ray" d={`M${cx + 3} ${cy}L${x} ${y}`} />
              })}
            {/* most of them hit nearly the same place: one path for all of these */}
            <path
              className="glints"
              d={all
                .slice(0, n)
                .filter((deg) => Math.abs(deg) <= 90)
                .map((deg) => `M${spot(deg).map((v) => v.toFixed(1)).join(' ')}h0`)
                .join('')}
            />
            {all.slice(0, n).map((deg, i) => {
              if (Math.abs(deg) <= 90) return null
              const [x, y] = spot(deg)
              return <circle key={i} className="glint back" cx={x} cy={y} r={5} />
            })}
            <rect className="goldfoil" x={cx - 3} y={cy - 40} width={6} height={80} rx={1} />
            <text className="sim-small" x={cx} y={cy + 58} textAnchor="middle">
              kultakalvo
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** One alpha particle near one gold nucleus. `b`: how far from the middle it is aimed (fm), `t`: 0…1, `old`: earlier aims */
export function NearView({ b, t, old = [], label }: { b: number; t: number; old?: number[]; label: string }) {
  const FAR = 210
  const way = useMemo(() => flight(b, 5.5, FAR), [b])
  return (
    <Stage height={290} label={label} className="sim-night sim-quanta">
      {(w, h) => {
        const k = Math.min(w / (2 * 165), 1.15)
        const [cx, cy] = [w * 0.58, h / 2]
        const P = ([x, y]: [number, number]) => `${(cx + x * k).toFixed(1)} ${(cy - y * k).toFixed(1)}`
        const n = Math.max(1, Math.round(t * (way.length - 1)))
        const now = way[n]
        const start = way[0]
        return (
          <>
            {old.map((o) => (
              <path key={o} className="track old" d={`M0 ${cy - o * k}L${flight(o, 5.5, FAR).map(P).join('L')}`} />
            ))}
            <path className="aim" d={`M0 ${cy - b * k}H${w}`} />
            {t > 0 && <path className="track" d={`M0 ${cy - b * k}L${way.slice(0, n + 1).map(P).join('L')}`} />}
            <circle className="goldcore" cx={cx} cy={cy} r={8} />
            <text className="sim-small" x={cx + 13} y={cy + 20}>
              kultaydin
            </text>
            <g transform={`translate(${P(t > 0 ? now : [Math.max(start[0], (12 - cx) / k), b])})`}>
              <circle className="alpha-dot" r={6} />
            </g>
            {t >= 1 && (
              <text className="sim-small strong" x={12} y={20}>
                kääntyi {fi(turned(b, 5.5))}°
              </text>
            )}
          </>
        )
      }}
    </Stage>
  )
}

/** How many particles there are with each energy. `list`: MeV, `max`: end of the axis */
export function EnergyCount({ list, max, Q, name, label }: { list: number[]; max: number; /** MeV set free in every decay */ Q: number; name: string; label: string }) {
  const BINS = 28
  const bins = Array.from({ length: BINS }, () => 0)
  for (const E of list) bins[Math.min(BINS - 1, Math.floor((E / max) * BINS))]++
  const top = Math.max(20, ...bins)
  return (
    <Stage height={250} label={label} className="sim-nuclei">
      {(w, h) => {
        const [x0, x1, y0, y1] = [18, w - 18, h - 40, 34]
        const X = (E: number) => x0 + (E / max) * (x1 - x0)
        const ticks = max > 3 ? [0, 2, 4, 6, 8] : [0, 0.2, 0.4, 0.6, 0.8, 1, 1.2]
        return (
          <>
            <text className="sim-small strong" x={x0} y={14}>
              {name}
            </text>
            {bins.map((n, i) => (n ? <rect key={i} className="count-bar" x={x0 + (i * (x1 - x0)) / BINS + 0.8} y={y0 - (n / top) * (y0 - y1)} width={(x1 - x0) / BINS - 1.6} height={(n / top) * (y0 - y1)} /> : null))}
            <path className="even" d={`M${X(Q)} ${y0}V${y1 - 8}`} />
            <text className="sim-small" x={X(Q) - 5} y={y1 - 2} textAnchor="end">
              vapautuva energia
            </text>
            <path className="line axis" d={`M${x0} ${y0}H${x1}`} />
            {ticks
              .filter((E) => E <= max)
              .map((E) => (
                <g key={E}>
                  <path className="line axis" d={`M${X(E)} ${y0}v5`} />
                  <text className="sim-small" x={X(E)} y={y0 + 18} textAnchor="middle">
                    {fi(E, max > 3 ? 0 : 1)}
                  </text>
                </g>
              ))}
            <text className="sim-small" x={x1} y={h - 6} textAnchor="end">
              hiukkasen liike-energia (MeV)
            </text>
          </>
        )
      }}
    </Stage>
  )
}
