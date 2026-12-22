import { useRef, type PointerEvent, type ReactNode } from 'react'
import { clamp, fi } from '../format'
import { at, lasts, type Motion } from '../physics/line'
import { curve, Plot, Stage, type Axis, type Box } from '../player/Svg'

const PAD = 34

/** A straight road from the side: the vehicle, where it was at every whole second, and the metres. */
export function RoadStrip({ m, t, max, step = 10, who = (turn) => <CarSide turn={turn} />, snow, hidden, every = 1, label }: {
  m: Motion
  t: number
  /** length of the road in the picture, m */
  max: number
  /** metres between the numbers */
  step?: number
  /** what drives there; `turn`: pixels driven, for the wheels */
  who?: (turn: number) => ReactNode
  snow?: boolean
  /** without the numbers */
  hidden?: boolean
  /** seconds between the dots */
  every?: number
  label: string
}) {
  const { s } = at(m, t)
  return (
    <Stage height={122} label={label} className={`sim-road${snow ? ' snow' : ''}`}>
      {(w) => {
        const X = (x: number) => PAD + (x / max) * (w - 2 * PAD)
        const marks = Array.from({ length: Math.floor(max / step + 1e-9) + 1 }, (_, i) => i * step)
        // on a narrow road only every other mark has room for its number
        const crowded = X(step) - X(0) < 16 + 7 * fi(marks[marks.length - 1]).length
        const named = marks.filter((_, i) => !crowded || i % 2 === 0)
        const dots = Array.from({ length: Math.floor(t / every + 1e-6) + 1 }, (_, i) => at(m, i * every).s)
        return (
          <>
            <rect className="asphalt" x={-4} y={66} width={w + 8} height={24} />
            {!snow && <path className="stripe" d={`M0 78H${w}`} />}
            {marks.map((x) => (
              <g key={x}>
                <path className="post" d={`M${X(x)} 90v7`} />
                {named.includes(x) && (
                  <text className="sim-small" x={X(x)} y={112} textAnchor="middle">
                    {hidden ? '?' : fi(x)}
                    {!hidden && x === named[named.length - 1] ? ' m' : ''}
                  </text>
                )}
              </g>
            ))}
            {dots.map((x, i) => (
              <circle key={i} className="was" cx={X(x)} cy={78} r={3.6} />
            ))}
            <g transform={`translate(${X(s).toFixed(2)} 68)`}>{who(X(s))}</g>
            <path className="here" d={`M${X(s)} 70v24`} />
          </>
        )
      }}
    </Stage>
  )
}

const Wheel = ({ x, r, turn }: { x: number; r: number; turn: number }) => (
  <g transform={`translate(${x} ${-r + 1}) rotate(${((turn / r) * 180) / Math.PI % 360})`}>
    <circle className="tyre" r={r} />
    <circle className="rim" r={r * 0.5} />
    <path className="spoke" d={`M0 ${-r * 0.5}V${r * 0.5}`} />
  </g>
)
/** The middle of the car is at x = 0, the road at y = 0. `turn`: pixels driven, for the wheels. */
export const CarSide = ({ turn = 0 }: { turn?: number }) => (
  <g className="sim-vehicle" aria-hidden>
    <path className="body" d="M-27-6v-6q0-4 5-5l7-1 6-7q2-2 5-2h9q4 0 7 3l5 6 7 1q4 1 4 5v6z" />
    <path className="glass" d="M-11.5-18l5-5.5q1-1 3-1H0v6.5zM3-18v-6.5h2.5q3 0 5 2.5l3 4z" />
    <path className="lamp" d="M24-12h3.5v3H25z" />
    <Wheel x={-15} r={6} turn={turn} />
    <Wheel x={16} r={6} turn={turn} />
  </g>
)
export const BusSide = ({ turn = 0 }: { turn?: number }) => (
  <g className="sim-vehicle bus" aria-hidden>
    <path className="body" d="M-33-5v-28q0-4 4-4h56q6 0 6 6v26z" />
    <path className="glass" d="M-29-32h11v11h-11zM-15-32H-4v11h-11zM-1-32h11v11H-1zM13-32h11v11H13zM27-32h4.5v14H27z" />
    <Wheel x={-20} r={6} turn={turn} />
    <Wheel x={19} r={6} turn={turn} />
  </g>
)

/**
 * A quantity of the motion against time. It is drawn as far as the run has come; with `onSeek` the time can be
 * dragged in the graph itself.
 */
export function TimePlot({ m, of, t, x, ticks, y, whole, height = 210, area, onSeek, label, children }: {
  m: Motion
  of: 's' | 'v' | 'a'
  t: number
  /** length of the time axis, s */
  x?: number
  /** where it has numbers and lines */
  ticks?: number[]
  y: Axis
  /** drawn to the end from the start on */
  whole?: boolean
  height?: number
  /** fill what is under it, up to the present moment */
  area?: boolean
  onSeek?: (t: number) => void
  label: string
  children?: (X: (v: number) => number, Y: (v: number) => number, box: Box) => ReactNode
}) {
  const T = lasts(m)
  const f = (u: number) => at(m, u)[of]
  const svg = useRef<SVGGElement>(null)
  const seek = (e: PointerEvent, X: (v: number) => number) => {
    const c = svg.current!.ownerSVGElement!.getScreenCTM()!
    const px = (e.clientX - c.e) / c.a
    onSeek?.(clamp((px - X(0)) / (X(1) - X(0)), 0, T))
  }
  return (
    <Stage height={height} label={label}>
      {(w, h) => (
        <Plot w={w} h={h} x={{ max: x ?? T, sym: 't', unit: 's', ticks }} y={y}>
          {(X, Y, box) => {
            const to = whole ? T : t
            return (
              <g ref={svg} className={`of-${of}`}>
                {area && t > 0 && <path className="area" d={`${curve(f, 0, t, X, Y)}V${Y(0)}H${X(0)}Z`} />}
                {children?.(X, Y, box)}
                {to > 0 && <path className="line of" d={curve(f, 0, to, X, Y, 120)} />}
                <path className="line now" d={`M${X(t)} ${box.top - 4}V${box.bottom}`} />
                <circle className="dot of" cx={X(t)} cy={Y(f(t))} r={5} />
                {onSeek && (
                  <rect
                    className="sim-seek"
                    x={box.left - 8}
                    y={box.top - 8}
                    width={box.right - box.left + 16}
                    height={box.bottom - box.top + 16}
                    onPointerDown={(e) => {
                      if (e.button) return
                      e.currentTarget.setPointerCapture(e.pointerId)
                      seek(e, X)
                    }}
                    onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && seek(e, X)}
                  />
                )}
              </g>
            )
          }}
        </Plot>
      )}
    </Stage>
  )
}
