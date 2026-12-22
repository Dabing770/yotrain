import { clamp, fi } from '../format'
import { heat, power, warmer, type Heater } from '../physics/heat'
import { Plot, Stage } from '../player/Svg'

/** Water in every glass, kg */
export const MASS = 0.1
const T0 = 20
/** The experiment runs so many times faster than in reality. */
export const FAST = 20

export type Named = Heater & { name: string; /** under the name: "1,0 A, 10 Ω" */ note?: string }

/**
 * A heating coil in a glass of water with a thermometer, one or two of them. `t`: seconds of the experiment;
 * without it the coil is just on, and there is no thermometer.
 */
export function Glasses({ list, t, top = 6000, full = 40, label, height = 236 }: {
  list: Named[]
  t?: number
  /** heat that would fill the thermometer, J */
  top?: number
  /** power at which a coil glows brightest, W */
  full?: number
  label: string
  height?: number
}) {
  return (
    <Stage height={height} label={label} className="sim-glasses">
      {(w) =>
        list.map((h, i) => {
          const cx = (w * (i + 0.5)) / list.length - (t === undefined ? 0 : 12)
          const wide = Math.min(118, w / list.length - 62)
          const [x0, x1, y0, y1] = [cx - wide / 2, cx + wide / 2, 40, 176]
          const on = h.I > 0 && (t === undefined || t < h.T - 1e-6) && (t === undefined || t > 0)
          const E = t === undefined ? 0 : heat(h, t)
          const T = T0 + warmer(E, MASS)
          const glow = on ? Math.min(1, Math.sqrt(power(h) / full)) : 0
          const yc = 148
          const half = Math.min(34, wide / 2 - 12)
          const loops = 5
          const step = (half * 2) / loops
          const coil = `M${cx - half} ${yc}${Array.from({ length: loops }, () => `c${step * 0.1}-18 ${step * 0.9}-18 ${step} 0`).join('')}`
          // the thermometer: from its bulb up
          const tx = x1 + 22
          const [low, high] = [y1 - 14, y0 + 2]
          const level = low - clamp(E / top, 0, 1) * (low - high)
          return (
            <g key={h.name} className="sim-glass">
              <path className="water" d={`M${x0} ${y0 + 26}H${x1}V${y1 - 8}q0 8-8 8H${x0 + 8}q-8 0-8-8z`} />
              <path className="lead" d={`M${cx - half} ${y0 - 22}V${yc}M${cx + half} ${y0 - 22}V${yc}`} />
              {glow > 0.03 && <path className="hot" d={coil} style={{ opacity: glow }} />}
              <path className="coil" d={coil} style={{ stroke: `color-mix(in srgb, #ff5a1f ${Math.round(glow * 100)}%, var(--sim-coil))` }} />
              {on &&
                [-0.6, 0, 0.6].map((k, j) => (
                  <path key={k} className="wave" d={`M${cx + k * half} ${yc - 24}q5-7 0-14t0-14`} style={{ animationDelay: `${j * -0.5}s`, animationDuration: `${(2.4 - 1.4 * glow).toFixed(2)}s` }} />
                ))}
              <path className="wall" d={`M${x0} ${y0}V${y1 - 8}q0 8 8 8H${x1 - 8}q8 0 8-8V${y0}`} />
              {t !== undefined && (
                <>
                  <rect className="tube" x={tx - 5} y={high - 6} width={10} height={low - high + 8} rx={5} />
                  <circle className="tube" cx={tx} cy={low + 7} r={9} />
                  <path className="column" d={`M${tx} ${low + 5}V${level}`} />
                  <circle className="column-end" cx={tx} cy={low + 7} r={6} />
                  <text className="sim-small strong" x={Math.min(tx - 1, w - 28)} y={high - 14} textAnchor="middle">
                    {fi(T, 1)} °C
                  </text>
                </>
              )}
              <text className="sim-small strong" x={cx} y={y1 + 24} textAnchor="middle">
                {h.name}
              </text>
              {h.note && (
                <text className="sim-small" x={cx} y={y1 + 42} textAnchor="middle">
                  {h.note}
                </text>
              )}
            </g>
          )
        })
      }
    </Stage>
  )
}

/** Heat against time: the steeper the line, the greater the power; level once the current is off. */
export function HeatPlot({ list, t, tmax, max, goal, height = 210, label }: { list: Named[]; t: number; tmax: number; max: number; goal?: number; height?: number; label: string }) {
  return (
    <Stage height={height} label={label}>
      {(w, h) => (
        <Plot w={w} h={h} x={{ max: tmax, sym: 't', unit: 's' }} y={{ max, sym: 'E', unit: 'J' }} pad={{ left: 58 }}>
          {(X, Y) => (
            <>
              {goal !== undefined && (
                <>
                  <path className="line goal" d={`M${X(0)} ${Y(goal)}H${X(tmax)}`} />
                  <text className="sim-small" x={X(tmax) - 4} y={Y(goal) - 7} textAnchor="end">
                    {fi(goal)} J
                  </text>
                </>
              )}
              {list.map((x, i) => {
                const now = Math.min(t, tmax)
                const off = Math.min(now, x.T)
                const E = heat(x, now)
                return (
                  <g key={x.name}>
                    <path className={`line ${i ? 'other' : 'fit'}`} d={`M${X(0)} ${Y(0)}L${X(off)} ${Y(heat(x, off))}H${X(now)}`} />
                    {now > 0 && (
                      <text className={`sim-small strong ${i ? 'of-b' : 'of-a'}`} x={X(off) + (off > tmax * 0.9 ? -8 : 8)} y={Y(E) + (i ? 16 : -8)} textAnchor={off > tmax * 0.9 ? 'end' : 'start'}>
                        {x.name.slice(-1)}
                      </text>
                    )}
                  </g>
                )
              })}
            </>
          )}
        </Plot>
      )}
    </Stage>
  )
}

/** Powers next to each other, on one scale. */
export function PowerBars({ list, max }: { list: { name: string; P: number; hidden?: boolean }[]; max: number }) {
  return (
    <div className="sim-powers">
      {list.map((x) => (
        <div key={x.name} className="sim-power">
          <span>{x.name}</span>
          <span className="track">
            <i style={{ width: `${clamp((x.P / max) * 100, 0.4, 100)}%` }} />
          </span>
          <b>{x.hidden ? '? W' : `${fi(x.P, x.P < 10 ? 1 : 0)} W`}</b>
        </div>
      ))}
    </div>
  )
}
