/**
 * The warmth of the Earth in the simplest model there is: the ground takes in sunlight and gives off thermal
 * radiation; the air lets the light through, takes in a share `a` of the thermal radiation and gives it off again,
 * half of it upwards and half of it back down. No page here: the tests run it too.
 */

/** W/m² of sunlight taken in, over the whole Earth and all the time */
export const SUN = 240
const SIGMA = 5.67e-8
export const ZERO = 273.15

/** W/m² that the ground gives off at `T` kelvin */
export const glow = (T: number) => SIGMA * T ** 4
/** … how much of it gets into space, and how much comes back */
export const toSpace = (T: number, a: number) => glow(T) * (1 - a / 2)
export const back = (T: number, a: number) => (glow(T) * a) / 2

/** The temperature at which as much goes out as comes in. */
export const balance = (a: number) => (SUN / (SIGMA * (1 - a / 2))) ** 0.25

/** Years go by: the ground and the upper sea warm up while more comes in than goes out. Watt-years/m² for a kelvin. */
const HOLDS = 8
export function later(T: number, a: number, years: number, step = 0.05): number {
  for (let t = 0; t < years - 1e-9; t += step) T += ((SUN - toSpace(T, a)) / HOLDS) * step
  return T
}
