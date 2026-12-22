import { fi } from '../format'
import { bundle, fibreWalls, heavyGlass, prism, reflected, refract } from '../physics/optics'
import { lightColour } from '../physics/radiation'
import { Grab, Stage } from '../player/Svg'

const RAD = Math.PI / 180
/** Tints of what light goes through */
export const TINT: { [k: string]: string } = { ilma: 'air', vesi: 'water', lasi: 'glass', muovi: 'plastic', timantti: 'diamond', kvartsi: 'glass', safiiri: 'diamond', etanoli: 'water' }

/** A circle of degrees around the point where light meets a surface; 0 is the normal. `half`: only over the surface */
function Degrees({ x, y, r, half }: { x: number; y: number; r: number; half?: boolean }) {
  const list = Array.from({ length: half ? 19 : 36 }, (_, i) => (half ? -90 + i * 10 : i * 10))
  return (
    <g className="degrees">
      {list.map((a) => {
        const [s, c] = [Math.sin(a * RAD), Math.cos(a * RAD)]
        const big = a % 30 === 0
        return <path key={a} d={`M${x + r * s} ${y - r * c}L${x + (r - (big ? 11 : 6)) * s} ${y - (r - (big ? 11 : 6)) * c}`} />
      })}
    </g>
  )
}
const Laser = ({ x, y, a }: { x: number; y: number; a: number }) => (
  <g className="laser-box" transform={`translate(${x} ${y}) rotate(${a})`}>
    <rect x={-46} y={-10} width={46} height={20} rx={4} />
    <rect className="mouth" x={-3} y={-5} width={6} height={10} />
  </g>
)

/** A laser, a flat mirror and something to hit. Angles from the normal */
export function MirrorView({ a, target, onAim, hidden, label }: { a: number; /** where the mouse sits */ target: number; onAim?: (a: number, live: boolean) => void; /** the reflected ray is not seen yet */ hidden?: boolean; label: string }) {
  return (
    <Stage height={(w) => Math.min(300, w * 0.62 + 40)} label={label} className="sim-optics">
      {(w, h) => {
        const [cx, cy] = [w / 2, h - 44]
        const R = Math.min(cy - 26, w / 2 - 44)
        const at = (deg: number, r: number) => ({ x: cx + r * Math.sin(deg * RAD), y: cy - r * Math.cos(deg * RAD) })
        const p = at(-a, R)
        const q = at(a, hidden ? 0 : R * 1.6)
        const t = at(target, R + 17)
        const hit = Math.abs(a - target) < 1.6 && !hidden
        return (
          <>
            <Degrees x={cx} y={cy} r={R} half />
            {[-60, -30, 30, 60].map((v) => (
              <text key={v} className="sim-small" x={at(v, R - 24).x} y={at(v, R - 24).y + 5} textAnchor="middle">
                {Math.abs(v)}°
              </text>
            ))}
            <path className="normal" d={`M${cx} ${cy}V${cy - R - 12}`} />
            <text className="sim-small" x={cx + 6} y={cy - R - 2}>
              normaali
            </text>
            <rect className="mirror" x={cx - R - 30} y={cy} width={2 * R + 60} height={9} />
            <path className="hatch" d={Array.from({ length: Math.floor((2 * R + 60) / 13) }, (_, i) => `M${cx - R - 26 + i * 13} ${cy + 9}l-7 9`).join('')} />
            <g className={hit ? 'cheese hit' : 'cheese'} transform={`translate(${t.x} ${t.y})`}>
              <path d="M-14 9L14 9 14-2-6-11z" />
              <circle cx={3} cy={3} r={3} />
              <circle cx={-6} cy={4} r={2} />
            </g>
            <path className="beam" d={`M${p.x} ${p.y}L${cx} ${cy}`} />
            {!hidden && <path className="beam" d={`M${cx} ${cy}L${q.x} ${q.y}`} />}
            <Laser x={p.x} y={p.y} a={90 - a} />
            {onAim && <Grab x={p.x} y={p.y} r={34} value={a} onMove={(now) => onAim(Math.atan2(cx - now.x, cy - now.y) / RAD, true)} onEnd={() => onAim(a, false)} />}
          </>
        )
      }}
    </Stage>
  )
}

/**
 * Light meets the border of two materials. `under`: it comes from below. `a`: the angle to the normal; the degrees of
 * both rays can be read from the circle.
 */
export function BorderView({ a, n1, n2, name1, name2, under, onAim, secret, colour = '#ff3b30', height = 300, label }: {
  a: number
  n1: number
  n2: number
  name1: string
  name2: string
  under?: boolean
  onAim?: (a: number, live: boolean) => void
  /** the ray on the other side is not told yet */
  secret?: boolean
  colour?: string
  height?: number
  label: string
}) {
  return (
    <Stage height={height} label={label} className="sim-optics">
      {(w, h) => {
        const [cx, cy] = [w / 2, h / 2]
        const R = Math.min(h / 2 - 12, w / 2 - 12)
        const k = under ? -1 : 1
        const at = (deg: number, r: number, side: 1 | -1) => ({ x: cx + r * Math.sin(deg * RAD), y: cy - side * k * r * Math.cos(deg * RAD) })
        const b = refract(a, n1, n2)
        const back = reflected(a, n1, n2)
        const [p, r, t] = [at(-a, R - 6, 1), at(a, R - 6, 1), at(b, R - 6, -1)]
        const [top, low] = under ? [name2, name1] : [name1, name2]
        const L = 48
        const m = at(-a, R - 6 - L, 1)
        return (
          <>
            <rect className={`medium ${TINT[top] ?? 'air'}`} width={w} height={cy} />
            <rect className={`medium ${TINT[low] ?? 'glass'}`} y={cy} width={w} height={h - cy} />
            <path className="surface" d={`M0 ${cy}H${w}`} />
            <Degrees x={cx} y={cy} r={R} />
            <path className="normal" d={`M${cx} ${cy - R}V${cy + R}`} />
            <text className="sim-small strong" x={10} y={18}>
              {top}
            </text>
            <text className="sim-small strong" x={10} y={h - 10}>
              {low}
            </text>
            <path className="beam" style={{ stroke: colour }} d={`M${m.x} ${m.y}L${cx} ${cy}`} />
            {!secret && <path className="beam" style={{ stroke: colour, opacity: Math.max(0.12, Math.sqrt(back)) }} d={`M${cx} ${cy}L${r.x} ${r.y}`} />}
            {!secret && !Number.isNaN(b) && <path className="beam" style={{ stroke: colour, opacity: Math.max(0.15, Math.sqrt(1 - back)) }} d={`M${cx} ${cy}L${t.x} ${t.y}`} />}
            <Laser x={m.x} y={m.y} a={(under ? -1 : 1) * (90 - a)} />
            {onAim && <Grab x={(p.x + m.x) / 2} y={(p.y + m.y) / 2} r={36} value={a} onMove={(now) => onAim(Math.atan2(cx - now.x, k * (cy - now.y)) / RAD, true)} onEnd={() => onAim(a, false)} />}
          </>
        )
      }}
    </Stage>
  )
}

/** Crests of a wave that slow down at a border. `t`: periods */
export function CrestView({ a, n, t, name, label }: { a: number; n: number; t: number; name: string; label: string }) {
  return (
    <Stage height={270} label={label} className="sim-optics">
      {(w, h) => {
        const cy = h * 0.48
        const cx = w * 0.42
        const L = 34
        const b = refract(a, 1, n)
        const [s1, c1, s2, c2] = [Math.sin(a * RAD), Math.cos(a * RAD), Math.sin(b * RAD), Math.cos(b * RAD)]
        const wide = 70
        const count = 26
        const up = []
        const down = []
        // crests of the beam: at right angles to its way, `wide` to each side
        for (let i = -count; i <= count; i++) {
          // distance of the crest along the beam from the point where its middle meets the border
          const d = (i + (t % 1)) * L
          const cut = (x: number, y: number) => y < cy
          const seg = (sx: number, sy: number, ux: number, uy: number, keep: (x: number, y: number) => boolean) => {
            // the part of the crest on this side of the border
            const pts = []
            for (let q = -wide; q <= wide; q += 2) {
              const [x, y] = [sx + ux * q, sy + uy * q]
              if (keep(x, y)) pts.push(`${x.toFixed(1)} ${y.toFixed(1)}`)
            }
            return pts.length > 1 ? `M${pts[0]}L${pts[pts.length - 1]}` : ''
          }
          up.push(seg(cx + d * s1, cy + d * c1, c1, -s1, cut))
          const e = d / n
          // the beam under the border is wider or narrower: its crests end on the same edges
          const k = c2 / c1
          const long = (sx: number, sy: number) => {
            const pts = []
            for (let q = -wide * k; q <= wide * k; q += 2) {
              const [x, y] = [sx + c2 * q, sy - s2 * q]
              if (y >= cy) pts.push(`${x.toFixed(1)} ${y.toFixed(1)}`)
            }
            return pts.length > 1 ? `M${pts[0]}L${pts[pts.length - 1]}` : ''
          }
          down.push(long(cx + e * s2, cy + e * c2))
        }
        return (
          <>
            <rect className="medium air" width={w} height={cy} />
            <rect className={`medium ${TINT[name] ?? 'glass'}`} y={cy} width={w} height={h - cy} />
            <path className="surface" d={`M0 ${cy}H${w}`} />
            <path className="crest" d={up.join('')} />
            <path className="crest" d={down.join('')} />
            <path className="beam thin" d={`M${cx - 300 * s1} ${cy - 300 * c1}L${cx} ${cy}L${cx + 300 * s2} ${cy + 300 * c2}`} />
            <text className="sim-small strong" x={w - 10} y={20} textAnchor="end">
              ilma
            </text>
            <text className="sim-small strong" x={w - 10} y={h - 10} textAnchor="end">
              {name}
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** A lamp on the bottom of a pool: only the rays inside a circle get out. `d`, `r`: m */
export function PoolView({ d, r, n, told, label }: { d: number; /** the radius of the bright circle */ r: number; n: number; told: boolean; label: string }) {
  return (
    <Stage height={250} label={label} className="sim-night sim-optics">
      {(w, h) => {
        const y0 = 78
        const px = Math.min((w / 2 - 20) / (r * 1.28), (h - y0 - 22) / d)
        const [cx, low] = [w / 2, y0 + d * px]
        const limit = Math.asin(1 / n) / RAD
        return (
          <>
            <rect className="medium water" y={y0} width={w} height={h - y0} />
            <path className="surface" d={`M0 ${y0}H${w}`} />
            {[-64, -57, -40, -28, -14, 0, 14, 28, 40, 57, 64].map((a) => {
              const x = cx + (low - y0) * Math.tan(a * RAD)
              const out = Math.abs(a) < limit
              if (Math.abs(x - cx) > w) return null
              const b = out ? refract(a, n, 1) * RAD : a * RAD
              const L = 90
              return (
                <g key={a} className={out ? 'glow-ray' : 'glow-ray back'}>
                  <path d={`M${cx} ${low}L${x} ${y0}`} />
                  <path d={`M${x} ${y0}L${x + L * Math.sin(b)} ${y0 + (out ? -1 : 1) * L * Math.cos(b)}`} />
                </g>
              )
            })}
            {told && (
              <>
                <path className="bright" d={`M${cx - r * px} ${y0}H${cx + r * px}`} />
                <path className="measure" d={`M${cx} ${y0 - 14}H${cx + r * px}M${cx} ${y0 - 20}v12M${cx + r * px} ${y0 - 20}v12`} />
                <text className="sim-small strong halo-text" x={cx + (r * px) / 2} y={y0 - 24} textAnchor="middle">
                  r = {fi(r, 1)} m
                </text>
              </>
            )}
            <circle className="pool-lamp" cx={cx} cy={low} r={8} />
            <path className="measure" d={`M22 ${y0}V${low}M16 ${y0}h12M16 ${low}h12`} />
            <text className="sim-small strong" x={34} y={(y0 + low) / 2 + 5}>
              {fi(d, 1)} m
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** Light in a bent fibre. `a`: degrees to the axis at the start */
export function FibreView({ a, turn, limit, label }: { a: number; turn: number; limit: number; label: string }) {
  return (
    <Stage height={260} label={label} className="sim-night sim-optics">
      {(w, h) => {
        const { up, low } = fibreWalls(turn)
        const run = bundle(a, turn, limit)
        const all = [...up, ...low]
        const [x0, x1] = [Math.min(...all.map((p) => p.x)), Math.max(...all.map((p) => p.x))]
        const [y0, y1] = [Math.min(...all.map((p) => p.y)), Math.max(...all.map((p) => p.y))]
        const px = Math.min((w - 40) / (x1 - x0), (h - 40) / (y1 - y0), 44)
        const [ox, oy] = [(w - (x1 - x0) * px) / 2 - x0 * px, (h - (y1 - y0) * px) / 2 - y0 * px]
        const P = (p: { x: number; y: number }) => `${(ox + p.x * px).toFixed(1)} ${(oy + p.y * px).toFixed(1)}`
        const end = { x: (up[up.length - 1].x + low[low.length - 1].x) / 2, y: (up[up.length - 1].y + low[low.length - 1].y) / 2 }
        return (
          <>
            <path className="fibre-body" d={`M${up.map(P).join('L')}L${[...low].reverse().map(P).join('L')}z`} />
            {run.through && <circle className="spark" cx={ox + end.x * px} cy={oy + end.y * px} r={20} />}
            {run.rays.map((r, i) => r.leak && <circle key={i} className="spark leak" cx={ox + r.leak.x * px} cy={oy + r.leak.y * px} r={22} />)}
            {run.rays.map((r, i) => (
              <path key={i} className="beam green" d={`M${r.path.map(P).join('L')}`} />
            ))}
          </>
        )
      }}
    </Stage>
  )
}

const COLOURS = [400, 420, 440, 460, 480, 500, 520, 545, 570, 590, 610, 630, 650, 675, 700]
/** White light goes through a prism. `a`: angle to the normal of the first side; `only`: one colour, nm */
export function PrismView({ a, only, hidden, label }: { a: number; only?: number; /** the colours are not seen yet */ hidden?: boolean; label: string }) {
  return (
    <Stage height={270} label={label} className="sim-night sim-optics">
      {(w, h) => {
        const side = Math.min(190, w * 0.44)
        const [ox, oy] = [w * 0.36 - side * 0.1, h * 0.5]
        const X = (p: { x: number; y: number }) => `${(ox + p.x * side).toFixed(1)} ${(oy + p.y * side).toFixed(1)}`
        const H = Math.sqrt(3) / 4
        const way = { x: Math.cos((30 - a) * RAD), y: Math.sin((30 - a) * RAD) }
        const far = 4
        return (
          <>
            <path className="prism" d={`M${X({ x: 0.25, y: -H })}L${X({ x: 0.75, y: H })}L${X({ x: -0.25, y: H })}z`} />
            <path className="white-beam" d={`M${X({ x: -way.x * far, y: -way.y * far })}L${X({ x: 0, y: 0 })}`} style={only ? { stroke: lightColour(only) } : undefined} />
            {!hidden &&
              (only ? [only] : COLOURS).map((nm) => {
                const r = prism(a, heavyGlass(nm))
                const last = r.path[r.path.length - 1]
                return (
                  <g key={nm} className="colour-ray" style={{ stroke: lightColour(nm) }}>
                    <path d={`M${r.path.map(X).join('L')}`} />
                    {r.out && <path className="wide" d={`M${X(last)}L${X({ x: last.x + r.out.x * far, y: last.y + r.out.y * far })}`} />}
                  </g>
                )
              })}
          </>
        )
      }}
    </Stage>
  )
}
