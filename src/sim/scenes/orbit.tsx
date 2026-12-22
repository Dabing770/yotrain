import type { ReactNode } from 'react'
import { clamp, fi } from '../format'
import { onEllipse, placeAt, type Place } from '../physics/orbit'
import { Arrow, Stage, Sym } from '../player/Svg'

/** A planet seen from space. */
export function Globe({ x, y, r, kind = 'earth' }: { x: number; y: number; r: number; kind?: 'earth' | 'mars' | 'moon' }) {
  return (
    <g className={`sim-globe ${kind}`} transform={`translate(${x} ${y}) scale(${r / 50})`} aria-hidden>
      <circle className="sea" r={50} />
      {kind === 'earth' ? (
        <path className="land" d="M-34-28Q-20-42-4-38Q4-30-6-22Q-14-18-18-8Q-28-4-36-14zM-12-2Q2-6 6 6Q4 20-4 34Q-12 30-14 14zM14-34Q30-32 38-20Q44-4 34 4Q22 2 18-8Q8-16 14-34zM24 16Q36 14 36 24Q28 32 22 28z" />
      ) : (
        <path className="land" d="M-30-14Q-12-26 6-16Q2-4-14-4Q-26-2-30-14zM8 10Q24 4 34 14Q26 26 12 24zM-20 18Q-10 12-4 20Q-8 32-18 28z" />
      )}
      <path className="shade" d="M18-46.6A50 50 0 0 1 18 46.6A62 62 0 0 0 18-46.6z" />
    </g>
  )
}

const Stars = ({ w, h, n = 26 }: { w: number; h: number; n?: number }) => (
  <g className="stars" aria-hidden>
    {Array.from({ length: n }, (_, i) => (
      <circle key={i} cx={((i * 0.618034) % 1) * w} cy={((i * 0.414214 + 0.1) % 1) * h} r={i % 4 ? 0.9 : 1.5} />
    ))}
  </g>
)

export const Craft = ({ x, y, turn = 0, k = 1 }: { x: number; y: number; turn?: number; k?: number }) => (
  <g className="craft" transform={`translate(${x} ${y}) rotate(${turn}) scale(${k})`} aria-hidden>
    <path className="panels" d="M-15-3.5h9v7h-9zM6-3.5h9v7h-9z" />
    <rect className="hull" x={-5.5} y={-6} width={11} height={12} rx={2.5} />
  </g>
)

/** A spacecraft r Earth radii from the centre of the Earth, and the force on it. */
export function PullView({ r, max, F, most, hidden, label }: { r: number; max: number; F: number; /** N, at the surface */ most: number; hidden?: boolean; label: string }) {
  return (
    <Stage height={(w) => 2 * Math.min(84, (w - 40) / (max + 1.45)) + 74} label={label} className="sim-night">
      {(w, h) => {
        const R = Math.min(84, (w - 40) / (max + 1.45))
        const [cx, cy] = [R + 14, R + 16]
        const X = (v: number) => cx + v * R
        const y = h - 26
        const marks = Array.from({ length: Math.floor(max + 0.01) }, (_, i) => i + 1)
        return (
          <>
            <Stars w={w} h={h} />
            <Globe x={cx} y={cy} r={R} />
            <path className="thread" d={`M${cx} ${cy}H${X(r)}`} />
            <circle className="centre" cx={cx} cy={cy} r={3.5} />
            <Arrow x={X(r) - 4} y={cy} dx={-Math.max(13, (hidden ? 0.4 : F / most) * R * 0.85)} dy={0} kind="G" need={hidden} />
            <Craft x={X(r)} y={cy} turn={90} />
            <text className="sim-small strong" x={Math.min(w - 40, X(r) + 4)} y={cy - 26} textAnchor="middle">
              {hidden ? '? N' : `${fi(F)} N`}
            </text>
            <path className="line" d={`M${cx} ${y - 12}H${X(max)}`} />
            {[0, ...marks].map((n) => (
              <g key={n}>
                <path className="line" d={`M${X(n)} ${y - 17}v10`} />
                <text className="sim-small" x={X(n)} y={y + 10} textAnchor="middle">
                  {n ? `${n > 1 ? n : ''}R` : '0'}
                </text>
              </g>
            ))}
          </>
        )
      }}
    </Stage>
  )
}

/** A flight round a planet. `wide`: metres shown from the centre up, down and to the sides. */
export function OrbitView({ R, kind, list, t, old = [], from, v, circle, crash, up, down, height, note, mild, label, children }: {
  R: number
  kind?: 'earth' | 'mars' | 'moon'
  list?: Place[]
  t: number
  /** earlier flights */
  old?: Place[][]
  /** metres from the centre to where it starts, straight up */
  from: number
  /** m/s, drawn while it waits */
  v?: number
  /** a circle to compare with, metres */
  circle?: number
  crash?: boolean
  up: number
  down: number
  height?: number
  note?: string
  mild?: boolean
  label: string
  children?: (X: (m: number) => number, Y: (m: number) => number) => ReactNode
}) {
  return (
    <Stage height={height ?? 330} label={label} className="sim-night" note={note} mild={mild}>
      {(w, h) => {
        const px = Math.min((h - 44) / (up + down), (w - 30) / (2 * Math.max(up, down * 0.86)))
        const [cx, cy] = [w / 2, (h - px * (up + down)) / 2 + up * px]
        const X = (m: number) => cx + m * px
        const Y = (m: number) => cy - m * px
        const way = (l: Place[]) => l.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)} ${Y(p.y).toFixed(1)}`).join('')
        const now = list && placeAt(list, t)
        const gone = list && now ? [...list.filter((p) => p.t < t), now] : []
        const next = list && placeAt(list, t + 20)
        return (
          <>
            <Stars w={w} h={h} />
            {circle && <circle className="guide" cx={cx} cy={cy} r={circle * px} />}
            {old.map((l, i) => (
              <path key={i} className="path old" d={way(l)} />
            ))}
            <Globe x={cx} y={cy} r={R * px} kind={kind} />
            <path className="tower" d={`M${cx} ${Y(R)}V${Y(from)}`} />
            {gone.length > 1 && <path className="path" d={way(gone)} />}
            {now && t > 0 ? (
              crash && list && t >= list[list.length - 1].t ? (
                <path className="boom" d={`M${X(now.x)} ${Y(now.y)}m-9 0h18m-9-9v18m-6-15l12 12m0-12l-12 12`} />
              ) : (
                <Craft x={X(now.x)} y={Y(now.y)} turn={next ? (Math.atan2(-(next.y - now.y), next.x - now.x) * 180) / Math.PI : 0} />
              )
            ) : (
              <>
                {v !== undefined && <Arrow x={cx + 14} y={Y(from)} dx={v / 95} dy={0} kind="v" label="v" />}
                <Craft x={cx} y={Y(from)} />
              </>
            )}
            {children?.(X, Y)}
          </>
        )
      }}
    </Stage>
  )
}

/** Someone on a scale: in a room on top of a tower, or in one that flies round the Earth. */
export function RoomView({ orbit, N, hidden, h: up, label }: { orbit: boolean; N: number; hidden?: boolean; /** km */ h: number; label: string }) {
  return (
    <Stage height={286} label={label} className="sim-night sim-room">
      {(w, h) => {
        const cx = w / 2
        const [x0, y0, a, b] = [cx - 108, 22, 216, 156]
        const floor = y0 + b - 12
        return (
          <>
            <Stars w={w} h={h * 0.8} n={34} />
            <ellipse className="ground" cx={cx} cy={h + 330} rx={Math.max(620, w)} ry={378} />
            {!orbit && <path className="pylon" d={`M${cx - 16} ${y0 + b}L${cx - 28} ${h - 44}M${cx + 16} ${y0 + b}L${cx + 28} ${h - 44}M${cx - 19} ${y0 + b + 18}L${cx + 24} ${y0 + b + 40}M${cx + 19} ${y0 + b + 18}L${cx - 24} ${y0 + b + 40}`} />}
            {orbit && <path className="panels" d={`M${x0 - 46} ${y0 + 44}h40v64h-40zM${x0 + a + 6} ${y0 + 44}h40v64h-40z`} />}
            <rect className="hull" x={x0} y={y0} width={a} height={b} rx={16} />
            <rect className="inside" x={x0 + 9} y={y0 + 9} width={a - 18} height={b - 18} rx={9} />
            <path className="scale-plate" d={`M${cx - 70} ${floor - 3}v-11h62v11z`} />
            <rect className="scale-screen" x={cx + 6} y={floor - 46} width={74} height={30} rx={5} />
            <path className="cable" d={`M${cx - 8} ${floor - 6}h24v-10`} />
            <text className="scale-says" x={cx + 43} y={floor - 25} textAnchor="middle">
              {hidden ? '? N' : `${fi(N)} N`}
            </text>
            <g className={`sim-astro${orbit ? ' floats' : ''}`} transform={orbit ? `translate(${cx - 40} ${floor - 40}) rotate(-14)` : `translate(${cx - 39} ${floor - 14})`} aria-hidden>
              <path className="limb" d="M-6-28L-9-2M6-28L9-2" />
              <rect className="suit" x={-13} y={-58} width={26} height={33} rx={8} />
              <path className="limb thin" d={orbit ? 'M-12-52L-27-62M12-52L27-60' : 'M-12-52L-20-34M12-52L20-34'} />
              <circle className="helmet" cy={-70} r={13} />
              <path className="visor" d="M-8-73a9 7 0 0 1 16 0v3a9 7 0 0 1-16 0z" />
            </g>
            <text className="sim-small strong" x={cx} y={h - 14} textAnchor="middle">
              Maa · huone {fi(up)} km:n korkeudella
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** A comet round the Sun. Distances in metres; `share` of its year since the closest place. */
export function CometView({ M, near, far, share, marks, cell, v, label }: {
  M: number
  near: number
  far: number
  share: number
  /** parts of the area, each between two shares of the year */
  marks: [number, number, string][]
  /** side of a square of the paper, m */
  cell: number
  /** m/s of the arrow: left out when it is a secret */
  v?: number
  label: string
}) {
  return (
    <Stage height={(w) => clamp(((w - 40) * Math.sqrt(near * far) * 2) / (near + far) + 40, 200, 340)} label={label} className="sim-night">
      {(w, h) => {
        const px = Math.min((w - 40) / (near + far), (h - 34) / (2 * Math.sqrt(near * far)))
        const sun = w / 2 + ((far - near) / 2) * px
        const X = (m: number) => sun + m * px
        const Y = (m: number) => h / 2 - m * px
        const at = (s: number) => onEllipse(M, near, far, s)
        const path = (a: number, b: number, n: number) =>
          Array.from({ length: n + 1 }, (_, i) => at(a + ((b - a) * i) / n))
            .map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)} ${Y(p.y).toFixed(1)}`)
            .join('')
        const c = at(share)
        const next = at(share + 0.002)
        const [dx, dy] = [next.x - c.x, next.y - c.y]
        const L = Math.hypot(dx, dy)
        const [ux, uy] = [c.x / c.r, c.y / c.r]
        const tail = clamp((near / c.r) * 46, 9, 46)
        const lines = Math.ceil((w / px / cell) * 0.6)
        return (
          <>
            <path
              className="paper"
              d={Array.from({ length: 2 * lines + 1 }, (_, i) => i - lines)
                .map((i) => `M${X(i * cell).toFixed(1)} 0V${h}M0 ${Y(i * cell).toFixed(1)}H${w}`)
                .join('')}
            />
            {marks.map(([a, b, name]) => (
              <path key={name} className={`wedge ${name}`} d={`M${sun} ${h / 2}${path(a, b, 30).replace('M', 'L')}Z`} />
            ))}
            <path className="path whole" d={`${path(0, 1, 220)}Z`} />
            <circle className="sun-glow" cx={sun} cy={h / 2} r={13} />
            <circle className="sun-disc" cx={sun} cy={h / 2} r={8} />
            <path className="thread" d={`M${sun} ${h / 2}L${X(c.x)} ${Y(c.y)}`} />
            <path className="comet-tail" d={`M${X(c.x) - uy * 4} ${Y(c.y) - ux * 4}L${X(c.x) + ux * tail} ${Y(c.y) - uy * tail}L${X(c.x) + uy * 4} ${Y(c.y) + ux * 4}z`} />
            <circle className="comet" cx={X(c.x)} cy={Y(c.y)} r={5.5} />
            {v !== undefined && <Arrow x={X(c.x)} y={Y(c.y)} dx={(dx / L) * Math.max(12, v / 820)} dy={(-dy / L) * Math.max(12, v / 820)} kind="v" label="v" />}
          </>
        )
      }}
    </Stage>
  )
}

/** The name of a distance in a picture of a flight. */
export const Reach = ({ x0, y0, x1, y1, s }: { x0: number; y0: number; x1: number; y1: number; s: string }) => (
  <>
    <path className="line" d={`M${x0} ${y0}L${x1} ${y1}`} />
    <Sym x={(x0 + x1) / 2 + 6} y={(y0 + y1) / 2 - 6} s={s} />
  </>
)
