import { useId, useMemo } from 'react'
import { fi } from '../format'
import { box, DYE, hydrogen, place, type Orbital } from '../physics/atom'
import { photon as energy } from '../physics/photon'
import { lightColour } from '../physics/radiation'
import { Stage } from '../player/Svg'
import { Packet, tone } from './photon'

const NM = 250
/** Every dot is one measurement of where the electron is. `R`: a circle around the nucleus, nm */
export function CloudView({ state, n, R, label }: { state: Orbital; n: number; R?: number; label: string }) {
  const all = useMemo(() => Array.from({ length: 3000 }, (_, i) => place(state, i)), [state])
  return (
    <Stage height={312} label={label} className="sim-night sim-quanta">
      {(w, h) => {
        const [cx, cy] = [w / 2, h / 2]
        const d = all
          .slice(0, n)
          .map((p) => `M${(cx + p.x * NM).toFixed(1)} ${(cy - p.y * NM).toFixed(1)}h0`)
          .join('')
        return (
          <>
            <path className="hits" d={d} style={{ stroke: '#7fc4ff', strokeWidth: n < 40 ? 5 : n < 400 ? 3.6 : 2.6, opacity: n < 400 ? 1 : 0.8 }} />
            <circle className="nucleus" cx={cx} cy={cy} r={3.6} />
            {R !== undefined && (
              <>
                <circle className="rim" cx={cx} cy={cy} r={R * NM} />
                <path className="rim" d={`M${cx} ${cy}l${R * NM * 0.707} ${R * NM * 0.707}`} />
              </>
            )}
            <path className="ruler" d={`M14 ${h - 16}h${0.2 * NM}m0-5v10m${-0.2 * NM}-10v10`} />
            <text className="sim-small strong" x={22 + 0.2 * NM} y={h - 11}>
              0,2 nm
            </text>
          </>
        )
      }}
    </Stage>
  )
}

const ZERO = 58
/** Height of an energy (eV) in the picture of hydrogen. Above −3,6 eV it is to scale; the long way down to the lowest level is cut short. */
const rung = (h: number) => {
  const per = (h - ZERO - 80) / 3.6
  const cut = ZERO + 3.6 * per
  return (E: number) => (E >= 0 ? ZERO - Math.min(48, 24 * E) : E >= -3.6 ? ZERO - per * E : h - 26 - ((E + 13.6) / 10) * (h - 26 - cut))
}
const ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x))
/**
 * The levels of hydrogen. `drop`: the electron falls from one level to another and a photon leaves; `hit`: a photon of
 * E eV comes to an atom on its lowest level. `t`: 0…1 of what happens.
 */
export function LevelsView({ at, drop, hit, t, secret, label }: {
  at: number
  drop?: { from: number; to: number; nm: number }
  hit?: { E: number; does: number | 'free' | 'through' }
  t: number
  /** the photon has not been sent yet: do not show how far it reaches */
  secret?: boolean
  label: string
}) {
  return (
    <Stage height={330} label={label} className="sim-night sim-quanta">
      {(w, h) => {
        const Y = rung(h)
        const [x0, x1] = [56, w - 78]
        const xm = (x0 + x1) / 2
        const dot = { x: xm, y: Y(hydrogen(at)) - 7 }
        let light = null
        let arrow = null
        if (drop) {
          const [a, b] = [Y(hydrogen(drop.from)), Y(hydrogen(drop.to))]
          const k = ease((t - 0.08) / 0.4)
          dot.y = a + (b - a) * k - 7
          if (t > 0.08) arrow = <path className="fall" d={`M${xm} ${a}V${a + (b - a) * k}`} style={{ stroke: tone(drop.nm) }} />
          if (t > 0.42 && t < 1) {
            const s = (t - 0.42) / 0.58
            light = <Packet x={xm + 24 + (w - xm + 40) * s} y={(a + b) / 2} nm={drop.nm} />
          }
        }
        if (hit) {
          const nm = 1240 / hit.E
          const [a, b] = [Y(hydrogen(1)), Y(hydrogen(1) + hit.E)]
          const s = t / 0.4
          if (!secret)
            arrow = (
              <>
                <path className="reach" d={`M${xm + 26} ${a}V${b}`} />
                <path className="reach tip" d={`M${xm + 21} ${b + 9}l5-9 5 9`} />
                <text className="sim-small strong" x={xm + 36} y={b < Y(-2.7) ? Y(-2.5) : a - 20}>
                  {fi(hit.E, 2)} eV
                </text>
              </>
            )
          if (t > 0 && (hit.does === 'through' ? t < 1 : s < 1)) light = <Packet x={-20 + (xm + 20) * s} y={a - 14} nm={nm} size={1.2} />
          if (hit.does !== 'through') {
            const k = ease((t - 0.4) / 0.32)
            const to = hit.does === 'free' ? b : Y(hydrogen(hit.does))
            dot.y = a + (to - a) * k - 7
            if (hit.does === 'free') dot.x = xm + Math.max(0, (t - 0.72) / 0.28) * (w - xm + 20)
          }
        }
        return (
          <>
            <rect className="freedom" x={x0} y={0} width={x1 - x0} height={ZERO} />
            <text className="sim-small" x={x0 + 8} y={20}>
              vapaa elektroni
            </text>
            <path className="rung zero" d={`M${x0} ${ZERO}H${x1}`} />
            <text className="sim-small" x={x1 + 8} y={ZERO + 4}>
              0 eV
            </text>
            {[1, 2, 3, 4, 5].map((n) => (
              <g key={n}>
                <path className="rung" d={`M${x0} ${Y(hydrogen(n))}H${x1}`} />
                <text className="sim-small" x={x0 - 8} y={Y(hydrogen(n)) + 4} textAnchor="end">
                  n = {n}
                </text>
                <text className="sim-small" x={x1 + 8} y={Y(hydrogen(n)) + 4}>
                  {fi(hydrogen(n), 2)} eV
                </text>
              </g>
            ))}
            <path className="cut" d={`M${x0 - 6} ${(Y(-3.6) + h - 26) / 2 + 4}${'q5-7 10 0t10 0'.repeat(Math.ceil((x1 - x0) / 20))}`} />
            {arrow}
            {light}
            <circle className="electron" cx={dot.x} cy={dot.y} r={6.5} />
          </>
        )
      }}
    </Stage>
  )
}

const [FROM, TO] = [390, 710]
const SCALE = [400, 450, 500, 550, 600, 650, 700]
/** The light that can be seen as a strip. `dark`: all colours, with the lines missing from them; else only the lines. */
export function LinesView({ lines, dark, name, label }: { lines: [nm: number, bright: number][]; dark?: boolean; name?: string; label: string }) {
  const id = useId()
  return (
    <Stage height={name ? 92 : 72} label={label} className="sim-lines">
      {(w) => {
        const X = (nm: number) => 10 + ((nm - FROM) / (TO - FROM)) * (w - 20)
        const y = name ? 24 : 4
        return (
          <>
            <defs>
              <linearGradient id={id}>
                {Array.from({ length: 33 }, (_, i) => (
                  <stop key={i} offset={`${(i / 32) * 100}%`} stopColor={lightColour(FROM + (i / 32) * (TO - FROM))} />
                ))}
              </linearGradient>
            </defs>
            {name && (
              <text className="sim-small strong" x={10} y={15}>
                {name}
              </text>
            )}
            <rect className="strip" x={10} y={y} width={w - 20} height={42} rx={4} style={dark ? { fill: `url(#${id})` } : undefined} />
            {lines
              .filter(([nm]) => nm > FROM && nm < TO)
              .map(([nm, bright]) => (
                <rect key={nm} x={X(nm) - 1.6} y={y} width={3.2} height={42} style={dark ? { fill: '#05070c', opacity: 0.25 + 0.7 * bright } : { fill: lightColour(nm), opacity: 0.35 + 0.65 * bright }} />
              ))}
            {SCALE.map((nm) => (
              <g key={nm}>
                <path className="tick" d={`M${X(nm)} ${y + 42}v5`} />
                {(w > 460 || nm % 100 === 0) && (
                  <text className="sim-small" x={X(nm) + (nm === 700 ? 10 : 0)} y={y + 60} textAnchor={nm === 700 ? 'end' : 'middle'}>
                    {nm === 700 ? '700 nm' : nm}
                  </text>
                )}
              </g>
            ))}
          </>
        )
      }}
    </Stage>
  )
}

const LOW = [0, 0.085, 0.17, 0.26, 0.35]
const HIGH = [2.4, 2.52, 2.65, 2.79, 2.93, 3.08, 3.22, 3.37]
/** A bright vest under a lamp, and what happens in its dye. `t`: 0…1 */
export function GlowView({ nm, t, glows, label }: { nm: number; t: number; glows: boolean; label: string }) {
  const E = energy(nm)
  return (
    <Stage height={290} label={label} className="sim-night sim-quanta">
      {(w, h) => {
        const side = Math.min(190, w * 0.4)
        const cx = side / 2 + 4
        const Y = (e: number) => h - 26 - e * ((h - 62) / 3.4)
        const [x0, x1] = [side + 26, w - 12]
        const xm = (x0 + x1) / 2
        const top = HIGH.reduce((a, b) => (Math.abs(b - E) < Math.abs(a - E) ? b : a))
        const steps = HIGH.filter((e) => e <= top).reverse()
        // where the electron is
        let e = 0
        if (glows && t > 0.3) {
          if (t < 0.4) e = top * ease((t - 0.3) / 0.1)
          else if (t < 0.6) e = steps[Math.min(steps.length - 1, Math.floor(((t - 0.4) / 0.2) * steps.length))]
          else if (t < 0.68) e = DYE.band + (DYE.low - DYE.band) * ease((t - 0.6) / 0.08)
          else e = t < 0.8 ? DYE.low : t < 0.86 ? LOW[1] : 0
        }
        const lit = glows && t > 0.6
        const cloth = lit ? '#dcff3f' : nm > 600 ? '#8c2415' : '#6f7a3a'
        const s = side / 150
        return (
          <>
            <path className="bulb-lamp" d={`M${cx - 18} 0h36l8 15h-52z`} style={{ fill: tone(nm) }} />
            {t > 0 && t < 0.32 && <Packet x={cx} y={20 + 60 * (t / 0.3)} nm={nm} a={90} size={1.1} />}
            {lit && <ellipse className="halo" cx={cx} cy={h / 2 + 30} rx={78 * s} ry={104 * s} />}
            <g transform={`translate(${cx} ${h / 2 + 30}) scale(${s})`}>
              <path className="vest" d="M-26-86L-50-72Q-40-40-52-22L-54 84H54L52-22Q40-40 50-72L26-86Q14-40 0-26Q-14-40-26-86z" style={{ fill: cloth }} />
              <path className="reflector" d="M-53 20H53M-54 54H54" />
              <path className="zip" d="M0-26V84" />
            </g>
            {LOW.map((l) => (
              <path key={l} className="rung fine" d={`M${x0} ${Y(l)}H${x1}`} />
            ))}
            {HIGH.map((l) => (
              <path key={l} className="rung fine" d={`M${x0} ${Y(l)}H${x1}`} />
            ))}
            <text className="sim-small" x={x0} y={h - 8}>
              alin energia
            </text>
            {t > 0 && t < (glows ? 0.32 : 0.75) && <Packet x={x0 - 10 + (xm - x0 + 4) * (t / 0.3)} y={Y(0) - 32} nm={nm} size={1.1} />}
            {glows && t > 0.4 && (
              <>
                <path className="fall" d={`M${xm - 24} ${Y(0)}V${Y(top)}m-5 9l5-9 5 9`} style={{ stroke: tone(nm) }} />
                <text className="sim-small hot" x={x1} y={Y(DYE.band) + 18} textAnchor="end">
                  {top - DYE.band > 0.1 ? 'pieni askel: lämpöä' : ''}
                </text>
              </>
            )}
            {glows && t > 0.62 && <path className="fall" d={`M${xm} ${Y(DYE.band)}V${Y(DYE.low)}m-5-9l5 9 5-9`} style={{ stroke: tone(555) }} />}
            {glows && t > 0.62 && t < 1 && <Packet x={xm + 26 + (w - xm) * ((t - 0.62) / 0.38)} y={Y(1.2)} nm={555} size={1.1} />}
            <circle className="electron" cx={xm} cy={Y(e) - 6} r={6} />
          </>
        )
      }}
    </Stage>
  )
}

/** Photons pass a row of atoms. `atoms`: on the upper level or not, `counts`: photons after each atom, `t`: 0…1 */
export function LaserView({ atoms, counts, t, told, label }: { atoms: boolean[]; counts: number[]; t: number; told: boolean; label: string }) {
  const N = atoms.length
  return (
    <Stage height={280} label={label} className="sim-night sim-quanta">
      {(w, h) => {
        const [x0, dx] = [58, (w - 80) / (N - 1)]
        const at = t * (N + 3.4) - 1.6
        const head = x0 + at * dx
        const past = Math.max(0, Math.min(N, Math.floor(at + 1)))
        const n = counts[past]
        const [up, low] = [h - 74, h - 34]
        const mid = 94
        return (
          <>
            {Array.from({ length: n }, (_, i) => {
              let d = ''
              for (let x = -64; x <= 0; x += 2) d += `${d ? 'L' : 'M'}${(head + x).toFixed(1)} ${(mid + (i - (n - 1) / 2) * 8 + 3.2 * Math.sin((x / 13) * 2 * Math.PI)).toFixed(1)}`
              return <path key={i} className="photon" d={d} style={{ stroke: '#ff5b4a' }} />
            })}
            {told && t > 0 && (
              <text className="count" x={Math.max(26, Math.min(w - 22, head - 32))} y={mid - 4 * n - 9} textAnchor="middle">
                {n}
              </text>
            )}
            {atoms.map((a, i) => {
              const used = past > i && counts[i] > 0
              const high = used ? !a : a
              return (
                <g key={i} className={`mini${used && at - i < 0.8 ? ' now' : ''}`}>
                  <path d={`M${x0 + i * dx - 9} ${up}h18M${x0 + i * dx - 9} ${low}h18`} />
                  <circle className="electron" cx={x0 + i * dx} cy={(high ? up : low) - 6} r={5} />
                </g>
              )
            })}
            <text className="sim-small" x={4} y={up + 4}>
              ylätila
            </text>
            <text className="sim-small" x={4} y={low + 4}>
              alatila
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** An electron in a box L nm wide: half waves that fit, and the light when it falls from 2 to 1. */
export function BoxView({ L, nm, told, label }: { L: number; nm: number; /** energies may be shown */ told: boolean; label: string }) {
  return (
    <Stage height={310} label={label} className="sim-night sim-quanta">
      {(w, h) => {
        const k = Math.min(w - 150, 400) / 0.95
        const cx = w / 2 - 26
        const [a, b] = [cx - (L * k) / 2, cx + (L * k) / 2]
        const base = h - 44
        const Y = (E: number) => base - E * ((base - 34) / 4.3)
        const levels = [1, 2, 3].filter((n) => box(n, L) < 4.35)
        return (
          <>
            <path className="well" d={`M${a} 12V${base}H${b}V12`} />
            {levels.map((n) => {
              const y = Y(box(n, L))
              let d = ''
              for (let i = 0; i <= 48; i++) d += `${d ? 'L' : 'M'}${(a + ((b - a) * i) / 48).toFixed(1)} ${(y - 12 * Math.sin((n * Math.PI * i) / 48)).toFixed(1)}`
              return (
                <g key={n}>
                  <path className="rung fine" d={`M${a} ${y}H${b}`} />
                  <path className="standing" d={d} />
                  <text className="sim-small" x={b + 8} y={y + 4}>
                    n = {n}
                    {told ? `: ${fi(box(n, L), 2)} eV` : ''}
                  </text>
                </g>
              )
            })}
            <path className="fall" d={`M${a + (b - a) * 0.75} ${Y(box(2, L)) + 14}V${Y(box(1, L)) - 2}m-5-9l5 9 5-9`} style={{ stroke: tone(nm) }} />
            <Packet x={Math.max(30, a - 34)} y={(Y(box(2, L)) + Y(box(1, L))) / 2} nm={nm} size={1.3} />
            <path className="ruler" d={`M${a} ${h - 24}H${b}m0-5v10M${a} ${h - 29}v10`} />
            <text className="sim-small strong" x={b + 8} y={h - 19}>
              {fi(L, 2)} nm
            </text>
          </>
        )
      }}
    </Stage>
  )
}
