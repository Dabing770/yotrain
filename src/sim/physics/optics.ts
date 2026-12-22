import { C } from './radiation'

/** Rays of light. Angles in degrees from the normal. No page here: the tests run it too. */
const RAD = Math.PI / 180
const sin = (a: number) => Math.sin(a * RAD)
const cos = (a: number) => Math.cos(a * RAD)
const asin = (x: number) => Math.asin(x) / RAD

/** The angle on the other side; NaN when nothing gets through */
export const refract = (a: number, n1: number, n2: number) => asin((n1 * sin(a)) / n2)
/** The largest angle at which light still gets out; NaN when it always does */
export const critical = (n1: number, n2: number) => asin(n2 / n1)
export const speedIn = (n: number) => C / n
/** 0…1: how much of ordinary light is reflected */
export function reflected(a: number, n1: number, n2: number): number {
  const b = refract(a, n1, n2)
  if (Number.isNaN(b)) return 1
  const s = (n1 * cos(a) - n2 * cos(b)) / (n1 * cos(a) + n2 * cos(b))
  const p = (n1 * cos(b) - n2 * cos(a)) / (n1 * cos(b) + n2 * cos(a))
  return (s * s + p * p) / 2
}

/** Heavy glass: how the index falls from violet to red */
export const heavyGlass = (nm: number) => 1.7 + 0.0118 / (nm / 1000) ** 2

export type Point = { x: number; y: number }
/** Where a ray from `p` in the direction `d` meets the line from `a` to `b`: how far, or Infinity */
function meet(p: Point, d: Point, a: Point, b: Point): number {
  const [ex, ey] = [b.x - a.x, b.y - a.y]
  const det = d.x * ey - d.y * ex
  if (Math.abs(det) < 1e-12) return Infinity
  const t = ((a.x - p.x) * ey - (a.y - p.y) * ex) / det
  const u = ((a.x - p.x) * d.y - (a.y - p.y) * d.x) / det
  return t > 1e-6 && u >= -1e-9 && u <= 1 + 1e-9 ? t : Infinity
}
const unit = (p: Point): Point => {
  const n = Math.hypot(p.x, p.y)
  return { x: p.x / n, y: p.y / n }
}
/** The new direction at a surface with the normal `m`; undefined when all of it is reflected */
export function bend(d: Point, m: Point, n1: number, n2: number): Point | undefined {
  let [mx, my] = [m.x, m.y]
  let c = -(d.x * mx + d.y * my)
  if (c < 0) [mx, my, c] = [-mx, -my, -c]
  const k = n1 / n2
  const s2 = k * k * (1 - c * c)
  if (s2 > 1) return undefined
  const q = k * c - Math.sqrt(1 - s2)
  return unit({ x: k * d.x + q * mx, y: k * d.y + q * my })
}
export const mirror = (d: Point, m: Point): Point => {
  const c = d.x * m.x + d.y * m.y
  return { x: d.x - 2 * c * m.x, y: d.y - 2 * c * m.y }
}

/**
 * A ray through a prism with equal sides of length 1, standing on one of them; (0, 0) is the middle of the left side,
 * y down. `a`: angle to the normal of the left side, the ray comes from below. The points of the way, and how much it turned.
 */
export function prism(a: number, n: number): { path: Point[]; out?: Point; turned: number } {
  const h = Math.sqrt(3) / 2
  const [top, left, right] = [{ x: 0.25, y: -h / 2 }, { x: -0.25, y: h / 2 }, { x: 0.75, y: h / 2 }]
  // the normal of the left side points to the upper left
  const m = { x: -cos(30), y: -sin(30) }
  const way = { x: Math.cos((30 - a) * RAD), y: Math.sin((30 - a) * RAD) }
  const start = { x: 0, y: 0 }
  const inside = bend(way, m, 1, n)!
  const path = [start]
  const walls: [Point, Point, Point][] = [
    [top, right, { x: cos(30), y: -sin(30) }],
    [left, right, { x: 0, y: 1 }],
  ]
  const [t, i] = walls.map(([p, q], k) => [meet(start, inside, p, q), k] as const).sort((p, q) => p[0] - q[0])[0]
  const hit = { x: start.x + inside.x * t, y: start.y + inside.y * t }
  path.push(hit)
  const out = bend(inside, walls[i][2], n, 1)
  const angle = (d: Point) => Math.atan2(d.y, d.x) / RAD
  return { path, out, turned: out ? angle(out) - angle(way) : NaN }
}

export type Bounce = { path: Point[]; /** where light gets out */ leak?: Point; /** the smallest angle to the normal of a wall */ least: number; through: boolean }
/**
 * A ray in a fibre of thickness 1 that goes straight, turns through `turn` degrees and goes on straight. `a`: degrees
 * between the ray and the axis at the start, `limit`: the critical angle. Lengths in thicknesses.
 */
export function fibre(a: number, turn: number, limit: number, from = 0.12, long = 5, radius = 7): Bounce {
  const n = 60
  const axis: { p: Point; m: Point }[] = [{ p: { x: 0, y: 0 }, m: { x: 0, y: -1 } }]
  axis.push({ p: { x: long, y: 0 }, m: { x: 0, y: -1 } })
  const R = turn > 0 ? Math.max(1.2, (radius * 90) / turn / 1.6) : 0
  for (let i = 1; i <= n && turn > 0; i++) {
    const b = (turn * RAD * i) / n
    axis.push({ p: { x: long + R * Math.sin(b), y: R * (1 - Math.cos(b)) }, m: { x: Math.sin(b), y: -Math.cos(b) } })
  }
  const last = axis[axis.length - 1]
  const ahead = { x: -last.m.y, y: last.m.x }
  axis.push({ p: { x: last.p.x + ahead.x * long, y: last.p.y + ahead.y * long }, m: last.m })
  const wall = (k: number) => axis.map(({ p, m }) => ({ x: p.x + (m.x * k) / 2, y: p.y + (m.y * k) / 2 }))
  const [up, low] = [wall(1), wall(-1)]
  let p: Point = { x: 0, y: from }
  let d: Point = { x: cos(a), y: -sin(a) }
  const path = [p]
  let least = 90
  for (let k = 0; k < 90; k++) {
    let best = { t: Infinity, m: { x: 0, y: 1 }, end: false }
    for (const w of [up, low])
      for (let i = 1; i < w.length; i++) {
        const t = meet(p, d, w[i - 1], w[i])
        if (t < best.t) {
          const e = unit({ x: w[i].x - w[i - 1].x, y: w[i].y - w[i - 1].y })
          best = { t, m: { x: -e.y, y: e.x }, end: false }
        }
      }
    const e = meet(p, d, up[up.length - 1], low[low.length - 1])
    if (e < best.t) best = { t: e, m: { x: 0, y: 0 }, end: true }
    if (best.t === Infinity) return { path, least, through: false }
    p = { x: p.x + d.x * best.t, y: p.y + d.y * best.t }
    path.push(p)
    if (best.end) return { path, least, through: true }
    const angle = Math.acos(Math.min(1, Math.abs(d.x * best.m.x + d.y * best.m.y))) / RAD
    least = Math.min(least, angle)
    if (angle < limit) return { path, leak: p, least, through: false }
    d = mirror(d, best.m)
  }
  return { path, least, through: false }
}
/** Three rays that start side by side: a sharp turn lets out the one that goes along the inner side */
export function bundle(a: number, turn: number, limit: number): { rays: Bounce[]; least: number; through: boolean } {
  const rays = [-0.32, 0.02, 0.36].map((y) => fibre(a, turn, limit, y))
  return { rays, least: Math.min(...rays.map((r) => r.least)), through: rays.every((r) => r.through) }
}
/** The two walls of the same fibre, for a picture */
export function fibreWalls(turn: number, long = 5, radius = 7): { up: Point[]; low: Point[] } {
  const R = turn > 0 ? Math.max(1.2, (radius * 90) / turn / 1.6) : 0
  const axis: [Point, Point][] = [
    [{ x: 0, y: 0 }, { x: 0, y: -1 }],
    [{ x: long, y: 0 }, { x: 0, y: -1 }],
  ]
  for (let i = 1; i <= 60 && turn > 0; i++) {
    const b = (turn * RAD * i) / 60
    axis.push([{ x: long + R * Math.sin(b), y: R * (1 - Math.cos(b)) }, { x: Math.sin(b), y: -Math.cos(b) }])
  }
  const [p, m] = axis[axis.length - 1]
  axis.push([{ x: p.x - m.y * long, y: p.y + m.x * long }, m])
  const wall = (k: number) => axis.map(([q, w]) => ({ x: q.x + (w.x * k) / 2, y: q.y + (w.y * k) / 2 }))
  return { up: wall(1), low: wall(-1) }
}
