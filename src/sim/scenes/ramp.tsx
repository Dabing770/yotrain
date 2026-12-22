import { fi } from '../format'
import { momentAt, type Moment, type Track } from '../physics/track'
import { Stage } from '../player/Svg'
import { TrackView } from './energy'

/** Several tracks between the same two places, with a ball on each. */
export function Race({ list, t, tall, label }: { list: { name: string; track: Track; ride: Moment[]; /** where its name stands, m from the start, and px from there */ at: number; off?: [number, number] }[]; t: number; /** m */ tall: number; label: string }) {
  return (
    <Stage height={(w) => (w < 420 ? 250 : 290)} label={label} className="sim-race">
      {(w, h) => {
        const { from, to } = list[0].track
        const [x0, x1] = [50, w - 26]
        const [low, high] = [h - 34, 44]
        const X = (x: number) => x0 + ((x - from) / (to - from)) * (x1 - x0)
        const Y = (y: number) => low - (y / tall) * (low - high)
        const n = 100
        const top = list[0].track.h(from)
        return (
          <>
            <path className="floor" d={`M0 ${low + 8}H${w}V${h}H0z`} />
            <path className="level" d={`M${x0 - 8} ${Y(top)}H${x1}M${x0 - 8} ${Y(0)}H${x1}`} />
            <text className="sim-small" x={x0 - 12} y={Y(top) + 4.5} textAnchor="end">
              {fi(top, 1)} m
            </text>
            <text className="sim-small" x={x0 - 12} y={Y(0) + 4.5} textAnchor="end">
              0 m
            </text>
            <path className="finish" d={`M${x1} ${Y(top) - 14}V${low + 8}`} />
            {list.map(({ name, track, at, off = [0, -13] }) => (
              <g key={name} className={`way ${name}`}>
                <path
                  className="rail"
                  d={Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n)
                    .map((x, i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(track.h(x)).toFixed(1)}`)
                    .join('')}
                />
                <text className="who" x={X(at) + off[0]} y={Y(track.h(at)) + off[1]} textAnchor="middle">
                  {name}
                </text>
              </g>
            ))}
            {list.map(({ name, track, ride }) => {
              const m = momentAt(ride, t)
              return <circle key={name} className={`ball ${name}`} cx={X(m.x)} cy={Y(track.h(m.x)) - 7} r={7.5} />
            })}
          </>
        )
      }}
    </Stage>
  )
}

/** A spring at the wall that pushes a cart up a hill with a bell on it. `rest`: where the spring is as long as at rest, m. */
export function SpringTrack({ track, list, t, rest, bell, rang, top, label }: { track: Track; list: Moment[]; t: number; rest: number; /** m from the start */ bell: number; rang: boolean; /** as high as it has got */ top: number; label: string }) {
  return (
    <TrackView track={track} list={list} t={t} tall={2.3} heights={[0, 0.5, 1, 1.5, 2]} height={280} label={label}>
      {(X, Y) => {
        const x = Math.min(rest, momentAt(list, t).x)
        const [a, b] = [X(track.from) + 7, X(x) - 18]
        const y = Y(0) - 11
        const n = 9
        const [bx, by] = [X(bell), Y(track.h(bell))]
        return (
          <g className="sim-launch">
            <rect className="wall" x={a - 9} y={y - 26} width={9} height={37} />
            <path className="coil" d={`M${a} ${y}${Array.from({ length: n }, (_, i) => `L${(a + ((i + 0.5) / n) * (b - a)).toFixed(1)} ${y + (i % 2 ? 8 : -8)}`).join('')}L${b} ${y}`} />
            <path className="plate" d={`M${b} ${y - 11}v22`} />
            <path className="post" d={`M${bx} ${by}v-52`} />
            <path className={`bell${rang ? ' on' : ''}`} d={`M${bx - 11} ${by - 40}v-5q0-15 11-15t11 15v5zM${bx - 3} ${by - 38}h6v4h-6z`} />
            {top > 0.02 && (
              <>
                <path className="top" d={`M${X(track.from) + 4} ${Y(top)}H${X(track.to)}`} />
                <text className="sim-small strong" x={X(track.from) + 12} y={Y(top) - 7}>
                  {fi(top, 2)} m
                </text>
              </>
            )}
          </g>
        )
      }}
    </TrackView>
  )
}
