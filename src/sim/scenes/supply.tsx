import type { ReactNode } from 'react'
import { fi } from '../format'
import { Plot, Stage } from '../player/Svg'

const Person = ({ x, y, on, kind }: { x: number; y: number; on: boolean; kind: 'a' | 'b' }) => (
  <g className={`person ${kind}`} transform={`translate(${x} ${y})`}>
    <path d={on ? 'M-7 0L-1-13 -1-25M-1-13L6-9 8-1M-8-15l7-8 9 5' : 'M-4 0L-1-13 -1-25M-1-13L4 0M-7-13l6-10 7 9'} />
    <circle cx={0} cy={-31} r={5.5} />
  </g>
)

/** Two people on the same stairs. `a`, `b`: how much of the way each has done, 0–1. */
export function Stairs({ a, b, high, names, height = 250, label }: { a: number; b: number; /** m */ high: number; names: [string, string]; height?: number; label: string }) {
  return (
    <Stage height={height} label={label} className="sim-stairs">
      {(w, h) => {
        const n = 14
        const [x0, x1, y0, y1] = [58, w - 74, h - 30, 74]
        const [dx, dy] = [(x1 - x0) / n, (y0 - y1) / n]
        const steps = Array.from({ length: n }, () => `v${-dy}h${dx}`).join('')
        const place = (u: number, back: number) => {
          const x = x0 - 24 + back + u * (x1 - x0 + 38)
          // on the step it has reached
          return { x, y: y0 - Math.min(n, Math.max(0, Math.floor((x - x0) / dx) + 1)) * dy }
        }
        return (
          <>
            <path className="steps" d={`M0 ${h}V${y0}H${x0}${steps}H${w}V${h}z`} />
            <path className="line part" d={`M${w - 30} ${y0}V${y1}`} />
            <path className="line part" d={`M${x0} ${y0}H${w}`} />
            <text className="sim-small strong" x={w - 36} y={(y0 + y1) / 2} textAnchor="end">
              {fi(high, 1)} m
            </text>
            <Person {...place(a, -14)} on={a > 0 && a < 1} kind="a" />
            <Person {...place(b, 12)} on={b > 0 && b < 1} kind="b" />
            <text className="sim-small strong of-first" x={12} y={24}>
              {names[0]}
            </text>
            <text className="sim-small strong of-second" x={12} y={43}>
              {names[1]}
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** A motor winds a load up; its meter counts the electricity it has taken. */
export function Winch({ h: up, top, m, E, on, height = 300 }: { h: number; top: number; m: number; /** kJ */ E: number; on: boolean; height?: number }) {
  return (
    <Stage height={height} label={`Moottori nostaa ${fi(m)} kilogramman taakkaa. Se on ${fi(up, 1)} metrin korkeudella. Mittari näyttää ${fi(E, 1)} kilojoulea.`} className="sim-hoist">
      {(w, h) => {
        const floor = h - 26
        const Y = (y: number) => floor - (y / top) * (floor - 104)
        const cx = w * 0.66
        const mx = Math.max(72, w * 0.22)
        // the cable leaves the drum beside the motor, goes straight up and along the beam
        const drum = { x: mx + 44, y: floor - 41 }
        return (
          <>
            <path className="floor" d={`M0 ${floor}H${w}V${h}H0z`} />
            <path className="frame" d={`M${cx + 62} ${floor}V22H${drum.x - 10}`} />
            <circle className="pulley" cx={cx} cy={34} r={8} />
            <circle className="pulley" cx={drum.x + 19} cy={34} r={8} />
            {Array.from({ length: Math.round(top) + 1 }, (_, i) => (
              <g key={i}>
                {i > 0 && <path className="level" d={`M${cx - 26} ${Y(i)}H${cx + 50}`} />}
                <text className="sim-small" x={cx - 32} y={Y(i) + (i ? 4 : -1)} textAnchor="end">
                  {i} m
                </text>
              </g>
            ))}
            <path className="cable" d={`M${drum.x + 11} ${drum.y}V34M${drum.x + 19} 26H${cx}M${cx + 8} 34V${Y(up) - 44}`} />
            <rect className="load" x={cx - 26} y={Y(up) - 34} width={52} height={34} rx={3} transform="translate(8 0)" />
            <path className="cable" d={`M${cx - 10} ${Y(up) - 34}L${cx + 8} ${Y(up) - 45}L${cx + 26} ${Y(up) - 34}`} fill="none" />
            <text className="sim-small strong mass" x={cx + 8} y={Y(up) - 12} textAnchor="middle">
              {fi(m)} kg
            </text>
            <g className={`motor${on ? ' on' : ''}`}>
              <rect x={mx - 30} y={floor - 58} width={56} height={34} rx={8} />
              <path d={`M${mx - 22} ${floor - 24}v24M${mx + 18} ${floor - 24}v24M${mx + 26} ${floor - 41}h8`} />
              <circle cx={drum.x} cy={drum.y} r={11} />
              <text className="letter" x={mx - 2} y={floor - 35} textAnchor="middle">
                M
              </text>
            </g>
            <g className="sim-screen">
              <rect x={mx - 58} y={floor - 118} width={104} height={36} rx={7} />
              <text x={mx + 38} y={floor - 93} textAnchor="end">
                {fi(E, 1)} kJ
              </text>
            </g>
            <text className="sim-small" x={mx - 58} y={floor - 126}>
              energiamittari
            </text>
          </>
        )
      }}
    </Stage>
  )
}

const house = (x: number, y: number, a: number, lit: boolean, key: number) => (
  <g key={key} className="house">
    <path d={`M${x} ${y}v${-a}l${a * 0.55} ${-a * 0.5}l${a * 0.55} ${a * 0.5}v${a}z`} />
    <rect className={lit ? 'window lit' : 'window'} x={x + a * 0.36} y={y - a * 0.78} width={a * 0.38} height={a * 0.38} />
  </g>
)

/** A power plant, a transformer at each end of the line, and the town. `share`: how much of the power is lost. */
export function PowerLine({ kV, share, sent, got, town = 'kaupunki', height = 236, label }: { kV: number; share: number; sent: string; got: string; town?: string; height?: number; label: string }) {
  return (
    <Stage height={height} label={label} className="sim-line">
      {(w, h) => {
        const floor = h - 46
        const [a, b] = [Math.max(88, w * 0.2), w - Math.max(96, w * 0.22)]
        const poles = w < 460 ? 2 : 3
        const at = Array.from({ length: poles }, (_, i) => a + ((b - a) * (i + 0.5)) / poles)
        const high = floor - 104
        const points: [number, number][] = [[a, floor - 40], ...at.map((x): [number, number] => [x, high]), [b, floor - 40]]
        const wire = points.map(([x, y], i) => (i ? `Q${(x + points[i - 1][0]) / 2} ${Math.max(y, points[i - 1][1]) - (i === 1 || i === points.length - 1 ? 26 : -17)} ${x} ${y}` : `M${x} ${y}`)).join('')
        const hot = Math.min(1, share * 3.2)
        const lit = Math.round((1 - share) * 7)
        return (
          <>
            <path className="land" d={`M0 ${floor}H${w}V${h}H0z`} />
            <g className="works">
              <path d={`M10 ${floor}v-34h40v34zM18 ${floor - 34}l3-34h9l3 34z`} />
              <path className="steam" d={`M27 ${floor - 74}q-8-10 2-16t4-15`} />
            </g>
            <path className="lead" d={`M50 ${floor - 16}H${a - 13}M${b + 13} ${floor - 16}H${b + 26}`} />
            {[a, b].map((x) => (
              <g key={x} className="transformer">
                <rect x={x - 13} y={floor - 36} width={26} height={36} rx={4} />
                <circle cx={x} cy={floor - 23} r={6.5} />
                <circle cx={x} cy={floor - 14} r={6.5} />
              </g>
            ))}
            {at.map((x) => (
              <path key={x} className="pylon" d={`M${x - 15} ${floor}L${x} ${high - 8}L${x + 15} ${floor}M${x - 11} ${floor - 26}L${x + 7} ${floor - 58}M${x + 11} ${floor - 26}L${x - 7} ${floor - 58}M${x - 16} ${high}h32`} />
            ))}
            {hot > 0.02 && <path className="hot" d={wire} style={{ opacity: hot }} />}
            <path className="cable" d={wire} style={{ stroke: `color-mix(in srgb, #f0451b ${Math.round(hot * 100)}%, var(--sim-ink))` }} />
            {hot > 0.05 &&
              at.slice(0, -1).map((x, i) =>
                [0.3, 0.7].map((k, j) => (
                  <path key={`${i}${j}`} className="wave" d={`M${x + (at[1] - at[0]) * k} ${high - 6}q5-7 0-14t0-14`} style={{ opacity: hot, animationDelay: `${(i + j) * -0.45}s` }} />
                )),
              )}
            {[0, 1, 2, 3, 4, 5, 6].map((i) => house(b + 24 + (i % 4) * 17 - (i > 3 ? -9 : 0), floor - (i > 3 ? 20 : 0), 15, i < lit, i))}
            <text className="sim-small strong" x={(a + b) / 2} y={22} textAnchor="middle">
              {fi(kV)} kV
            </text>
            <text className="sim-small" x={8} y={floor + 18}>
              voimala
            </text>
            <text className="sim-small strong" x={8} y={floor + 36}>
              {sent}
            </text>
            <text className="sim-small" x={w - 8} y={floor + 18} textAnchor="end">
              {town}
            </text>
            <text className="sim-small strong" x={w - 8} y={floor + 36} textAnchor="end">
              {got}
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** Power through a day, one level at a time; its area is the energy. */
export function DayPlot({ load, plant, shown, max = 10, height = 290, label, children }: {
  /** MW, for equal parts of the day */
  load: number[]
  /** a plant that runs evenly */
  plant?: number
  /** what goes into the store, and what comes out of it */
  shown?: boolean
  max?: number
  height?: number
  label: string
  children?: (X: (v: number) => number, Y: (v: number) => number) => ReactNode
}) {
  const part = 24 / load.length
  return (
    <Stage height={height} label={label}>
      {(w, h) => (
        <Plot w={w} h={h} x={{ max: 24, sym: 't', unit: 'h', ticks: [0, 6, 12, 18, 24] }} y={{ max, sym: 'P', unit: 'MW', ticks: Array.from({ length: max / 2 + 1 }, (_, i) => i * 2) }}>
          {(X, Y) => (
            <>
              {load.map((P, i) => {
                const [x, wide] = [X(i * part), X(part) - X(0)]
                const low = plant !== undefined && shown ? Math.min(P, plant) : P
                return (
                  <g key={i}>
                    <rect className="use" x={x} y={Y(low)} width={wide} height={Y(0) - Y(low)} />
                    {plant !== undefined && shown && P !== plant && <rect className={P > plant ? 'out' : 'in'} x={x} y={Y(Math.max(P, plant))} width={wide} height={Math.abs(Y(P) - Y(plant))} />}
                    {plant !== undefined && shown && Math.abs(P - plant) > 0.6 && (
                      <text className="sim-small strong" x={x + wide / 2} y={Y((P + plant) / 2) + 5} textAnchor="middle">
                        {P > plant ? '−' : '+'}
                      </text>
                    )}
                  </g>
                )
              })}
              <path className="line need" d={load.map((P, i) => `${i ? 'L' : 'M'}${X(i * part)} ${Y(P)}H${X((i + 1) * part)}`).join('')} />
              {plant !== undefined && <path className="line grip" d={`M${X(0)} ${Y(plant)}H${X(24)}`} />}
              {children?.(X, Y)}
            </>
          )}
        </Plot>
      )}
    </Stage>
  )
}
