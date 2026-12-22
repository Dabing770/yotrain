import { useMemo } from 'react'
import { fi } from '../format'
import { around, domains, magnetLines, needle, type Magnet, type Stuff } from '../physics/magnet'
import { dice } from '../physics/noise'
import { Arrow, Grab, Stage } from '../player/Svg'

/** A bar magnet: the N half red, the S half light. `hidden`: which end is which is not told. `l`, `t`: whole length and height */
export function Bar({ x, y, a = 0, l = 120, t = 32, hidden, left, right }: { x: number; y: number; a?: number; l?: number; t?: number; hidden?: boolean; /** letters of the ends instead of S and N */ left?: string; right?: string }) {
  const turned = Math.cos((a * Math.PI) / 180) < -0.01
  const text = (at: number, s: string, dark: boolean) => (
    <text className={dark ? 'pole dark' : 'pole'} textAnchor="middle" transform={`translate(${at} 0) rotate(${turned ? 180 : 0})`} y={6}>
      {s}
    </text>
  )
  return (
    <g className={`bar-magnet${hidden ? ' hidden' : ''}`} transform={`translate(${x} ${y}) rotate(${a})`}>
      <rect className="south" x={-l / 2} y={-t / 2} width={l / 2} height={t} />
      <rect className="north" x={0} y={-t / 2} width={l / 2} height={t} />
      <rect className="rim" x={-l / 2} y={-t / 2} width={l} height={t} rx={2} />
      {!hidden && text(-l / 2 + 14, left ?? 'S', true)}
      {!hidden && text(l / 2 - 14, right ?? 'N', false)}
    </g>
  )
}

/** A compass; the red end of the needle is its N end. `a`: degrees clockwise, 0: to the right */
export function Compass({ x, y, a, r = 17, loose }: { x: number; y: number; a: number; r?: number; /** nothing turns it */ loose?: boolean }) {
  return (
    <g className="compass" transform={`translate(${x} ${y})`}>
      <circle className="case" r={r} />
      <g transform={`rotate(${a})`} className={loose ? 'loose' : undefined}>
        <path className="red" d={`M0 ${-r * 0.26}L${r * 0.84} 0L0 ${r * 0.26}z`} />
        <path className="grey" d={`M0 ${-r * 0.26}L${-r * 0.84} 0L0 ${r * 0.26}z`} />
      </g>
      <circle className="pin" r={1.8} />
    </g>
  )
}

/** Two magnets end to end; the right one stands on wheels. `same`: like poles face each other. */
export function PairView({ same, way, label }: { same: boolean; /** 1: the left magnet has its N end to the right */ way: number; label: string }) {
  return (
    <Stage height={170} label={label} className="sim-magnet">
      {(w, h) => {
        const y = h - 58
        const x = w / 2 - 74
        const l = 116
        const at = same ? w / 2 + 88 : x + l + 5
        const facing = way > 0 ? 180 : 0
        return (
          <>
            <path className="desk" d={`M0 ${h - 20}H${w}`} />
            <rect className="stand" x={x - 24} y={y + 16} width={48} height={22} rx={3} />
            <Bar x={x} y={y} a={way > 0 ? 0 : 180} l={l} />
            <g className="rolls" style={{ transform: `translateX(${at}px)` }}>
              <rect className="cart" x={-44} y={y + 16} width={88} height={9} rx={3} />
              <circle className="wheel" cx={-27} cy={y + 31} r={7} />
              <circle className="wheel" cx={27} cy={y + 31} r={7} />
              <Bar x={0} y={y} a={same ? facing : 180 - facing} l={l} />
              <Arrow x={0} y={y - 32} dx={same ? 58 : -58} dy={0} kind="pull" label="F" at={same ? 'side' : 'other'} />
            </g>
          </>
        )
      }}
    </Stage>
  )
}

/** The two halves of a broken magnet and a compass over one of the four ends. */
export function PiecesView({ way, spot, told, label }: { way: number; spot: number; /** the letters of the new ends */ told: boolean; label: string }) {
  return (
    <Stage height={190} label={label} className="sim-magnet">
      {(w, h) => {
        const l = Math.min(112, w * 0.29)
        const gap = Math.min(96, w * 0.24)
        const y = h - 50
        const [c1, c2] = [w / 2 - gap / 2 - l / 2, w / 2 + gap / 2 + l / 2]
        const ends = [c1 - l / 2, c1 + l / 2, c2 - l / 2, c2 + l / 2]
        const list: Magnet[] = [c1, c2].map((x) => ({ x, y, a: way > 0 ? 0 : 180, l: l / 2 - 5 }))
        const at = { x: ends[spot] + (spot % 2 ? -5 : 5), y: y - 62 }
        const names = way > 0 ? ['S', 'N'] : ['N', 'S']
        return (
          <>
            {[c1, c2].map((x, i) => (
              <g key={i}>
                <Bar x={x} y={y} a={way > 0 ? 0 : 180} l={l} hidden />
                {/* the old ends keep their letters */}
                <text className="pole end" x={x - l / 2 + 15} y={y + 6} textAnchor="middle">
                  {i === 0 || told ? names[0] : '?'}
                </text>
                <text className="pole end" x={x + l / 2 - 15} y={y + 6} textAnchor="middle">
                  {i === 1 || told ? names[1] : '?'}
                </text>
              </g>
            ))}
            <path className="crack" d={`M${ends[1]} ${y - 16}l5 8-6 8 6 8-5 8M${ends[2]} ${y - 16}l-5 8 6 8-6 8 5 8`} />
            <Compass x={at.x} y={at.y} r={26} a={needle(around(list, at.x, at.y))} />
            {ends.map((x, i) => (
              <text key={i} className={`sim-small${i === spot ? ' strong' : ''}`} x={x + (i % 2 ? -5 : 5)} y={y + 37} textAnchor="middle">
                {i + 1}
              </text>
            ))}
          </>
        )
      }}
    </Stage>
  )
}

/** Magnets from above, with a compass to move around. Lengths in units of the picture: 6 wide, 4.4 high, (0, 0) in the middle, y down. */
export const MAP = { w: 6, h: 4.4 }
const BODY = 0.2
/** The nearest place outside the magnets, also for one that is turned */
export function outside(list: Magnet[], p: { x: number; y: number }, room = 0.27): { x: number; y: number } {
  let { x, y } = p
  for (const m of list) {
    const a = (m.a * Math.PI) / 180
    const [dx, dy] = [x - m.x, y - m.y]
    const u = dx * Math.cos(a) + dy * Math.sin(a)
    const v = -dx * Math.sin(a) + dy * Math.cos(a)
    const [bu, bv] = [m.l + 0.16 + room, BODY + room]
    if (Math.abs(u) >= bu || Math.abs(v) >= bv) continue
    // out of the side that is nearer
    const [nu, nv] = bu - Math.abs(u) < bv - Math.abs(v) ? [Math.sign(u || 1) * bu, v] : [u, Math.sign(v || -1) * bv]
    x = m.x + nu * Math.cos(a) - nv * Math.sin(a)
    y = m.y + nu * Math.sin(a) + nv * Math.cos(a)
  }
  return { x, y }
}
export function MagnetMap({ list, hidden, compass, onCompass, marks, lines, loose, P, height = 320, label }: {
  list: Magnet[]
  hidden?: boolean
  compass?: { x: number; y: number }
  onCompass?: (at: { x: number; y: number }, live: boolean) => void
  /** needles left behind */
  marks?: { x: number; y: number }[]
  lines?: boolean
  /** the needle feels nothing here */
  loose?: boolean
  /** a place to think about */
  P?: { x: number; y: number }
  height?: number | ((w: number) => number)
  label: string
}) {
  const key = list.map((m) => [m.x, m.y, m.a, m.l, m.q].join()).join(' ')
  const paths = useMemo(() => (lines ? magnetLines(list, { x0: -MAP.w / 2, x1: MAP.w / 2, y0: -MAP.h / 2, y1: MAP.h / 2 }) : []), [key, lines])
  return (
    <Stage height={height} label={label} className="sim-magnet">
      {(w, h) => {
        const px = Math.min(w / MAP.w, h / MAP.h)
        const [X, Y] = [(x: number) => w / 2 + x * px, (y: number) => h / 2 + y * px]
        const way = (p: { x: number; y: number }) => needle(around(list, p.x, p.y))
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
            {list.map((m, i) => (
              <Bar key={i} x={X(m.x)} y={Y(m.y)} a={m.a} l={(2 * m.l + 0.32) * px} t={2 * BODY * px} hidden={hidden} />
            ))}
            {marks?.map((m, i) => (
              <Compass key={i} x={X(m.x)} y={Y(m.y)} r={12} a={way(m)} />
            ))}
            {P && (
              <g className="place">
                <circle cx={X(P.x)} cy={Y(P.y)} r={13} />
                <text className="sim-small strong" x={X(P.x)} y={Y(P.y) + 5} textAnchor="middle">
                  P
                </text>
              </g>
            )}
            {compass && <Compass x={X(compass.x)} y={Y(compass.y)} r={19} a={way(compass)} loose={loose} />}
            {compass && onCompass && <Grab x={X(compass.x)} y={Y(compass.y)} r={27} value={compass} onMove={(p, from, v) => onCompass({ x: v.x + (p.x - from.x) / px, y: v.y + (p.y - from.y) / px }, true)} onEnd={() => onCompass(compass, false)} />}
          </>
        )
      }}
    </Stage>
  )
}

const CELLS = { nx: 7, ny: 3 }
/** Corners of the domains: a grid that is a little out of shape */
const corner = (i: number, k: number, w: number, h: number): [number, number] => {
  const edge = i === 0 || i === CELLS.nx
  const top = k === 0 || k === CELLS.ny
  return [(i + (edge ? 0 : (dice(5, i * 9 + k) - 0.5) * 0.52)) * (w / CELLS.nx), (k + (top ? 0 : (dice(9, i * 7 + k) - 0.5) * 0.46)) * (h / CELLS.ny)]
}
export const DOMAINS = CELLS.nx * CELLS.ny
/** A magnet comes near a rod. What is inside the rod is drawn much too large. */
export function DomainsView({ stuff, r, share, hot, label }: { stuff: Stuff; /** cm */ r: number; /** 0…1 */ share: number; hot?: boolean; label: string }) {
  return (
    <Stage height={236} label={label} className="sim-magnet">
      {(w, h) => {
        const [x0, x1] = [w * 0.36, w - 14]
        const [top, low] = [26, 130]
        const at = x0 - 6 - (r / 20) * (x0 - 60)
        const list = domains(DOMAINS, share)
        const clips = Math.round(share * 5)
        const [cw, ch] = [x1 - x0, low - top]
        return (
          <>
            <g transform={`translate(${at - 60} ${(top + low) / 2})`}>
              <Bar x={0} y={0} l={120} t={40} left="" />
            </g>
            <rect className={`rod ${stuff}${hot ? ' hot' : ''}`} x={x0} y={top} width={cw} height={ch} rx={3} />
            {stuff !== 'copper' &&
              list.map((a, n) => {
                const [i, k] = [n % CELLS.nx, Math.floor(n / CELLS.nx)]
                const c = [corner(i, k, cw, ch), corner(i + 1, k, cw, ch), corner(i + 1, k + 1, cw, ch), corner(i, k + 1, cw, ch)]
                const [mx, my] = [c.reduce((s, p) => s + p[0], 0) / 4, c.reduce((s, p) => s + p[1], 0) / 4]
                const good = Math.cos((a * Math.PI) / 180)
                return (
                  <g key={n} transform={`translate(${x0} ${top})`}>
                    <path className="domain" style={{ fillOpacity: 0.08 + 0.34 * Math.max(0, good) }} d={`M${c.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L')}z`} />
                    <path className="way" transform={`translate(${mx} ${my}) rotate(${a})`} d="M-10 0H6M10 0L3.500-4.500V4.500z" />
                  </g>
                )
              })}
            {/* paper clips hang from the end */}
            {Array.from({ length: clips }, (_, i) => (
              <path key={i} className="clip" transform={`translate(${x1 - 16 - (i % 3) * 20} ${low + 3 + Math.floor(i / 3) * 27})`} d="M-4 6v14a4 4 0 0 0 8 0V4a5.500 5.500 0 0 0-11 0v15" />
            ))}
            <text className="sim-small strong" x={x0} y={low + 22}>
              {stuff === 'copper' ? 'kupari: ei alkeisalueita' : hot ? 'kuuma teräs' : stuff === 'iron' ? 'rauta' : 'teräs'}
            </text>
            <text className="sim-small" x={x0} y={low + 42}>
              kuva on suurennettu
            </text>
            <text className="sim-small" x={x1} y={h - 8} textAnchor="end">
              klemmareita: {clips}
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** A compass from above and a magnet to the east of it. `a`: degrees from the north */
export function BearingView({ a, r, mark, arrows, label }: { a: number; /** cm */ r: number; mark: number; /** µT: the fields as arrows */ arrows?: { earth: number; magnet: number }; label: string }) {
  return (
    <Stage height={(w) => (w < 480 ? 268 : 290)} label={label} className="sim-magnet">
      {(w, h) => {
        const R = Math.min(88, w * 0.17)
        const [cx, cy] = [R + 26, h / 2 + 8]
        const px = (w - cx - 34) / 42
        const X = (v: number) => cx + v * px
        const rad = (d: number) => ((d - 90) * Math.PI) / 180
        const k = arrows ? (R * 0.8) / Math.hypot(arrows.earth, arrows.magnet) : 0
        return (
          <>
            <g className="compass big">
              <circle className="case" cx={cx} cy={cy} r={R} />
              {Array.from({ length: 36 }, (_, i) => {
                const [c, s] = [Math.cos(rad(i * 10)), Math.sin(rad(i * 10))]
                const q = i % 3 === 0 ? 0.84 : 0.9
                return <path key={i} className={i % 3 === 0 ? 'tick long' : 'tick'} d={`M${cx + R * c} ${cy + R * s}L${cx + R * q * c} ${cy + R * q * s}`} />
              })}
              {[0, 30, 60, 90].map((d) => (
                <text key={d} className="sim-small strong" x={cx + (R + 13) * Math.cos(rad(d))} y={cy + (R + 13) * Math.sin(rad(d)) + 5} textAnchor="middle">
                  {d}°
                </text>
              ))}
              {!arrows && (
                <g transform={`translate(${cx} ${cy}) rotate(${a - 90})`}>
                  <path className="red" d={`M0-7L${R * 0.82} 0L0 7z`} />
                  <path className="grey" d={`M0-7L${-R * 0.82} 0L0 7z`} />
                </g>
              )}
              <circle className="pin" cx={cx} cy={cy} r={3} />
            </g>
            {arrows && (
              <>
                <path className="help" d={`M${cx} ${cy - arrows.earth * k}h${arrows.magnet * k}v${arrows.earth * k}`} />
                <Arrow x={cx} y={cy} dx={0} dy={-arrows.earth * k} kind="N" />
                <Arrow x={cx} y={cy} dx={arrows.magnet * k} dy={0} kind="pull" />
                <Arrow x={cx} y={cy} dx={arrows.magnet * k} dy={-arrows.earth * k} kind="mu" />
              </>
            )}
            <text className="sim-small" x={cx} y={16} textAnchor="middle">
              pohjoinen
            </text>
            <path className="ruler" d={`M${cx} ${h - 14}H${X(42)}${[0, 10, 20, 30, 40].map((v) => `M${X(v)} ${h - 20}v12`).join('')}`} />
            {[10, 20, 30, 40].map((v) => (
              <text key={v} className="sim-small" x={X(v)} y={h - 24} textAnchor="middle">
                {v}
              </text>
            ))}
            <path className="goal" d={`M${X(mark)} ${cy - 34}V${h - 42}`} />
            {/* its middle stands at the distance */}
            <Bar x={X(r)} y={cy} l={Math.max(44, 9 * px)} t={26} left="" right="" />
            <text className="sim-small strong" x={X(r)} y={cy + 32} textAnchor="middle">
              S &nbsp; N
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** Two small magnets that push each other, over a scale that was set to zero before the upper one came. */
export function PushScale({ d, far, mN, label }: { /** cm */ d: number; far: number; /** left out: not measured */ mN?: number; label: string }) {
  return (
    <Stage height={320} label={label} className="sim-chargescale sim-magnet">
      {(w, h) => {
        const cx = w / 2 - 16
        const low = h - 92
        const px = (low - 34) / far
        const y = low - d * px
        const x = cx + 100
        return (
          <>
            <path className="table" d={`M0 ${h - 14}H${w}V${h}H0z`} />
            <g transform={`translate(${cx} ${h - 14})`} aria-hidden>
              <path className="case" d="M-74 0l8-34H66L74 0z" />
              <rect className="pan" x={-58} y={-42} width={116} height={8} rx={3} />
              <rect className="screen" x={-44} y={-26} width={88} height={20} rx={3} />
              <text className="digits" x={38} y={-11} textAnchor="end">
                {mN === undefined ? '?' : fi(mN, mN < 99.5 ? 1 : 0)} mN
              </text>
              <path className="rod" d="M0-42V-68" />
            </g>
            <path className="rod" d={`M${cx - 96} ${h - 14}V${y}H${cx - 12}`} />
            <path className="foot" d={`M${cx - 116} ${h - 14}h40`} />
            <Bar x={cx} y={low} a={-90} l={24} t={34} left="" right="" />
            <Bar x={cx} y={y} a={90} l={24} t={34} left="" right="" />
            <path className="measure" d={`M${x} ${low}V${y}M${x - 6} ${low}h12M${x - 6} ${y}h12M${cx + 24} ${y}H${x - 12}M${cx + 24} ${low}H${x - 12}`} />
            <text className="sim-small strong" x={x + 10} y={(low + y) / 2 + 5}>
              {fi(d, 1)} cm
            </text>
          </>
        )
      }}
    </Stage>
  )
}
