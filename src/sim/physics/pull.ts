import { G } from './bend'

const rad = (deg: number) => (deg * Math.PI) / 180

/** A sled on level snow: the rope pulls with F at `deg` degrees over the ground, friction R holds it back. SI units. */
export type Pull = { m: number; F: number; deg: number; R: number }
export const along = (p: Pick<Pull, 'F' | 'deg'>) => p.F * Math.cos(rad(p.deg))
export const upward = (p: Pick<Pull, 'F' | 'deg'>) => p.F * Math.sin(rad(p.deg))
export const weight = (m: number) => m * G
/** The force of the ground: what the rope does not carry of the weight. */
export const support = (p: Pick<Pull, 'm' | 'F' | 'deg'>) => weight(p.m) - upward(p)
/** From rest: friction can hold the sled back, but not push it backwards. */
export const speedsUp = (p: Pull) => Math.max(0, along(p) - p.R) / p.m

/** A box on a floor. mu0: before it slides, mu: while it does. */
export type Floor = { m: number; mu0: number; mu: number }
export const most = (f: Floor) => f.mu0 * weight(f.m)
export const sliding = (f: Floor) => f.mu * weight(f.m)
/** Friction on a box that was at rest when the pull began. */
export const friction = (f: Floor, P: number) => (P <= most(f) ? P : sliding(f))

/** The pull grows by k newtons every second, from nothing. */
export function ramp(f: Floor, k: number, t: number) {
  const P = k * t
  const after = t - most(f) / k
  if (after <= 0) return { P, friction: P, v: 0, x: 0, slides: false }
  const a = (most(f) - sliding(f)) / f.m
  const j = k / f.m
  return { P, friction: sliding(f), v: a * after + (j * after ** 2) / 2, x: (a * after ** 2) / 2 + (j * after ** 3) / 6, slides: true }
}
/** When the box has slid this far. */
export function rampEnd(f: Floor, k: number, far: number) {
  let [a, b] = [most(f) / k, most(f) / k + 30]
  for (let i = 0; i < 60; i++) {
    const mid = (a + b) / 2
    if (ramp(f, k, mid).x < far) a = mid
    else b = mid
  }
  return (a + b) / 2
}
