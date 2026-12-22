import { fi } from '../format'
import { bend, cyclotron, look, screw, selector, type Vec } from '../physics/particle'
import { Arrow, Stage } from '../player/Svg'
import { Ball } from './electro'

/** A field at right angles to the page: crosses go away from the viewer, dots come nearer. */
export function Marks({ x0, y0, x1, y1, into, step = 34 }: { x0: number; y0: number; x1: number; y1: number; into: boolean; step?: number }) {
  const [nx, ny] = [Math.max(1, Math.round((x1 - x0) / step)), Math.max(1, Math.round((y1 - y0) / step))]
  let d = ''
  const dots = []
  for (let i = 0; i < nx; i++)
    for (let k = 0; k < ny; k++) {
      const [x, y] = [x0 + ((i + 0.5) / nx) * (x1 - x0), y0 + ((k + 0.5) / ny) * (y1 - y0)]
      if (into) d += `M${(x - 4).toFixed(1)} ${(y - 4).toFixed(1)}l8 8m0-8l-8 8`
      else dots.push(<circle key={`${i} ${k}`} cx={x} cy={y} r={2.9} />)
    }
  return (
    <g className="sim-pagefield">
      {d && <path d={d} />}
      {dots}
    </g>
  )
}

/** Three vectors in space, seen from a side that can be turned. The page is a pale square. */
export function SpaceView({ v, B, F, turn, tilt = 20, first = 'v', label }: { v: Vec; B: Vec; /** left out: not told yet */ F?: Vec; turn: number; tilt?: number; /** what the thumb shows: v, or I for a wire */ first?: 'v' | 'I'; label: string }) {
  return (
    <Stage height={196} label={label} className="sim-vacuum">
      {(w, h) => {
        const [cx, cy] = [w / 2, h / 2 + 4]
        const L = 74
        const at = (p: Vec, k = L) => {
          const q = look(p, turn, tilt)
          return { x: cx + q.x * k, y: cy - q.y * k, z: q.z }
        }
        const page = ([[-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0]] as Vec[]).map((p) => at(p, 78))
        const o = at([0, 0, 0])
        const list = [
          { p: v, kind: 'v' as const, label: first },
          { p: B, kind: 'N' as const, label: 'B' },
          ...(F && Math.hypot(...F) > 0 ? [{ p: F, kind: 'pull' as const, label: 'F' }] : []),
        ]
          .map((x) => ({ ...x, at: at(x.p) }))
          .sort((a, b) => a.at.z - b.at.z)
        // those behind the page are drawn before it
        const arrow = (a: (typeof list)[number]) => <Arrow key={a.label} x={o.x} y={o.y} dx={a.at.x - o.x} dy={a.at.y - o.y} kind={a.kind} label={a.label} bar={a.label !== 'I'} />
        return (
          <>
            {list.filter((a) => a.at.z < -0.05).map(arrow)}
            <path className="page" d={`M${page.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}z`} />
            {list.filter((a) => a.at.z >= -0.05).map(arrow)}
            <circle className="origin" cx={o.x} cy={o.y} r={4} />
          </>
        )
      }}
    </Stage>
  )
}

/** A particle flies from the left into a field. `q`: its charge, `s`: 0…1 of the way */
export function ThrowView({ q, into, s, force, label }: { q: number; into: boolean; s: number; /** the arrow of the force is seen */ force: boolean; label: string }) {
  return (
    <Stage height={270} label={label} className="sim-vacuum">
      {(w, h) => {
        const [x0, x1] = [w * 0.24, w * 0.86]
        const mid = h / 2
        const R = 0.7 * h
        const up = q === 0 ? 0 : (q > 0) === into ? 1 : -1
        // out through the upper or the lower edge
        const end = Math.acos(1 - mid / R)
        const straight = x0 - 20
        const whole = straight + (up ? R * end : w - 30 - x0)
        const at = (d: number) => {
          if (d <= straight || !up) return { x: 20 + d, y: mid, a: 0 }
          const a = (d - straight) / R
          return { x: x0 + R * Math.sin(a), y: mid - up * R * (1 - Math.cos(a)), a: up * a }
        }
        const now = at(s * whole)
        const path = Array.from({ length: 60 }, (_, i) => at((i / 59) * s * whole))
        const inside = now.x > x0 && now.x < x1
        return (
          <>
            <rect className="region" x={x0} y={0} width={x1 - x0} height={h} />
            <Marks x0={x0} y0={0} x1={x1} y1={h} into={into} />
            <path className="trail" d={`M${path.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}`} />
            <Arrow x={now.x} y={now.y} dx={52 * Math.cos(now.a)} dy={-52 * Math.sin(now.a)} kind="v" label="v" at={up < 0 ? 'other' : 'side'} />
            {force && inside && up !== 0 && <Arrow x={now.x} y={now.y} dx={-up * 48 * Math.sin(now.a)} dy={-up * 48 * Math.cos(now.a)} kind="pull" label="F" />}
            <Ball x={now.x} y={now.y} q={q} r={q < 0 ? 9 : 12} />
          </>
        )
      }}
    </Stage>
  )
}

/** A proton goes round in a field out of the page. Lengths in cm: the picture is at least 32 by 26. */
export function RoundView({ r, old, turn, secret, label }: { r: number; /** the circle to compare with */ old?: number; /** how much of the circle has been drawn, 0…1 */ turn: number; secret?: boolean; label: string }) {
  return (
    <Stage height={(w) => Math.min(330, Math.max(224, (w / 32) * 26))} label={label} className="sim-vacuum">
      {(w, h) => {
        const px = Math.min(w / 32, h / 26)
        const [x0, mid] = [w / 2 - 13 * px, h / 2]
        const a = turn * 2 * Math.PI
        const at = (b: number) => [x0 + r * px * (1 - Math.cos(b)), mid - r * px * Math.sin(b)]
        const [x, y] = at(a)
        const arc = Array.from({ length: 73 }, (_, i) => at((i / 72) * a).map((v) => v.toFixed(1)).join(' ')).join('L')
        return (
          <>
            <rect className="region" width={w} height={h} />
            <Marks x0={0} y0={0} x1={w} y1={h} into={false} />
            {old && <circle className="trail old" cx={x0 + old * px} cy={mid} r={old * px} />}
            {turn > 0 && <path className="trail" d={`M${arc}`} />}
            {turn > 0 && !secret && (
              <>
                <path className="measure" d={`M${x0 + r * px} ${mid}H${x0 + 2 * r * px}`} />
                <circle className="origin" cx={x0 + r * px} cy={mid} r={3} />
                <text className="sim-small strong" x={x0 + r * px} y={mid - 9} textAnchor="middle">
                  r = {fi(r, 1)} cm
                </text>
              </>
            )}
            <Arrow x={x} y={y} dx={44 * Math.sin(a)} dy={-44 * Math.cos(a)} kind="v" label="v" at="other" />
            <Arrow x={x} y={y} dx={40 * Math.cos(a)} dy={40 * Math.sin(a)} kind="pull" />
            <Ball x={x} y={y} q={1} r={10} />
          </>
        )
      }}
    </Stage>
  )
}

/** An electron between two plates, or in a magnetic field of the same size. Lengths in cm, `s`: 0…1 of the way through */
export function AcrossView({ field, l, half, y, s, r, label }: { field: 'E' | 'B'; l: number; /** cm from the middle to a plate */ half: number; /** cm aside at the end, in the electric field */ y: number; s: number; /** cm, of the circle */ r: number; label: string }) {
  return (
    <Stage height={(w) => Math.min(300, ((w - 90) / (l + 1.6)) * (2 * half) + 62)} label={label} className="sim-vacuum sim-condenser">
      {(w, h) => {
        const px = Math.min((w - 90) / (l + 1.6), (h - 62) / (2 * half))
        const x0 = (w - (l + 1.6) * px) / 2 + 0.6 * px
        const [x1, mid] = [x0 + l * px, h / 2]
        const [top, low] = [mid - half * px, mid + half * px]
        const lift = (u: number) => (field === 'E' ? y * (u / l) ** 2 : bend(u, r))
        const slope = field === 'E' ? (2 * y) / l : l / Math.sqrt(r * r - l * l)
        const at = (u: number) => (u <= l ? { x: x0 + u * px, y: mid - lift(u) * px } : { x: x0 + u * px, y: mid - (lift(l) + slope * (u - l)) * px })
        const u = s * l
        const now = at(u)
        const dir = Math.atan2(u <= l ? (field === 'E' ? (2 * y * u) / (l * l) : u / Math.sqrt(r * r - u * u)) : slope, 1)
        const path = [`${x0 - 0.6 * px} ${mid}`, ...Array.from({ length: 50 }, (_, i) => at((i / 49) * u)).map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`)]
        return (
          <>
            <rect className="region" x={x0} y={top} width={l * px} height={low - top} />
            {field === 'B' && <Marks x0={x0} y0={top} x1={x1} y1={low} into={false} />}
            {field === 'E' && (
              <>
                {Array.from({ length: 7 }, (_, i) => x0 + ((i + 0.5) / 7) * (x1 - x0)).map((x) => (
                  <g key={x} className="fieldline">
                    <path d={`M${x} ${top}V${low}`} />
                    <path className="tip" d="M-4.500-5L0 5L4.500-5z" transform={`translate(${x} ${mid + 26})`} />
                  </g>
                ))}
                <rect className="plate plus" x={x0} y={top - 13} width={x1 - x0} height={13} rx={2} />
                <rect className="plate minus" x={x0} y={low} width={x1 - x0} height={13} rx={2} />
                <path className="mark" d={Array.from({ length: 7 }, (_, i) => x0 + ((i + 0.5) / 7) * (x1 - x0)).map((x) => `M${x - 3.5} ${top - 6.5}h7M${x} ${top - 10}v7M${x - 3.5} ${low + 6.5}h7`).join('')} />
              </>
            )}
            <path className="trail" d={`M${path.join('L')}`} />
            <Arrow x={now.x} y={now.y} dx={50 * Math.cos(dir)} dy={-50 * Math.sin(dir)} kind="v" label="v" at="other" />
            {s > 0 && s < 1 && <Arrow x={now.x} y={now.y} dx={field === 'E' ? 0 : -40 * Math.sin(dir)} dy={field === 'E' ? -40 : -40 * Math.cos(dir)} kind="pull" />}
            <Ball x={now.x} y={now.y} q={-1} r={9} />
            <path className="measure" d={`M${x0} ${low + 22}H${x1}M${x0} ${low + 16}v12M${x1} ${low + 16}v12`} />
          </>
        )
      }}
    </Stage>
  )
}

/** Crossed fields between two plates and a wall with a hole. Lengths in mm; the picture is stretched upwards. */
export function SelectorView({ v, field, B, q, m, l, d, t, label }: { v: number; field: number; B: number; q: number; m: number; l: number; d: number; /** s */ t: number; label: string }) {
  return (
    <Stage height={250} label={label} className="sim-vacuum sim-condenser">
      {(w, h) => {
        const [x0, x1] = [58, w - 44]
        const [top, low] = [38, h - 38]
        const mid = (top + low) / 2
        const [px, py] = [(x1 - x0) / l, (low - top) / d]
        const p = selector(t, v, field, B, q, m)
        const [x, y] = [x0 + p.x * 1000 * px, mid - p.y * 1000 * py]
        const path = Array.from({ length: 70 }, (_, i) => selector((i / 69) * t, v, field, B, q, m)).map((s) => `${(x0 + s.x * 1000 * px).toFixed(1)} ${(mid - s.y * 1000 * py).toFixed(1)}`)
        const [Fe, Fm] = [q * field, q * v * B]
        const k = 44 / Math.max(Fe, Fm)
        return (
          <>
            <rect className="region" x={x0} y={top} width={x1 - x0} height={low - top} />
            <Marks x0={x0} y0={top} x1={x1} y1={low} into step={36} />
            <rect className="plate plus" x={x0} y={top - 14} width={x1 - x0 - 10} height={14} rx={2} />
            <rect className="plate minus" x={x0} y={low} width={x1 - x0 - 10} height={14} rx={2} />
            <path className="mark" d={Array.from({ length: 7 }, (_, i) => x0 + ((i + 0.5) / 7) * (x1 - x0 - 10)).map((a) => `M${a - 3.5} ${top - 7}h7M${a} ${top - 10.5}v7M${a - 3.5} ${low + 7}h7`).join('')} />
            <path className="wall" d={`M${x1} ${top - 14}V${mid - 7}M${x1} ${mid + 7}V${low + 14}`} />
            <path className="aim" d={`M${x0} ${mid}H${w - 8}`} />
            <path className="trail" d={`M20 ${mid}L${path.join('L')}`} />
            {t > 0 && p.x * 1000 < l && (
              <>
                <Arrow x={x} y={y} dx={0} dy={Fe * k} kind="pull" />
                <Arrow x={x} y={y} dx={0} dy={-Fm * k} kind="mu" />
              </>
            )}
            <Ball x={t > 0 ? x : 24} y={y} q={1} r={10} />
          </>
        )
      }}
    </Stage>
  )
}

/** Half circles in a field out of the page, down to a plate with a ruler. Diameters in cm. */
export function SpectroView({ list, s, label }: { list: { d: number; name: string }[]; /** 0…1 of the half circle */ s: number; label: string }) {
  return (
    <Stage height={(w) => Math.min(330, ((w - 50) / 46) * 23 + 62)} label={label} className="sim-vacuum">
      {(w, h) => {
        const px = Math.min((w - 50) / 46, (h - 62) / 23)
        const x0 = w / 2 - 22 * px
        const y0 = h - 44
        const a = s * Math.PI
        return (
          <>
            <rect className="region" x={0} y={0} width={w} height={y0} />
            <Marks x0={0} y0={0} x1={w} y1={y0} into={false} />
            <path className="wall" d={`M0 ${y0}H${x0 - 6}M${x0 + 6} ${y0}H${w}`} />
            {[...list].reverse().map((p, i) => {
              const r = (p.d / 2) * px
              const at = (b: number) => `${(x0 + r * (1 - Math.cos(b))).toFixed(1)} ${(y0 - r * Math.sin(b)).toFixed(1)}`
              const [bx, by] = at(a).split(' ').map(Number)
              return (
                <g key={p.d}>
                  <path className={`trail${i ? ' second' : ''}`} d={`M${x0} ${h - 12}V${y0}L${Array.from({ length: 50 }, (_, k) => at((k / 49) * a)).join('L')}`} />
                  <Ball x={bx} y={s > 0 ? by : h - 14} q={1} r={i ? 7 : 9} />
                </g>
              )
            })}
            <path className="ruler" d={[0, 10, 20, 30, 40].map((v) => `M${x0 + v * px} ${y0}v9`).join('')} />
            {[10, 20, 30, 40].map((v) => (
              <text key={v} className="sim-small" x={x0 + v * px} y={y0 + 24} textAnchor="middle">
                {v}
              </text>
            ))}
            <text className="sim-small" x={w - 8} y={h - 6} textAnchor="end">
              cm
            </text>
          </>
        )
      }}
    </Stage>
  )
}
/** The plate where the ions hit, enlarged */
export function PlateView({ from, to, hits, label }: { from: number; to: number; /** cm; empty: nothing yet */ hits: number[]; label: string }) {
  return (
    <Stage height={92} label={label} className="sim-vacuum">
      {(w) => {
        const X = (v: number) => 20 + ((v - from) / (to - from)) * (w - 40)
        const y = 44
        return (
          <>
            <rect className="paper" x={0} y={y} width={w} height={48} />
            {hits.map((v) => (
              <ellipse key={v} className="hit" cx={X(v)} cy={y - 9} rx={3} ry={9} />
            ))}
            <path className="ruler" d={Array.from({ length: Math.round((to - from) * 5) + 1 }, (_, i) => `M${X(from + i / 5)} ${y}v${i % 5 === 0 ? 14 : 7}`).join('')} />
            {Array.from({ length: Math.round(to - from) + 1 }, (_, i) => from + i).map((v) => (
              <text key={v} className="sim-small strong" x={X(v)} y={y + 31} textAnchor="middle">
                {v}
              </text>
            ))}
            <text className="sim-small" x={w - 6} y={18} textAnchor="end">
              levy suurennettuna, cm
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** Two hollow halves with a gap between them; the voltage in the gap pushes at every crossing. `k`: crossings so far, with a fraction */
export function CycloView({ k, V, B, R, label }: { k: number; V: number; B: number; /** m, of the magnet */ R: number; label: string }) {
  return (
    <Stage height={(w) => Math.min(340, w * 0.94)} label={label} className="sim-vacuum">
      {(w, h) => {
        const [cx, cy] = [w / 2, h / 2]
        const px = (h / 2 - 14) / R
        const gap = 7
        // the crossings lie on the upright line in the middle
        const ys = [0]
        const rs: number[] = []
        for (let i = 1; i <= Math.ceil(k) + 1; i++) {
          const r = cyclotron(i, V, B).r
          rs.push(r)
          ys.push(ys[i - 1] + (i % 2 ? -2 : 2) * r)
        }
        // the first way starts from the middle, not from an edge
        const shift = rs[0]
        const point = (i: number, a: number) => {
          const [r, y] = [rs[i], ys[i]]
          const side = i % 2 ? -1 : 1
          return { x: cx + side * (gap + r * px * Math.sin(a)), y: cy + (y + shift + (i % 2 ? 1 : -1) * r * (1 - Math.cos(a))) * px }
        }
        const whole = Math.floor(k)
        const list = []
        for (let i = 0; i < whole; i++) for (let q = 0; q <= 16; q++) list.push(point(i, (q / 16) * Math.PI))
        for (let q = 0; q <= 16; q++) list.push(point(whole, (q / 16) * (k - whole) * Math.PI))
        const now = list[list.length - 1]
        const D = R * px + 6
        return (
          <>
            <path className="dee" d={`M${cx + gap} ${cy - D}A${D} ${D} 0 0 1 ${cx + gap} ${cy + D}z`} />
            <path className="dee" d={`M${cx - gap} ${cy - D}A${D} ${D} 0 0 0 ${cx - gap} ${cy + D}z`} />
            <Marks x0={cx - D * 0.8} y0={cy - D * 0.8} x1={cx + D * 0.8} y1={cy + D * 0.8} into step={40} />
            <path className="trail thin" d={`M${list.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}`} />
            <Ball x={now.x} y={now.y} q={1} r={7} />
          </>
        )
      }}
    </Stage>
  )
}

/** The way of a particle in space, a field along the picture. `s`: how much of the way is done */
export function ScrewView({ a, q, k, s, turn, label }: { /** degrees between the speed and the field */ a: number; q: number; /** size of the circle, 1 = as in a field of 1 */ k: number; s: number; turn: number; label: string }) {
  return (
    <Stage height={280} label={label} className="sim-vacuum">
      {(w, h) => {
        const turns = 5
        const path = screw(a, turns, q)
        const px = Math.min(62, h * 0.21) * k
        const reach = 2 * Math.PI * turns
        // the picture goes with it when the way is long
        const at = (p: Vec) => {
          const x = p[0] * px * 0.55
          const wide = w * 0.86
          const n = look([x - Math.min(reach * px * 0.55 * Math.cos((a * Math.PI) / 180), wide) / 2, p[1] * px, p[2] * px], turn, 16)
          return { x: w / 2 + n.x, y: h / 2 - n.y, z: n.z }
        }
        const upto = Math.max(1, Math.round(s * (path.length - 1)))
        const now = path[upto]
        const show = path.slice(0, upto + 1).map(at)
        const lines: [number, number][] = [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]
        return (
          <>
            {lines.map(([y, z], i) => {
              const [p1, p2] = [-0.62, 0.62].map((x) => {
                const n = look([x * w, y * 74, z * 74], turn, 16)
                return { x: w / 2 + n.x, y: h / 2 - n.y }
              })
              const m = { x: (p1.x * 3 + p2.x * 7) / 10, y: (p1.y * 3 + p2.y * 7) / 10 }
              return (
                <g key={i} className="fieldline">
                  <path d={`M${p1.x} ${p1.y}L${p2.x} ${p2.y}`} />
                  <path className="tip" d="M-5-4.500L5 0L-5 4.500z" transform={`translate(${m.x} ${m.y}) rotate(${(Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI})`} />
                </g>
              )
            })}
            <path className="trail" d={`M${show.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}`} />
            <Ball x={at(now).x} y={at(now).y} q={q} r={9} />
          </>
        )
      }}
    </Stage>
  )
}
