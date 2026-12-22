/** Temperature and pressure of a system. No page here: the tests run it too. */
import { G } from './swing'

export const kelvin = (t: number) => t + 273.15
export const celsius = (T: number) => T - 273.15
/** The air around us, Pa */
export const P0 = 101_000

/** Hot soup that stands in a room of `around` degrees for `t` minutes; `tau`: how slowly it gives its heat away */
export const cooled = (from: number, around: number, tau: number, t: number) => around + (from - around) * Math.exp(-t / tau)
/** Three ways to keep half a kilogram of soup: `steam`, grams that get away in an hour */
export const POTS = {
  pot: { tau: 55, steam: 12 },
  jar: { tau: 88, steam: 0 },
  flask: { tau: 2400, steam: 0 },
} as const
export type Pot = keyof typeof POTS
export const soup = (kind: Pot, t: number) => {
  const { tau, steam } = POTS[kind]
  return { T: cooled(90, 20, tau, t), m: 500 - (steam * (1 - Math.exp(-t / 40))) / (1 - Math.exp(-1.5)) }
}

/** Pa, of a mass that stands on `A` square metres */
export const standing = (m: number, A: number) => (m * G) / A

/** The pressure of a gas that cannot get out and has no more room: as the temperature in kelvins */
export const sealed = (p: number, T1: number, T2: number) => (p * T2) / T1

/** Pa, of the liquid alone at a depth of `h` metres */
export const deep = (rho: number, h: number, g = G) => rho * g * h

/** How much warmer particles move: the mean energy goes with the kelvins, the speed with their root */
export const energyRatio = (T: number, from: number) => T / from
