import { Fragment } from 'react'
import { fi } from '../format'
import { Stage } from '../player/Svg'

/** The dots of the current: the faster, the more there is of it. `share`: 0…1 */
const pace = (share: number) => `${(18 / Math.min(110, Math.max(12, share * 110))).toFixed(2)}s`

/** The symbol of a diode, 60 wide, the current from left to right. `hue`: it is a LED of this colour. */
function DiodeSymbol({ hue, glow = 0, burnt }: { hue?: string; glow?: number; burnt?: boolean }) {
  return (
    <g className={`diode${burnt ? ' burnt' : ''}`}>
      <path className="lead" d="M-30 0H30" />
      <path className="body" d="M-11-13L12 0L-11 13z" style={glow > 0.02 && hue ? { fill: hue } : undefined} />
      <path className="bar" d="M12-14V14" />
      {hue && !burnt && <path className="rays" d="M2-19l8-11M10-15l8-11M5.500-29.500l5-.8-.5 5M13.500-25.500l5-.8-.5 5" style={glow > 0.02 ? { stroke: hue } : undefined} />}
      {burnt && <path className="crack" d="M-9-22L-2-6L-9 3L1 20" />}
    </g>
  )
}

/** A crystal with a p side and an n side, a battery and a lamp. Rings are holes, dots are electrons. */
export function JunctionView({ plus, t, label }: { /** the side where the plus pole is */ plus: 'p' | 'n'; t: number; label: string }) {
  const on = plus === 'p'
  return (
    <Stage height={290} label={label} className="sim-junction">
      {(w, h) => {
        const [x0, x1] = [w * 0.15, w * 0.85]
        const [xm, half] = [w / 2, w * 0.35]
        const [top, low] = [34, 132]
        const pull = on ? 0 : Math.min(1, t / 1.6)
        const gap = on ? 0.1 * Math.max(0, 1 - t / 0.8) : 0.1 + 0.34 * pull * (2 - pull)
        const n = Math.max(12, Math.min(20, Math.round(w / 26)))
        const at = Array.from({ length: n }, (_, i) => {
          const a = ((i * 0.5698) % 1) * 0.96 + 0.02
          return { u: on ? (a * (1 - gap) + t * 0.2) % 1 : a * (1 - gap), y: top + 14 + ((i * 0.7549) % 1) * (low - top - 28) }
        })
        const y = h - 46
        const lit = on && t > 0.25
        const path = `M${x0} ${(top + low) / 2}H${x0 - 22}V${y}H${xm - 60}M${xm - 44} ${y}H${xm + 34}M${xm + 66} ${y}H${x1 + 22}V${(top + low) / 2}H${x1}`
        return (
          <>
            <g className="sim-wire">
              <path className="cable" d={path} />
              {lit && <path className="flow" d={`M${xm - 60} ${y}H${x0 - 22}V${(top + low) / 2}H${x0}M${x1} ${(top + low) / 2}H${x1 + 22}V${y}H${xm + 66}M${xm + 34} ${y}H${xm - 44}`} style={{ animationDuration: '.45s' }} />}
            </g>
            <rect className="side p" x={x0} y={top} width={half} height={low - top} />
            <rect className="side n" x={xm} y={top} width={half} height={low - top} />
            {gap > 0.02 && <rect className="empty" x={xm - gap * half} y={top} width={2 * gap * half} height={low - top} />}
            <path className="edge" d={`M${xm} ${top}V${low}`} />
            {at.map((p, i) => (
              <Fragment key={i}>
                <circle className="hole" cx={x0 + p.u * half} cy={p.y} r={6} />
                <circle className="electron" cx={x1 - p.u * half} cy={p.y} r={5} />
                {on && p.u > 0.93 && t > 0 && <circle className="meet" cx={xm} cy={p.y} r={10} />}
              </Fragment>
            ))}
            <text className="sim-small strong" x={x0 + half / 2} y={top - 12} textAnchor="middle">
              p-puoli
            </text>
            <text className="sim-small strong" x={x1 - half / 2} y={top - 12} textAnchor="middle">
              n-puoli
            </text>
            {!on && pull > 0.9 && (
              <text className="sim-small strong" x={xm} y={low + 20} textAnchor="middle">
                tyhjennysalue
              </text>
            )}
            {/* the long line is the plus pole */}
            <path className="pole" d={`M${xm - 60} ${y - (on ? 17 : 9)}V${y + (on ? 17 : 9)}M${xm - 44} ${y - (on ? 9 : 17)}V${y + (on ? 9 : 17)}`} />
            <text className="sim-small strong plus" x={on ? xm - 74 : xm - 30} y={y - 12} textAnchor="middle">
              +
            </text>
            <text className="sim-small strong minus" x={on ? xm - 30 : xm - 74} y={y - 12} textAnchor="middle">
              −
            </text>
            {lit && <circle className="shine" cx={xm + 50} cy={y} r={34} />}
            <circle className={lit ? 'lamp lit' : 'lamp'} cx={xm + 50} cy={y} r={16} />
            <path className="cross" d={`M${xm + 38.7} ${y - 11.3}l22.600 22.600m0-22.600l-22.600 22.600`} />
          </>
        )
      }}
    </Stage>
  )
}

/** A battery and three branches, each with a diode and a lamp. `dirs`: 1 lets the current through. */
export function BranchesView({ dirs, show, label }: { dirs: number[]; show?: boolean; label: string }) {
  return (
    <Stage height={210} label={label} className="sim-junction">
      {(w, h) => {
        const [top, low, x0] = [22, h - 26, 40]
        const y = (top + low) / 2
        const xs = dirs.map((_, i) => w * 0.36 + (i * (w * 0.52)) / (dirs.length - 1))
        return (
          <>
            <g className="sim-wire">
              <path className="cable" d={`M${x0} ${y - 8}V${top}H${xs[xs.length - 1]}M${x0} ${y + 8}V${low}H${xs[xs.length - 1]}${xs.map((x) => `M${x} ${top}V${low}`).join('')}`} />
            </g>
            <path className="pole" d={`M${x0 - 17} ${y - 8}h34M${x0 - 9} ${y + 8}h18`} />
            <text className="sim-small strong plus" x={x0 + 26} y={y - 8} textAnchor="middle">
              +
            </text>
            {dirs.map((k, i) => {
              const lit = show && k > 0
              return (
                <g key={i}>
                  <g transform={`translate(${xs[i]} ${top + 46}) rotate(${k > 0 ? 90 : -90})`}>
                    <DiodeSymbol />
                  </g>
                  {lit && <circle className="shine" cx={xs[i]} cy={low - 38} r={32} />}
                  <circle className={lit ? 'lamp lit' : 'lamp'} cx={xs[i]} cy={low - 38} r={15} />
                  <path className="cross" d={`M${xs[i] - 10.6} ${low - 48.6}l21.200 21.200m0-21.200l-21.200 21.200`} />
                  <text className="sim-small strong" x={xs[i] + 23} y={low - 33}>
                    {i + 1}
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

/** One loop: a source, perhaps a resistor, a diode or a LED, an ammeter, and a voltmeter over the diode. */
export function LoopView({ E, R, hue, glow = 0, burnt, open, flow, I, U, seen, flip, label }: {
  /** "9,0 V" */
  E: string
  /** "440 Ω"; left out: no resistor */
  R?: string
  /** colour of its light; left out: an ordinary diode */
  hue?: string
  /** 0…1 */
  glow?: number
  burnt?: boolean
  open?: boolean
  /** 0…1: how fast the dots go */
  flow: number
  I: string
  U?: string
  /** what an eye (or a camera) sees of the light; left out: its own colour */
  seen?: string | null
  /** the diode is the wrong way round */
  flip?: boolean
  label: string
}) {
  return (
    <Stage height={258} label={label} className="sim-junction loop">
      {(w, h) => {
        const [x0, x1, top, low] = [46, w - 46, 70, h - 38]
        const y = (top + low) / 2 + 8
        const dx = R ? w * 0.67 : w / 2
        const rx = w * 0.32
        const light = seen === undefined ? hue : seen
        const run = `M${x0} ${y - 8}V${top}H${open ? x0 + 14 : x1}${open ? `M${x0 + 40} ${top}H${x1}` : ''}V${low}H${x0}V${y + 8}`
        return (
          <>
            {glow > 0.02 && light && (
              <g style={{ color: light }}>
                <circle className="halo" cx={dx} cy={top} r={26 + 62 * glow} opacity={0.16 + 0.24 * glow} />
                <circle className="halo" cx={dx} cy={top} r={18 + 26 * glow} opacity={0.3 + 0.4 * glow} />
              </g>
            )}
            <g className="sim-wire">
              <path className="cable" d={run} />
              {U !== undefined && <path className="cable thin" d={`M${dx - 36} ${top}V${top + 58}H${dx + 36}V${top}`} />}
              {flow > 0 && !open && <path className="flow" d={run} style={{ animationDuration: pace(flow) }} />}
            </g>
            {open && <path className="lever" d={`M${x0 + 14} ${top}l24-16`} />}
            <path className="pole" d={`M${x0 - 17} ${y - 8}h34M${x0 - 9} ${y + 8}h18`} />
            <text className="sim-small strong" x={x0 + 24} y={y + 5}>
              {E}
            </text>
            {R && (
              <>
                <rect className="resistor" x={rx - 24} y={top - 9} width={48} height={18} />
                <text className="sim-small strong" x={rx} y={top - 18} textAnchor="middle">
                  {R}
                </text>
              </>
            )}
            <g transform={`translate(${dx} ${top})${flip ? ' scale(-1 1)' : ''}`}>
              <DiodeSymbol hue={hue} glow={light ? glow : 0} burnt={burnt} />
            </g>
            {burnt && (
              <g className="smoke">
                <circle cx={dx + 3} cy={top - 24} r={8} />
                <circle cx={dx + 12} cy={top - 38} r={11} />
                <circle cx={dx + 3} cy={top - 54} r={9} />
              </g>
            )}
            {U !== undefined && (
              <g transform={`translate(${dx} ${top + 58})`}>
                <circle className="dial" r={16} />
                <text className="letter" textAnchor="middle" y={6}>
                  V
                </text>
                <text className="sim-small strong" textAnchor="middle" y={35}>
                  {U}
                </text>
              </g>
            )}
            <g transform={`translate(${w * 0.36} ${low})`}>
              <circle className="dial" r={16} />
              <text className="letter" textAnchor="middle" y={6}>
                A
              </text>
              <text className="sim-small strong" x={24} y={-10}>
                {I}
              </text>
            </g>
          </>
        )
      }}
    </Stage>
  )
}

/** Sun on a panel that feeds something. `power`: 0…1 of what it can give at most. */
export function PanelView({ sun, power, label }: { sun: number; power: number; label: string }) {
  return (
    <Stage height={210} label={label} className="sim-solar">
      {(w, h) => {
        const k = Math.min(1.15, w / 380)
        const ground = h - 26
        const px = w * 0.42
        return (
          <>
            <rect className="heaven" width={w} height={ground} />
            <rect className="meadow" y={ground} width={w} height={26} />
            <circle className="sun-glow" cx={54} cy={48} r={24 + (22 * sun) / 1000} />
            <circle className="sun" cx={54} cy={48} r={20} />
            {[0, 1, 2].map((i) => {
              const [ax, ay] = [84 + i * 9, 66 - i * 12]
              const [bx, by] = [px - 34 * k + i * 30 * k, ground - 88 * k + i * 6 * k]
              const a = Math.atan2(by - ay, bx - ax)
              return (
                <g key={i} className="ray">
                  <path d={`M${ax} ${ay}L${bx} ${by}`} />
                  <path className="tip" d="M-7-5L3 0L-7 5z" transform={`translate(${bx} ${by}) rotate(${(a * 180) / Math.PI})`} />
                </g>
              )
            })}
            <g transform={`translate(${px} ${ground}) scale(${k})`}>
              <path className="leg" d="M-28 0L0-42L30 0" />
              <path className="panel" d="M-62-34L-26-104L70-84L42-10z" />
              <path className="grid" d="M-50-57L51-35M-38-80L61-60M-36-28L-2-99M-10-22L22-94M16-16L46-89" />
            </g>
            <path className="cord" d={`M${px + 22 * k} ${ground - 8}C${px + 60 * k} ${ground + 8} ${w * 0.66} ${ground + 6} ${w * 0.76} ${ground - 14}`} />
            <g transform={`translate(${w * 0.84} ${ground}) scale(${k})`}>
              <rect className="case" x={-34} y={-66} width={68} height={66} rx={8} />
              <rect className="screen" x={-24} y={-56} width={48} height={22} rx={4} />
              <rect className="level" x={-22} y={-54} width={44 * power} height={18} rx={3} />
              <circle className="knob" cx={0} cy={-17} r={9} />
              <path className="needle" d="M0-17v-7" transform={`rotate(${-120 + 240 * power} 0 -17)`} />
            </g>
          </>
        )
      }}
    </Stage>
  )
}

/** How bright a LED looks at so many mA. Under half a milliampere it is dark. */
export const brightness = (mA: number, full = 20) => (mA < 0.5 ? 0 : Math.min(1, (mA / full) ** 0.55))
export const HUES = { red: '#ff4438', green: '#1fc46a', blue: '#3d7dff', infra: '#b48cff' }
export const milli = (I: number) => (I * 1000 < 0.05 ? '0,0 mA' : I > 0.9995 ? `${fi(I, 1)} A` : `${fi(I * 1000, I * 1000 < 100 ? 1 : 0)} mA`)
