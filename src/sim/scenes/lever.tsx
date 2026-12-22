import type { ReactNode } from 'react'
import { fi } from '../format'
import { AimArrow, Arrow, Stage, Sym } from '../player/Svg'

/** A person of `k` times 74 px who stands or sits with the feet or the seat at the origin. */
export const Someone = ({ k = 1, sit, child }: { k?: number; sit?: boolean; child?: boolean }) => (
  <g className={`sim-person one${child ? ' child' : ''}`} transform={`scale(${k})`} aria-hidden>
    {sit ? (
      <>
        <path className="leg" style={{ strokeWidth: 9 }} d="M-3-4L13-6L16 13" />
        <path className="coat" style={{ strokeWidth: 16 }} d="M-3-12V-29" />
        <path className="arm" style={{ strokeWidth: 6 }} d="M-2-28L9-14" />
        <circle className="face" cx={-2} cy={-48} r={9} />
      </>
    ) : (
      <>
        <path className="leg" style={{ strokeWidth: 8 }} d="M-4-32L-6-3M4-32L6-3" />
        <path className="coat" style={{ strokeWidth: 17 }} d="M0-36V-50" />
        <path className="arm" style={{ strokeWidth: 6 }} d="M-9-52L-12-32M9-52L12-32" />
        <circle className="face" cx={0} cy={-68} r={9} />
      </>
    )}
  </g>
)

/**
 * A wrench on a nut; its handle points to the right. The force acts r metres from the nut; with `onAim` it can be
 * turned, and then the line of the force and its distance from the nut are drawn.
 */
export function Wrench({ r, F, deg = 90, turned = 0, long, arm, onAim, fixed, height = 262, note, label }: {
  r: number
  F: number
  /** between the handle and the force, anticlockwise */
  deg?: number
  /** degrees the nut has turned */
  turned?: number
  /** length of the wrench, m */
  long: number
  /** the lever arm in words, when it may be said */
  arm?: string
  onAim?: (deg: number, live: boolean) => void
  fixed?: boolean
  height?: number
  note?: string
  label: string
}) {
  return (
    <Stage height={height} label={label} className="sim-lever" note={note} mild>
      {(w, h) => {
        const bare = !!onAim || arm !== undefined
        const [x0, y0] = [w < 420 ? 52 : 90, h * (bare ? 0.5 : 0.7)]
        const px = Math.min(860, (w - x0 - (bare ? 104 : 40)) / long)
        const gx = x0 + r * px
        const a = (deg * Math.PI) / 180
        const [c, s] = [Math.cos(a), Math.sin(a)]
        const R = r * px
        // the foot of the perpendicular from the nut to the line of the force
        const [fx, fy] = [x0 + R * s * s, y0 + R * c * s]
        const hex = Array.from({ length: 6 }, (_, i) => `${(x0 + 15 * Math.cos((i * Math.PI) / 3)).toFixed(1)},${(y0 + 15 * Math.sin((i * Math.PI) / 3)).toFixed(1)}`).join(' ')
        return (
          <>
            <circle className="plate" cx={x0} cy={y0} r={34} />
            <g transform={`rotate(${-turned} ${x0} ${y0})`}>
              <path className="wrench" d={`M${x0 + 8} ${y0 - 8}H${x0 + long * px - 10}a8 8 0 0 1 0 16H${x0 + 8}z`} />
              <path className="jaw" d={`M${x0 + 24} ${y0 - 13}L${x0 + 10} ${y0 - 23}H${x0 - 10}L${x0 - 16} ${y0 - 15}H${x0 + 4}V${y0 + 15}H${x0 - 16}L${x0 - 10} ${y0 + 23}H${x0 + 10}L${x0 + 24} ${y0 + 13}z`} />
              <polygon className="nut" points={hex} />
              <circle className="hole" cx={x0} cy={y0} r={6} />
              {!bare && <Arrow x={gx} y={y0} dx={0} dy={-F * 0.62} kind="pull" label="F" />}
            </g>
            {bare && (
              <>
                <path className="along" d={`M${gx - c * 600} ${y0 + s * 600}L${gx + c * 600} ${y0 - s * 600}`} />
                {Math.abs(s) > 0.03 && (
                  <>
                    <path className="arm" d={`M${x0} ${y0}L${fx} ${fy}`} />
                    {Math.abs(c) > 0.05 && <path className="square" d={`M${fx - (s * 9)} ${fy - c * 9}l${(c * 9 * Math.sign(s)).toFixed(1)} ${(-s * 9 * Math.sign(s)).toFixed(1)}l${s * 9} ${c * 9}`} />}
                  </>
                )}
                {onAim && <AimArrow x={gx} y={y0} deg={deg} len={74} kind="pull" label="F" name={`Voiman suunta, ${fi(F)} newtonia`} snap={5} fixed={fixed} onAim={onAim} />}
                {arm && Math.abs(s) > 0.2 && (
                  <text className="sim-small strong armed" x={(x0 + fx) / 2 + (c * s > 0 ? -4 : 0)} y={(y0 + fy) / 2 + (fy >= y0 ? 26 : -16)} textAnchor="middle">
                    varsi {arm}
                  </text>
                )}
              </>
            )}
            {!bare && !turned && (
              <>
                <path className="measure" d={`M${x0} ${y0 + 46}H${gx}M${x0} ${y0 + 40}v12M${gx} ${y0 + 40}v12`} />
                <text className="sim-small strong" x={(x0 + gx) / 2} y={y0 + 66} textAnchor="middle">
                  r = {fi(r, 2)} m
                </text>
              </>
            )}
          </>
        )
      }}
    </Stage>
  )
}

/** A seesaw; the places are counted from the axis, m. It is held level by a block until it is let go. */
export function Seesaw({ list, half, tilt, held, N, label }: {
  list: { m: number; x: number }[]
  /** half of the board, m */
  half: number
  /** degrees, anticlockwise */
  tilt: number
  held: boolean
  /** the force of the axis, when it is known */
  N?: number
  label: string
}) {
  return (
    <Stage height={246} label={label} className="sim-seesaw">
      {(w, h) => {
        const [cx, y] = [w / 2, 138]
        const px = (w / 2 - 22) / half
        const floor = h - 34
        return (
          <>
            <path className="floor" d={`M0 ${floor}H${w}V${h}H0z`} />
            <path className="stand" d={`M${cx} ${y + 4}L${cx - 26} ${floor}h52z`} />
            {held && <path className="block" d={`M${cx - half * px + 22} ${y + 6}h26V${floor}h-26zM${cx + half * px - 48} ${y + 6}h26V${floor}h-26z`} />}
            <g className="tilting" style={{ transform: `rotate(${-tilt}deg)`, transformOrigin: `${cx}px ${y}px` }}>
              <rect className="board" x={cx - half * px} y={y - 5} width={2 * half * px} height={10} rx={4} />
              {list.map(({ m, x }, i) => (
                <g key={i} transform={`translate(${cx + x * px} ${y - 6}) scale(${x < 0 ? 1 : -1} 1)`}>
                  <Someone k={0.62 + m / 90} sit child={i > 0} />
                </g>
              ))}
            </g>
            {!tilt &&
              list.map(({ m, x }, i) => (
                <g key={i}>
                  <path className="measure" d={`M${cx} ${y + 24}H${cx + x * px}M${cx + x * px} ${y + 18}v12`} />
                  <text className="sim-small strong" x={cx + (x * px) / 2 + (x < 0 ? -10 : 10)} y={y + 42} textAnchor="middle">
                    {fi(Math.abs(x), 2)} m
                  </text>
                  <text className="sim-small" x={cx + x * px} y={floor + 22} textAnchor="middle">
                    {fi(m)} kg
                  </text>
                </g>
              ))}
            <circle className="axle" cx={cx} cy={y} r={6} />
            {N !== undefined && <Arrow x={cx} y={y - 4} dx={0} dy={-Math.min(96, N / 7)} kind="N" label="N" />}
          </>
        )
      }}
    </Stage>
  )
}

/** Someone on a plank that lies on two scales. */
export function PlankView({ L, m, M, x, a, b, N, hide, drop = 0, arrows, label }: {
  L: number
  m: number
  M: number
  /** where the person stands, m from the left end */
  x: number
  /** where the supports are */
  a: number
  b: number
  /** N on both supports */
  N: [number, number]
  /** the scales do not say it yet */
  hide?: boolean
  /** degrees the plank has tipped over the right support */
  drop?: number
  arrows?: boolean
  label: string
}) {
  return (
    <Stage height={270} label={label} className="sim-plank">
      {(w, h) => {
        const X = (v: number) => 42 + (v / L) * (w - 84)
        const y = 146
        const floor = 206
        const long = (F: number) => Math.min(96, F * 0.1)
        const close = Math.abs(X(x) - X(L / 2)) < 15 ? 8 : 0
        const seen = arrows && !hide && !drop
        return (
          <>
            <path className="floor" d={`M0 ${floor}H${w}V${h}H0z`} />
            {seen && ([a, b] as const).map((at, i) => N[i] > 8 && <Arrow key={i} x={X(at)} y={y - 4} dx={0} dy={-long(N[i])} kind="N" />)}
            {([a, b] as const).map((at, i) => (
              <g key={i}>
                <path className="post" d={`M${X(at) - 9} ${y + 6}h18l5 ${floor - y - 26}h-28z`} />
                <rect className="scale" x={X(at) - 34} y={floor - 21} width={68} height={21} rx={4} />
                <text className="reading" x={X(at)} y={floor - 6} textAnchor="middle">
                  {hide ? '? N' : `${fi(Math.max(0, N[i]))} N`}
                </text>
                <Sym x={X(at)} y={floor + 24} s={`N_${i + 1}`} anchor="middle" className="of-support" />
              </g>
            ))}
            <g className="tilting" style={{ transform: `rotate(${drop}deg)`, transformOrigin: `${X(b)}px ${y}px` }}>
              <rect className="board" x={X(0)} y={y - 5} width={X(L) - X(0)} height={11} rx={3} />
              <circle className="middle" cx={X(L / 2)} cy={y + 0.5} r={4} />
              <g transform={`translate(${X(x)} ${y - 6})`}>
                <Someone />
              </g>
            </g>
            {seen && (
              <>
                <Arrow x={X(L / 2) - close} y={y + 6} dx={0} dy={Math.max(17, m * 0.55)} kind="G" thin />
                <Arrow x={X(x) + close} y={y + 6} dx={0} dy={Math.min(52, M * 0.55)} kind="G" thin />
              </>
            )}
            <text className="sim-small" x={X(x)} y={y - 90} textAnchor={x < 0.6 ? 'start' : x > L - 0.6 ? 'end' : 'middle'}>
              {fi(M)} kg
            </text>
            <path className="measure" d={`M${X(0)} ${floor + 38}H${X(x)}M${X(0)} ${floor + 32}v12M${X(x)} ${floor + 32}v12`} />
            <text className="sim-small strong" x={X(x) + 8} y={floor + 43}>
              {fi(x, 1)} m
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** A lorry seen from behind on a platform that tilts. `h`: its centre of gravity over the road, m; `wide`: between the wheels. */
export function Lorry({ wide, h: up, deg, over, high, label, children }: { wide: number; h: number; deg: number; /** it has fallen */ over: boolean; /** the load is on top */ high: boolean; label: string; children?: ReactNode }) {
  return (
    <Stage height={292} label={label} className="sim-lorry">
      {(w, h) => {
        const px = 50
        const [x0, y0] = [w / 2 - (wide / 2) * px - 6, h - 40]
        const half = (wide * px) / 2
        const cg: [number, number] = [half, -up * px]
        const rad = (deg * Math.PI) / 180
        // where the centre of gravity is on the screen; the platform turns round the lower wheel
        const gx = x0 + cg[0] * Math.cos(rad) + cg[1] * Math.sin(rad)
        const gy = y0 - cg[0] * Math.sin(rad) + cg[1] * Math.cos(rad)
        return (
          <>
            <path className="floor" d={`M0 ${y0 + 6}H${w}V${h}H0z`} />
            <g className="tilting" style={{ transform: `rotate(${-deg}deg)`, transformOrigin: `${x0}px ${y0}px` }}>
              <rect className="deck" x={x0 - 34} y={y0} width={2 * half + 90} height={8} rx={3} />
              <g className="tilting falls" style={{ transform: `rotate(${over ? -46 : 0}deg)`, transformOrigin: `${x0}px ${y0}px` }}>
                <rect className="tyre" x={x0 - 9} y={y0 - 34} width={18} height={34} rx={5} />
                <rect className="tyre" x={x0 + 2 * half - 9} y={y0 - 34} width={18} height={34} rx={5} />
                <rect className="case" x={x0 - 12} y={y0 - 140} width={2 * half + 24} height={118} rx={4} />
                <rect className="load" x={x0 - 6} y={y0 - (high ? 134 : 74)} width={2 * half + 12} height={46} rx={2} />
                <path className="load-line" d={`M${x0 - 6} ${y0 - (high ? 134 : 74) + 23}h${2 * half + 12}M${x0 + half} ${y0 - (high ? 134 : 74)}v46`} />
                <circle className="cg" cx={x0 + cg[0]} cy={y0 + cg[1]} r={6} />
              </g>
            </g>
            {!over && (
              <>
                <path className="plumb" d={`M${gx} ${gy}V${y0 + 14}`} />
                <circle className="foot" cx={x0} cy={y0} r={5} />
              </>
            )}
            <path className="angle" d={`M${x0 - 34} ${y0 + 6}m-6 0h-26`} />
            <text className="sim-small strong" x={16} y={26}>
              kallistus {fi(deg, 0)}°
            </text>
            {children}
          </>
        )
      }}
    </Stage>
  )
}
