import { clamp, fi } from '../format'
import { dice } from '../physics/noise'
import { Stage } from '../player/Svg'
import { Matter, PressureGauge, Thermometer } from './gas'

/** Two or three beakers on equal hot plates. */
export function Plates({ list, on, label }: { list: { name: string; note: string; T: number; kind: 'water' | 'sand' }[]; on: boolean; label: string }) {
  return (
    <Stage height={252} label={label} className="sim-plates">
      {(w) =>
        list.map((b, i) => {
          const cx = (w * (i + 0.5)) / list.length - 14
          const [half, top, low] = [36, 62, 160]
          const tx = cx + half + 30
          const level = 146 - clamp((b.T - 0) / 100, 0, 1) * 98
          return (
            <g key={b.name}>
              <path className={`fill ${b.kind}`} d={`M${cx - half} ${top + 30}${b.kind === 'sand' ? `q${half * 0.5}-7 ${half} 0t${half} 0` : `h${half * 2}`}V${low - 7}q0 7-7 7h-${half * 2 - 14}q-7 0-7-7z`} />
              {b.kind === 'sand' && Array.from({ length: 26 }, (_, k) => <circle key={k} className="grain" cx={cx - half + 6 + dice(2, k * 2) * (half * 2 - 12)} cy={top + 38 + dice(2, k * 2 + 1) * (low - top - 46)} r={1.7} />)}
              <path className="glass" d={`M${cx - half} ${top}V${low - 7}q0 7 7 7h${half * 2 - 14}q7 0 7-7V${top}`} />
              <rect className={`plate${on ? ' on' : ''}`} x={cx - half - 8} y={low + 3} width={half * 2 + 16} height={9} rx={3} />
              <rect className="stand" x={cx - half - 12} y={low + 12} width={half * 2 + 24} height={16} rx={4} />
              <rect className="tube" x={tx - 5} y={42} width={10} height={112} rx={5} />
              <circle className="tube" cx={tx} cy={156} r={9} />
              <path className="column" d={`M${tx} ${154}V${level}`} />
              <circle className="column-end" cx={tx} cy={156} r={6} />
              <text className="sim-small strong" x={cx + 14} y={26} textAnchor="middle">
                {fi(b.T, 1)} °C
              </text>
              <text className="sim-small strong" x={cx + 6} y={low + 50} textAnchor="middle">
                {b.name}
              </text>
              <text className="sim-small" x={cx + 6} y={low + 68} textAnchor="middle">
                {b.note}
              </text>
            </g>
          )
        })
      }
    </Stage>
  )
}

/** Ice, water and steam as particles in a vessel over a flame, with a thermometer. */
export function MeltBox({ T, solid, gas, on, height = 292, label }: { /** °C */ T: number; solid: number; gas: number; on: boolean; height?: number; label: string }) {
  return (
    <Stage height={height} label={label} className="sim-gas">
      {(w, h) => {
        const wide = 158
        const x = Math.round(w / 2 - wide / 2 - 34)
        const [top, low] = [16, h - 54]
        return (
          <>
            <Matter solid={solid} gas={gas} T={T + 273.15} x={x} y={top} w={wide} h={low - top} />
            <path className="wall" d={`M${x - 3} ${top - 6}V${low}h${wide + 6}V${top - 6}`} />
            {on &&
              [-34, 0, 34].map((d, i) => (
                <path key={d} className="flame" style={{ animationDelay: `${i * -0.23}s` }} d={`M${x + wide / 2 + d} ${low + 8}q-15 17-8 28 4 7 8 7t8-7q7-11-8-28z`} />
              ))}
            <Thermometer x={x + wide + 76} y0={40} y1={low - 10} T={T + 273.15} min={243.15} max={383.15} by={20} />
          </>
        )
      }}
    </Stage>
  )
}

/** A piece of metal and water in a calorimeter. `sunk`: the metal is in the water. */
export function Calorimeter({ sunk, T, metal, label }: { sunk: boolean; T: number; metal: number; label: string }) {
  return (
    <Stage height={272} label={label} className="sim-gas">
      {(w, h) => {
        const cx = Math.round(w / 2 - 18)
        const [half, top, low] = [62, 100, h - 26]
        const y = sunk ? low - 48 : 34
        const hot = Math.round(clamp((metal - 20) / 80, 0, 1) * 100)
        return (
          <>
            <rect className="shelf" x={0} y={low + 12} width={w} height={h} />
            <path className="foam" d={`M${cx - half - 14} ${top}V${low}q0 12 12 12h${half * 2 + 4}q12 0 12-12V${top}h-14V${low - 10}q0 8-8 8h-${half * 2 - 16}q-8 0-8-8V${top}z`} />
            <path className="pool" d={`M${cx - half} ${top + 36}h${half * 2}V${low - 10}q0 8-8 8h-${half * 2 - 16}q-8 0-8-8z`} />
            <path className="string" d={`M${cx - 26} 0V${y}`} />
            <rect className="metal" x={cx - 44} y={y} width={36} height={36} rx={4} style={{ fill: `color-mix(in oklab, #d9704a ${hot}%, #8f9aa1)` }} />
            <rect className="tube" x={cx + 22} y={40} width={10} height={low - 70} rx={5} />
            <circle className="column-end" cx={cx + 27} cy={low - 32} r={6} />
            <path className="column" d={`M${cx + 27} ${low - 32}V${low - 44 - clamp((T - 15) / 20, 0, 1) * (low - 100)}`} />
            <text className="sim-small strong" x={cx + half + 24} y={74}>
              {fi(T, 1)} °C
            </text>
            <text className="sim-small strong" x={cx - 54} y={y + 24} textAnchor="end">
              {sunk ? '' : `${fi(metal)} °C`}
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** Water under a glass bell with a pump, boiling or not. */
export function Bell({ T, p, boils, label }: { T: number; p: number; boils: boolean; label: string }) {
  return (
    <Stage height={286} label={label} className="sim-gas">
      {(w, h) => {
        const cx = Math.round(w / 2 - 44)
        const low = h - 34
        return (
          <>
            <rect className="shelf" x={0} y={low} width={w} height={h - low} />
            <path className="bell" d={`M${cx - 84} ${low}V104q0-84 84-84t84 84V${low}z`} />
            <path className="pool" d={`M${cx - 44} ${low - 74}h88V${low - 14}q0 8-8 8h-72q-8 0-8-8z`} />
            {boils &&
              Array.from({ length: 13 }, (_, i) => (
                <circle key={i} className="bubble" cx={cx - 36 + dice(6, i) * 72} cy={low - 14} r={2.5 + dice(7, i) * 4} style={{ animationDelay: `${(-1.3 * dice(8, i)).toFixed(2)}s` }} />
              ))}
            {boils && [-22, 0, 22].map((x, j) => <path key={x} className="steam" d={`M${cx + x} ${low - 82}q6-7 0-14t0-14`} style={{ animationDelay: `${j * -0.7}s` }} />)}
            <path className="wall" d={`M${cx - 44} ${low - 98}V${low - 14}q0 8 8 8h72q8 0 8-8V${low - 98}`} />
            <text className="sim-small strong" x={cx} y={low - 34} textAnchor="middle">
              {fi(T)} °C
            </text>
            <path className="pipe" d={`M${cx + 84} ${low - 60}h34`} />
            <PressureGauge x={cx + 146} y={low - 60} r={32} value={p} max={250} />
            <text className="sim-small strong" x={cx} y={56} textAnchor="middle">
              {boils ? 'Vesi kiehuu.' : 'Vesi ei kiehu.'}
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** A glass with ice in it. `ice`: grams put in, `left`: grams that did not melt. */
export function Drink({ T, ice, left, label }: { T?: number; ice: number; left: number; label: string }) {
  const cubes = Math.ceil(ice / 13)
  return (
    <Stage height={262} label={label} className="sim-gas">
      {(w, h) => {
        const cx = Math.round(w / 2 - 20)
        const [top, low] = [44, h - 28]
        const surface = top + 34 - ice * 0.09
        return (
          <>
            <rect className="shelf" x={0} y={low} width={w} height={h - low} />
            <path className="juice" d={`M${cx - 60 + (surface - top) * 0.07} ${surface}H${cx + 60 - (surface - top) * 0.07}L${cx + 46} ${low - 8}q-1 6-8 6h-76q-7 0-8-6z`} />
            {Array.from({ length: cubes }, (_, i) => {
              const size = 24 * Math.cbrt(Math.max(0.14, T === undefined ? 1 : left / Math.max(ice, 1)))
              return <rect key={i} className="ice" x={cx - 48 + (i % 4) * 25 + (Math.floor(i / 4) % 2) * 6} y={surface - 6 + Math.floor(i / 4) * 25} width={size} height={size} rx={4} transform={`rotate(${dice(3, i) * 24 - 12} ${cx - 36 + (i % 4) * 25} ${surface + 6 + Math.floor(i / 4) * 25})`} style={T !== undefined && left <= 0 ? { opacity: 0 } : undefined} />
            })}
            <path className="wall" d={`M${cx - 63} ${top - 8}L${cx - 47} ${low - 8}q1 7 9 7h76q8 0 9-7L${cx + 63} ${top - 8}`} />
            <text className="sim-small strong" x={cx + 82} y={70}>
              {T === undefined ? '? °C' : `${fi(T, 1)} °C`}
            </text>
          </>
        )
      }}
    </Stage>
  )
}
