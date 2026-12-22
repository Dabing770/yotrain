import { fi } from '../format'
import { solve, type Wire } from '../physics/circuit'
import type { Way } from '../physics/battery'
import { Stage } from '../player/Svg'
import { Board, type Placed } from './Board'

/** The front of a car in the dark. `light`: 1 as usual, 0 out. */
export function CarAtNight({ light, crank, t, label }: { light: number; /** the starter turns */ crank?: boolean; t: number; label: string }) {
  const shake = crank ? Math.sin(t * 70) * 1.1 : 0
  return (
    <Stage height={230} label={label} className="sim-night sim-front">
      {(w, h) => {
        const cx = w / 2
        const road = h - 46
        const k = Math.min(1.1, w / 360)
        return (
          <>
            <defs>
              <radialGradient id="beam">
                <stop offset="0" stopColor="#fff8d8" />
                <stop offset=".22" stopColor="#ffe9a0" stopOpacity=".85" />
                <stop offset="1" stopColor="#ffdf7a" stopOpacity="0" />
              </radialGradient>
            </defs>
            <path className="road" d={`M0 ${road}H${w}V${h}H0z`} />
            {[-1, 1].map((q) => (
              <ellipse key={q} cx={cx + q * 74 * k} cy={road + 20} rx={92 * k} ry={17} fill="url(#beam)" opacity={0.75 * light} />
            ))}
            <g transform={`translate(${cx} ${road + 6 + shake}) scale(${k})`} aria-hidden>
              <path className="tyre" d="M-96-12h26v18h-26zM70-12h26v18h-26z" />
              <path className="roof" d="M-66-84C-60-122-52-130-36-132H36C52-130 60-122 66-84z" />
              <path className="glass" d="M-56-86C-51-114-46-121-34-122H34C46-121 51-114 56-86z" />
              <path className="paint" d="M-104-10V-58Q-104-80-80-84H80Q104-80 104-58V-10Q104-4 96-4H-96Q-104-4-104-10z" />
              <path className="grille" d="M-40-56h80v18q0 8-8 8h-64q-8 0-8-8z" />
              <path className="bar" d="M-34-49h68M-34-42h68" />
              <rect className="plate" x={-30} y={-24} width={60} height={14} rx={2} />
              <circle className="lens" cx={-74} cy={-52} r={17} />
              <circle className="lens" cx={74} cy={-52} r={17} />
            </g>
            {[-1, 1].map((q) => (
              <g key={q} transform={`translate(${cx + q * 74 * k} ${road + 6 + shake - 52 * k})`}>
                <circle r={(26 + 62 * Math.min(1.15, light)) * k} fill="url(#beam)" opacity={Math.min(1, 0.25 + 0.8 * light)} />
                <circle r={11 * k} fill="#fffbe6" opacity={Math.min(1, 0.2 + light)} />
              </g>
            ))}
          </>
        )
      }}
    </Stage>
  )
}

/** A battery drawn as what it is inside, a load, and the two meters. */
const LOOP: Wire[] = [
  ['E.a', 'R.a'],
  ['R.b', 'A.a'],
  ['A.b', 'S.b'],
  ['E.b', 'S.a'],
  ['V.a', 'E.a'],
  ['V.b', 'S.b'],
]
const [LEFT, RIGHT, TOP, MID, LOW] = [0.08, 0.92, 0.125, 0.42, 0.765]
const CORNERS: [number, number][][] = [
  [[LEFT, LOW], [LEFT, TOP]],
  [],
  [[RIGHT, TOP], [RIGHT, LOW]],
  [],
  [[LEFT, MID], [LEFT, LOW]],
  [[RIGHT, MID], [RIGHT, LOW]],
]
export function SourceBoard({ E, Rs, R, known, load, hot, pace = 26, label }: {
  E: number
  Rs: number
  R: number
  /** its own values are written beside the parts */
  known?: boolean
  /** "4,0 Ω" */
  load: string
  /** W, at which a resistor glows brightest */
  hot?: number
  pace?: number
  label: string
}) {
  const parts: Placed[] = [
    { id: 'E', kind: 'battery', U: E, x: 0.31, y: LOW, name: 'E', value: known ? `${fi(E, 1)} V` : '?' },
    { id: 'S', kind: 'resistor', R: Rs, x: 0.69, y: LOW, name: 'Rₛ', value: known ? `${fi(Rs, 2)} Ω` : '?', full: hot },
    { id: 'R', kind: 'resistor', R: Math.max(R, 1e-4), x: 0.33, y: TOP, name: R > 0 ? 'kuorma' : 'johto', value: load, full: hot },
    { id: 'A', kind: 'ammeter', x: 0.7, y: TOP, name: 'virtamittari' },
    { id: 'V', kind: 'voltmeter', x: 0.5, y: MID, name: 'jännitemittari' },
  ]
  return <Board parts={parts} wires={LOOP} via={CORNERS} frames={[{ x: 0.13, y: 0.612, w: 0.74, h: 0.37, name: 'akku' }]} solution={solve(parts, LOOP)} pace={pace} height={340} label={label} />
}

/** A charger against a battery, + to +. */
const AGAINST: Wire[] = [
  ['C.a', 'E.a'],
  ['C.b', 'A.a'],
  ['A.b', 'S.b'],
  ['E.b', 'S.a'],
]
const [HIGH, DOWN] = [0.14, 0.745]
const AROUND: [number, number][][] = [[[LEFT, HIGH], [LEFT, DOWN]], [], [[RIGHT, HIGH], [RIGHT, DOWN]], []]
export function ChargeBoard({ U, E, Rs, quiet, label }: { U: number; E: number; Rs: number; /** not told yet which way the current goes */ quiet?: boolean; label: string }) {
  const parts: Placed[] = [
    { id: 'C', kind: 'battery', U, x: 0.31, y: HIGH, name: 'laturi', value: `${fi(U, 1)} V` },
    { id: 'A', kind: 'ammeter', x: 0.7, y: HIGH, name: 'virtamittari' },
    { id: 'E', kind: 'battery', U: E, x: 0.31, y: DOWN, name: 'E', value: `${fi(E, 1)} V` },
    { id: 'S', kind: 'resistor', R: Rs, x: 0.69, y: DOWN, name: 'Rₛ', value: `${fi(Rs, 2)} Ω` },
  ]
  const c = solve(parts, AGAINST)
  // into the + of the battery
  const I = c.wires[0]
  return (
    <Board
      parts={parts}
      wires={AGAINST}
      via={AROUND}
      still={quiet}
      frames={[{ x: 0.13, y: 0.575, w: 0.74, h: 0.4, name: quiet || Math.abs(I) < 0.05 ? 'akku' : I > 0 ? 'akku latautuu' : 'akku purkautuu' }]}
      solution={c}
      pace={11}
      height={312}
      label={label}
    />
  )
}

/** Someone rides an electric bicycle. `charge`: 0…1; `x`: metres gone. */
export function BikeView({ charge, x, on, label }: { charge: number; x: number; on: boolean; label: string }) {
  return (
    <Stage height={216} label={label} className="sim-bike">
      {(w, h) => {
        const floor = h - 34
        const cx = w * 0.5
        const turn = (x / 0.34) * 57.3
        const legs = on ? (x * 90) % 360 : 40
        const foot = (deg: number) => ({ x: 2 + 9 * Math.cos((deg * Math.PI) / 180), y: -20 + 9 * Math.sin((deg * Math.PI) / 180) })
        const bars = Math.ceil(charge * 5 - 1e-6)
        return (
          <>
            {Array.from({ length: Math.ceil(w / 130) + 2 }, (_, i) => {
              const at = ((i * 130 - x * 26) % (w + 160) + w + 160) % (w + 160) - 70
              return (
                <g key={i} transform={`translate(${at} ${floor})`} aria-hidden>
                  <path className="trunk" d="M-3 0h6v-26h-6z" />
                  <path className="leaves" d={i % 2 ? 'M0-84l22 62h-44z' : 'M0-96c26 0 30 34 16 52q-16 18-32 0C-30-62-26-96 0-96z'} />
                </g>
              )
            })}
            <path className="road" d={`M0 ${floor}H${w}V${h}H0z`} />
            <path className="mark" d={`M${-((x * 60) % 60)} ${floor + 17}H${w}`} />
            <g transform={`translate(${cx} ${floor}) scale(1.18)`} aria-hidden>
              {[-30, 36].map((q) => (
                <g key={q} transform={`translate(${q} -18)`}>
                  <circle className="tyre" r={17} />
                  <g transform={`rotate(${turn % 360})`}>
                    <path className="spoke" d="M-16 0H16M0-16V16M-11-11L11 11M11-11L-11 11" />
                  </g>
                </g>
              ))}
              <path className="tube" d="M-30-18L-12-46L26-48L2-20L-12-46M2-20L-30-18M26-48L36-18M24-56L27-46M-14-50L-12-46" />
              <path className="pack" d="M-4-34L12-48L18-42L2-27z" />
              <path className="saddle" d="M-22-52h15" />
              <path className="tube" d="M24-56l8-2" />
              {[180, 0].map((d) => {
                const f = foot(legs + d)
                return <path key={d} className={d ? 'leg far' : 'leg'} d={`M-13-53L${(f.x + 12) / 1.2} ${(f.y - 48) / 2 - 2}L${f.x} ${f.y}h5`} />
              })}
              <path className="coat" d="M-13-55L0-80" />
              <path className="arm" d="M0-77L12-64L29-58" />
              <circle className="face" cx={7} cy={-92} r={8.5} />
              <path className="helmet" d="M-3-93a10 10 0 0 1 19-4l-19 4z" />
            </g>
            <g transform={`translate(${w - 96} 16)`} aria-hidden className={charge < 0.21 ? 'gauge low' : 'gauge'}>
              <rect className="shell" width={74} height={30} rx={6} />
              <rect className="cap" x={75} y={9} width={5} height={12} rx={2} />
              {Array.from({ length: bars }, (_, i) => (
                <rect key={i} className="cell" x={5 + i * 13} y={5} width={11} height={20} rx={2} />
              ))}
            </g>
            <text className="sim-small strong" x={w - 106} y={36} textAnchor="end">
              {fi(charge * 100)} %
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** Finger batteries in a row or side by side, and a lamp. */
export function CellsView({ n, way, light, label }: { n: number; way: Way; light: number; label: string }) {
  return (
    <Stage height={250} label={label} className="sim-cells">
      {(w, h) => {
        // no wider than it needs to be
        const wide = Math.min(w, 470)
        const edge = (w - wide) / 2
        const lamp = { x: edge + wide - 62, y: h / 2 }
        const [L, D] = [Math.min(78, (wide - 144) / 4), wide < 400 ? 26 : 32]
        const cell = (x: number, y: number, i: number) => (
          <g key={i} transform={`translate(${x} ${y})`} aria-hidden>
            <rect className="can" x={-L / 2} y={-D / 2} width={L - 5} height={D} rx={4} />
            <rect className="gold" x={-L / 2} y={-D / 2} width={L * 0.3} height={D} rx={4} />
            <rect className="knob" x={-L / 2 - 4} y={-5} width={5} height={10} rx={2} />
            <text className="sign" x={-L / 2 + 5} y={5}>
              +
            </text>
          </g>
        )
        const [x0, y1] = [edge + 24, h - 40]
        const series = way === 'series'
        const width = series ? n * L : L
        const mid = series ? (x0 + lamp.x) / 2 : x0 + 42 + L / 2
        const ys = series ? [y1] : Array.from({ length: n }, (_, i) => h / 2 + (i - (n - 1) / 2) * 44)
        const wire = series
          ? `M${mid - width / 2 - 4} ${y1}H${x0}V30H${lamp.x}V${lamp.y - 26}M${mid + width / 2 - 4} ${y1}H${lamp.x}V${lamp.y + 26}`
          : ys.map((y) => `M${mid - L / 2} ${y}H${x0 + 8}M${mid + L / 2 - 6} ${y}H${mid + L / 2 + 24}`).join('') + `M${x0 + 8} ${ys[n - 1]}V22H${lamp.x}V${lamp.y - 26}M${mid + L / 2 + 24} ${ys[0]}V${h - 18}H${lamp.x}V${lamp.y + 26}`
        return (
          <>
            <path className="lead" d={wire} />
            {series ? Array.from({ length: n }, (_, i) => cell(mid - width / 2 + L / 2 + i * L, y1, i)) : ys.map((y, i) => cell(mid, y, i))}
            <circle className="halo" cx={lamp.x} cy={lamp.y - 3} r={24 + 26 * Math.min(1.2, light)} style={{ opacity: Math.min(0.9, light) }} />
            <path className="bulb" d={`M${lamp.x - 9} ${lamp.y + 14}C${lamp.x - 9} ${lamp.y + 6} ${lamp.x - 19} ${lamp.y + 2} ${lamp.x - 19} ${lamp.y - 9}a19 19 0 0 1 38 0C${lamp.x + 19} ${lamp.y + 2} ${lamp.x + 9} ${lamp.y + 6} ${lamp.x + 9} ${lamp.y + 14}z`} style={light > 0.02 ? { fill: `color-mix(in srgb, #ffd23f ${Math.round(100 * Math.min(1, light))}%, var(--surface))` } : undefined} />
            <rect className="base" x={lamp.x - 9} y={lamp.y + 14} width={18} height={13} rx={2} />
          </>
        )
      }}
    </Stage>
  )
}
