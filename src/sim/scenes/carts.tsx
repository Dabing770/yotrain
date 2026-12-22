import type { ReactNode } from 'react'
import { fi } from '../format'
import { at, type Motion } from '../physics/line'
import { away, force, gap, type Push } from '../physics/push'
import { Arrow, curve, Plot, Stage } from '../player/Svg'

const WIDE = 72
const GROUND = 142

/** A cart with its weights on it: one block for every kilogram over the first. `x`: the side it pushes with. */
function Cart({ x, side, m, name, reading, children }: { x: number; side: -1 | 1; m: number; name: string; reading: string; children?: ReactNode }) {
  const left = side < 0 ? x - WIDE : x
  const blocks = Array.from({ length: Math.ceil(m - 1 - 1e-9) }, (_, i) => Math.min(1, m - 1 - i))
  let top = GROUND - 38
  return (
    <g className="sim-cart">
      {blocks.map((share, i) => {
        const h = 13 * share
        top -= h
        return <rect key={i} className="weight" x={left + 14} y={top} width={WIDE - 28} height={h - 1} rx={2} />
      })}
      <rect className="body" x={left} y={GROUND - 38} width={WIDE} height={28} rx={5} />
      <circle className="tyre" cx={left + 16} cy={GROUND - 7} r={7} />
      <circle className="tyre" cx={left + WIDE - 16} cy={GROUND - 7} r={7} />
      <text className="who" x={left + 9} y={GROUND - 18}>
        {name}
      </text>
      <rect className="screen" x={left + 25} y={GROUND - 34} width={WIDE - 31} height={20} rx={3} />
      <text className="reading" x={left + WIDE - 10} y={GROUND - 19.5} textAnchor="end">
        {reading}
      </text>
      <text className="sim-small" x={left + WIDE / 2} y={GROUND + 24} textAnchor="middle">
        {fi(m, 1)} kg
      </text>
      {children}
    </g>
  )
}

export type Spots = { /** middle of the side that is pushed */ a: [number, number]; b: [number, number]; w: number }

/**
 * Two carts on a smooth track. Cart A has a spring that pushes cart B. `far`: metres that must fit on each side.
 */
export function Carts({ p, t, far, forces = true, height = 178, label, children }: {
  p: Push
  t: number
  far: number
  /** draw the two forces while they act */
  forces?: boolean
  height?: number
  label: string
  children?: (at: Spots) => ReactNode
}) {
  return (
    <Stage height={height} label={label} className="sim-track">
      {(w) => {
        const px = (w / 2 - WIDE - 12) / far
        const [sa, sb] = [at(away(p, p.a, t), t).s, at(away(p, p.b, t), t).s]
        // a little room for the spring between them
        const [xa, xb] = [w / 2 - 7 - sa * px, w / 2 + 7 + sb * px]
        const rod = 14 + Math.min(gap(p, t), gap(p, p.T)) * px
        const F = force(p, t)
        const y = GROUND - 24
        const n = 7
        return (
          <>
            <path className="rail" d={`M0 ${GROUND}H${w}`} />
            <path className="spring" d={`M${xa} ${y}${Array.from({ length: n }, (_, i) => `L${(xa + ((i + 0.5) / n) * (rod - 4)).toFixed(1)} ${y + (i % 2 ? 7 : -7)}`).join('')}L${xa + rod - 4} ${y}`} />
            <path className="plunger" d={`M${xa + rod - 3} ${y - 9}v18`} />
            <Cart x={xa} side={-1} m={p.a} name="A" reading={`${fi(F, 1)} N`} />
            <Cart x={xb} side={1} m={p.b} name="B" reading={`${fi(F, 1)} N`} />
            {forces && F > 0 && (
              <>
                <Arrow x={xa - WIDE / 2} y={GROUND - 100} dx={-52} dy={0} kind="pull" label="F_A" />
                <Arrow x={xb + WIDE / 2} y={GROUND - 100} dx={52} dy={0} kind="pull" label="F_B" />
              </>
            )}
            {children?.({ a: [xa - WIDE / 2, y], b: [xb + WIDE / 2, y], w })}
          </>
        )
      }}
    </Stage>
  )
}

/** An adult and a child on skates; they push each other with their hands. */
export function Skaters({ p, t, far, forces, label }: { p: Push; t: number; far: number; forces?: boolean; label: string }) {
  const ice = 168
  return (
    <Stage height={208} label={label} className="sim-ice">
      {(w) => {
        const px = (w / 2 - 78) / far
        const [sa, sb] = [at(away(p, p.a, t), t).s, at(away(p, p.b, t), t).s]
        const [xa, xb] = [w / 2 - 34 - sa * px, w / 2 + 34 + sb * px]
        const touch = t < p.T
        // the hands meet where they pushed first; after that they hang in the air
        const [ha, hb] = touch ? [w / 2, w / 2] : [xa + 34 + at(away(p, p.a, p.T), p.T).s * px, xb - 34 - at(away(p, p.b, p.T), p.T).s * px]
        return (
          <>
            <rect className="ice" x={-4} y={ice} width={w + 8} height={60} />
            <Person x={xa} y={ice} size={1} hand={ha} at={ice - 84} />
            <Person x={xb} y={ice} size={0.72} hand={hb} at={ice - 78} child />
            <text className="sim-small strong" x={xa} y={ice + 22} textAnchor="middle">
              {fi(p.a)} kg
            </text>
            <text className="sim-small strong" x={xb} y={ice + 22} textAnchor="middle">
              {fi(p.b)} kg
            </text>
            {forces && touch && t > 0 && (
              <>
                <Arrow x={xa - 18} y={ice - 84} dx={-46} dy={0} kind="pull" />
                <Arrow x={xb + 14} y={ice - 78} dx={46} dy={0} kind="pull" />
              </>
            )}
          </>
        )
      }}
    </Stage>
  )
}

const Person = ({ x, y, size, hand, at: arm, child }: { x: number; y: number; size: number; hand: number; at: number; child?: boolean }) => {
  const k = (v: number) => v * size
  const to = Math.sign(hand - x)
  return (
    <g className={`sim-person${child ? ' child' : ''}`} aria-hidden>
      <path className="skate" d={`M${x - k(17)} ${y - 1}h${k(15)}M${x + k(4)} ${y - 1}h${k(15)}`} />
      <path className="leg" style={{ strokeWidth: k(11) }} d={`M${x - k(4)} ${y - k(52)}L${x - k(10)} ${y - k(7)}M${x + k(4)} ${y - k(52)}L${x + k(11)} ${y - k(7)}`} />
      <path className="coat" style={{ strokeWidth: k(26) }} d={`M${x} ${y - k(94)}V${y - k(60)}`} />
      <path className="arm" style={{ strokeWidth: k(9) }} d={`M${x + to * k(4)} ${y - k(96)}L${hand - to * 3} ${arm}`} />
      <circle className="face" cx={x} cy={y - k(124)} r={k(13)} />
      <path className="hat" d={`M${x - k(14)} ${y - k(125)}a${k(14)} ${k(14)} 0 0 1 ${k(28)} 0z`} />
    </g>
  )
}

/** Speeds of several bodies against time, with their names at the lines. */
export function SpeedPlot({ list, t, x, y, height = 220, label, children }: {
  list: { m: Motion; name: string }[]
  t: number
  x: { max: number; ticks?: number[]; digits?: number }
  y: { max: number; ticks?: number[]; digits?: number }
  height?: number
  label: string
  children?: (X: (v: number) => number, Y: (v: number) => number, box: { top: number; bottom: number }) => ReactNode
}) {
  return (
    <Stage height={height} label={label}>
      {(w, h) => (
        <Plot w={w} h={h} x={{ sym: 't', unit: 's', ...x }} y={{ sym: 'v', unit: 'm/s', ...y }} pad={{ right: 30 }}>
          {(X, Y, box) => (
            <g className="of-v">
              {children?.(X, Y, box)}
              <path className="line now" d={`M${X(t)} ${box.top - 4}V${box.bottom}`} />
              {list.map(({ m, name }) => (
                <g key={name}>
                  {t > 0 && <path className="line of" d={curve((u) => at(m, u).v, 0, t, X, Y, 120)} />}
                  <circle className="dot of" cx={X(t)} cy={Y(at(m, t).v)} r={5} />
                  {t > 0 && (
                    <text className="sim-small strong" x={X(t) - 8} y={Y(at(m, t).v) - 9} textAnchor="end">
                      {name}
                    </text>
                  )}
                </g>
              ))}
            </g>
          )}
        </Plot>
      )}
    </Stage>
  )
}
