import { clamp, fi } from '../format'
import { celsius } from '../physics/state'
import { Arrow, Stage } from '../player/Svg'
import { heatColour, Particles, PressureGauge, Thermometer } from './gas'

/** A closed syringe with a gauge on its tip. `V` of `most` ml; the harder it is to press, the longer the arrow. */
export function Syringe({ V, most = 60, p, pmax = 300, T = 293, label }: { V: number; most?: number; /** kPa */ p: number; pmax?: number; T?: number; label: string }) {
  return (
    <Stage height={206} label={label} className="sim-gas">
      {(w) => {
        const x0 = 100
        const L = Math.min((w - x0 - 26) / 1.62, 340)
        const [y0, y1] = [66, 134]
        const px = x0 + (V / most) * L
        const end = px + L * 0.62
        const force = clamp((p - 101) / 200, 0, 1) * 46
        return (
          <>
            <path className="pipe" d={`M78 100H${x0}`} />
            <Particles n={26} T={T} x={x0 + 2} y={y0 + 2} w={px - x0 - 6} h={y1 - y0 - 4} seed={5} colour={heatColour(T, 230, 480)} />
            <path className="wall" d={`M${x0 + L + 8} ${y0}H${x0}V${y1}H${x0 + L + 8}`} />
            <rect className="piston" x={px - 3} y={y0 + 3} width={12} height={y1 - y0 - 6} rx={2} />
            <path className="rod" d={`M${px + 9} 100H${end}`} />
            <path className="grip" d={`M${end} 78v44`} />
            {force > 3 && <Arrow x={end + 8 + force} y={100} dx={-force} dy={0} kind="pull" />}
            {[0, 1, 2, 3, 4, 5, 6].map((i) => (
              <g key={i}>
                <path className="mark" d={`M${x0 + (i * L) / 6} ${y1}v${i % 2 ? 6 : 10}`} />
                {i % 2 === 0 && (
                  <text className="sim-small" x={x0 + (i * L) / 6} y={y1 + 25} textAnchor="middle">
                    {(i * most) / 6}
                  </text>
                )}
              </g>
            ))}
            <text className="sim-small" x={x0 + L + 20} y={y1 + 25}>
              ml
            </text>
            <PressureGauge x={44} y={100} r={34} value={p} max={pmax} />
          </>
        )
      }}
    </Stage>
  )
}

/** A closed steel bottle in a water bath, with its gauge. */
export function BathBottle({ T, p, label }: { /** K */ T: number; /** kPa */ p: number; label: string }) {
  return (
    <Stage height={272} label={label} className="sim-gas">
      {(w, h) => {
        const cx = Math.round(w / 2 - 18)
        const low = h - 52
        const [x0, x1] = [cx - 74, cx + 74]
        const cold = celsius(T) < 8
        return (
          <>
            <rect className="pool" x={x0} y={92} width={148} height={low - 92} />
            <rect className="bottle" x={cx - 48} y={106} width={96} height={low - 118} rx={16} />
            <Particles n={26} T={T} x={cx - 44} y={110} w={88} h={low - 126} seed={8} colour={heatColour(T, 250, 420)} />
            <path className="pipe" d={`M${cx} 106V50H${cx + 92}`} />
            <PressureGauge x={cx + 124} y={50} r={36} value={p} max={200} digits={1} />
            <path className="wall" d={`M${x0} 78V${low}H${x1}V78`} />
            {cold &&
              [-68, 50].map((d) => <rect key={d} className="ice" x={cx + d} y={88} width={18} height={18} rx={4} />)}
            {T > 296 &&
              [-34, 0, 34].map((d, i) => (
                <path key={d} className="flame" style={{ animationDelay: `${i * -0.23}s` }} d={`M${cx + d} ${low + 8}q-15 17-8 28 4 7 8 7t8-7q7-11-8-28z`} />
              ))}
            <Thermometer x={x0 - 26} y0={60} y1={low - 14} T={T} min={273.15} max={373.15} by={20} />
          </>
        )
      }}
    </Stage>
  )
}

/** A soft balloon, its volume on a scale beside it, and how warm it is around. Dashed: how large it was. */
export function BalloonView({ V, from, most, T, hidden, label }: { V: number; from: number; most: number; /** K */ T: number; hidden?: boolean; label: string }) {
  return (
    <Stage height={262} label={label} className={`sim-gas sim-air${T < 272 ? ' cold' : ''}`}>
      {(w, h) => {
        const cx = Math.round(w / 2 - 8)
        const cy = 112
        const full = 78
        const r = (v: number) => full * Math.cbrt(v / from)
        const size = r(V)
        const [bx, top, low] = [w - 62, 40, h - 28]
        const Y = (v: number) => low - (v / most) * (low - top)
        return (
          <>
            {T < 272 && [[0.28, 24], [0.71, 186], [0.31, 212]].map(([u, y]) => <path key={u} className="flake" d={`M${w * u - 7} ${y}h14M${w * u} ${y - 7}v14M${w * u - 5} ${y - 5}l10 10M${w * u + 5} ${y - 5}l-10 10`} />)}
            <circle className="was" cx={cx} cy={cy} r={full} />
            <circle className="balloon" cx={cx} cy={cy} r={size} />
            <path className="balloon" d={`M${cx - 6} ${cy + size + 8}L${cx} ${cy + size - 2}L${cx + 6} ${cy + size + 8}z`} />
            <path className="string" d={`M${cx} ${cy + size + 8}q-10 18 0 32t0 26`} fill="none" />
            <Particles n={22} T={T} x={cx - size * 0.68} y={cy - size * 0.68} w={size * 1.36} h={size * 1.36} seed={11} colour={heatColour(T, 230, 400)} />
            <Thermometer x={56} y0={44} y1={h - 44} T={T} min={233.15} max={313.15} by={20} />
            <rect className="tube" x={bx - 11} y={top} width={22} height={low - top} rx={3} />
            {!hidden && <rect className="level" x={bx - 9} y={Y(V)} width={18} height={low - Y(V) - 1} />}
            {Array.from({ length: Math.floor(most) + 1 }, (_, i) => (
              <g key={i}>
                <path className="mark" d={`M${bx + 11} ${Y(i)}h6`} />
                <text className="sim-small" x={bx + 21} y={Y(i) + 4.5}>
                  {i}
                </text>
              </g>
            ))}
            <text className="sim-small" x={bx} y={top - 14} textAnchor="middle">
              V (l)
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** A wheel on the road with a gauge on its valve: kPa over the air around it. */
export function Tyre({ T, over, hidden, label }: { /** K */ T: number; over: number; hidden?: boolean; label: string }) {
  return (
    <Stage height={234} label={label} className="sim-gas sim-tyre">
      {(w, h) => {
        const cx = Math.round(Math.min(w * 0.36, 210))
        const cy = 114
        const gx = Math.min(w - 58, cx + 240)
        return (
          <>
            <rect className="road" x={0} y={h - 30} width={w} height={30} />
            <circle className="rubber" cx={cx} cy={cy} r={90} />
            <circle className="air" cx={cx} cy={cy} r={76} style={{ fill: heatColour(T, 270, 350) }} />
            <circle className="rim" cx={cx} cy={cy} r={50} />
            {[0, 72, 144, 216, 288].map((a) => (
              <path key={a} className="spoke" d={`M${cx} ${cy}v-42`} transform={`rotate(${a} ${cx} ${cy})`} />
            ))}
            <circle className="hub" cx={cx} cy={cy} r={11} />
            <path className="pipe" d={`M${cx + 46} ${cy - 30}C${cx + 90} ${cy - 90} ${gx - 60} 74 ${gx - 34} 74`} fill="none" />
            <PressureGauge x={gx} y={74} r={42} value={over} max={400} hidden={hidden} />
            <text className="sim-small strong" x={gx} y={160} textAnchor="middle">
              {fi(celsius(T))} °C
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** A weather balloon `h` kilometres up; it bursts at `most` cubic metres. */
export function SkyBalloon({ h: up, V, most, label }: { h: number; V: number; most: number; label: string }) {
  return (
    <Stage height={380} label={label} className="sim-sky">
      {(w, h) => {
        const [top, low] = [44, h - 34]
        const Y = (km: number) => low - (km / 25) * (low - top)
        const cx = Math.round(w * 0.52)
        const y = Y(up)
        const r = 11 * Math.cbrt(V / 3)
        const gone = V >= most - 1e-6
        return (
          <>
            <rect className="ground" x={0} y={low} width={w} height={h - low} />
            <path className="cloud" d={`M${w * 0.62} ${Y(2.4)}q6-14 20-9 6-12 20-5 16-3 14 14z`} />
            <path className="cloud" d={`M${w * 0.2} ${Y(3.6)}q6-14 20-9 6-12 20-5 16-3 14 14z`} />
            <path className="peak" d={`M${w * 0.72} ${low}L${w * 0.86} ${Y(8.8)}L${w} ${low}z`} />
            <path className="snow" d={`M${w * 0.86 - (w * 0.14 * 2.2) / 8.8} ${Y(6.6)}L${w * 0.86} ${Y(8.8)}L${w * 0.86 + (w * 0.14 * 2.2) / 8.8} ${Y(6.6)}q-6 6-10 0t-10 2-8-2z`} />
            {[0, 5, 10, 15, 20, 25].map((km) => (
              <g key={km}>
                <path className="mark" d={`M44 ${Y(km)}h10`} />
                <text className="sim-small on-dark" x={38} y={Y(km) + 4.5} textAnchor="end">
                  {km}
                </text>
              </g>
            ))}
            <path className="mark" d={`M44 ${Y(0)}V${Y(25)}`} />
            <text className="sim-small on-dark" x={14} y={20}>
              km
            </text>
            {gone ? (
              <g className="burst">
                {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
                  <path key={a} d={`M${cx} ${y - 26 - 10}q5-9 0-16-5 7 0 16z`} transform={`rotate(${a} ${cx} ${y - 26})`} />
                ))}
              </g>
            ) : (
              <>
                <circle className="balloon" cx={cx} cy={y - 14 - r} r={r} />
                <path className="string" d={`M${cx} ${y - 14}V${y - 5}`} />
              </>
            )}
            <rect className="box" x={cx - 5} y={y - 6} width={10} height={8} rx={2} />
            {gone && <text className="sim-small strong on-dark" x={cx + 52} y={y - 22}>pallo puhkesi</text>}
          </>
        )
      }}
    </Stage>
  )
}
