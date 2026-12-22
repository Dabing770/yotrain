import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { fi } from '../format'
import { swingOf, ways, type Waves } from '../physics/interfere'
import { Arrow, Stage } from '../player/Svg'

type Rgb = [number, number, number]
const PAINT: { [k: string]: [Rgb, Rgb, Rgb] } = {
  water: [
    [8, 52, 86],
    [36, 118, 171],
    [206, 236, 250],
  ],
  sound: [
    [6, 12, 26],
    [31, 58, 92],
    [142, 214, 255],
  ],
}

/** A picture of waves on a canvas with a drawing over it. `phase`: periods gone by. */
export function FieldView({ waves, phase, paint = 'water', gain = 1, height, label, className = '', children }: {
  waves: Waves
  phase: number
  paint?: 'water' | 'sound'
  gain?: number
  height: number | ((w: number) => number)
  label: string
  className?: string
  children?: (w: number, h: number) => ReactNode
}) {
  const box = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const { cols, rows, C, S } = waves
    const el = box.current!
    const ctx = el.getContext('2d')
    if (!ctx) return
    const img = ctx.createImageData(cols, rows)
    const [c, s] = [Math.cos(2 * Math.PI * phase) * gain, Math.sin(2 * Math.PI * phase) * gain]
    const [low, mid, high] = PAINT[paint]
    for (let i = 0; i < cols * rows; i++) {
      const v = Math.max(-1, Math.min(1, C[i] * c + S[i] * s))
      const to = v < 0 ? low : high
      const u = Math.abs(v)
      for (let q = 0; q < 3; q++) img.data[4 * i + q] = mid[q] + (to[q] - mid[q]) * u
      img.data[4 * i + 3] = 255
    }
    ctx.putImageData(img, 0, 0)
  }, [waves, phase, paint, gain])
  return (
    <div className={`sim-field ${className}`}>
      <canvas ref={box} width={waves.cols} height={waves.rows} aria-hidden />
      <Stage height={height} label={label}>
        {(w, h) => <>{children?.(w, h)}</>}
      </Stage>
    </div>
  )
}

/** How loud it is, 0…1; left out: not told yet. */
export function Loudness({ value: known, label = 'Äänen voimakkuus' }: { value?: number; label?: string }) {
  const value = known ?? 0
  return (
    <div className="sim-loud">
      <span>{label}</span>
      <span className="track" role="meter" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <i style={{ width: `${value * 100}%` }} />
      </span>
      <b>{known === undefined ? '?' : value > 0.93 ? 'vahva' : value < 0.12 ? 'heikko' : ''}</b>
    </div>
  )
}

/** Two pulses on a rope, lengths in cm upwards. `y`: how far the rope is at x metres from the middle. */
export function MeetView({ half, most, y, parts, moving, label }: { half: number; most: number; y: (x: number) => number; /** each of them alone */ parts?: ((x: number) => number)[]; moving: { x: number; A: number; way: 1 | -1; name: string }[]; label: string }) {
  return (
    <Stage height={240} label={label} className="sim-meet">
      {(w, h) => {
        const [x0, x1] = [44, w - 12]
        const X = (x: number) => (x0 + x1) / 2 + (x / half) * ((x1 - x0) / 2)
        const y0 = h / 2
        const k = (h / 2 - 22) / most
        const path = (f: (x: number) => number) =>
          Array.from({ length: 221 }, (_, i) => -half + (2 * half * i) / 220)
            .map((x, i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${(y0 - f(x) * k).toFixed(1)}`)
            .join('')
        return (
          <>
            {Array.from({ length: 2 * Math.floor(most) + 1 }, (_, i) => i - Math.floor(most)).map((c) => (
              <g key={c}>
                <path className="grid" d={`M${x0} ${y0 - c * k}H${x1}`} />
                <text className="sim-small" x={x0 - 8} y={y0 - c * k + 4.5} textAnchor="end">
                  {fi(c)}
                </text>
              </g>
            ))}
            <text className="sim-small" x={4} y={14}>
              cm
            </text>
            {parts?.map((f, i) => <path key={i} className={`one ${i ? 'b' : 'a'}`} d={path(f)} />)}
            <path className="rope" d={path(y)} />
            {moving.map((p) =>
              p.A === 0 || Math.abs(p.x) > half * 0.96 ? null : (
                <g key={p.name}>
                  <Arrow x={X(p.x) - p.way * 16} y={p.A > 0 ? h - 14 : 16} dx={p.way * 34} dy={0} kind="v" thin />
                  <text className="sim-small strong" x={X(p.x) - p.way * 28} y={p.A > 0 ? h - 9 : 21} textAnchor="middle">
                    {p.name}
                  </text>
                </g>
              ),
            )}
          </>
        )
      }}
    </Stage>
  )
}

/** Two loudspeakers seen from above, and someone who listens. Metres; drawn over the waves. */
export function Speakers({ d, far, x, wide, up, tall }: { d: number; far: number; x: number; wide: number; up: number; tall: number }) {
  return function Draw(w: number, h: number) {
    const X = (m: number) => ((m + wide / 2) / wide) * w
    const Y = (m: number) => ((m + up) / tall) * h
    const [s1, s2] = ways(d, far, x)
    return (
      <>
        <path className="walk" d={`M0 ${Y(far)}H${w}`} />
        {[-d / 2, d / 2].map((a, i) => (
          <g key={i}>
            <path className={`way w${i}`} d={`M${X(a)} ${Y(0)}L${X(x)} ${Y(far)}`} />
            <text className="tag" x={X(a + (x - a) * 0.44) + (i ? 9 : -9)} y={Y(far * 0.44)} textAnchor={i ? 'start' : 'end'}>
              {fi(i ? s2 : s1, 2)} m
            </text>
            <g transform={`translate(${X(a)} ${Y(0)})`} className="box" aria-hidden>
              <rect x={-14} y={-24} width={28} height={22} rx={4} />
              <path d="M-9-3h18l5 8h-28z" />
            </g>
          </g>
        ))}
        <g transform={`translate(${X(x)} ${Y(far)})`} className="head" aria-hidden>
          <ellipse rx={16} ry={8} className="shoulders" />
          <circle r={8.5} />
        </g>
      </>
    )
  }
}

/** A string that swings between a post and a small shaker. Metres; the swing is much larger than in reality. */
export function StringView({ L, v, f, phase, loops, height = 210, label }: { L: number; v: number; f: number; phase: number; /** nodes marked, when the string swings well */ loops?: number; height?: number; label: string }) {
  return (
    <Stage height={height} label={label} className="sim-string">
      {(w, h) => {
        const [x0, x1] = [26, w - 40]
        const X = (x: number) => x0 + (x / L) * (x1 - x0)
        const y0 = h * 0.46
        const k = 3.4
        const shape = (x: number) => swingOf(x, L, v, f) * k
        const path = (m: number) =>
          Array.from({ length: 241 }, (_, i) => (i / 240) * L)
            .map((x, i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${(y0 - shape(x) * m).toFixed(1)}`)
            .join('')
        const c = Math.cos(2 * Math.PI * phase)
        const foot = h - 30
        return (
          <>
            <path className="table" d={`M0 ${foot}H${w}V${h}H0z`} />
            <path className="post" d={`M${x0 - 14} ${y0 - 26}h12v${foot - y0 + 26}h-12z`} />
            <path className="ghost" d={path(1)} />
            <path className="ghost" d={path(-1)} />
            <path className="cord" d={path(c)} />
            <g transform={`translate(0 ${-shape(L) * c})`}>
              <rect className="shaker" x={x1} y={y0 - 5} width={14} height={10} rx={2} />
            </g>
            <path className="motor" d={`M${x1 + 12} ${y0 - 24}h22v${foot - y0 + 24}h-22z`} />
            {loops &&
              Array.from({ length: loops + 1 }, (_, i) => (
                <circle key={i} className="node" cx={X((i * L) / loops)} cy={y0} r={5} />
              ))}
            <path className="measure" d={`M${x0} ${foot + 12}H${x1}M${x0} ${foot + 6}v12M${x1} ${foot + 6}v12`} />
            <text className="sim-small strong on" x={(x0 + x1) / 2} y={foot + 17} textAnchor="middle">
              {fi(L, 2)} m
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** A tuning fork over a tube with water in it. Metres. */
export function TubeView({ l, tall, loud, waves, phase, marks, label }: { l: number; tall: number; loud: number; /** quarter waves in the air, when it sounds well */ waves?: number; phase: number; marks: number[]; label: string }) {
  return (
    <Stage height={330} label={label} className="sim-tube">
      {(w, h) => {
        const cx = w * 0.44
        const [top, foot] = [62, h - 16]
        const Y = (m: number) => top + (m / tall) * (foot - top)
        const [a, b] = [cx - 24, cx + 24]
        const air = Y(l) - top
        const f = (y: number) => Math.cos(((y - top) / air) * ((waves ?? 1) * Math.PI) * 0.5)
        const curve = (s: number) => Array.from({ length: 61 }, (_, i) => top + (air * i) / 60).map((y, i) => `${i ? 'L' : 'M'}${(cx + 19 * s * f(y)).toFixed(1)} ${y.toFixed(1)}`).join('')
        const shake = Math.sin(2 * Math.PI * phase) * 1.6
        return (
          <>
            <path className="water" d={`M${a} ${Y(l)}H${b}V${foot - 2}H${a}z`} />
            <path className="surface" d={`M${a} ${Y(l)}H${b}`} />
            {waves && <path className="stand" d={`${curve(1)}${curve(-1)}`} />}
            <path className="glass" d={`M${a} ${top}V${foot}H${b}V${top}`} />
            {Array.from({ length: Math.floor(tall * 10 + 0.01) + 1 }, (_, i) => i / 10).map((m) => (
              <g key={m}>
                <path className="line" d={`M${b + 6} ${Y(m)}h9`} />
                <text className="sim-small" x={b + 20} y={Y(m) + 4.5}>
                  {fi(m * 100)} cm
                </text>
              </g>
            ))}
            {marks.map((m) => (
              <g key={m}>
                <path className="line hit" d={`M${a - 34} ${Y(m)}h28`} />
                <text className="sim-small strong" x={a - 40} y={Y(m) + 4.5} textAnchor="end">
                  {fi(m * 100, 1)} cm
                </text>
              </g>
            ))}
            <g className="fork" transform={`translate(${cx - 4} ${top - 20})`}>
              <path d={`M0-7H${-72}M0 7H${-72}M${-72}-7q-12 0-12 7t12 7M-84 0h-26`} transform={`translate(${0} ${shake * 0.4})`} />
            </g>
            {loud > 0.4 && (
              <g className="sounds" style={{ opacity: loud }}>
                <path d={`M${cx + 20} ${top - 40}q8 9 0 18M${cx + 31} ${top - 46}q14 15 0 30M${cx + 42} ${top - 52}q20 21 0 42`} />
              </g>
            )}
          </>
        )
      }}
    </Stage>
  )
}
