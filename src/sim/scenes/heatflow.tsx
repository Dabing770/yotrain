import { clamp, fi } from '../format'
import type { Mug } from '../physics/heatwork'
import { Stage } from '../player/Svg'
import { heatColour } from './gas'

/** A thick arrow, as wide as the power it stands for */
const flow = (x: number, y: number, dx: number, dy: number, wide: number) => {
  const len = Math.hypot(dx, dy)
  const [ux, uy] = [dx / len, dy / len]
  const head = 7 + wide * 0.8
  const [bx, by] = [x + dx - ux * head, y + dy - uy * head]
  const p = (cx: number, cy: number, side: number) => `${(cx - uy * side).toFixed(1)} ${(cy + ux * side).toFixed(1)}`
  return `M${p(x, y, wide / 2)}L${p(bx, by, wide / 2)}L${p(bx, by, head * 0.72)}L${x + dx} ${y + dy}L${p(bx, by, -head * 0.72)}L${p(bx, by, -wide / 2)}L${p(x, y, -wide / 2)}z`
}

/** Hot coffee in a mug cut open, and the three ways its heat gets out. Powers in watts. */
export function MugView({ mug, T, P, label }: { mug: Mug; T: number; P: { top: number; wall: number; glow: number }; label: string }) {
  return (
    <Stage height={306} label={label} className="sim-mug">
      {(w, h) => {
        const cx = w / 2
        const [half, top, low] = [44, 124, h - 40]
        const wall = mug.gap ? 20 : 12
        const wide = (x: number) => clamp(2 + x * 0.62, 2, 20)
        const left = Math.max(12, cx - 190)
        const waves = P.glow > 4 ? [-26, 0, 26] : [0]
        return (
          <>
            <path className="table" d={`M0 ${low + wall}H${w}V${h}H0z`} />
            <path className="cup" d={`M${cx - half - wall} ${top - 8}V${low}q0 ${wall} ${wall} ${wall}h${half * 2}q${wall} 0 ${wall}-${wall}V${top - 8}h-${wall}V${low - 8}q0 8-8 8h-${half * 2 - 16}q-8 0-8-8V${top - 8}z`} />
            {mug.gap && <path className="gap" d={`M${cx - half - wall + 6} ${top}V${low}q0 ${wall - 6} ${wall - 6} ${wall - 6}h${half * 2}q${wall - 6} 0 ${wall - 6}-${wall - 6}V${top}h-8V${low}q0 6-6 6h-${half * 2}q-6 0-6-6V${top}z`} />}
            {mug.shiny && <path className="shine" d={`M${cx - half - wall - 2} ${top - 8}V${low}q0 ${wall + 2} ${wall + 2} ${wall + 2}h${half * 2}q${wall + 2} 0 ${wall + 2}-${wall + 2}V${top - 8}`} />}
            <path className="coffee" d={`M${cx - half} ${top + 8}h${half * 2}V${low - 8}q0 8-8 8h-${half * 2 - 16}q-8 0-8-8z`} style={{ fill: `color-mix(in oklab, #a5431a ${Math.round(clamp((T - 20) / 65, 0, 1) * 100)}%, #7d6a58)` }} />
            <text className="on-dark" x={cx} y={(top + low) / 2 + 12} textAnchor="middle">
              {fi(T)} °C
            </text>
            {mug.lid && <path className="cap" d={`M${cx - half - wall - 4} ${top - 8}h${2 * (half + wall + 4)}v-10q0-6-6-6h-${2 * (half + wall) - 4}q-6 0-6 6z`} />}
            <path className="energy q" d={flow(cx, top - (mug.lid ? 28 : 12), 0, -34 - Math.min(10, P.top), wide(P.top))} />
            <path className="energy q" d={flow(cx - half - wall - 6, (top + low) / 2, -34 - Math.min(10, P.wall), 0, wide(P.wall))} />
            {waves.map((d) => (
              <path key={d} className="ray" d={`M${cx + half + wall + 8} ${(top + low) / 2 + d}q5-7 10 0t10 0 10 0`} style={{ strokeWidth: P.glow > 4 ? 3 : 1.6 }} />
            ))}
            <text className="sim-small" x={cx} y={20} textAnchor="middle">
              kuljettuminen <tspan className="b">{fi(P.top, P.top < 10 ? 1 : 0)} W</tspan>
            </text>
            <text className="sim-small" x={left} y={(top + low) / 2 - 26}>
              johtuminen
            </text>
            <text className="sim-small strong" x={left} y={(top + low) / 2 + 36}>
              {fi(P.wall, P.wall < 10 ? 1 : 0)} W
            </text>
            <text className="sim-small" x={w - left} y={(top + low) / 2 - 40} textAnchor="end">
              säteily
            </text>
            <text className="sim-small strong" x={w - left} y={(top + low) / 2 + 50} textAnchor="end">
              {fi(P.glow, P.glow < 10 ? 1 : 0)} W
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** Two blocks that touch, and the heat between them. */
export function Blocks({ A, B, heat, label }: { A: number; B: number; /** −1…1, to the right */ heat: number; label: string }) {
  return (
    <Stage height={190} label={label} className="sim-blocks">
      {(w, h) => {
        const cx = w / 2
        const size = Math.min(132, w * 0.36)
        const y = h - 26 - 96
        const wide = 4 + Math.abs(heat) * 20
        return (
          <>
            <path className="table" d={`M0 ${h - 26}H${w}V${h}H0z`} />
            {[A, B].map((T, i) => (
              <g key={i}>
                <rect className="block" x={i ? cx : cx - size} y={y} width={size} height={96} rx={3} style={{ fill: heatColour(T + 273.15, 285, 350) }} />
                <text className="on-dark" x={cx + (i ? 0.62 : -0.62) * size} y={y + 86} textAnchor="middle">
                  {fi(T)} °C
                </text>
                <text className="sim-small strong" x={cx + (i ? 0.5 : -0.5) * size} y={y - 10} textAnchor="middle">
                  {i ? 'B' : 'A'}
                </text>
              </g>
            ))}
            {Math.abs(heat) > 0.03 && <path className="heat" d={flow(cx - Math.sign(heat) * 34, y + 36, Math.sign(heat) * 68, 0, wide)} />}
          </>
        )
      }}
    </Stage>
  )
}

/** A house with a heat pump: heat from the air outside and electricity in, more heat out. Powers in kilowatts. */
export function House({ outside, el, air, warm, hidden, label }: { outside: number; el: number; air: number; warm: number; hidden?: { air?: boolean; warm?: boolean }; label: string }) {
  return (
    <Stage height={290} label={label} className={`sim-house${outside < 0 ? ' cold' : ''}`}>
      {(w, h) => {
        const floor = h - 34
        const x1 = w - 16
        const x0 = Math.max(w * 0.46, x1 - 300)
        const mid = floor - 66
        const k = 4.6
        const say = (x: number, not?: boolean) => (not ? '? kW' : `${fi(x, 1)} kW`)
        return (
          <>
            <path className="ground" d={`M0 ${floor}H${w}V${h}H0z`} />
            <path className="room" d={`M${x0} ${floor}V${floor - 122}H${x1}V${floor}z`} />
            <path className="roof" d={`M${x0 - 14} ${floor - 120}L${(x0 + x1) / 2} ${floor - 186}L${x1 + 12} ${floor - 120}z`} />
            <text className="sim-small strong" x={(x0 + x1) / 2 + 6} y={floor - 100} textAnchor="middle">
              21 °C
            </text>
            <text className="sim-small strong" x={14} y={26}>
              ulkona {fi(outside)} °C
            </text>
            <path className="energy l" d={flow(x0 - 16, floor - 196 + 46, 0, 44, Math.max(4, el * k))} />
            <text className="sim-small" x={x0 - 28} y={floor - 146} textAnchor="end">
              sähkö
            </text>
            <text className="sim-small strong" x={x0 - 28} y={floor - 128} textAnchor="end">
              {say(el)}
            </text>
            <path className="energy cool" d={flow(14, mid + 4, x0 - 58, 0, Math.max(3, air * k))} />
            <text className="sim-small" x={14} y={mid + 40}>
              ulkoilmasta
            </text>
            <text className="sim-small strong" x={14} y={mid + 57}>
              {say(air, hidden?.air)}
            </text>
            <path className="energy q" d={flow(x0 + 10, mid + 4, Math.min(92, x1 - x0 - 40), 0, Math.max(3, warm * k))} />
            <text className="sim-small" x={x0 + 14} y={mid + 40}>
              lämpöä taloon
            </text>
            <text className="sim-small strong" x={x0 + 14} y={mid + 57}>
              {say(warm, hidden?.warm)}
            </text>
            <rect className="unit" x={x0 - 36} y={mid - 18} width={40} height={44} rx={5} />
            <circle className="fan" cx={x0 - 16} cy={mid + 4} r={14} />
            <path className="fan" d={`M${x0 - 28} ${mid + 4}h24M${x0 - 16} ${mid - 8}v24`} />
          </>
        )
      }}
    </Stage>
  )
}
