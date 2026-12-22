import { at, type Motion } from './line'

/**
 * Two bodies at rest push each other apart: the same force on both, in opposite directions, for T seconds. No
 * friction. SI units.
 */
export type Push = { a: number; b: number; F: number; T: number }

/** How one of them moves away from where it was, over `whole` seconds. */
export const away = (p: Push, m: number, whole: number): Motion => ({
  v0: 0,
  legs: [
    { a: p.F / m, T: p.T },
    { a: 0, T: Math.max(0, whole - p.T) },
  ],
})
/** The force on each of them at a moment. */
export const force = (p: Push, t: number) => (t > 0 && t < p.T ? p.F : 0)
/** The distance between them, and what it was when they let go of each other. */
export const gap = (p: Push, t: number) => at(away(p, p.a, t), t).s + at(away(p, p.b, t), t).s
