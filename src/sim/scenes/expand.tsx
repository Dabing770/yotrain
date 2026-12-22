import { clamp, fi } from '../format'
import { Arrow, Stage } from '../player/Svg'
import { heatColour } from './gas'

/** A rod between a wall and a dial gauge, warmed by steam. `d`: mm it has grown, `l`: m, `most`: mm for a full turn. */
export function RodBench({ l, d, T, most, label }: { l: number; d: number; T: number; most: number; label: string }) {
  return (
    <Stage height={214} label={label} className="sim-bench">
      {(w, h) => {
        const y = 138
        const x0 = 22
        const gx = w - 62
        const wide = (gx - 66 - x0) * (l > 1 ? 1 : 0.7)
        const tip = x0 + wide + Math.min(12, d * 5)
        const a = -Math.PI / 2 + (d / most) * 2 * Math.PI
        return (
          <>
            <rect className="table" x={0} y={h - 26} width={w} height={26} />
            <rect className="wall" x={6} y={y - 40} width={16} height={h - 26 - y + 40} />
            {[0.24, 0.76].map((u) => (
              <path key={u} className="foot" d={`M${x0 + wide * u} ${y + 8}l-12 ${h - 26 - y - 8}h24z`} />
            ))}
            <rect className="rod" x={x0} y={y - 8} width={tip - x0} height={16} rx={3} style={{ fill: heatColour(T + 273, 285, 400) }} />
            {T > 30 && [0.2, 0.4, 0.6, 0.8].map((u, i) => <path key={u} className="steam" d={`M${x0 + wide * u} ${y - 14}q6-7 0-14t0-14`} style={{ animationDelay: `${i * -0.6}s` }} />)}
            <path className="pin" d={`M${tip} ${y}H${gx - 34}`} />
            <circle className="face" cx={gx} cy={y - 34} r={44} />
            <path className="pin" d={`M${gx - 34} ${y}h12`} />
            {Array.from({ length: 20 }, (_, i) => {
              const b = -Math.PI / 2 + (i / 20) * 2 * Math.PI
              const r = i % 5 ? 36 : 32
              return <path key={i} className="tick" d={`M${gx + Math.cos(b) * 40} ${y - 34 + Math.sin(b) * 40}L${gx + Math.cos(b) * r} ${y - 34 + Math.sin(b) * r}`} />
            })}
            <path className="needle" d={`M${gx} ${y - 34}L${gx + Math.cos(a) * 34} ${y - 34 + Math.sin(a) * 34}`} />
            <circle className="hub" cx={gx} cy={y - 34} r={4} />
            <text className="sim-small strong" x={gx} y={y + 30} textAnchor="middle">
              {fi(d, 2)} mm
            </text>
            <text className="sim-small strong" x={x0 + wide / 2} y={y - 60} textAnchor="middle">
              {fi(T)} °C
            </text>
            <text className="sim-small on-table" x={x0 + 4} y={h - 8}>
              pituus alussa {fi(l, 2)} m
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** A bridge with a gap at one end, and the gap enlarged. `gap`: mm now; below zero the bridge has no room. */
export function Bridge({ L, gap, T, label }: { L: number; gap: number; T: number; label: string }) {
  return (
    <Stage height={300} label={label} className={`sim-bridge${T < 0 ? ' cold' : ''}`}>
      {(w, h) => {
        const deck = 78
        const [x0, x1] = [w * 0.1, w * 0.86]
        const stuck = gap < 0
        const bend = stuck ? Math.min(26, 6 - gap * 1.1) : 0
        const cx = Math.min(w - 118, w * 0.62)
        const [R, cy] = [84, h - 94]
        const k = 1.15
        const open = Math.max(0, gap) * k
        const edge = cx - 6 + 16
        return (
          <>
            <path className="water" d={`M0 ${deck + 60}H${w}V${h}H0z`} />
            <path className="land" d={`M0 ${deck}H${x0}V${deck + 74}H0zM${x1 + 5} ${deck}H${w}V${deck + 74}H${x1 + 5}z`} />
            <path className="deck" d={`M${x0} ${deck}Q${(x0 + x1) / 2} ${deck - bend * 2} ${x1} ${deck}v12Q${(x0 + x1) / 2} ${deck + 12 - bend * 2} ${x0} ${deck + 12}z`} />
            {[0.33, 0.66].map((u) => (
              <rect key={u} className="pier" x={x0 + (x1 - x0) * u - 6} y={deck + 12 - bend * 1.5} width={12} height={64 + bend * 1.5} />
            ))}
            <text className="sim-small strong" x={(x0 + x1) / 2} y={deck - 18 - bend} textAnchor="middle">
              silta {fi(L)} m
            </text>
            <text className="sim-small strong" x={14} y={26}>
              {fi(T)} °C
            </text>
            <path className="lens-line" d={`M${x1 + 2} ${deck + 14}L${cx + 40} ${cy - R + 12}`} />
            <circle className="lens" cx={cx} cy={cy} r={R} />
            <clipPath id="sim-lens">
              <circle cx={cx} cy={cy} r={R - 2} />
            </clipPath>
            <g clipPath="url(#sim-lens)">
              <rect className="deck" x={cx - R} y={cy - 24} width={edge - open - (cx - R)} height={48} />
              <rect className="land" x={edge} y={cy - 24} width={R * 2} height={110} />
              {stuck && <path className="crack" d={`M${edge} ${cy - 24}l-7 10 9 7-10 11 10 9-9 11M${edge - 20} ${cy - 36}l8 10M${edge + 18} ${cy - 37}l-8 11`} />}
            </g>
            {!stuck && open > 5 && <path className="ends" d={`M${edge - open} ${cy - 34}H${edge}M${edge - open} ${cy - 40}v12M${edge} ${cy - 40}v12`} />}
            <text className="sim-small strong" x={cx} y={cy - 50} textAnchor="middle">
              {stuck ? 'ei rakoa' : `rako ${fi(gap)} mm`}
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** A strip of two metals held at one end, the contact below its tip and a fan that it switches on. `turn`: radians, downwards; `gap`: mm to the contact; `drop`: mm the tip has moved. */
export function StripView({ T, turn, drop, gap, on, label }: { T: number; turn: number; drop: number; gap?: number; on?: boolean; label: string }) {
  return (
    <Stage height={250} label={label} className="sim-strip">
      {(w, h) => {
        const x0 = 66
        const long = Math.min(w - x0 - 96, 330)
        const y = 82
        // drawn four times as bent as it is
        const a = clamp(turn * 4, -1.2, 1.2)
        const at = (u: number, off: number): [number, number] => {
          const b = a * u
          const [x, s] = Math.abs(a) < 1e-4 ? [u * long, 0] : [(Math.sin(b) / a) * long, ((1 - Math.cos(b)) / a) * long]
          return [x0 + x - Math.sin(b) * off * -1 * -1, y + s + Math.cos(b) * off]
        }
        const layer = (from: number, to: number) => {
          const n = 24
          const one = Array.from({ length: n + 1 }, (_, i) => at(i / n, from))
          const two = Array.from({ length: n + 1 }, (_, i) => at(1 - i / n, to))
          return `M${[...one, ...two].map(([p, q]) => `${p.toFixed(1)} ${q.toFixed(1)}`).join('L')}z`
        }
        const scale = drop ? (at(1, 0)[1] - y) / drop : (long * 4) / 100
        const cy = gap === undefined ? 0 : y + 9 + gap * ((long * 4) / 100)
        const cx = x0 + long * 0.97
        const [tx, ty] = at(1, 9)
        return (
          <>
            <rect className="clamp" x={x0 - 34} y={y - 28} width={36} height={58} rx={4} />
            <path className="al" d={layer(-9, 0)} />
            <path className="steel" d={layer(0, 9)} />
            {gap !== undefined && (
              <>
                <path className="wire" d={`M${cx} ${cy + 7}V${h - 24}H${w - 40}V${h - 58}M${w - 40} ${h - 112}V26H${x0 - 16}V${y - 28}`} />
                <circle className="contact" cx={cx} cy={on ? Math.max(ty + 6, cy) : cy} r={6} />
                <g className={on ? 'fan-on' : ''} style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>
                  <circle className="fan-box" cx={w - 40} cy={h - 85} r={27} />
                  <g className="blades" style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>
                    {[0, 120, 240].map((d) => (
                      <path key={d} d={`M${w - 40} ${h - 85}q-9-13 0-23 10 8 0 23z`} transform={`rotate(${d} ${w - 40} ${h - 85})`} />
                    ))}
                  </g>
                </g>
              </>
            )}
            <text className="sim-small strong" x={18} y={h - 22}>
              {fi(T)} °C
            </text>
            <text className="sim-small strong of-al" x={x0 + long * 0.3} y={y - 20}>
              alumiini
            </text>
            <text className="sim-small strong" x={x0 + long * 0.24} y={at(0.3, 9)[1] + 24}>
              teräs
            </text>
            {gap === undefined && Math.abs(drop) > 0.3 && <path className="line part" d={`M${tx + 10} ${y}V${ty - 9}`} data-scale={scale.toFixed(2)} />}
          </>
        )
      }}
    </Stage>
  )
}

/** A ring on a hot plate and the shaft that should go into it. `d`: mm, the hole; the difference is drawn far too large. */
export function RingView({ T, d, shaft, inside, label }: { T: number; d: number; shaft: number; inside: boolean; label: string }) {
  return (
    <Stage height={286} label={label} className="sim-collar">
      {(w, h) => {
        const cx = Math.round(w / 2 - 20)
        const cy = h - 92
        // 0.05 mm is 9 px, half on each side
        const px = 90
        const half = 46
        const hole = half + (d - shaft) * px
        const grow = 1 + (d / 40 - 1) * 60
        const outer = 92 * grow
        const down = inside ? cy + 26 : cy - 78
        const fits = d >= shaft
        return (
          <>
            <rect className="table" x={0} y={h - 34} width={w} height={34} />
            <path className="ring back" d={`M${cx - outer} ${cy}A${outer} ${outer * 0.32} 0 0 1 ${cx + outer} ${cy}A${outer} ${outer * 0.32} 0 0 1 ${cx - outer} ${cy}zM${cx - hole} ${cy}A${hole} ${hole * 0.32} 0 0 0 ${cx + hole} ${cy}A${hole} ${hole * 0.32} 0 0 0 ${cx - hole} ${cy}z`} style={{ fill: heatColour(T + 273, 290, 480) }} />
            <g className="shaft">
              <path d={`M${cx - half} 12V${down}A${half} ${half * 0.32} 0 0 0 ${cx + half} ${down}V12z`} />
              <path className="edge" d={`M${cx - half} ${down}A${half} ${half * 0.32} 0 0 0 ${cx + half} ${down}`} />
            </g>
            <path
              className="ring front"
              d={`M${cx - outer} ${cy}A${outer} ${outer * 0.32} 0 0 0 ${cx + outer} ${cy}v26A${outer} ${outer * 0.32} 0 0 1 ${cx - outer} ${cy + 26}z`}
              style={{ fill: heatColour(T + 273, 290, 480) }}
            />
            {inside && <path className="ring front" d={`M${cx - outer} ${cy}A${outer} ${outer * 0.32} 0 0 0 ${cx + outer} ${cy}L${cx + hole} ${cy}A${hole} ${hole * 0.32} 0 0 1 ${cx - hole} ${cy}z`} style={{ fill: heatColour(T + 273, 290, 480) }} />}
            <text className="sim-small strong" x={cx + half + 14} y={34}>
              akseli
            </text>
            <text className="sim-small" x={cx + half + 14} y={52}>
              {fi(shaft, 2)} mm
            </text>
            <text className="sim-small strong" x={Math.min(w - 10, cx + 178)} y={cy - 44} textAnchor="end">
              reikä
            </text>
            <text className={`sim-small${fits ? '' : ' bad'}`} x={Math.min(w - 10, cx + 178)} y={cy - 26} textAnchor="end">
              {fi(d, 2)} mm
            </text>
            <text className="sim-small strong" x={12} y={h - 12}>
              rengas {fi(T)} °C
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** A petrol tank with its neck. `V`: litres it would need now, `full`: what goes in. */
export function PetrolTank({ V, full, T, spilt, label }: { V: number; full: number; T: number; /** litres on the ground */ spilt: number; label: string }) {
  return (
    <Stage height={262} label={label} className="sim-tank">
      {(w, h) => {
        const [x0, x1] = [w * 0.12, w * 0.74]
        const [top, low] = [96, h - 44]
        // the last tenth of the tank is drawn larger than it is
        const share = clamp((V / full - 0.9) / 0.1, 0, 1)
        const y = low - (0.35 + 0.65 * share) * (low - top)
        const over = V > full + 1e-6
        const nx = x1 - 34
        return (
          <>
            <rect className="ground" x={0} y={h - 26} width={w} height={26} />
            <path className="petrol" d={`M${x0} ${y}H${x1}V${low - 12}q0 12-12 12H${x0 + 12}q-12 0-12-12z`} />
            {over && <path className="petrol" d={`M${nx} ${top + 4}V${50}h20V${top + 4}z`} />}
            {(over || spilt > 0) && (
              <>
                {over && <path className="petrol" d={`M${nx + 18} 46q26 0 28 40V${h - 26}h-8V88q-2-26-20-28z`} />}
                <ellipse className="petrol" cx={nx + 44} cy={h - 24} rx={18 + spilt * 26} ry={5} />
              </>
            )}
            <path className="steel" d={`M${nx} 40V${top}H${x0 + 12}q-12 0-12 12V${low - 12}q0 12 12 12H${x1 - 12}q12 0 12-12V${top + 12}q0-12-12-12h-2V40`} />
            <text className="sim-small strong" x={(x0 + x1) / 2 - 10} y={(Math.max(y, top + 8) + low) / 2 + 6} textAnchor="middle">
              {fi(T)} °C
            </text>
            <text className="sim-small" x={x0} y={top - 12}>
              tankki {fi(full)} l
            </text>
            {over && (
              <text className="sim-small strong bad" x={nx - 8} y={34} textAnchor="end">
                valuu yli
              </text>
            )}
          </>
        )
      }}
    </Stage>
  )
}

/** A lake from the side: its layers with their temperatures, the ice on top, and the air. */
export function LakeView({ layers, ice, air, label }: { layers: number[]; ice: number; air: number; label: string }) {
  return (
    <Stage height={300} label={label} className="sim-lake">
      {(w, h) => {
        const thick = ice > 0 ? 3 + Math.min(27, ice * 57) : 0
        const [top, low] = [64, h - 20]
        const each = (low - top - thick) / layers.length
        const falling = ice === 0 && layers[0] > 4.05
        // the bottom of the lake
        const bowl = `C${w * 0.05} ${low - 24} ${w * 0.12} ${low} ${w * 0.26} ${low}H${w * 0.74}C${w * 0.88} ${low} ${w * 0.95} ${low - 24} ${w} ${top}`
        return (
          <>
            <clipPath id="sim-bowl">
              <path d={`M0 ${top}${bowl}z`} />
            </clipPath>
            <path className="bed" d={`M0 ${top}${bowl}V${h}H0z`} />
            <g clipPath="url(#sim-bowl)">
              {layers.map((t, i) => (
                <rect key={i} x={0} y={top + thick + each * i} width={w} height={each + 0.8} style={{ fill: `color-mix(in oklab, #d98a35 ${Math.round(clamp((t - 4) / 12, 0, 1) * 100)}%, color-mix(in oklab, #1d6fb8 ${Math.round(clamp(t / 4, 0, 1) * 100)}%, #8fcdf0))` }} />
              ))}
              {ice > 0 && <rect className="ice" x={-4} y={top} width={w + 8} height={thick} />}
            </g>
            {[0, 3, layers.length - 1].map((i) => (
              <text key={i} className="sim-small strong on-water" x={w / 2} y={top + thick + each * (i + 0.5) + 5} textAnchor="middle">
                {fi(layers[i], 1)} °C
              </text>
            ))}
            <text className="sim-small strong" x={14} y={28}>
              ilma {fi(air)} °C
            </text>
            {ice > 0 && (
              <text className="sim-small strong" x={w - 14} y={28} textAnchor="end">
                jäätä {fi(ice * 100)} cm
              </text>
            )}
            {falling && [0.25, 0.75].map((u) => <Arrow key={u} x={w * u} y={top + 12} dx={0} dy={84} kind="dv" thin />)}
          </>
        )
      }}
    </Stage>
  )
}
