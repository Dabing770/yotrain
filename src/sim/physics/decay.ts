import { dice, error } from './noise'

/** How samples of nuclei shrink. Times and half-lives in the same unit. No page here: the tests run it too. */
/** 0…1: the share that is left after t */
export const left = (t: number, T: number) => 0.5 ** (t / T)
/** The share that decays in a unit of time */
export const constant = (T: number) => Math.LN2 / T
/** After how long a share is left */
export const age = (share: number, T: number) => (T * Math.log(1 / share)) / Math.LN2
/** Two ways out of the body at the same time: the half-life that is seen */
export const together = (a: number, b: number) => 1 / (1 / a + 1 / b)

/** When each of n nuclei decays: no one can tell for one of them. `trial`: another try with fresh nuclei */
export const moments = (n: number, T: number, trial = 0): number[] => Array.from({ length: n }, (_, i) => -T * Math.log2(Math.max(1e-12, 1 - dice(900 + trial, i))))
/** How many are left after t */
export const count = (when: number[], t: number) => when.reduce((n, x) => n + (x > t ? 1 : 0), 0)

/** What a counter shows when it should show `mean`: the decays come by chance */
export const pulses = (mean: number, i: number, seed = 77) => Math.max(0, Math.round(mean + Math.sqrt(mean) * error(seed, i)))
