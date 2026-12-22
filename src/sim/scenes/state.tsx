import { clamp, fi } from '../format'
import { standing, type Pot } from '../physics/state'
import { Arrow, Stage } from '../player/Svg'
import { heatColour, Particles, PressureGauge, Thermometer } from './gas'

/** Soup in three vessels, each on a scale. `show`: what gets through the wall of each. */
export function Vessels({ list, show, label }: { list: { kind: Pot; name: string; note: string; m: number; T: number; matter: string; energy: string }[]; show?: boolean; label: string }) {
  return (
    <Stage height={show ? 312 : 268} label={label} className="sim-vessels">
      {(w) =>
        list.map((v, i) => {
          const cx = (w * (i + 0.5)) / list.length
          const base = 168
          const soup = { fill: `color-mix(in oklab, #c8461c ${Math.round(clamp((v.T - 20) / 70, 0, 1) * 100)}%, #d9b45a)` }
          return (
            <g key={v.kind} className={`sim-vessel ${v.kind}`}>
              {v.kind === 'pot' && (
                <>
                  {v.T > 40 && [-16, 0, 16].map((x, j) => <path key={x} className="steam" d={`M${cx + x} ${base - 58}q6-7 0-14t0-14`} style={{ animationDelay: `${j * -0.7}s`, opacity: clamp((v.T - 40) / 50, 0.15, 1) }} />)}
                  <path className="inside" style={soup} d={`M${cx - 36} ${base - 38}h72v28q0 10-10 10h-52q-10 0-10-10z`} />
                  <path className="wall" d={`M${cx - 36} ${base - 54}v44q0 10 10 10h52q10 0 10-10v-44M${cx - 36} ${base - 42}h-9M${cx + 36} ${base - 42}h9`} />
                </>
              )}
              {v.kind === 'jar' && (
                <>
                  <path className="inside" style={soup} d={`M${cx - 26} ${base - 56}h52v46q0 10-10 10h-32q-10 0-10-10z`} />
                  <path className="wall glass" d={`M${cx - 22} ${base - 80}v8q-4 3-4 9v53q0 10 10 10h32q10 0 10-10v-53q0-6-4-9v-8`} />
                  <rect className="lid" x={cx - 26} y={base - 90} width={52} height={13} rx={3} />
                </>
              )}
              {v.kind === 'flask' && (
                <>
                  <rect className="shell" x={cx - 26} y={base - 92} width={52} height={92} rx={12} />
                  <rect className="void" x={cx - 20} y={base - 86} width={40} height={80} rx={9} />
                  <path className="inside" style={soup} d={`M${cx - 15} ${base - 70}h30v52q0 7-7 7h-16q-7 0-7-7z`} />
                  <rect className="lid" x={cx - 16} y={base - 106} width={32} height={18} rx={4} />
                </>
              )}
              <text className="sim-small strong" x={cx} y={30} textAnchor="middle">
                {fi(v.T, 0)} °C
              </text>
              <rect className="plate" x={cx - 48} y={base} width={96} height={7} rx={3} />
              <rect className="base" x={cx - 42} y={base + 7} width={84} height={25} rx={4} />
              <text className="reading" x={cx} y={base + 25} textAnchor="middle">
                {fi(v.m)} g
              </text>
              <text className="sim-small strong" x={cx} y={base + 54} textAnchor="middle">
                {v.name}
              </text>
              <text className="sim-small" x={cx} y={base + 72} textAnchor="middle">
                {v.note}
              </text>
              {show && (
                <>
                  <text className="sim-small of-matter" x={cx} y={base + 98} textAnchor="middle">
                    aine: {v.matter}
                  </text>
                  <text className="sim-small of-heat" x={cx} y={base + 116} textAnchor="middle">
                    energia: {v.energy}
                  </text>
                </>
              )}
            </g>
          )
        })
      }
    </Stage>
  )
}

/** Gas in a closed box beside a thermometer with both scales. */
export function GasBox({ T, label, max = 700 }: { T: number; label: string; max?: number }) {
  return (
    <Stage height={300} label={label} className="sim-gas">
      {(w, h) => {
        const wide = Math.min(w - 156, 420)
        const x = Math.max(12, (w - 156 - wide) / 2)
        return (
          <>
            <Particles n={34} T={T} x={x + 4} y={18} w={wide - 8} h={h - 36} />
            <rect className="box" x={x + 2} y={16} width={wide - 4} height={h - 32} rx={4} />
            <Thermometer x={x + wide + 74} y0={38} y1={h - 36} T={T} min={0} max={max} kelvins />
          </>
        )
      }}
    </Stage>
  )
}

/** Someone standing on snow that bears `hold` pascals; the soles press with as many small arrows as they are wide. */
export function OnSnow({ m, A, hold, label }: { m: number; A: number; hold: number; label: string }) {
  return (
    <Stage height={286} label={label} className="sim-snow">
      {(w, h) => {
        const snow = h - 104
        const p = standing(m, A)
        const sink = clamp((p / hold - 1) * 21, 0, 50)
        const cx = w / 2
        const half = 15 + A * 230
        const y = snow + sink
        const n = Math.max(2, Math.round(half / 7))
        const long = clamp((p / hold) * 15, 5, 44)
        return (
          <>
            <path className="snow" d={`M-4 ${snow}H${cx - half - 4}V${y}H${cx + half + 4}V${snow}H${w + 4}V${h + 4}H-4z`} />
            <g className="sim-person" transform={`translate(${cx} ${y - 7})`}>
              <path className="legs" d="M-10 0L-7-44 0-62 8-44 11 0" />
              <path className="body" d="M0-62V-104" />
              <path className="arms" d="M-20-66L0-98 21-70" />
              <circle className="head" cx={0} cy={-119} r={11} />
            </g>
            <rect className="sole" x={cx - half} y={y - 7} width={half * 2} height={7} rx={3} />
            {Array.from({ length: n }, (_, i) => (
              <Arrow key={i} x={cx - half + ((i + 0.5) * 2 * half) / n} y={y + 2} dx={0} dy={long} kind="G" thin />
            ))}
            <text className="sim-small strong" x={cx + half + 14} y={y + 26}>
              {fi(A * 10000)} cm²
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** A jar that was closed hot. The lid bends in when the air outside presses more than the gas inside. */
export function JarView({ T, Tsealed, p, p0, show, label }: { T: number; Tsealed: number; p: number; p0: number; show?: boolean; label: string }) {
  return (
    <Stage height={318} label={label} className="sim-gas jar">
      {(w, h) => {
        const half = 62
        const cx = Math.max(half + 14, w * 0.36)
        const [lid, floor] = [112, h - 26]
        const dip = (1 - p / p0) * 46
        const [up, down] = [(p / p0) * 66, 66]
        return (
          <>
            <rect className="shelf" x={0} y={floor} width={w} height={h - floor} />
            <Particles n={15} T={293} x={cx - half} y={8} w={half * 2} h={lid - 12} seed={5} colour="#2f7fd0" />
            <Particles n={21} T={T} x={cx - half + 5} y={lid + 12} w={half * 2 - 10} h={floor - lid - 18} seed={2} colour={heatColour(T, 270, 365)} />
            <path className="wall" d={`M${cx - half} ${lid + 2}V${floor - 12}q0 10 10 10h${half * 2 - 20}q10 0 10-10V${lid + 2}`} />
            <path className="lid" d={`M${cx - half - 4} ${lid + 9}V${lid}Q${cx} ${lid + dip * 2} ${cx + half + 4} ${lid}V${lid + 9}`} />
            {show && (
              <>
                <Arrow x={cx - 16} y={lid - down - 6 + dip} dx={0} dy={down} kind="G" />
                <Arrow x={cx + 16} y={lid + up + 10 + dip} dx={0} dy={-up} kind="N" />
              </>
            )}
            <text className="sim-small" x={cx + half + 18} y={34}>
              ulkoilma
            </text>
            <text className="sim-small strong" x={cx + half + 18} y={52}>
              {fi(p0 / 1000)} kPa
            </text>
            <path className="pipe" d={`M${cx + half} ${lid + 62}h24`} />
            <PressureGauge x={cx + half + 60} y={lid + 62} value={p / 1000} max={120} />
            <text className="sim-small strong" x={cx + half + 60} y={floor - 14} textAnchor="middle">
              {fi(T - 273.15)} °C
            </text>
            <title>{`Purkki suljettiin lämpötilassa ${fi(Tsealed - 273.15)} °C.`}</title>
          </>
        )
      }}
    </Stage>
  )
}
