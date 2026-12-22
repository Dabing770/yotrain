/** Charges at rest. SI units. No page here: the tests run it too. */
/** N·m²/C² */
export const K = 8.99e9
/** C */
export const E0 = 1.602e-19
/** kg */
export const ELECTRON = 9.109e-31
export const G = 9.81

/** N, positive when they push each other away */
export const coulomb = (q1: number, q2: number, r: number) => (K * q1 * q2) / (r * r)
/** C, of two equal charges that push with F newtons */
export const equalCharge = (F: number, r: number) => r * Math.sqrt(F / K)

export type Charge = { x: number; y: number; q: number }
/** Field of point charges; `k`: K, or 1 for a picture */
export function fieldAt(list: Charge[], x: number, y: number, k = 1): { x: number; y: number } {
  let [ex, ey] = [0, 0]
  for (const c of list) {
    const [dx, dy] = [x - c.x, y - c.y]
    const r2 = Math.max(1e-9, dx * dx + dy * dy)
    const a = (k * c.q) / (r2 * Math.sqrt(r2))
    ex += a * dx
    ey += a * dy
  }
  return { x: ex, y: ey }
}
export const potentialAt = (list: Charge[], x: number, y: number, k = 1) => list.reduce((V, c) => V + (k * c.q) / Math.max(1e-4, Math.hypot(x - c.x, y - c.y)), 0)

export type Box = { x0: number; x1: number; y0: number; y1: number }
/** One line of the field from (x, y): `way` 1 along the field, −1 against it. Ends in a charge or outside the box. */
function follow(list: Charge[], x: number, y: number, way: 1 | -1, box: Box, r: number, step: number) {
  const path: [number, number][] = [[x, y]]
  const dir = (px: number, py: number) => {
    const f = fieldAt(list, px, py)
    const n = Math.hypot(f.x, f.y) || 1
    return [(way * f.x) / n, (way * f.y) / n]
  }
  for (let i = 0; i < 900; i++) {
    const [ax, ay] = dir(x, y)
    const [bx, by] = dir(x + (ax * step) / 2, y + (ay * step) / 2)
    x += bx * step
    y += by * step
    path.push([x, y])
    const end = list.findIndex((c) => c.q * way < 0 && Math.hypot(x - c.x, y - c.y) < r)
    if (end >= 0) return { path, end }
    if (x < box.x0 || x > box.x1 || y < box.y0 || y > box.y1) return { path, end: -1 }
  }
  return { path, end: -1 }
}
/** Lines out of the positive charges and into the negative ones: `n` for every unit of charge. */
export function linesOf(list: Charge[], box: Box, n = 10, r = 0.12, step = 0.04): [number, number][][] {
  const out: [number, number][][] = []
  const wide: Box = { x0: box.x0 - 3, x1: box.x1 + 3, y0: box.y0 - 3, y1: box.y1 + 3 }
  const start = (c: Charge, i: number, m: number) => {
    const a = ((i + 0.5) / m) * 2 * Math.PI
    return [c.x + r * Math.cos(a), c.y + r * Math.sin(a)] as const
  }
  const used: number[][] = list.map(() => [])
  for (const c of list.filter((c) => c.q > 0)) {
    const m = Math.round(n * c.q)
    for (let i = 0; i < m; i++) {
      const { path, end } = follow(list, ...start(c, i, m), 1, wide, r, step)
      out.push(path)
      if (end >= 0) used[end].push(Math.atan2(path[path.length - 1][1] - list[end].y, path[path.length - 1][0] - list[end].x))
    }
  }
  list.forEach((c, k) => {
    if (c.q >= 0) return
    const m = Math.round(n * -c.q)
    for (let i = 0; i < m; i++) {
      const { path, end } = follow(list, ...start(c, i, m), -1, wide, r, step)
      // those from a positive charge are drawn already
      if (end < 0) out.push([...path].reverse())
    }
  })
  return out
}

/** V/m between two plates */
export const between = (U: number, d: number) => U / d
/** V, at which a drop with n extra electrons stays where it is */
export const hover = (m: number, d: number, n: number) => (m * G * d) / (n * E0)
/** m/s upwards, of a small drop in air: its speed is steady at once. `v0`: how fast it falls without a field */
export const drift = (U: number, own: number, v0: number) => v0 * (U / own - 1)
