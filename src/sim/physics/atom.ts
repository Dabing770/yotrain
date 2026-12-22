import { dice } from './noise'
import { EV, H, photon } from './photon'

/** The hydrogen atom, light that atoms take and give, a small laser and an electron in a box. No page here: the tests run it too. */
/** nm, the size of the hydrogen atom in the old model */
export const A0 = 0.0529
const ME = 9.11e-31

/** eV: the level n of hydrogen, with two decimals as the tables give it */
export const hydrogen = (n: number) => Math.round(-1360 / n ** 2) / 100
/** eV of the photon when an electron falls from a to b */
export const drop = (a: number, b: number) => hydrogen(a) - hydrogen(b)

export type Orbital = 's1' | 's2' | 'p2'
const ORBITALS: Orbital[] = ['s1', 's2', 'p2']
/** Where the i-th measurement finds the electron, nm from the nucleus: x to the right and y up in the picture, r in space */
export function place(state: Orbital, i: number): { x: number; y: number; r: number } {
  const seed = 40 + ORBITALS.indexOf(state)
  const u = (k: number) => Math.max(1e-9, dice(seed, i * 61 + k))
  let r = 0
  if (state === 's1') r = -(Math.log(u(0)) + Math.log(u(1)) + Math.log(u(2))) / 2
  else if (state === 'p2') r = -(Math.log(u(0)) + Math.log(u(1)) + Math.log(u(2)) + Math.log(u(3)) + Math.log(u(4)))
  else
    for (let k = 0; k < 25; k++) {
      r = 18 * u(2 * k)
      if (1.53 * u(2 * k + 1) < r * r * (2 - r) ** 2 * Math.exp(-r)) break
    }
  // the level 2 with two parts is thickest along the axis
  const c = state === 'p2' ? Math.cbrt(2 * u(55) - 1) : 2 * u(55) - 1
  const s = Math.sqrt(1 - c * c)
  return { x: A0 * r * s * Math.cos(2 * Math.PI * u(56)), y: A0 * r * c, r: A0 * r }
}
/** Share of the first n places that are inside a circle with the radius R (nm) in the picture */
export function inside(state: Orbital, n: number, R: number): number {
  if (!n) return 0
  let k = 0
  for (let i = 0; i < n; i++) {
    const p = place(state, i)
    if (p.x * p.x + p.y * p.y <= R * R) k++
  }
  return k / n
}

/** What a photon of E eV does to hydrogen on its lowest level: the level it lifts the electron to, 'free', or nothing */
export function meets(E: number, top = 5): number | 'free' | 'through' {
  for (let n = 2; n <= top; n++) if (Math.abs(E - drop(n, 1)) < 0.021) return n
  return E >= -hydrogen(1) ? 'free' : 'through'
}

/** A dye: it takes light that reaches its upper band, and always gives the same light. Everything in eV. */
export const DYE = { band: 2.4, low: 0.17, out: photon(555) }
export const glows = (E: number) => E >= DYE.band

/** Which of n atoms are on the upper level when k are: spread evenly */
export const pumped = (k: number, n: number) => Array.from({ length: n }, (_, i) => Math.floor(((i + 1) * k) / n) > Math.floor((i * k) / n))
/** How many photons there are after each atom: an atom on the upper level adds one, an atom on the lower level takes one */
export function amplify(start: number, atoms: boolean[]): number[] {
  const out = [start]
  for (const up of atoms) {
    const now = out[out.length - 1]
    out.push(now === 0 ? 0 : up ? now + 1 : now - 1)
  }
  return out
}

/** eV: the level n of an electron in a box L nm wide */
export const box = (n: number, L: number) => (n * n * H * H) / (8 * ME * (L * 1e-9) ** 2) / EV

/** nm and how bright, 0…1: the strongest lines of some gases that can be seen */
export const LAMPS: { [k: string]: [nm: number, bright: number][] } = {
  vety: [
    [410.2, 0.35],
    [434.0, 0.5],
    [486.1, 0.8],
    [656.3, 1],
  ],
  helium: [
    [447.1, 0.6],
    [471.3, 0.35],
    [492.2, 0.4],
    [501.6, 0.6],
    [587.6, 1],
    [667.8, 0.7],
  ],
  natrium: [
    [568.8, 0.3],
    [589.3, 1],
    [616.1, 0.25],
  ],
  elohopea: [
    [404.7, 0.5],
    [435.8, 0.8],
    [546.1, 1],
    [578.0, 0.8],
  ],
}
