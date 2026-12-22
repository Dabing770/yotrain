/** Energy, power and what is lost on the way. No page here: the tests run it too. */
import { G } from './swing'

/** J, for `m` kg `h` metres above the level chosen as zero */
export const potential = (m: number, h: number) => m * G * h
/** J, for `m` kg at `v` m/s */
export const kinetic = (m: number, v: number) => (m * v * v) / 2
export const J_PER_KWH = 3.6e6

/** kg/m³, as in the textbook */
export const AIR = 1.25
/** W, from wind at `v` m/s through a rotor with blades of `r` metres */
export const windPower = (v: number, r: number, eta = 0.4) => (eta * AIR * Math.PI * r * r * v ** 3) / 2
/** W, from `q` cubic metres of water a second that fall `h` metres */
export const waterPower = (q: number, h: number, eta = 1) => eta * 1000 * q * G * h

/** A power line: `P` watts sent at `U` volts through `R` ohms */
export const lineCurrent = (P: number, U: number) => P / U
export const lineLoss = (P: number, U: number, R: number) => R * (P / U) ** 2

/** A ball dropped from `H`, that keeps the share `keep` of its energy at every bounce. */
export type Bounce = { H: number; keep: number }
/** height reached after the n-th bounce */
export const top = (b: Bounce, n: number) => b.H * b.keep ** n
/** Height and speed at a moment, and how many times it has hit the floor. */
export function bounceAt(b: Bounce, t: number): { h: number; v: number; n: number } {
  let from = Math.sqrt((2 * b.H) / G)
  if (t <= from) return { h: b.H - (G * t * t) / 2, v: G * t, n: 0 }
  let rest = t - from
  for (let n = 1; n < 60; n++) {
    const v0 = Math.sqrt(2 * G * top(b, n))
    const whole = (2 * v0) / G
    if (rest <= whole) return { h: Math.max(0, v0 * rest - (G * rest * rest) / 2), v: Math.abs(v0 - G * rest), n }
    rest -= whole
    from += whole
  }
  return { h: 0, v: 0, n: 60 }
}
/** The moment it is at its highest after the n-th bounce. */
export function topTime(b: Bounce, n: number): number {
  let t = Math.sqrt((2 * b.H) / G)
  for (let k = 1; k <= n; k++) t += (k < n ? 2 : 1) * Math.sqrt((2 * top(b, k)) / G)
  return t
}

/** g CO₂ for a kWh over the whole life of the plant, as in the textbook */
export const EMITS = { hiili: 820, kaasu: 490, aurinko: 45, vesi: 24, ydin: 12, tuuli: 11 } as const
export type Source = keyof typeof EMITS
export type Mix = Record<Source, number>
/** g CO₂ for a kWh of a mix; the shares are per cents */
export const emission = (m: Mix) => (Object.keys(EMITS) as Source[]).reduce((n, k) => n + (m[k] / 100) * EMITS[k], 0)
export const whole = (m: Mix) => Object.values(m).reduce((a, b) => a + b, 0)
/** per cents that also come on a calm, dark night */
export const steady = (m: Mix) => whole(m) - m.tuuli - m.aurinko
