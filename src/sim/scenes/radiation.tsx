import { useId } from 'react'
import { BANDS, bandOf, heatColour, lightColour } from '../physics/radiation'
import { Arrow, Grab, Stage } from '../player/Svg'

const [LEFT, RIGHT] = [-13, 3]
const TONES: { [k: string]: string } = { gamma: '#7a4fb5', xray: '#5a6fc4', uv: '#8f5bd6', infra: '#c4533b', micro: '#b7862c', radio: '#5f8a4c' }
/** All electromagnetic waves on one line. `x`: log₁₀ of the wavelength in metres; `seen`: the bands that have names already */
export function SpectrumBar({ x, onMove, label }: { x: number; onMove?: (x: number, live: boolean) => void; label: string }) {
  const id = useId()
  return (
    <Stage height={186} label={label} className="sim-waves">
      {(w, h) => {
        const pad = 10
        const X = (v: number) => pad + ((v - LEFT) / (RIGHT - LEFT)) * (w - 2 * pad)
        const [top, low] = [78, 126]
        let from = LEFT
        const now = bandOf(10 ** x)
        // the wave gets longer to the right, as far as a picture can show it
        const long = 5 + 62 * ((x - LEFT) / (RIGHT - LEFT)) ** 1.6
        let wave = ''
        for (let i = 0; i <= w; i += 1.5) wave += `${i ? 'L' : 'M'}${i} ${(36 - 17 * Math.sin((i / long) * 2 * Math.PI)).toFixed(1)}`
        return (
          <>
            <defs>
              <linearGradient id={id}>
                {[400, 440, 480, 520, 570, 610, 650, 700].map((nm) => (
                  <stop key={nm} offset={(nm - 400) / 300} stopColor={lightColour(nm)} />
                ))}
              </linearGradient>
            </defs>
            <path className="wave-line" d={wave} />
            {BANDS.map((b, i) => {
              const to = Math.min(RIGHT, b.to === Infinity ? RIGHT : Math.log10(b.to))
              const [a, z] = [X(from), X(to)]
              from = to
              const wide = Math.max(z - a, 7)
              return (
                <g key={b.id} className={b === now ? 'band now' : 'band'}>
                  <rect x={a} y={top} width={wide} height={low - top} style={{ fill: b.id === 'light' ? `url(#${id})` : TONES[b.id] }} />
                  <text className="sim-small" x={(a + z) / 2} y={low + (b.id === 'light' || b.id === 'gamma' ? 40 : 20)} textAnchor="middle">
                    {b.short}
                  </text>
                  {(b.id === 'light' || b.id === 'gamma') && <path className="tie" d={`M${(a + z) / 2} ${low + 3}V${low + 27}`} />}
                  {i > 0 && <path className="cut" d={`M${a} ${top}V${low}`} />}
                </g>
              )
            })}
            <path className="cursor" d={`M${X(x)} ${top - 12}V${low + 6}`} />
            <circle className="knob" cx={X(x)} cy={top - 12} r={8} />
            {onMove && <Grab x={X(x)} y={(top + low) / 2 - 8} w={54} h={low - top + 34} way="ew" value={x} onMove={(p, start, v) => onMove(v + ((p.x - start.x) / (w - 2 * pad)) * (RIGHT - LEFT), true)} onEnd={() => onMove(x, false)} />}
          </>
        )
      }}
    </Stage>
  )
}
export const SPAN = [LEFT, RIGHT]

/** A star in the colour of its surface. `size`: 0…1 of the picture */
export function StarView({ T, size = 0.6, height = 170, label }: { T: number; size?: number; height?: number; label: string }) {
  const id = useId()
  const c = heatColour(T)
  return (
    <Stage height={height} label={label} className="sim-night sim-space">
      {(w, h) => {
        const r = Math.max(6, (h / 2 - 12) * size)
        return (
          <>
            <defs>
              <radialGradient id={id}>
                <stop offset="0" stopColor={c} stopOpacity=".85" />
                <stop offset="1" stopColor={c} stopOpacity="0" />
              </radialGradient>
            </defs>
            {Array.from({ length: 24 }, (_, i) => (
              <circle key={i} className="far-star" cx={((i * 137.5) % 100) * 0.01 * w} cy={((i * 71.3) % 100) * 0.01 * h} r={i % 5 ? 0.9 : 1.5} />
            ))}
            <circle cx={w / 2} cy={h / 2} r={r * 1.75} fill={`url(#${id})`} />
            <circle cx={w / 2} cy={h / 2} r={r} fill={c} />
            <circle cx={w / 2} cy={h / 2} r={r * 0.72} fill="#fff" opacity={0.34} />
          </>
        )
      }}
    </Stage>
  )
}

/** A black plate that can be heated, and a meter that catches its radiation. `share`: 0…1 of the scale */
export function HotPlate({ T, share, label }: { T: number; share: number; label: string }) {
  // dull red begins at about 800 K
  const glow = Math.max(0, Math.min(1, (T - 780) / 420))
  return (
    <Stage height={196} label={label} className="sim-plate-heat">
      {(w, h) => {
        const x = w * 0.2
        const n = 5
        return (
          <>
            <path className="desk" d={`M0 ${h - 16}H${w}`} />
            {glow > 0 && <rect className="glowing" x={x - 12} y={24} width={52} height={h - 52} rx={14} style={{ opacity: glow * 0.7 }} />}
            <rect className="black" x={x} y={34} width={28} height={h - 74} rx={3} style={{ fill: glow > 0 ? `color-mix(in srgb, ${heatColour(Math.max(1000, T))} ${Math.round(glow * 90)}%, #20262b)` : undefined }} />
            <path className="leg" d={`M${x + 14} ${h - 40}V${h - 16}M${x - 8} ${h - 16}h44`} />
            {Array.from({ length: n }, (_, i) => {
              const y = 52 + (i * (h - 110)) / (n - 1)
              const L = 26 + (w * 0.4) * share ** 0.5
              let d = `M${x + 38} ${y}`
              for (let k = 0; k <= L; k += 2) d += `L${x + 38 + k} ${(y - 6 * Math.sin(k * 0.42)).toFixed(1)}`
              return <path key={i} className="radiant" d={d} style={{ opacity: 0.25 + 0.75 * share ** 0.4 }} />
            })}
            <g transform={`translate(${w * 0.82} ${h - 16})`}>
              <path className="leg" d="M0 0V-58M-22 0h44" />
              <rect className="meter-box" x={-20} y={-108} width={42} height={52} rx={6} />
              <circle className="eye" cx={-20} cy={-82} r={9} />
            </g>
          </>
        )
      }}
    </Stage>
  )
}

/** False colour of a thermal camera, from cold to hot: 0…1 */
export const thermal = (k: number) => {
  const stops = [
    [0, 18, 10, 58],
    [0.25, 86, 18, 130],
    [0.5, 196, 48, 90],
    [0.75, 247, 140, 40],
    [1, 255, 246, 178],
  ]
  const v = Math.max(0, Math.min(1, k))
  const i = Math.max(1, stops.findIndex((s) => s[0] >= v))
  const [a, b] = [stops[i - 1], stops[i]]
  const q = (v - a[0]) / (b[0] - a[0])
  return `rgb(${[1, 2, 3].map((n) => Math.round(a[n] + (b[n] - a[n]) * q)).join(' ')})`
}
export type Thing = 'cat' | 'cup' | 'window'
/** A dark room, as an eye or a thermal camera sees it. Temperatures in °C */
export function RoomView({ camera, at, temps, label }: { camera: boolean; at: Thing; temps: { [k in Thing]: number }; label: string }) {
  const tone = (C: number) => (camera ? thermal((C - 2) / 60) : '#0d1420')
  const wall = tone(20)
  const edge = camera ? 'none' : '#1a2536'
  return (
    <Stage height={230} label={label} className="sim-room">
      {(w, h) => {
        const table = h - 62
        const spots = { window: [w * 0.18, 66], cup: [w * 0.56, table - 20], cat: [w * 0.82, h - 52] }
        const [cx, cy] = spots[at]
        return (
          <>
            <rect width={w} height={h} style={{ fill: wall }} />
            <rect x={0} y={h - 24} width={w} height={24} style={{ fill: tone(17), stroke: edge }} />
            <g style={{ fill: tone(temps.window), stroke: camera ? wall : edge }} strokeWidth={4}>
              <rect x={w * 0.18 - 40} y={24} width={80} height={86} />
              <path d={`M${w * 0.18} 24v86M${w * 0.18 - 40} 67h80`} />
            </g>
            <g style={{ fill: tone(19), stroke: edge }}>
              <path d={`M${w * 0.4} ${table}h${w * 0.3}v9h-${w * 0.3}z`} />
              <path d={`M${w * 0.43} ${table + 9}h7v${h - 24 - table - 9}h-7zM${w * 0.66} ${table + 9}h7v${h - 24 - table - 9}h-7z`} />
            </g>
            <g style={{ fill: tone(temps.cup), stroke: edge }}>
              <path d={`M${w * 0.56 - 15} ${table - 32}h30l-3 32h-24z`} />
              <path d={`M${w * 0.56 + 14} ${table - 26}q14 0 10 12-3 8-12 7`} style={{ fill: 'none', stroke: camera ? tone(temps.cup - 12) : edge }} strokeWidth={4} />
              {camera && <ellipse cx={w * 0.56} cy={table - 32} rx={15} ry={4} style={{ fill: tone(temps.cup + 8) }} />}
            </g>
            <g transform={`translate(${w * 0.82} ${h - 24})`} style={{ fill: tone(temps.cat - 4), stroke: edge }}>
              <path d="M-26 0c-6-26 4-46 20-46h8c18 0 26 22 22 46z" />
              <path d="M-17-44l-3-22 11 8h10l11-8-2 22c-2 12-25 12-27 0z" style={{ fill: tone(temps.cat) }} />
              <path d="M22-4c18 2 22-14 12-26" style={{ fill: 'none', stroke: tone(temps.cat - 8) }} strokeWidth={camera ? 7 : 2} />
              {!camera && <path d="M-9-52h3M1-52h3" style={{ stroke: '#46607f' }} strokeWidth={2.5} />}
            </g>
            <g className="cross-hair">
              <circle cx={cx} cy={cy} r={15} />
              <path d={`M${cx - 24} ${cy}h15M${cx + 9} ${cy}h15M${cx} ${cy - 24}v15M${cx} ${cy + 9}v15`} />
            </g>
          </>
        )
      }}
    </Stage>
  )
}

/** The Sun and a ball that takes in light and sends out heat. `gain`, `loss`: 0…1 */
export function PlanetView({ name, tone, gain, loss, label }: { name: string; tone: string; gain: number; loss: number; label: string }) {
  return (
    <Stage height={214} label={label} className="sim-night sim-space">
      {(w, h) => {
        const [cx, cy, r] = [w * 0.66, h / 2, 40]
        return (
          <>
            <circle className="sun-edge" cx={-30} cy={cy} r={82} />
            {[-26, 0, 26].map((d) => (
              <Arrow key={d} x={w * 0.24} y={cy + d} dx={Math.max(24, (cx - r - 14 - w * 0.24) * Math.min(1, 0.35 + 0.65 * gain))} dy={0} kind="G" thin />
            ))}
            {[-50, -10, 30, 70, 110, 150, 190, 230].map((a) => {
              const b = (a * Math.PI) / 180
              const L = 8 + 34 * loss
              return <Arrow key={a} x={cx + (r + 5) * Math.cos(b)} y={cy + (r + 5) * Math.sin(b)} dx={L * Math.cos(b)} dy={L * Math.sin(b)} kind="mu" thin />
            })}
            <circle cx={cx} cy={cy} r={r} style={{ fill: tone }} />
            <path className="night-side" d={`M${cx} ${cy - r}A${r} ${r} 0 0 1 ${cx} ${cy + r}A${r * 0.45} ${r} 0 0 0 ${cx} ${cy - r}z`} />
            <text className="sim-small strong" x={cx} y={h - 8} textAnchor="middle">
              {name}
            </text>
          </>
        )
      }}
    </Stage>
  )
}
