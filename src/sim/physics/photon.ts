import { dice } from './noise'

/** Photons, electrons that light sets free, and matter waves. No page here: the tests run it too. */
/** eV·nm, the handy value of the exam tables */
export const HC = 1240
/** Js and eV·s */
export const H = 6.63e-34
export const HE = 4.14e-15
/** J in one electron volt */
export const EV = 1.6e-19
const C = 3e8

/** eV of one photon */
export const photon = (nm: number) => HC / nm
/** Hz */
export const frequency = (nm: number) => C / (nm * 1e-9)
export const waveOf = (f: number) => (C / f) * 1e9
/** How many photons a beam of P watts brings every second */
export const perSecond = (P: number, nm: number) => P / (photon(nm) * EV)
/** eV: the most that an electron keeps; negative when the photon is too weak */
export const kinetic = (E: number, W: number) => E - W
/** nm: the longest wavelength that still sets electrons free */
export const edge = (W: number) => HC / W
/** 0…1: the share of the electrons that get through a voltage against them, when the fastest have `Ek` eV */
export const passing = (U: number, Ek: number) => (Ek <= 0 ? 0 : U <= 0 ? 1 : U >= Ek ? 0 : (1 - U / Ek) ** 1.4)
/** m, of a thing with the mass m and the speed v */
export const matterWave = (m: number, v: number) => H / (m * v)

/**
 * Where the i-th particle lands on a screen behind two slits: −1…1 of the half width. `lines`: how many bright lines
 * there are from the middle to the edge. One by one they seem to fall anywhere; together they draw the pattern.
 */
export function landing(i: number, lines: number, seed = 5): number {
  for (let k = 0; k < 60; k++) {
    const x = 2 * dice(seed, i * 131 + 2 * k) - 1
    const p = Math.cos(Math.PI * lines * x) ** 2 * Math.exp(-((x / 0.62) ** 2))
    if (dice(seed + 1, i * 131 + 2 * k) < p) return x
  }
  return 0
}
