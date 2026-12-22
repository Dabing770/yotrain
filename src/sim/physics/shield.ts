/** What radiation goes through, what it does, and an X-ray tube. No page here: the tests run it too. */
export type Ray = 'a' | 'b' | 'g'
export type Wall = 'none' | 'paper' | 'alu' | 'lead'
/** 0…1: how much of the radiation gets through (alpha of 5 MeV, beta of 2 MeV, gamma of 0.66 MeV): paper, 5 mm of aluminium, 2 cm of lead */
const THROUGH: { [k in Wall]: { [k in Ray]: number } } = {
  none: { a: 1, b: 1, g: 1 },
  paper: { a: 0, b: 0.95, g: 1 },
  alu: { a: 0, b: 0, g: 0.9 },
  lead: { a: 0, b: 0, g: 0.08 },
}
export const through = (ray: Ray, wall: Wall) => THROUGH[wall][ray]

/** cm of concrete that halve the gamma radiation of cobalt-60 */
export const CONCRETE = 5.3
/** 0…1 behind x of a material that halves the radiation every `half` */
export const behind = (x: number, half: number) => 0.5 ** (x / half)
/** The share taken in every cm */
export const mu = (half: number) => Math.LN2 / half
/** How thick it has to be to let a share through */
export const thickness = (share: number, half: number) => (half * Math.log(1 / share)) / Math.LN2

/** How much worse the same energy is in the body */
export const WEIGHT: { [k in Ray]: number } = { a: 20, b: 1, g: 1 }

/** Dose rate at r metres from a small source that gives `at1` at one metre; `glass`: behind a lead glass that lets a tenth through */
export const rate = (at1: number, r: number, glass = false) => (at1 / (r * r)) * (glass ? 0.1 : 1)

/** keV: where the inner electrons of tungsten can be knocked out, and the two peaks after that */
export const TUNGSTEN = { edge: 69.5, peaks: [59.3, 67.2] }
/** How much light the tube gives at E keV with a voltage of `kV`: slowing electrons, less the soft part that the glass keeps */
export function tube(E: number, kV: number): number {
  if (E <= 1 || E >= kV) return 0
  const slow = ((kV - E) / E) * Math.exp(-((21 / E) ** 3))
  const over = Math.max(0, kV - TUNGSTEN.edge)
  const peak = TUNGSTEN.peaks.reduce((n, p, i) => n + (i ? 0.45 : 1) * 0.045 * over ** 1.1 * Math.exp(-(((E - p) / 0.8) ** 2)), 0)
  return slow + peak
}
/** pm: no shorter wave leaves the tube */
export const shortest = (kV: number) => 1240 / kV

/** Bq in a cubic metre of a house: radon comes in from the ground (Bq/m³ in an hour) and leaves with the air (changes in an hour) or decays */
export const radon = (inflow: number, changes: number) => inflow / (changes + Math.LN2 / (3.82 * 24))
