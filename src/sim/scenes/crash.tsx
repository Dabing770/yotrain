import { fi } from '../format'
import { after, along, peak, triangle, type Crash } from '../physics/crash'
import { angleAt, period } from '../physics/swing'
import { Arrow, Plot, Stage, Sym } from '../player/Svg'
import { CarSide } from './motion'

/** Someone on a bicycle; the wheels stand on y = 0. */
const BikeSide = ({ turn }: { turn: number }) => (
  <g className="bike" transform="scale(0.56)" aria-hidden>
    {[-30, 30].map((x) => (
      <g key={x} transform={`translate(${x} -19) rotate(${((turn / 10) * 180) / Math.PI})`}>
        <circle className="tyre" r={18} />
        <path className="spoke" d="M-17 0h34M0-17v34" />
      </g>
    ))}
    <path className="tube" d="M-30-19L-8-22 12-48-16-48zM12-48L30-19M-16-48L-8-22M12-48l-2-8h8M-16-48l-3-7m-6 0h13" />
    <path className="rider" d="M-18-58L2-84 18-58M-18-58L0-42-8-22M2-84l3-6" />
    <circle className="face" cx={9} cy={-96} r={8} />
  </g>
)

export type Goer = { who: 'car' | 'bike'; /** m from where the braking began */ x: number; /** kg·m/s now */ p: number; stopped?: boolean }
/** A car and a cyclist on two roads, each with the arrow of its momentum; both arrows begin at the same place. */
export function Lanes({ list, far, step, long, label }: { list: Goer[]; /** m */ far: number; step: number; /** px for one kg·m/s */ long: number; label: string }) {
  return (
    <Stage height={300} label={label} className="sim-road sim-lanes">
      {(w) => {
        const X = (x: number) => 40 + (x / far) * (w - 66)
        return list.map(({ who, x, p, stopped }, i) => {
          const y = 66 + i * 146
          return (
            <g key={who}>
              <rect className="asphalt" x={-4} y={y} width={w + 8} height={20} />
              <path className="stripe" d={`M0 ${y + 10}H${w}`} />
              {Array.from({ length: Math.floor(far / step + 1e-9) + 1 }, (_, k) => k * step).map((v) => (
                <g key={v}>
                  <path className="post" d={`M${X(v)} ${y + 20}v6`} />
                  <text className="sim-small" x={X(v)} y={y + 40} textAnchor="middle">
                    {fi(v)}
                    {v + step > far ? ' m' : ''}
                  </text>
                </g>
              ))}
              <g transform={`translate(${X(x).toFixed(2)} ${y + 1})`}>{who === 'car' ? <CarSide turn={X(x)} /> : <BikeSide turn={X(x)} />}</g>
              {stopped && (
                <text className="sim-small strong" x={X(x) + 32} y={y - 12}>
                  pysähtyi
                </text>
              )}
              <path className="tail" d={`M40 ${y + 56}v14`} />
              <Arrow x={40} y={y + 63} dx={p * long} dy={0} kind="p" label="p" />
            </g>
          )
        })
      }}
    </Stage>
  )
}

/** The head of a test dummy that the dashboard or an airbag stops. `x`: m since it touched, `room`: m it needs to stop. */
export function AirbagView({ x, room, F, label }: { x: number; room: number; /** N now */ F: number; label: string }) {
  return (
    <Stage height={190} label={label} className="sim-airbag">
      {(w, h) => {
        const px = Math.min(330, (w - 150) / 0.75)
        const wall = w - 66
        const y = 84
        // where the front of the head touches
        const touch = wall - room * px - 4
        const front = touch + x * px
        const bag = wall - Math.max(front, touch)
        const seen = room > 0.09
        return (
          <>
            <rect className="floor" x={0} y={h - 22} width={w} height={22} />
            <path className="panel" d={`M${wall} 40q4-14 20-14H${w + 4}V${h - 22}H${wall + 26}V126H${wall + 6}q-6 0-6-8z`} />
            {seen && <path className="bag" d={`M${wall + 1} ${y - 44}C${wall - bag * 0.7} ${y - 58} ${wall - bag - 1} ${y - 36} ${wall - bag} ${y}S${wall - bag * 0.7} ${y + 58} ${wall + 1} ${y + 44}z`} />}
            <g transform={`translate(${front - 27} ${y})`}>
              <path className="neck" d="M-10 20l-7 34M6 22l-4 32" />
              <path className="body" d="M-46 100q0-46 32-48t36 48z" />
              <circle className="head" r={27} />
              <path className="spot" d="M0 0V-11A11 11 0 0 1 11 0zM0 0V11A11 11 0 0 1-11 0z" />
              <circle className="rim" r={11} />
            </g>
            {F > 0 && <Arrow x={front - 27} y={38} dx={-F / 110} dy={0} kind="N" label="F" at="other" />}
          </>
        )
      }}
    </Stage>
  )
}

/**
 * The force of a hit against time; its area is the impulse. `from`: when the bodies touch, in the seconds of the axis.
 */
export function HitPlot({ I, T, from = 0, t, xMax, y, mean, height = 230, label }: {
  /** N·s, negative to the left */
  I: number
  T: number
  from?: number
  /** now */
  t?: number
  /** ms */
  xMax: number
  /** kN */
  y: { min?: number; max: number; ticks: number[] }
  /** a rectangle as large as the area, as high as the mean force */
  mean?: boolean
  height?: number
  label: string
}) {
  const F = (x: number) => triangle(I, T, x / 1000 - from) / 1000
  return (
    <Stage height={height} label={label}>
      {(w, h) => (
        <Plot w={w} h={h} x={{ max: xMax, sym: 't', unit: 'ms' }} y={{ ...y, sym: 'F', unit: 'kN' }}>
          {(X, Y, box) => {
            const [a, b] = [from * 1000, (from + T) * 1000]
            const tip = peak(I, T) / 1000
            return (
              <g className="sim-hit">
                <path className="push" d={`M${X(a)} ${Y(0)}L${X((a + b) / 2)} ${Y(tip)}L${X(b)} ${Y(0)}z`} />
                {mean && <rect className="mean" x={X(a)} y={Math.min(Y(0), Y(tip / 2))} width={X(b) - X(a)} height={Math.abs(Y(tip / 2) - Y(0))} />}
                {t !== undefined && t > from && t < from + T && <path className="line now" d={`M${X(t * 1000)} ${box.top - 4}V${box.bottom}`} />}
                {t !== undefined && <circle className="dot" cx={X(Math.min(xMax, Math.max(0, t * 1000)))} cy={Y(F(t * 1000))} r={5} />}
              </g>
            )
          }}
        </Plot>
      )}
    </Stage>
  )
}

/** A ball that flies against a wall. `x`: m its middle has moved since it touched, `R`: its radius, m. */
export function WallBall({ x, R, F, v, soft, wide, label }: { x: number; R: number; /** N from the wall, now */ F: number; /** m/s now */ v: number; soft?: boolean; /** m of the picture */ wide: number; label: string }) {
  return (
    <Stage height={186} label={label} className="sim-wall">
      {(w, h) => {
        const wall = w - 34
        const px = Math.min(480, wall / wide)
        const r = R * px
        const y = h / 2 + 8
        // pressed against the wall it is flat on that side; clay stays so
        const flat = Math.min(Math.max(0, x), R * 0.62) * px
        const rx = r - flat / 2
        const cx = x <= 0 ? wall - r + x * px : wall - rx
        return (
          <>
            <rect className="bricks" x={wall} y={0} width={w - wall} height={h} />
            {Array.from({ length: 8 }, (_, i) => (
              <path key={i} className="joint-line" d={`M${wall} ${i * 24 + 10}H${w}M${wall + (i % 2 ? 11 : 23)} ${i * 24 + 10}v24`} />
            ))}
            <ellipse className={`ball${soft ? ' soft' : ''}`} cx={cx} cy={y} rx={rx} ry={r + flat * 0.3} />
            {Math.abs(v) > 0.5 && Math.abs(F) < 1 && <Arrow x={cx - (v > 0 ? 24 : 0)} y={y - r - 12} dx={v * 4} dy={0} kind="v" label="v" at={v > 0 ? 'side' : 'other'} />}
            {Math.abs(F) > 60 && <Arrow x={wall - 4} y={y - r - 20} dx={F / 26} dy={0} kind="N" label="F" />}
          </>
        )
      }}
    </Stage>
  )
}

const CART = 58
/** Two carts on an air track. `a`, `b`: where the sides that meet are at the start, m. */
export function AirTrack({ c, t, a, b, far, soft, label }: { c: Crash; t: number; a: number; b: number; /** length of the track, m */ far: number; /** they stick together: tape between them, no springs */ soft?: boolean; label: string }) {
  const now = along(c, a, b, t)
  const [v1, v2] = t < now.hit ? [c.v1, c.v2] : after(c)
  const sym = t < now.hit ? 'v' : 'u'
  return (
    <Stage height={168} label={label} className="sim-track sim-glide">
      {(w) => {
        const px = (w - 16) / far
        const y = 116
        const [xa, xb] = [8 + now.a * px - 5, 8 + now.b * px + 5]
        const together = soft && t >= now.hit
        return (
          <>
            <path className="beam" d={`M4 ${y}H${w - 4}v12H4z`} />
            {Array.from({ length: Math.floor((w - 20) / 13) }, (_, i) => (
              <circle key={i} className="hole" cx={14 + i * 13} cy={y + 6} r={1.3} />
            ))}
            {(
              [
                [xa, -1, 'A', c.m1, v1],
                [xb, 1, 'B', c.m2, v2],
              ] as const
            ).map(([x, side, name, m, v]) => {
              const left = side < 0 ? x - CART : x
              const mid = left + CART / 2
              return (
                <g key={name} className={`sim-cart glider ${name}`}>
                  <path className="body" d={`M${left} ${y - 3}v-20q0-5 5-5h${CART - 10}q5 0 5 5v20z`} />
                  <text className="who" x={mid} y={y - 10} textAnchor="middle">
                    {name}
                  </text>
                  {soft ? <rect className="tape" x={side < 0 ? x : x - 5} y={y - 22} width={5} height={14} /> : <path className="bumper" d={side < 0 ? `M${x} ${y - 21}q9 6 0 12` : `M${x} ${y - 21}q-9 6 0 12`} />}
                  <text className="sim-small" x={mid} y={y + 30} textAnchor="middle">
                    {fi(m, 2)} kg
                  </text>
                  {!(together && name === 'B') && (Math.abs(v) > 0.02 ? <Arrow x={together ? xa + 5 : mid} y={y - 46} dx={v * 58} dy={0} kind="v" label={together ? 'u' : `${sym}_${name}`} /> : null)}
                </g>
              )
            })}
          </>
        )
      }}
    </Stage>
  )
}

/** A quantity of two bodies and of both together, as bars; they go down when it is negative. */
export function Ledger({ sym, unit, digits, values, was, min = 0, max, kind, ask, height = 178, label }: {
  sym: string
  unit: string
  digits: number
  values: [number, number]
  /** what it was together at the start */
  was?: number
  min?: number
  max: number
  kind: 'p' | 'k'
  /** without the numbers */
  ask?: boolean
  height?: number
  label: string
}) {
  const all = [...values, values[0] + values[1]]
  return (
    <Stage height={height} label={`${label} ${['A', 'B', 'yhteensä'].map((n, i) => `${n}: ${ask ? '?' : fi(all[i], digits)}`).join(', ')} ${unit}.`} className="sim-ledger">
      {(w, h) => {
        const col = Math.min(96, (w - 8) / 3)
        const left = (w - 3 * col) / 2
        const [top, foot] = [52, h - (min < 0 ? 44 : 28)]
        const k = (foot - top) / (max - min)
        const Y = (v: number) => foot - (v - min) * k
        const wide = Math.min(48, col - 14)
        return (
          <>
            <Sym x={12} y={24} s={sym}>
              ({unit})
            </Sym>
            {all.map((v, i) => {
              const mid = left + col * (i + 0.5)
              const down = v < -1e-9
              return (
                <g key={i}>
                  <rect className={`heap ${kind}${i === 2 ? ' sum' : ''}`} x={mid - wide / 2} y={Math.min(Y(0), Y(v))} width={wide} height={Math.abs(Y(v) - Y(0))} />
                  <text className="sim-small strong" x={mid} y={down ? Y(v) + 16 : Y(v) - 7} textAnchor="middle">
                    {ask ? '?' : fi(Math.abs(v) < 5e-7 ? 0 : v, digits)}
                  </text>
                  <text className="sim-small" x={mid} y={h - 9} textAnchor="middle">
                    {['A', 'B', col < 54 ? 'yht.' : 'yhteensä'][i]}
                  </text>
                </g>
              )
            })}
            {was !== undefined && <path className="was" d={`M${left + 2 * col + 2} ${Y(was)}h${col - 4}`} />}
            <path className="zero" d={`M${left} ${Y(0)}H${left + 3 * col}`} />
          </>
        )
      }}
    </Stage>
  )
}

/** seconds of the picture before the ball is in the block */
export const FLY = 0.7
/** until the block is as high as it gets */
export const rises = (L: number, h: number) => period(L, (Math.acos(1 - h / L) * 180) / Math.PI) / 4
/** A ball of clay that is shot into a block of wood on strings. `h`: how high they rise, m; the picture stops there. */
export function ClayPendulum({ t, L, h: high, shown, label }: { t: number; /** m */ L: number; h: number; /** the height has been seen: say it */ shown: boolean; label: string }) {
  const most = (Math.acos(1 - high / L) * 180) / Math.PI
  const quarter = rises(L, high)
  // a quarter of a swing, from the lowest place to the highest
  const deg = t <= FLY ? 0 : angleAt(L, most, quarter - Math.min(quarter, t - FLY))
  const rad = (deg * Math.PI) / 180
  return (
    <Stage height={(w) => Math.min(200, w * 0.47) + 116} label={label} className="sim-clay">
      {(w, H) => {
        const px = Math.min(200, w * 0.47) / L
        const [top, cx] = [22, w * 0.41]
        const low = top + L * px + 30
        const [x, y] = [cx + Math.sin(rad) * L * px, low - L * (1 - Math.cos(rad)) * px]
        const gun = 34
        const ball = gun + 22 + ((cx - 32 - gun - 22) * Math.min(t, FLY)) / FLY
        const right = Math.min(w - 10, cx + L * px + 40)
        const topLine = low - high * px
        return (
          <>
            <path className="beam" d={`M${cx - 46} ${top}h92`} />
            <path className="string" d={`M${cx - 22} ${top}L${x - 22} ${y - 32}M${cx + 22} ${top}L${x + 22} ${y - 32}`} />
            {[0, 0.1, 0.2, 0.3].map((v) => (
              <g key={v}>
                <path className="level" d={`M${cx - 60} ${low - v * px}H${right - 42}`} />
                <text className="sim-small" x={right} y={low - v * px + 4.5} textAnchor="end">
                  {fi(v * 100)} cm
                </text>
              </g>
            ))}
            {shown && (
              <>
                <path className="top" d={`M${cx - 60} ${topLine}H${right - 44}`} />
                <text className="sim-small strong" x={cx - 66} y={topLine + 4.5} textAnchor="end">
                  {fi(high * 100, 1)} cm
                </text>
              </>
            )}
            <g transform={`translate(${gun} ${low - 16})`}>
              <path className="stand" d={`M-8 6L-18 ${H - low + 16}M4 6l10 ${H - low + 10}`} />
              <rect className="gun" x={-26} y={-9} width={46} height={18} rx={4} />
            </g>
            {t > 0 && t < FLY && <circle className="clay" cx={ball} cy={low - 16} r={6} />}
            <rect className="block" x={x - 28} y={y - 32} width={56} height={32} rx={2} />
            <path className="grain" d={`M${x - 22} ${y - 22}h44M${x - 22} ${y - 11}h44`} />
            {t >= FLY && <circle className="clay" cx={x - 25} cy={y - 16} r={6} />}
          </>
        )
      }}
    </Stage>
  )
}
