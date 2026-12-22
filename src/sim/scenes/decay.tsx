import { fi } from '../format'
import { dice } from '../physics/noise'
import { Stage } from '../player/Svg'

/** Nuclei in rows; those that have decayed are empty rings. `when`: the moment of each, `t`: now */
export function SampleGrid({ when, t, cols, flash, label }: { when: number[]; t: number; cols: number; /** how long a decay is seen */ flash: number; label: string }) {
  const rows = Math.ceil(when.length / cols)
  return (
    <Stage height={(w) => Math.min(250, ((w - 12) / cols) * rows + 12)} label={label} className="sim-decays">
      {(w, h) => {
        const s = Math.min((w - 12) / cols, (h - 12) / rows)
        const x0 = (w - s * cols) / 2
        const r = s * 0.36
        const at = (i: number) => `M${(x0 + ((i % cols) + 0.5) * s).toFixed(1)} ${(6 + (Math.floor(i / cols) + 0.5) * s).toFixed(1)}h0`
        const alive: number[] = []
        const gone: number[] = []
        const now: number[] = []
        when.forEach((x, i) => (x > t ? alive : t - x < flash && t > 0 ? now : gone).push(i))
        return (
          <>
            <path className="gone" d={gone.map(at).join('')} style={{ strokeWidth: r * 1.1 }} />
            <path className="alive" d={alive.map(at).join('')} style={{ strokeWidth: 2 * r }} />
            <path className="burst" d={now.map(at).join('')} style={{ strokeWidth: s * 1.05 }} />
          </>
        )
      }}
    </Stage>
  )
}

/** A counter tube with a sample in front of it, or alone. `clicks`: pulses to flash, `shown`: what the display says */
export function GeigerView({ sample, t, rate, shown, label }: { sample: boolean; t: number; /** pulses in a second, for the picture */ rate: number; shown: string; label: string }) {
  return (
    <Stage height={170} label={label} className="sim-decays">
      {(w, h) => {
        const y = h / 2 - 6
        const xs = w * 0.16
        const xt = w * 0.36
        const rays = []
        for (let i = Math.max(0, Math.floor((t - 0.5) * rate)); i <= t * rate && t > 0; i++) {
          const born = i / rate + 0.3 * dice(5, i)
          const s = (t - born) / 0.35
          if (s < 0 || s > 1) continue
          // most rays miss the tube; without a sample they come from anywhere
          const a = sample ? (dice(6, i) - 0.5) * 2.6 : dice(6, i) * 2 * Math.PI
          const from = sample ? [xs + 16, y] : [xt + 40 + 120 * Math.cos(a), y + 120 * Math.sin(a)]
          const way = sample ? [Math.cos(a), Math.sin(a)] : [-Math.cos(a), -Math.sin(a)]
          rays.push(<path key={i} className="radiation" d={`M${from[0] + way[0] * s * 110} ${from[1] + way[1] * s * 110}l${way[0] * 14} ${way[1] * 14}`} />)
        }
        return (
          <>
            {rays}
            {sample && (
              <>
                <rect className="holder" x={xs - 16} y={y - 24} width={32} height={48} rx={5} />
                <text className="sim-small" x={xs} y={y + 42} textAnchor="middle">
                  näyte
                </text>
              </>
            )}
            <rect className="tube-window" x={xt} y={y - 17} width={8} height={34} rx={2} />
            <rect className="counter-tube" x={xt + 7} y={y - 20} width={w * 0.2} height={40} rx={7} />
            <path className="cord" d={`M${xt + 7 + w * 0.2} ${y}q18 34 ${w * 0.1} 12`} />
            <rect className="counter-box" x={w * 0.66} y={y - 40} width={Math.min(150, w * 0.31)} height={80} rx={9} />
            <text className="counter-digits" x={w * 0.66 + Math.min(150, w * 0.31) / 2} y={y + 4} textAnchor="middle">
              {shown}
            </text>
            <text className="counter-unit" x={w * 0.66 + Math.min(150, w * 0.31) / 2} y={y + 26} textAnchor="middle">
              pulssia / min
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** Two samples with as many nuclei: the short-lived one flashes more often. `rates`: flashes in a second */
export function TwoSamples({ names, rates, t, shown, label }: { names: [string, string]; rates: [number, number]; t: number; shown: [string, string]; label: string }) {
  return (
    <Stage height={226} label={label} className="sim-decays">
      {(w) => {
        const side = Math.min(180, w / 2 - 18)
        return [0, 1].map((k) => {
          const x0 = w * (k ? 0.75 : 0.25) - side / 2
          const spots = []
          for (let i = Math.max(0, Math.floor((t - 0.25) * rates[k])); i < t * rates[k]; i++) if (t - i / rates[k] < 0.25) spots.push(i)
          return (
            <g key={k}>
              <text className="sim-small strong" x={x0 + side / 2} y={16} textAnchor="middle">
                {names[k]}
              </text>
              <rect className="dish" x={x0} y={26} width={side} height={150} rx={10} />
              <path className="alive" style={{ strokeWidth: 3.4 }} d={Array.from({ length: 260 }, (_, i) => `M${(x0 + 9 + dice(50 + k, 2 * i) * (side - 18)).toFixed(1)} ${(35 + dice(50 + k, 2 * i + 1) * 132).toFixed(1)}h0`).join('')} />
              <path className="burst" style={{ strokeWidth: 15 }} d={spots.map((i) => `M${(x0 + 12 + dice(60 + k, 2 * i) * (side - 24)).toFixed(1)} ${(38 + dice(60 + k, 2 * i + 1) * 126).toFixed(1)}h0`).join('')} />
              <text className="sim-small strong" x={x0 + side / 2} y={198} textAnchor="middle">
                {shown[k]}
              </text>
            </g>
          )
        })
      }}
    </Stage>
  )
}

/** An old piece of wood with carbon-14 in it. `share`: 0…1 of what a living tree has */
export function WoodView({ share, years, label }: { share: number; years: number; label: string }) {
  return (
    <Stage height={170} label={label} className="sim-decays">
      {(w, h) => {
        const [x0, x1] = [w * 0.08, w * 0.92]
        const y = h / 2 - 8
        const n = 100
        const dots = Array.from({ length: n }, (_, i) => ({ x: x0 + 34 + dice(71, i) * (x1 - x0 - 68), y: y - 32 + dice(72, i) * 64, u: (i + 0.5) / n }))
        // the order in which they go is not the order of their places
        const order = dots.map((_, i) => i).sort((a, b) => dice(73, a) - dice(73, b))
        const k = Math.round(share * n)
        return (
          <>
            <path className="log" d={`M${x0 + 18} ${y - 46}H${x1 - 10}q14 46 0 92H${x0 + 18}z`} />
            <ellipse className="log-end" cx={x0 + 18} cy={y} rx={17} ry={46} />
            {[0.66, 0.34].map((s) => (
              <ellipse key={s} className="year-ring" cx={x0 + 18} cy={y} rx={17 * s} ry={46 * s} />
            ))}
            {order.map((i, j) => (
              <circle key={i} className={j < k ? 'carbon' : 'carbon out'} cx={dots[i].x} cy={dots[i].y} r={3.2} />
            ))}
            <text className="sim-small strong" x={w / 2} y={h - 8} textAnchor="middle">
              {years ? `${fi(years)} vuotta puun kuolemasta` : 'puu kuolee nyt'}
            </text>
          </>
        )
      }}
    </Stage>
  )
}
