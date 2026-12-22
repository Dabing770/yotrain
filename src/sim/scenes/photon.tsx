import { useMemo } from 'react'
import { fi } from '../format'
import { dice } from '../physics/noise'
import { landing } from '../physics/photon'
import { lightColour } from '../physics/radiation'
import { Stage } from '../player/Svg'

/** Light that no eye sees is drawn grey. */
export const tone = (nm: number) => (nm < 390 ? '#b9a4e6' : nm > 750 ? '#c98a7a' : lightColour(nm))
/** One photon: a short piece of a wave. `a`: its direction, `size`: 1 for 2 eV */
export function Packet({ x, y, nm, a = 0, size = 1 }: { x: number; y: number; nm: number; a?: number; size?: number }) {
  const long = 9 + nm / 90
  let d = ''
  for (let k = -26; k <= 26; k += 1.5) {
    const s = 9 * size * Math.exp(-((k / 13) ** 2)) * Math.sin((k / long) * 2 * Math.PI * 1.6)
    d += `${d ? 'L' : 'M'}${k} ${s.toFixed(1)}`
  }
  return <path className="photon" d={d} style={{ stroke: tone(nm) }} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a})`} />
}

/** Single photons hit a plate that counts them. `n`: how many come in all, `t`: 0…1 of the time */
export function CountView({ nm, n, t, told, label }: { nm: number; n: number; t: number; /** the counter is seen */ told: boolean; label: string }) {
  return (
    <Stage height={250} label={label} className="sim-night sim-quanta">
      {(w, h) => {
        const x1 = w - 84
        const list = Array.from({ length: n }, (_, i) => ({ at: 0.06 + (0.94 * (i + 0.15 + 0.7 * dice(3, i))) / n, y: 26 + dice(8, i) * (h - 86) }))
        const seen = list.filter((p) => p.at <= t)
        return (
          <>
            <path className="gun" d={`M0 ${h / 2 - 42}h26v44h-26z`} />
            {list
              .filter((p) => p.at > t && p.at - 0.2 < t)
              .map((p, i) => {
                const k = 1 - (p.at - t) / 0.2
                return <Packet key={i} x={26 + (x1 - 26) * k} y={h / 2 - 20 + (p.y - h / 2 + 20) * k} nm={nm} size={650 / nm} />
              })}
            <rect className="plate" x={x1} y={16} width={14} height={h - 66} rx={2} />
            {seen.map((p, i) => (
              <circle key={i} className="spot" cx={x1 + 7} cy={p.y} r={t - p.at < 0.03 ? 9 : 3.2} style={{ fill: tone(nm), opacity: t - p.at < 0.03 ? 1 : 0.85 }} />
            ))}
            <rect className="counter" x={w - 62} y={h / 2 - 44} width={54} height={36} rx={6} />
            <text className="digits" x={w - 35} y={h / 2 - 19} textAnchor="middle">
              {told ? seen.length : '?'}
            </text>
            <text className="sim-small" x={w - 35} y={h / 2 + 10} textAnchor="middle">
              fotonia
            </text>
          </>
        )
      }}
    </Stage>
  )
}

const FAST = 118
/**
 * A tube without air: light falls on a metal plate on the left, and electrons may fly to the plate on the right.
 * `rate`: photons in a second, `Ek`: eV of the fastest electron (0 or less: none come), `U`: V against them.
 */
export function TubeView({ nm, rate, Ek, U = 0, t, amp, metal, label }: { nm: number; rate: number; Ek: number; U?: number; t: number; /** what the ammeter says */ amp?: string; metal: string; label: string }) {
  return (
    <Stage height={270} label={label} className="sim-night sim-quanta">
      {(w, h) => {
        const [x0, x1] = [w * 0.2, w * 0.8]
        const [top, low] = [70, 168]
        const lamp = { x: w * 0.6, y: 6 }
        const D = x1 - x0 - 14
        const photons = []
        const electrons = []
        const first = Math.max(0, Math.floor((t - 5) * rate))
        for (let i = first; i <= t * rate; i++) {
          const born = i / rate
          const y = top + 10 + dice(4, i) * (low - top - 20)
          const flight = 0.55
          const age = t - born
          const a = Math.atan2(y - lamp.y, x0 + 12 - lamp.x)
          if (age < flight) {
            const k = age / flight
            photons.push(<Packet key={i} x={lamp.x + (x0 + 14 - lamp.x) * k} y={lamp.y + (y - lamp.y) * k} nm={nm} a={(a * 180) / Math.PI} size={650 / nm} />)
          } else if (Ek > 0 && dice(6, i) < 0.8) {
            // not all of them are as fast as the fastest
            const E = Ek * (1 - 0.75 * dice(7, i) ** 1.5)
            const s = age - flight
            const v = FAST * Math.sqrt(E)
            const x = v * s - (U > 0 ? (FAST * FAST * U * s * s) / (4 * D) : 0)
            if (x >= 0 && x <= D) electrons.push(<circle key={i} className="electron" cx={x0 + 14 + x} cy={y} r={5} />)
          }
        }
        return (
          <>
            <path className="bulb-lamp" d={`M${lamp.x - 16} 0h32l7 14h-46z`} style={{ fill: tone(nm) }} />
            <rect className="glass-tube" x={x0 - 26} y={top - 24} width={x1 - x0 + 52} height={low - top + 48} rx={24} />
            {photons}
            <rect className="cathode" x={x0} y={top - 6} width={14} height={low - top + 12} rx={2} />
            <rect className="anode" x={x1} y={top - 6} width={10} height={low - top + 12} rx={2} />
            {electrons}
            <path className="lead" d={`M${x0} ${(top + low) / 2}H${x0 - 34}V${h - 32}H${amp === undefined ? x1 + 44 : `${w / 2 - 20}M${w / 2 + 20} ${h - 32}H${x1 + 44}`}V${(top + low) / 2}H${x1 + 10}`} />
            {amp !== undefined && (
              <>
                <circle className="dial" cx={w / 2} cy={h - 32} r={18} />
                <text className="letter" x={w / 2} y={h - 26} textAnchor="middle">
                  A
                </text>
                <text className="sim-small strong" x={w / 2 + 28} y={h - 40}>
                  {amp}
                </text>
              </>
            )}
            {U > 0 && (
              <text className="sim-small strong" x={x1 + 38} y={top - 34} textAnchor="end">
                − {fi(U, 2)} V
              </text>
            )}
            <text className="sim-small" x={x0 - 26} y={top - 34}>
              {metal}
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** A screen where particles arrive one by one. `n`: so far, `lines`: bright lines from the middle to the edge */
export function HitsView({ n, lines, tint = '#9fe3ff', height = 220, label }: { n: number; lines: number; tint?: string; height?: number; label: string }) {
  const all = useMemo(() => Array.from({ length: 3000 }, (_, i) => ({ x: landing(i, lines), y: dice(12, i) })), [lines])
  return (
    <Stage height={height} label={label} className="sim-night sim-quanta">
      {(w, h) => {
        const d = all
          .slice(0, n)
          .map((p) => `M${(w / 2 + p.x * (w / 2 - 8)).toFixed(1)} ${(10 + p.y * (h - 20)).toFixed(1)}h0`)
          .join('')
        return <path className="hits" d={d} style={{ stroke: tint, strokeWidth: n < 60 ? 4.5 : n < 400 ? 3.4 : 2.6 }} />
      }}
    </Stage>
  )
}

export type Small = 'bacteria' | 'virus' | 'atoms'
/** What a microscope shows of something `size` nm wide with waves of `wave` nm: details smaller than the wave are lost. */
export function ScopeView({ what, wave, size, label }: { what: Small; wave: number; size: number; label: string }) {
  return (
    <Stage height={250} label={label} className="sim-night sim-quanta">
      {(w, h) => {
        const [cx, cy, r] = [w / 2, h / 2 - 6, 104]
        // the thing fills most of the picture; the blur is as wide as the wave
        const px = 150 / size
        const blur = Math.min(60, 0.45 * wave * px)
        const id = `scope-${what}`
        return (
          <>
            <defs>
              <clipPath id={id}>
                <circle cx={cx} cy={cy} r={r} />
              </clipPath>
            </defs>
            <circle className="eyepiece" cx={cx} cy={cy} r={r + 6} />
            <g clipPath={`url(#${id})`}>
              <rect x={cx - r} y={cy - r} width={2 * r} height={2 * r} fill="#0d2a33" />
              <g style={{ filter: blur > 0.3 ? `blur(${blur.toFixed(1)}px)` : undefined }} transform={`translate(${cx} ${cy})`}>
                {what === 'bacteria' && (
                  <>
                    <rect className="cell-body" x={-74} y={-30} width={148} height={60} rx={30} />
                    <path className="cell-line" d="M74 4q22-16 34 0t30-6M70 14q22 10 36 2t28 8" />
                    <ellipse className="cell-core" rx={34} ry={14} />
                    <circle className="cell-core" cx={-50} cy={8} r={4} />
                    <circle className="cell-core" cx={52} cy={-9} r={4} />
                  </>
                )}
                {what === 'virus' && (
                  <>
                    {Array.from({ length: 14 }, (_, i) => {
                      const a = (i / 14) * 2 * Math.PI
                      return (
                        <g key={i} transform={`rotate(${(a * 180) / Math.PI})`}>
                          <path className="cell-line" d="M54 0H72" />
                          <circle className="cell-core" cx={75} cy={0} r={5} />
                        </g>
                      )
                    })}
                    <circle className="cell-body" r={56} />
                    <path className="cell-line" d="M-30-8q10-18 22 0t22 0 20 4M-26 14q12-14 24 0t26-4" />
                  </>
                )}
                {what === 'atoms' &&
                  Array.from({ length: 49 }, (_, i) => {
                    const [c, k] = [(i % 7) - 3, Math.floor(i / 7) - 3]
                    return <circle key={i} className="atom-ball" cx={c * 34 + (k % 2 ? 17 : 0)} cy={k * 30} r={12} />
                  })}
              </g>
            </g>
            <path className="ruler" d={`M${cx - 75} ${h - 12}h150m0-5v10m-150-10v10`} />
            <text className="sim-small strong" x={cx + 84} y={h - 7}>
              {size >= 1000 ? `${fi(size / 1000)} µm` : `${fi(size, size < 10 ? 1 : 0)} nm`}
            </text>
          </>
        )
      }}
    </Stage>
  )
}
