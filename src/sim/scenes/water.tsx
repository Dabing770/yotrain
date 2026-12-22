import { clamp, fi } from '../format'
import { Arrow, Stage } from '../player/Svg'

export type Tank = 'A' | 'B' | 'C'
/** Half the width of the water at the bottom and at the surface, px */
const SHAPE: Record<Tank, [number, number]> = { A: [40, 40], B: [11, 11], C: [13, 44] }

/** Three tanks with water up to the same height, and a sensor that goes down into one of them. `seen`: read at the bottom. */
export function Tanks({ tank, share, seen, label }: { tank: Tank; /** how deep the sensor is, 0…1 */ share: number; seen: Partial<Record<Tank, string>>; label: string }) {
  return (
    <Stage height={262} label={label} className="sim-tanks">
      {(w) => {
        const [top, low] = [52, 194]
        return (
          <>
            {(['A', 'B', 'C'] as const).map((k, i) => {
              const cx = (w * (i + 0.5)) / 3
              const [a, b] = SHAPE[k]
              const lip = b + ((b - a) * 16) / (low - top)
              return (
                <g key={k} className={k === tank ? 'on' : ''}>
                  <path className="water" d={`M${cx - b} ${top}H${cx + b}L${cx + a} ${low}H${cx - a}z`} />
                  <path className="wall" d={`M${cx - lip} ${top - 16}L${cx - a} ${low}H${cx + a}L${cx + lip} ${top - 16}`} />
                  <text className="sim-small strong" x={cx} y={low + 24} textAnchor="middle">
                    {k}
                  </text>
                  {seen[k] && (
                    <text className="sim-small" x={cx} y={low + 44} textAnchor="middle">
                      {seen[k]}
                    </text>
                  )}
                </g>
              )
            })}
            <path className="level" d={`M4 ${top}H${w - 4}`} />
            {(() => {
              const cx = (w * (['A', 'B', 'C'].indexOf(tank) + 0.5)) / 3
              const y = top + share * (low - top - 6)
              return (
                <g className="sensor">
                  <path className="wire" d={`M${cx} 0V${y - 6}`} />
                  <rect x={cx - 7} y={y - 6} width={14} height={12} rx={4} />
                </g>
              )
            })()}
          </>
        )
      }}
    </Stage>
  )
}

/** A diver in deep water, pressed from every side. `arrow`: px, how strongly. */
export function Deep({ h: depth, max, arrow, by = 5, liquid = 'water', height = 300, label }: { h: number; max: number; arrow: number; by?: number; liquid?: string; height?: number; label: string }) {
  return (
    <Stage height={height} label={label} className={`sim-deep ${liquid}`}>
      {(w, h) => {
        const [top, low] = [40, h - 76]
        const Y = (d: number) => top + (d / max) * (low - top)
        const cx = w * 0.58
        const y = Y(depth)
        const long = clamp(arrow, 4, 60)
        return (
          <>
            <rect className="water" x={0} y={top} width={w} height={h - top} />
            <path className="surface" d={`M54 ${top}${Array.from({ length: Math.ceil((w - 54) / 24) }, () => 'q6-5 12 0t12 0').join('')}`} />
            {Array.from({ length: Math.floor(max / by + 1e-6) + 1 }, (_, i) => (
              <g key={i}>
                <path className="tick" d={`M44 ${Y(i * by)}h8`} />
                <text className="sim-small" x={40} y={Y(i * by) + 4.5} textAnchor="end">
                  {fi(i * by)}
                </text>
              </g>
            ))}
            <text className="sim-small" x={40} y={top - 16} textAnchor="end">
              m
            </text>
            <path className="tick" d={`M48 ${top}V${low}`} />
            <path className="line part" d={`M52 ${y}H${cx - 34 - long}`} />
            <g className="sim-diver" transform={`translate(${cx} ${y})`}>
              <rect className="tank" x={-16} y={-13} width={26} height={8} rx={4} />
              <path className="suit" d="M-20 0H12M-20 0l-13-3M-20 0l-13 5" />
              <path className="fin" d="M-33-3l-12-5M-33 5l-12 3" />
              <circle className="head" cx={20} cy={0} r={8} />
              <path className="mask" d="M22-4h6v6h-6z" />
            </g>
            <Arrow x={cx - 48 - long} y={y} dx={long} dy={0} kind="pull" thin />
            <Arrow x={cx + 34 + long} y={y} dx={-long} dy={0} kind="pull" thin />
            <Arrow x={cx} y={y - 18 - long} dx={0} dy={long} kind="pull" thin />
            <Arrow x={cx} y={y + 12 + long} dx={0} dy={-long} kind="pull" thin />
          </>
        )
      }}
    </Stage>
  )
}
