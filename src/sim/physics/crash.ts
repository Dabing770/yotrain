/** Bodies that hit each other on a line, and bodies that are stopped. SI units, to the right is positive. No page here: the tests run it too. */
import { G } from './swing'

/** `e`: 1 the springs give everything back, 0 they stick together */
export type Crash = { m1: number; v1: number; m2: number; v2: number; e: number }
/** the speeds of both after the crash */
export function after({ m1, v1, m2, v2, e }: Crash): [number, number] {
  const u = (m1 * v1 + m2 * v2) / (m1 + m2)
  const w = (e * (v1 - v2)) / (m1 + m2)
  return [u - m2 * w, u + m1 * w]
}
export const kinetic = (m: number, v: number) => (m * v * v) / 2
/** kg·m/s and J of both together, before and after */
export function sums(c: Crash) {
  const [u1, u2] = after(c)
  return { p: c.m1 * c.v1 + c.m2 * c.v2, q: c.m1 * u1 + c.m2 * u2, E: kinetic(c.m1, c.v1) + kinetic(c.m2, c.v2), F: kinetic(c.m1, u1) + kinetic(c.m2, u2) }
}
/** Where both are after t seconds, when they start at a and b (their sides that meet); `hit`: when they meet */
export function along(c: Crash, a: number, b: number, t: number): { a: number; b: number; hit: number } {
  const hit = c.v1 > c.v2 ? (b - a) / (c.v1 - c.v2) : Infinity
  if (t <= hit) return { a: a + c.v1 * t, b: b + c.v2 * t, hit }
  const [u1, u2] = after(c)
  const at = a + c.v1 * hit
  return { a: at + u1 * (t - hit), b: at + u2 * (t - hit), hit }
}

/** A force that rises and falls evenly: its largest value when it gives the impulse I in T seconds */
export const peak = (I: number, T: number) => (2 * I) / T
export const triangle = (I: number, T: number, t: number) => (t <= 0 || t >= T ? 0 : peak(I, T) * (1 - Math.abs((2 * t) / T - 1)))
/** the part of the impulse that has come by the time t */
export const upTo = (I: number, T: number, t: number) => {
  const u = Math.min(1, Math.max(0, t / T))
  return I * (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) ** 2)
}

/**
 * How far it has moved since the touch, when such a force turns its speed from v into w in T seconds. Before the
 * touch and after it the speed stays.
 */
export function moved(v: number, w: number, T: number, t: number) {
  if (t <= 0) return v * t
  if (t >= T) return ((v + w) * T) / 2 + w * (t - T)
  const u = t / T
  return v * t - (v - w) * T * (u < 0.5 ? (2 * u ** 3) / 3 : u - 0.5 + (2 * (1 - u) ** 3) / 3)
}

/** s until one of the bodies is at an end of a track of `far` metres; they are `long` metres long */
export function lasts(c: Crash, a: number, b: number, far: number, long: number) {
  const { hit } = along(c, a, b, 0)
  if (hit > 6) return 6
  const [u, w] = after(c)
  const x = a + c.v1 * hit
  return hit + Math.min(u < 0 ? (x - long) / -u : Infinity, w > 0 ? (far - x - long) / w : Infinity, 1.6)
}

/** A ball of m kilograms sticks to a block of M that hangs on strings: how high both swing */
export const swingUp = (m: number, M: number, v: number) => ((m * v) / (m + M)) ** 2 / (2 * G)
