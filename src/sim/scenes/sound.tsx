import { fi } from '../format'
import { mixed } from '../physics/sound'
import { Plot, Stage } from '../player/Svg'

const some = (i: number, k: number) => (((i + 1) * k) % 1 + 1) % 1

/** Air in front of a loudspeaker: every dot is a small part of the air. Lengths in metres. */
export function AirView({ lambda, A, phase, wide, label }: { lambda: number; /** 0…1 */ A: number; phase: number; wide: number; label: string }) {
  return (
    <Stage height={150} label={label} className="sim-air-tube">
      {(w, h) => {
        const x0 = 62
        const px = (w - x0 - 10) / wide
        const swing = 15 * A
        const u = (x: number) => swing * Math.sin(2 * Math.PI * (phase - x / lambda))
        const n = Math.round((w - x0) * 1.15)
        const dots = Array.from({ length: n }, (_, i) => {
          // spread evenly, but without rows
          const x = some(i, 0.754878) * (wide + 0.1)
          const y = 15 + some(i, 0.56984) * (h - 30) + (some(i, 0.381966) - 0.5) * 9
          return `M${(x0 + x * px + u(x) + (some(i, 0.236068) - 0.5) * 6).toFixed(1)} ${y.toFixed(1)}h.01`
        }).join('')
        const m = u(0)
        return (
          <>
            <path className="dots" d={dots} />
            <rect className="case" x={-6} y={18} width={38} height={h - 36} rx={6} />
            <path className="cone" d={`M30 ${h / 2 - 16}L${50 + m} ${26}V${h - 26}L30 ${h / 2 + 16}z`} />
          </>
        )
      }}
    </Stage>
  )
}

/** What a microphone draws. Milliseconds. */
export function Scope({ f, A, parts, end, height = 190, old, label }: { f: number; /** 0…1 */ A: number; parts?: number[]; /** ms */ end: number; height?: number; /** another curve to compare with */ old?: { f: number; A: number }; label: string }) {
  const top = parts ? Math.max(...Array.from({ length: 200 }, (_, i) => Math.abs(mixed(parts, i / 200)))) : 1
  return (
    <Stage height={height} label={label}>
      {(w, h) => (
        <Plot w={w} h={h} x={{ max: end, sym: 't', unit: 'ms' }} y={{ min: -1.1, max: 1.1, sym: 'p', unit: '', ticks: [0] }} pad={{ left: 30 }}>
          {(X, Y) => {
            const path = (y: (t: number) => number) => Array.from({ length: 401 }, (_, i) => (i / 400) * end).map((t, i) => `${i ? 'L' : 'M'}${X(t).toFixed(1)} ${Y(y(t)).toFixed(1)}`).join('')
            return (
              <>
                <path className="line zero" d={`M${X(0)} ${Y(0)}H${X(end)}`} />
                {old && <path className="line gap" d={path((t) => old.A * Math.sin((2 * Math.PI * old.f * t) / 1000))} />}
                <path className="line fit" d={path((t) => (parts ? (A * mixed(parts, (f * t) / 1000)) / top : A * Math.sin((2 * Math.PI * f * t) / 1000)))} />
              </>
            )
          }}
        </Plot>
      )}
    </Stage>
  )
}

/** Someone claps; the sound passes two microphones. Metres; `r`: how far it has got. */
export function MicsView({ first, gap, r, wide, label }: { first: number; gap: number; r: number; wide: number; label: string }) {
  return (
    <Stage height={196} label={label} className="sim-mics">
      {(w, h) => {
        const x0 = 44
        const px = (w - x0 - 26) / wide
        const y = h * 0.42
        const X = (m: number) => x0 + m * px
        const floor = h - 46
        return (
          <>
            <path className="floor" d={`M0 ${floor}H${w}V${h}H0z`} />
            {r > 0 &&
              [0, 0.045, 0.09].map((q) => r - q > 0 && <path key={q} className="front" d={`M${X((r - q) * 0.82)} ${y - (r - q) * px * 0.57}A${(r - q) * px} ${(r - q) * px} 0 0 1 ${X((r - q) * 0.82)} ${y + (r - q) * px * 0.57}`} style={{ opacity: 1 - q * 7 }} />)}
            <g transform={`translate(${x0 - 12} ${y})`} className="clap" aria-hidden>
              {[-1, 1].map((q) => (
                <g key={q} transform={`translate(${q * 9} 4) rotate(${q * 16}) scale(${q} 1)`}>
                  <path className="sleeve" d="M-6 13h12l1 15h-14z" />
                  <path d="M-6 14C-8 6-7 0-6-6L-5-17q2-4 4 0L0-21q2.500-4 4.500 0L5-17q2.500-3 4 1L8.500-4L12-8q4 0 2 4L7 8v6z" />
                </g>
              ))}
              <path className="snap" d="M0-26v-9M-15-24l-5-8M15-24l5-8" />
            </g>
            {[first, first + gap].map((m, i) => (
              <g key={i} className={r >= m ? 'mic on' : 'mic'}>
                <path className="stand" d={`M${X(m)} ${y + 12}V${floor}M${X(m) - 13} ${floor}h26`} />
                <rect className="body" x={X(m) - 6} y={y - 12} width={12} height={25} rx={6} />
                <text className="sim-small strong" x={X(m)} y={y - 22} textAnchor="middle">
                  {i + 1}
                </text>
              </g>
            ))}
            <path className="measure" d={`M${X(first)} ${floor + 16}H${X(first + gap)}M${X(first)} ${floor + 10}v12M${X(first + gap)} ${floor + 10}v12`} />
            <text className="sim-small strong" x={X(first + gap / 2)} y={floor + 36} textAnchor="middle">
              {fi(gap, 2)} m
            </text>
          </>
        )
      }}
    </Stage>
  )
}

const MARKS: [number, string][] = [
  [0, 'kuulokynnys'],
  [30, 'kuiskaus'],
  [60, 'puhe'],
  [85, 'vaaran raja'],
  [105, 'konsertti'],
  [130, 'kipu'],
]
/** A meter from 0 to 130 dB with well-known sounds. */
export function LevelBar({ L, hidden, label }: { L: number; hidden?: boolean; label: string }) {
  return (
    <Stage height={104} label={label} className="sim-level">
      {(w) => {
        const [x0, x1] = [16, w - 22]
        const X = (d: number) => x0 + (d / 130) * (x1 - x0)
        const y = 44
        const small = w < 420
        return (
          <>
            <rect className="track" x={x0} y={y} width={x1 - x0} height={16} rx={8} />
            <rect className="danger" x={X(85)} y={y} width={x1 - X(85)} height={16} rx={8} />
            {!hidden && <rect className="now" x={x0} y={y} width={Math.max(8, X(Math.min(130, L)) - x0)} height={16} rx={8} />}
            {MARKS.map(([d, name], i) => (
              <g key={d}>
                <path className="line" d={`M${X(d)} ${y + 18}v6`} />
                <text className="sim-small" x={X(d)} y={y + 37} textAnchor={i === 0 ? 'start' : i === 5 ? 'end' : 'middle'}>
                  {d}
                </text>
                {(!small || i % 2 === 1) && (
                  <text className="sim-small name" x={X(d)} y={y + 53} textAnchor={i === 0 ? 'start' : i === 5 ? 'end' : 'middle'}>
                    {name}
                  </text>
                )}
              </g>
            ))}
            <text className="reading" x={Math.max(48, Math.min(x1 - 34, X(hidden ? 65 : L)))} y={y - 13} textAnchor="middle">
              {hidden ? '?' : fi(L, Math.abs(L - Math.round(L)) < 0.05 ? 0 : 1)} dB
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** Vacuum cleaners in a row. */
export function Cleaners({ n, label }: { n: number; label: string }) {
  return (
    <Stage height={118} label={label} className="sim-cleaners">
      {(w, h) => {
        const cols = w < 420 ? 5 : 10
        const rows = Math.ceil(n / cols)
        const step = Math.min(66, (w - 24) / Math.min(cols, Math.max(n, 3)))
        const k = Math.min(1, step / 62, rows > 1 ? 0.82 : 1)
        return (
          <>
            <path className="floor" d={`M0 ${h - 16}H${w}V${h}H0z`} />
            {Array.from({ length: n }, (_, i) => {
              const row = Math.floor(i / cols)
              const many = Math.min(cols, n - row * cols)
              const x = w / 2 + ((i % cols) - (many - 1) / 2) * step
              return (
                <g key={i} transform={`translate(${x} ${h - 16 - (rows - 1 - row) * 46}) scale(${k})`} aria-hidden>
                  <path className="hose" d="M10-24C20-50 32-46 28-6" />
                  <path className="nozzle" d="M20-5h16v5h-16z" />
                  <path className="tank" d="M-24-8q0-24 20-24h8q14 0 14 24z" />
                  <circle className="wheel" cx={-12} cy={-6} r={6} />
                  <circle className="wheel" cx={8} cy={-6} r={6} />
                </g>
              )
            })}
          </>
        )
      }}
    </Stage>
  )
}

/** A loudspeaker on a stage and a listener. Metres. */
export function ConcertView({ r, wide, safe, t, label }: { r: number; wide: number; /** m, from where on it is safe, when that is known */ safe?: number; t: number; label: string }) {
  return (
    <Stage height={190} label={label} className="sim-concert">
      {(w, h) => {
        const x0 = 40
        const px = (w - x0 - 20) / wide
        const X = (m: number) => x0 + m * px
        const floor = h - 40
        const y = floor - 52
        return (
          <>
            {safe !== undefined && <path className="zone" d={`M${x0} 0H${X(safe)}V${floor}H${x0}z`} />}
            {Array.from({ length: 9 }, (_, i) => ((i + (t % 1)) / 9) * wide * 1.02).map((q, i) => (
              <path key={i} className="front" style={{ opacity: Math.min(0.8, 2.2 / (0.8 + q)) }} d={`M${X(q * 0.92)} ${y - q * px * 0.39}A${q * px} ${q * px} 0 0 1 ${X(q * 0.92)} ${y + q * px * 0.39}`} />
            ))}
            <path className="floor" d={`M0 ${floor}H${w}V${h}H0z`} />
            <g transform={`translate(${x0 - 14} ${floor})`} aria-hidden>
              <rect className="case" x={-18} y={-86} width={34} height={86} rx={4} />
              <circle className="cone" cx={-1} cy={-62} r={9} />
              <circle className="cone" cx={-1} cy={-28} r={13} />
            </g>
            <g transform={`translate(${X(r)} ${floor}) scale(.86)`}>
              <g className="sim-person one" aria-hidden>
                <path className="leg" style={{ strokeWidth: 8 }} d="M-4-32L-6-3M4-32L6-3" />
                <path className="coat" style={{ strokeWidth: 17 }} d="M0-36V-50" />
                <path className="arm" style={{ strokeWidth: 6 }} d="M-9-52L-12-32M9-52L12-32" />
                <circle className="face" cx={0} cy={-68} r={9} />
              </g>
            </g>
            <path className="measure" d={`M${x0} ${floor + 14}H${X(r)}M${x0} ${floor + 8}v12M${X(r)} ${floor + 8}v12`} />
            <text className="sim-small strong" x={Math.min(w - 40, X(r) + 8)} y={floor + 19}>
              {fi(r, 1)} m
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** The shares of f, 2f, 3f, … in a tone; an outline shows what is wanted. */
export function Spectrum({ f, parts, goal, name, height = 210, label }: { f: number; parts: number[]; goal?: number[]; name?: string; height?: number; label: string }) {
  const end = f * (parts.length + 0.9)
  return (
    <Stage height={height} label={label}>
      {(w, h) => (
        <Plot w={w} h={h} x={{ max: end, sym: 'f', unit: 'Hz' }} y={{ max: 1.15, sym: 'A', unit: '', ticks: [0] }} pad={{ left: 30 }}>
          {(X, Y) => (
            <>
              {parts.map((a, i) => {
                const [x, wide] = [X(f * (i + 1)), Math.min(22, (X(f) - X(0)) * 0.42)]
                return (
                  <g key={i}>
                    <rect className="sim-peak" x={x - wide / 2} y={Y(a)} width={wide} height={Math.max(0, Y(0) - Y(a))} rx={2} />
                    {goal && <path className="sim-peak-goal" d={`M${x - wide / 2 - 4} ${Y(0)}V${Y(goal[i])}h${wide + 8}V${Y(0)}`} />}
                  </g>
                )
              })}
              {name && (
                <text className="sim-small strong" x={X(end) - 4} y={Y(1.15) + 14} textAnchor="end">
                  {name}
                </text>
              )}
            </>
          )}
        </Plot>
      )}
    </Stage>
  )
}

/** A source that moves and the waves it has sent. Metres; `u`: periods gone by; `speed` in sound speeds. */
export function DopplerView({ speed, u, label }: { speed: number; u: number; label: string }) {
  return (
    <Stage height={260} label={label} className="sim-doppler">
      {(w, h) => {
        const gap = w < 420 ? 24 : 34
        const many = 9
        const cx = w / 2 + (speed * gap * many) / 2.6
        const y = h / 2
        const frac = u % 1
        return (
          <>
            {Array.from({ length: many }, (_, i) => i + frac).map((age, i) => (
              <circle key={i} className="ring" cx={cx - speed * gap * age} cy={y} r={gap * age} style={{ opacity: Math.max(0.12, 1 - age / many) }} />
            ))}
            <g transform={`translate(${cx} ${y})`} aria-hidden>
              <path className="van" d="M-26-12h34l14 9v11h-48z" />
              <path className="cross" d="M-13-6h6v-6h5v6h6v5h-6v6h-5v-6h-6z" transform="translate(-2 1) scale(.8)" />
              <circle className="wheel" cx={-15} cy={9} r={5} />
              <circle className="wheel" cx={11} cy={9} r={5} />
              <path className="lamp" d="M-8-12h8v-5h-8z" />
            </g>
            <text className="sim-small strong" x={10} y={h - 10}>
              takana
            </text>
            <text className="sim-small strong" x={w - 10} y={h - 10} textAnchor="end">
              edessä
            </text>
          </>
        )
      }}
    </Stage>
  )
}
