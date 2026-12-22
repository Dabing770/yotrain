import { fi } from '../format'
import { Stage } from '../player/Svg'

/** Two equal lamps: one on an alternating voltage, one on a steady one. `a`, `b`: 0…1.3, how brightly they glow */
export function LampPair({ a, b, names, burnt, label }: { a: number; b: number; names: [string, string]; /** the right one has burnt out */ burnt?: boolean; label: string }) {
  return (
    <Stage height={196} label={label} className="sim-night sim-bulbs">
      {(w, h) => (
        <>
          {[a, b].map((k, i) => {
            const cx = w * (i ? 0.71 : 0.29)
            const cy = 82
            const on = i && burnt ? 0 : Math.max(0, k)
            const hot = Math.min(1, on)
            return (
              <g key={i}>
                {on > 0.02 && <circle className="halo" cx={cx} cy={cy} r={30 + 52 * hot} opacity={0.18 + 0.4 * hot} />}
                {on > 0.02 && <circle className="halo" cx={cx} cy={cy} r={24 + 22 * hot} opacity={0.2 + 0.7 * hot} />}
                <path className="glass" d={`M${cx - 11} ${cy + 36}c0-14-19-18-19-38a30 30 0 0 1 60 0c0 20-19 24-19 38z`} style={{ fill: on > 0.02 ? `color-mix(in srgb, #ffe9a0 ${Math.round(30 + 65 * hot)}%, #2b3a55)` : undefined }} />
                <path className="wire" d={i && burnt ? `M${cx - 8} ${cy + 34}V${cy + 6}l4-6M${cx + 8} ${cy + 34}V${cy + 6}l-3-5` : `M${cx - 8} ${cy + 34}V${cy + 6}l5-8 6 8 5-8V${cy + 34}`} style={{ stroke: on > 0.05 ? `color-mix(in srgb, #fff ${Math.round(80 * hot)}%, #ff9b3d)` : undefined }} />
                <rect className="cap" x={cx - 12} y={cy + 36} width={24} height={20} rx={3} />
                <text className="sim-small strong" x={cx} y={h - 14} textAnchor="middle">
                  {names[i]}
                </text>
              </g>
            )
          })}
        </>
      )}
    </Stage>
  )
}

/**
 * Two coils round one iron ring. `n1`, `n2`: how many turns are drawn, `flow`: −1…1, the flux in the iron just now.
 */
export function TransformerView({ n1, n2, flow, steady, U1, U2, label }: { n1: number; n2: number; flow: number; /** a battery on the first side */ steady: boolean; U1: string; U2: string; label: string }) {
  return (
    <Stage height={250} label={label} className="sim-magnet sim-current sim-transformer">
      {(w, h) => {
        const half = Math.min(118, w * 0.27)
        const cx = w / 2
        const [x0, x1, top, low] = [cx - half, cx + half, 38, h - 54]
        const thick = 30
        const mid = (top + low) / 2
        const winding = (x: number, n: number, side: 1 | -1) => {
          const span = n < 2 ? 26 : Math.max(44, Math.min(118, 14 + n * 12))
          const ys = Array.from({ length: n }, (_, i) => mid - span / 2 + ((i + 0.5) / n) * span)
          const out = x + side * (thick / 2 + 34)
          return (
            <g>
              {ys.map((y) => (
                <path key={y} className="winding" d={`M${x - thick / 2 - 5} ${y - 3}L${x + thick / 2 + 5} ${y + 3}`} />
              ))}
              <path className="lead" d={`M${x + side * (thick / 2 + 4)} ${ys[0]}H${out}V${mid - 18}M${x + side * (thick / 2 + 4)} ${ys[n - 1]}H${out}V${mid + 18}`} />
            </g>
          )
        }
        const out = thick / 2 + 34
        const k = Math.abs(flow)
        const arrow = (x: number, y: number, a: number) => <path className="flux-tip" style={{ opacity: Math.min(1, 0.15 + k) }} d="M-9-8L9 0L-9 8z" transform={`translate(${x} ${y}) rotate(${flow >= 0 ? a : a + 180}) scale(${0.55 + 0.6 * k})`} />
        return (
          <>
            <path className="iron" fillRule="evenodd" d={`M${x0 - thick / 2} ${top}H${x1 + thick / 2}V${low}H${x0 - thick / 2}zM${x0 + thick / 2} ${top + thick}V${low - thick}H${x1 - thick / 2}V${top + thick}z`} />
            {k > 0.02 && (
              <>
                {arrow(cx, top + thick / 2, 0)}
                {arrow(cx - half * 0.55, top + thick / 2, 0)}
                {arrow(cx + half * 0.55, top + thick / 2, 0)}
                {arrow(cx, low - thick / 2, 180)}
              </>
            )}
            {winding(x0, n1, -1)}
            {winding(x1, n2, 1)}
            {steady ? (
              <path className="pole" d={`M${x0 - out - 15} ${mid - 7}h30M${x0 - out - 8} ${mid + 7}h16M${x0 - out} ${mid - 19}V${mid - 7}M${x0 - out} ${mid + 7}V${mid + 19}`} />
            ) : (
              <>
                <circle className="dial" cx={x0 - out} cy={mid} r={18} />
                <path className="sine" d={`M${x0 - out - 10} ${mid}q5-11 10 0t10 0`} />
              </>
            )}
            <circle className="dial" cx={x1 + out} cy={mid} r={18} />
            <text className="letter" x={x1 + out} y={mid + 6} textAnchor="middle">
              V
            </text>
            <text className="sim-small strong" x={Math.max(34, x0 - out)} y={24} textAnchor="middle">
              {U1}
            </text>
            <text className="sim-small strong" x={Math.min(w - 34, x1 + out)} y={24} textAnchor="middle">
              {U2}
            </text>
            <text className="sim-small" x={x0} y={h - 32} textAnchor="middle">
              ensiö
            </text>
            <text className="sim-small" x={x1} y={h - 32} textAnchor="middle">
              toisio
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** A bicycle at night with a dynamo on its wheel. `x`: metres, `light`: 0…1.3 */
export function DynamoBike({ x, light, burnt, label }: { x: number; light: number; burnt?: boolean; label: string }) {
  return (
    <Stage height={220} label={label} className="sim-night sim-dynamo">
      {(w, h) => {
        const floor = h - 30
        const cx = w * 0.36
        const turn = ((x / 0.34) * 57.3) % 360
        const on = burnt ? 0 : Math.min(1, light)
        return (
          <>
            <defs>
              <linearGradient id="bike-beam">
                <stop offset="0" stopColor="#fff3bf" stopOpacity=".95" />
                <stop offset="1" stopColor="#fff3bf" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path className="ground" d={`M0 ${floor}H${w}V${h}H0z`} />
            <path className="dashes" d={`M${-((x * 60) % 60)} ${floor + 15}H${w}`} />
            {on > 0.01 && <path d={`M${cx + 84} ${floor - 84}L${w} ${floor - 132}V${floor + 6}z`} fill="url(#bike-beam)" opacity={0.15 + 0.8 * on} />}
            <g transform={`translate(${cx} ${floor}) scale(1.5)`} aria-hidden>
              {[-32, 38].map((q) => (
                <g key={q} transform={`translate(${q} -19)`}>
                  <circle className="tyre" r={18} />
                  <g transform={`rotate(${turn})`}>
                    <path className="spoke" d="M-17 0H17M0-17V17M-12-12L12 12M12-12L-12 12" />
                  </g>
                </g>
              ))}
              <path className="frame" d="M-32-19L-13-48L28-50L2-21L-13-48M2-21L-32-19M28-50L38-19M26-58L29-48M-15-53L-13-48M-22-54h16M26-58l9-3" />
              <path className="dynamo" d="M31-46h7v12h-7zM33-34h3v4h-3z" />
              <path className="lamp" d="M44-61h8l5-3v14l-5-3h-8z" style={{ fill: on > 0.02 ? '#fff6cf' : undefined }} />
            </g>
            <text className="sim-small" x={w - 10} y={20} textAnchor="end">
              {burnt ? 'lamppu paloi rikki' : `kirkkaus ${fi(Math.min(130, light * 100))} %`}
            </text>
          </>
        )
      }}
    </Stage>
  )
}
