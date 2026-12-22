/** Magnetic fields of currents, and forces on them. SI units; y is up. No page here: the tests run it too. */
/** T·m/A */
export const MU0 = 4e-7 * Math.PI

/** T, r metres from a long straight wire */
export const nearWire = (I: number, r: number) => (MU0 * I) / (2 * Math.PI * r)
/** A wire at right angles to the page: a positive current comes towards the viewer */
export type Wire = { x: number; y: number; I: number }
/** T: around a current that comes nearer the field turns anticlockwise */
export function wireField(list: Wire[], x: number, y: number): { x: number; y: number } {
  let [bx, by] = [0, 0]
  for (const w of list) {
    const [dx, dy] = [x - w.x, y - w.y]
    const r2 = Math.max(1e-10, dx * dx + dy * dy)
    const k = (MU0 * w.I) / (2 * Math.PI * r2)
    bx -= k * dy
    by += k * dx
  }
  return { x: bx, y: by }
}
/** T inside a long coil */
export const coil = (N: number, I: number, l: number) => (MU0 * N * I) / l
/** N on a wire; `a`: degrees between the wire and the field */
export const onWire = (B: number, I: number, l: number, a = 90) => B * I * l * Math.sin((a * Math.PI) / 180)
/** N for every metre between two parallel wires: positive when they pull each other */
export const pair = (I1: number, I2: number, r: number) => (MU0 * I1 * I2) / (2 * Math.PI * r)

/**
 * A coil turns between two poles, seen along its axis. Angle of the side that starts on the right, in radians, for
 * every 1/n of `end` seconds. Without a commutator the push turns round after half a turn.
 */
export function motor(commutator: boolean, end: number, n: number, start = 0.3): number[] {
  const [push, drag] = [15, 1.3]
  let [a, w] = [start, 0]
  const out = [a]
  const m = 12
  const dt = end / n / m
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < m; k++) {
      const c = Math.cos(a)
      w += ((commutator ? Math.abs(c) : c) * push - drag * w) * dt
      a += w * dt
    }
    out.push(a)
  }
  return out
}
