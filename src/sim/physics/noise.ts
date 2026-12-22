/**
 * Random errors that can be repeated: the same seed and number give the same error again, so a saved experiment
 * and the example always look the same. No page here: the tests run it too.
 */

/** 0…1, evenly */
export function dice(seed: number, i: number): number {
  let x = (Math.imul(seed | 0, 0x9e3779b1) ^ Math.imul((i + 1) | 0, 0x85ebca6b)) | 0
  x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d)
  x = Math.imul(x ^ (x >>> 12), 0x297a2d39)
  return ((x ^ (x >>> 15)) >>> 0) / 4294967296
}

/** Around 0 with a standard deviation of 1, never further than 2: sum of twelve throws */
export function error(seed: number, i: number): number {
  let sum = -6
  for (let k = 0; k < 12; k++) sum += dice(seed, i * 12 + k)
  return Math.max(-2, Math.min(2, sum))
}

export const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length
/** Half of the difference between the largest and the smallest: how uncertain a result is */
export const half = (list: number[]) => (Math.max(...list) - Math.min(...list)) / 2
/** To so many decimals, as an instrument shows it */
export const shown = (x: number, digits: number) => Number(x.toFixed(digits))
