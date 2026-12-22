/** Work: what a force does along the way. No page here: the tests run it too. */
import { G } from './swing'

export const MOON = 1.62
export const weightOn = (m: number, g = G) => m * g

const rad = (deg: number) => (deg * Math.PI) / 180
/** J, of the force F at `deg` degrees from the way of motion, over s metres */
export const workOf = (F: number, s: number, deg = 0) => F * s * Math.cos(rad(deg))

/** A force along the way: straight lines from one corner [m, N] to the next. */
export type Course = [s: number, F: number][]
export function forceAt(c: Course, s: number): number {
  const i = Math.max(1, c.findIndex((p) => p[0] >= s))
  if (s >= c[c.length - 1][0]) return c[c.length - 1][1]
  const [[a, Fa], [b, Fb]] = [c[i - 1], c[i]]
  return b === a ? Fb : Fa + ((Fb - Fa) * (s - a)) / (b - a)
}
/** The area under it, from the start to s */
export function areaTo(c: Course, s: number): number {
  let sum = 0
  for (let i = 1; i < c.length && c[i - 1][0] < s; i++) {
    const to = Math.min(s, c[i][0])
    sum += ((c[i - 1][1] + forceAt(c.slice(i - 1, i + 1), to)) / 2) * (to - c[i - 1][0])
  }
  return sum
}

/** Pushing a load up a slope of `L` metres to the height `h`, evenly; `R` newtons of friction along it. */
export type Slope = { m: number; h: number; L: number; R: number }
export const pushUp = (s: Slope) => (s.m * G * s.h) / s.L + s.R
export const workUp = (s: Slope) => pushUp(s) * s.L

/** What holds a cyclist back at v m/s: rolling, and the air in the second power. */
export const against = (v: number) => 5 + 0.25 * v * v
export const pedal = (v: number) => against(v) * v
