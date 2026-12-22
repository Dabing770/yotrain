/** Charged particles in electric and magnetic fields. SI units; y is up, z towards the viewer. No page here: the tests run it too. */
/** The rounded values of the exam tables, so that a student gets the same digits: C, kg */
export const E = 1.6e-19
export const ME = 9.11e-31
export const MP = 1.67e-27
export const U = 1.66e-27

export type Vec = [number, number, number]
export const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
/** N on a charge that moves in a field */
export const push = (q: number, v: Vec, B: Vec): Vec => cross(v, B).map((x) => q * x) as Vec
/** m: radius of the circle, for a speed at right angles to the field */
export const radius = (m: number, v: number, q: number, B: number) => (m * v) / (Math.abs(q) * B)
/** s for a whole turn: the speed does not matter */
export const turnTime = (m: number, q: number, B: number) => (2 * Math.PI * m) / (Math.abs(q) * B)
/** m/s after a voltage, from rest */
export const speedFor = (V: number, m: number, q = E) => Math.sqrt((2 * Math.abs(q) * V) / m)

/** Across a field of E V/m: the time, the acceleration and how far it is pushed aside */
export const across = (l: number, v: number, field: number, q = E, m = ME) => {
  const t = l / v
  const a = (Math.abs(q) * field) / m
  return { t, a, y: (a * t * t) / 2, end: Math.hypot(v, a * t) }
}
/** The same way through a magnetic field: a part of a circle. Metres aside after x metres; NaN when it turns back before that. */
export const bend = (x: number, r: number) => r - Math.sqrt(r * r - x * x)

/**
 * A positive particle between level plates: the electric force down, the magnetic force up. Where it is after t
 * seconds: x along the plates, y up.
 */
export function selector(t: number, v: number, field: number, B: number, q: number, m: number): { x: number; y: number } {
  const w = (q * B) / m
  const u = field / B
  return { x: u * t + ((v - u) / w) * Math.sin(w * t), y: ((v - u) / w) * (1 - Math.cos(w * t)) }
}
/** kg from the diameter of the half circle */
export const massOf = (d: number, v: number, B: number, q = E) => (q * B * d) / 2 / v

/** A cyclotron after k crossings of the gap: energy in eV, speed and radius */
export function cyclotron(k: number, V: number, B: number, m = MP, q = E) {
  const v = speedFor(k * V, m, q)
  return { eV: k * V, v, r: radius(m, v, q, B) }
}
/** The path in a field along x: a screw. `a`: angle between the speed and the field, degrees; lengths in units of m·v/(qB) */
export function screw(a: number, turns: number, q: number, n = 220): Vec[] {
  const [c, s] = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)]
  return Array.from({ length: n + 1 }, (_, i) => {
    const w = (i / n) * turns * 2 * Math.PI
    // starts upwards (y); a positive one turns the way of v × B
    return [c * w, s * Math.sin(w), -Math.sign(q || 1) * s * (1 - Math.cos(w))] as Vec
  })
}
/** Seen from the side after turning the picture around the upright axis and tilting it, degrees */
export function look([x, y, z]: Vec, turn: number, tilt: number): { x: number; y: number; z: number } {
  const [a, b] = [(turn * Math.PI) / 180, (tilt * Math.PI) / 180]
  const [x1, z1] = [x * Math.cos(a) + z * Math.sin(a), -x * Math.sin(a) + z * Math.cos(a)]
  return { x: x1, y: y * Math.cos(b) - z1 * Math.sin(b), z: y * Math.sin(b) + z1 * Math.cos(b) }
}
