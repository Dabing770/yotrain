/** A spring that pushes a cart along a smooth track. No page here: the tests run it too. */
import { momentAt, ride, whenAt, type Moment, type Track } from './track'
import { G } from './swing'

/** J in a spring of k newtons per metre that is x metres shorter (or longer) than at rest */
export const stored = (k: number, x: number) => (k * x * x) / 2
/** The spring constant, how far it is pressed, and the mass of what it pushes. SI units. */
export type Shot = { k: number; x: number; m: number }
/** How high the cart gets */
export const topOf = ({ k, x, m }: Shot) => stored(k, x) / (m * G)
export const speedOf = ({ k, x, m }: Shot) => x * Math.sqrt(k / m)

/**
 * The whole run: pushed until the spring is as long as at rest (the cart is at `rest` then), up the hill and back.
 * `large`: how many times larger the way of the spring is in the picture than it is.
 */
export function launch(s: Shot, track: Track, rest: number, large = 1): Moment[] {
  const w = Math.sqrt(s.k / s.m)
  const T = Math.PI / 2 / w
  const n = 24
  const push = Array.from({ length: n }, (_, i): Moment => {
    const t = (T * i) / n
    return { t, x: rest - large * s.x * Math.cos(w * t), v: s.x * w * Math.sin(w * t), q: 0 }
  })
  const free = ride(track, rest, speedOf(s), 60)
  const back = free.findIndex((m, i) => i > 2 && m.v < 0 && m.x <= rest)
  return [...push, ...(back < 0 ? free : free.slice(0, back + 1)).map((m) => ({ ...m, t: m.t + T }))]
}
/** The highest place it has reached by the time t */
export const reached = (list: Moment[], track: Track, t: number) => {
  let top = 0
  for (const m of list) {
    if (m.t > t) break
    top = Math.max(top, track.h(m.x))
  }
  return Math.max(top, track.h(momentAt(list, t).x))
}
export const passes = (list: Moment[], x: number) => whenAt(list, x)
