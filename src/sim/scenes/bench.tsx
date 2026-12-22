import { useRef, type PointerEvent, type ReactNode } from 'react'
import Icon from '../../components/Icon'
import { clamp, fi } from '../format'
import { solve, type Solution, type Wire } from '../physics/circuit'
import { Plot, Stage, type Axis } from '../player/Svg'
import { Board, Dial, type Placed } from './Board'

/** A source, one component, an ammeter in the loop and a voltmeter beside the component. */
const WIRES: Wire[] = [
  ['P.a', 'X.a'],
  ['X.b', 'A.a'],
  ['A.b', 'P.b'],
  ['V.a', 'X.a'],
  ['V.b', 'X.b'],
]
export function Bench({ U, R, lamp, warm, name, value, maxU, maxI, show, height = 300 }: {
  U: number
  R: number
  /** drawn as a lamp, which shines as it should at so many watts */
  lamp?: number
  /** a resistor that glows brightest at so many watts */
  warm?: number
  name: string
  /** "15 Ω"; left out: not known */
  value?: string
  maxU: number
  maxI: number
  /** the meters say their numbers, too */
  show?: boolean
  height?: number
}) {
  const parts: Placed[] = [
    { id: 'P', kind: 'battery', U, x: 0.5, y: 0.77, name: 'jännitelähde', value: `${fi(U, 1)} V` },
    { id: 'X', kind: lamp ? 'lamp' : 'resistor', R, x: 0.5, y: 0.15, name, value, full: lamp ?? warm },
    { id: 'A', kind: 'ammeter', x: 0.86, y: 0.46, turn: 1, name: 'virtamittari', brief: true },
    { id: 'V', kind: 'voltmeter', x: 0.5, y: 0.45, name: 'jännitemittari' },
  ]
  const c: Solution = solve(parts, WIRES)
  return (
    <div className="sim-two board">
      <Board parts={parts} wires={WIRES} solution={c} height={height} label={`Piirissä on säädettävä jännitelähde, ${name}, virtamittari ja jännitemittari. Lähteen jännite on ${fi(U, 1)} volttia.`} />
      <div className="sim-dials">
        <Dial value={c.I('A')} max={maxI} unit="A" name="Virtamittari" show={show} />
        <Dial value={c.U('V')} max={maxU} unit="V" name="Jännitemittari" show={show} />
      </div>
    </div>
  )
}

export type Point = { U: number; I: number }
/** Enough of them, and not all in one corner? */
export const spread = (list: Point[], n: number, span: number) => list.length >= n && list[list.length - 1].U - list[0].U >= span

/** Writes down what is shown now. A new measurement at the same `by` takes the place of the old one. */
export function Record<T extends { [k in K]: number }, K extends keyof T>({ list, now, by, set, disabled, signed }: { list: T[]; now: T; by: K; set: (list: T[]) => void; disabled?: boolean; /** nothing and less than nothing count, too */ signed?: boolean }) {
  const add = () => set([...list.filter((x) => Math.abs(x[by] - now[by]) > 0.01), now].sort((a, b) => a[by] - b[by]).slice(-12))
  return (
    <div className="sim-row spread">
      <button type="button" className="btn small" disabled={disabled || (!signed && now[by] <= 0)} onClick={add}>
        <Icon name="plus" /> Tallenna mittaus
      </button>
      <span className="muted small">
        {list.length ? `${list.length} ${list.length === 1 ? 'mittaus' : 'mittausta'}` : 'Ei vielä mittauksia'}
      </span>
      {list.length > 0 && !disabled && (
        <button type="button" className="btn ghost small" onClick={() => set([])}>
          Tyhjennä
        </button>
      )}
    </div>
  )
}

/** Measurements in axes, with a line through the origin that can be turned, or any other curve. */
export function MeasurePlot({ x, y, points = [], other = [], line, onLine, cursor, height = 270, label, children }: {
  x: Axis
  y: Axis
  points?: [number, number][]
  /** of a second component, drawn as squares */
  other?: [number, number][]
  /** slope of a line through the origin */
  line?: number
  onLine?: (k: number, live: boolean) => void
  /** a point to read, with lines to the axes */
  cursor?: [number, number]
  height?: number
  label: string
  children?: (X: (v: number) => number, Y: (v: number) => number, w: number) => ReactNode
}) {
  const g = useRef<SVGGElement>(null)
  const last = useRef(line ?? 0)
  return (
    <Stage height={height} label={label}>
      {(w, h) => (
        <Plot w={w} h={h} x={x} y={y}>
          {(X, Y) => {
            // the handle stands where the line leaves the picture
            const end = line === undefined ? 0 : Math.min(x.max, line > 0 ? y.max / line : x.max)
            const turn = (e: PointerEvent) => {
              const c = g.current!.ownerSVGElement!.getScreenCTM()!
              const [px, py] = [(e.clientX - c.e) / c.a, (e.clientY - c.f) / c.d]
              const u = Math.max(0.02 * x.max, ((px - X(0)) / (X(x.max) - X(0))) * x.max)
              const v = clamp(((py - Y(0)) / (Y(y.max) - Y(0))) * y.max, 0, y.max * 1.2)
              last.current = v / u
              onLine?.(last.current, true)
            }
            return (
              <g ref={g}>
                {children?.(X, Y, w)}
                {line !== undefined && <path className="line fit" d={`M${X(0)} ${Y(0)}L${X(end)} ${Y(line * end)}`} />}
                {cursor && <path className="line part" d={`M${X(0)} ${Y(cursor[1])}H${X(cursor[0])}V${Y(0)}`} />}
                {points.map(([a, b]) => (
                  <circle key={a} className="dot" cx={X(a)} cy={Y(b)} r={5.5} />
                ))}
                {other.map(([a, b]) => (
                  <rect key={a} className="dot other" x={X(a) - 5.5} y={Y(b) - 5.5} width={11} height={11} />
                ))}
                {cursor && <circle className="dot read" cx={X(cursor[0])} cy={Y(cursor[1])} r={6.5} />}
                {line !== undefined && onLine && (
                  <>
                    <circle className="sim-knob" cx={X(end * 0.86)} cy={Y(line * end * 0.86)} r={9} />
                    <circle
                      className="sim-reach"
                      cx={X(end * 0.86)}
                      cy={Y(line * end * 0.86)}
                      r={26}
                      onPointerDown={(e) => {
                        if (e.button) return
                        e.currentTarget.setPointerCapture(e.pointerId)
                        last.current = line
                      }}
                      onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && turn(e)}
                      onLostPointerCapture={() => onLine(last.current, false)}
                    />
                  </>
                )}
              </g>
            )
          }}
        </Plot>
      )}
    </Stage>
  )
}
