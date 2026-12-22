import { useMemo, type ReactNode } from 'react'
import { fi } from '../format'
import { along, drawn, fastest, grip, holds, need, trackFor, type Bend, type Place, type Track } from '../physics/bend'
import { curve, Plot, Stage, Sym } from '../player/Svg'

/** The bend on the screen. The road is not to scale: small bends are drawn larger, or the car would not fit in. */
export type Map = {
  w: number
  h: number
  /** the centre of the bend */
  o: { x: number; y: number }
  /** radius in pixels */
  R: number
  /** half the width of the road */
  half: number
  track: Track
  /** metres from the centre -> pixels */
  at: (p: { x: number; y: number }) => { x: number; y: number }
}

/**
 * `full`: the bend stays as it is, so it may fill the picture. Otherwise there is room for the largest radius.
 * `left`: room for arrows that point out of the bend.
 */
export function mapFor(w: number, h: number, r: number, full?: boolean, left = 14): Map {
  const half = w < 420 ? 17 : 21
  const most = Math.min(w * 0.62, w - left - half - 60, h - 100 - half - 18)
  const share = full ? 1 : drawn(r)
  const R = most * share
  const o = { x: most + half + left, y: h - 100 }
  const k = R / r
  return { w, h, o, R, half, track: trackFor(r, share), at: (p) => ({ x: o.x + p.x * k, y: o.y - p.y * k }) }
}

/** The road seen from above, with what `children` put on it. */
export function RoadView({ r, label, height = (w) => (w < 380 ? 330 : Math.min(430, w * 0.95)), full, bare, left, note, children }: {
  r: number
  label: string
  height?: number | ((w: number) => number)
  full?: boolean
  /** without the radius and its number */
  bare?: boolean
  left?: number
  note?: string
  children: (map: Map) => ReactNode
}) {
  return (
    <Stage height={height} label={label} note={note} className="sim-map">
      {(w, h) => {
        const m = mapFor(w, h, r, full, left)
        const { o, R, half } = m
        const road = (d: number) => `M${o.x - R - d} ${h + 30}V${o.y}A${R + d} ${R + d} 0 0 1 ${o.x} ${o.y - R - d}H${w + 30}`
        const c = Math.SQRT1_2 * (R - half)
        return (
          <>
            <path className="road" d={road(0)} strokeWidth={half * 2} />
            <path className="edge" d={road(half - 2.5)} />
            <path className="edge" d={road(-half + 2.5)} />
            <path className="mid" d={road(0)} />
            <circle className="centre" cx={o.x} cy={o.y} r={3.5} />
            <text className="sim-small" x={o.x} y={o.y + 20} textAnchor="middle">
              keskipiste
            </text>
            {!bare && (
              <>
                <path className="radius" d={`M${o.x} ${o.y}L${o.x - c} ${o.y - c}`} />
                <Sym x={o.x - c * 0.5 + 8} y={o.y - c * 0.5 - 2} s="r" size={16}>
                  = {fi(r)} m
                </Sym>
              </>
            )}
            {children(m)}
          </>
        )
      }}
    </Stage>
  )
}

/** The car from above. */
export function Car({ map, p, ghost }: { map: Map; p: Place; ghost?: boolean }) {
  const { x, y } = map.at(p)
  return (
    <g className={`sim-car${ghost ? ' ghost' : ''}`} transform={`translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${(-p.way).toFixed(2)}) scale(${map.half / 17.5})`} aria-hidden>
      <path className="shade" d="M-17-6q0-3 3-3h27q5 1 5.5 6v6q-.5 5-5.5 6h-27q-3 0-3-3z" transform="translate(1.5 2)" />
      <path className="body" d="M-18-6.5q0-2.5 3-2.5h27q5 1 6 6v6q-1 5-6 6h-27q-3 0-3-2.5z" />
      <path className="glass" d="M4-7.2q4.5.8 5.2 3.2v8q-.7 2.4-5.2 3.2q1.2-7.2 0-14.4zM-14.5-6l3.5-.8q-1 6.8 0 13.6l-3.5-.8q-.8-6 0-12zM-9-7.8H2l-.8 1.5h-9.4zM-9 7.8H2l-.8-1.5h-9.4z" />
      <path className="lamp" d="M15.5-6.3l2 2.3M15.5 6.3l2-2.3" />
    </g>
  )
}

/** Where the car was at equal times: the dots show that its speed does not change. */
export function Trail({ map, v, t, every = 0.5, until = Infinity, from }: { map: Map; v: number; t: number; every?: number; until?: number; from?: (s: number) => Place }) {
  const dots = []
  for (let i = 1; i * every < Math.min(t, until) && i < 60; i++) {
    const { x, y } = map.at((from ?? ((s) => along(map.track, s)))(v * i * every))
    dots.push(<circle key={i} cx={x} cy={y} r={2.6} />)
  }
  return <g className="sim-trail">{dots}</g>
}

/** What the speed needs and what the road can give, on one scale. */
export function ForceBars({ b, hidden }: { b: Bend; hidden?: boolean }) {
  const [n, g] = [need(b), grip(b)]
  const top = Math.max(n, g, 1) * 1.02
  const ok = holds(b)
  const row = (label: string, x: number, tone: string) => (
    <div className={`sim-bar-row ${tone}`}>
      <span>{label}</span>
      <span className="sim-bar-track" aria-hidden>
        {!hidden && <i style={{ width: `${(x / top) * 100}%` }} />}
      </span>
      <b>{hidden ? '?' : `${fi(x)} N`}</b>
    </div>
  )
  return (
    <div className="sim-forcebars">
      {row('Tarvittava voima', n, ok ? 'need' : 'need over')}
      {row('Täysi lepokitka', g, 'grip')}
    </div>
  )
}

export type Drive = { /** km/h */ v: number; r: number; mu: number; m: number; ok: boolean }

/** Force against speed: what is needed rises steeply, what the road can give stays level. */
export function BendPlot({ b, runs, limit = true, line = true, square, top, vmax = 140, height = 250, mark }: {
  b: Bend
  /** measured points */
  runs: Drive[]
  /** draw the full static friction */
  limit?: boolean
  /** draw the curve through the points */
  line?: boolean
  /** v² along the axis, in (m/s)² */
  square?: boolean
  top?: number
  vmax?: number
  height?: number
  /** the speed being tried now, km/h */
  mark?: number
}) {
  const max = top ?? niceTop(grip(b) / 1000)
  const same = useMemo(() => runs.filter((x) => x.r === b.r && x.m === b.m && x.mu === b.mu), [runs, b.r, b.m, b.mu])
  return (
    <Stage height={height} label={`Kuvaaja: tarvittava voima ${square ? 'nopeuden neliön' : 'vauhdin'} funktiona${same.length ? `. Mitatut pisteet: ${same.map((x) => `${fi(x.v)} km/h, ${fi(need({ ...b, v: x.v / 3.6 }) / 1000, 1)} kN`).join('; ')}` : ''}`}>
      {(w, h) => (
        <Plot
          w={w}
          h={h}
          x={square ? { max: Math.ceil((vmax / 3.6) ** 2 / 100) * 100, sym: 'v²', unit: 'm²/s²' } : { max: vmax, sym: 'v', unit: 'km/h' }}
          y={{ max, sym: 'F', unit: 'kN' }}
        >
          {(X, Y, box) => {
            const px = (v: number) => X(square ? (v / 3.6) ** 2 : v)
            const g = grip(b) / 1000
            // its name keeps clear of the curve: over the level line before the two meet, or else under it after that
            const early = px(fastest(b) * 3.6) - box.left < 112
            return (
              <>
                {line && <path className="line need" d={curve((x) => ((b.m / b.r) * (square ? x : (x / 3.6) ** 2)) / 1000, 0, square ? (vmax / 3.6) ** 2 : vmax, X, Y)} />}
                {limit && <path className="line grip" d={`M${box.left} ${Y(g)}H${box.right}`} />}
                {mark !== undefined && <path className="line mark" d={`M${px(mark)} ${box.top}V${box.bottom}`} />}
                {limit && (
                  <text className="sim-small grip" x={early ? box.right - 2 : box.left + 6} y={Y(g) + (early ? 16 : -6)} textAnchor={early ? 'end' : 'start'}>
                    täysi lepokitka
                  </text>
                )}
                {same.map((x) => {
                  const [cx, cy] = [px(x.v), Y(Math.min(need({ ...b, v: x.v / 3.6 }) / 1000, max))]
                  return x.ok ? <circle key={x.v} className="dot" cx={cx} cy={cy} r={5} /> : <path key={x.v} className="cross" d={`M${cx - 4.5} ${cy - 4.5}l9 9m0-9l-9 9`} />
                })}
              </>
            )
          }}
        </Plot>
      )}
    </Stage>
  )
}

/** A round end for the force axis, with the level line at a good height. */
export const niceTop = (g: number) => [2, 4, 6, 8, 10, 12, 16, 20, 24, 30, 40].find((x) => x >= Math.max(1.6 * g, 2)) ?? 40
