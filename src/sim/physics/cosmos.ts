import { error } from './noise'

/** The expanding universe, from redshift to dark matter. No page here: the tests run it too. */
/** km/s */
export const C_KM = 3e5
/** km/s for each megaparsec */
export const H0 = 70
export const YEAR = 3.156e7
/** Mly in a megaparsec */
export const MLY = 3.26
export const redshift = (seen: number, lab: number) => (seen - lab) / lab
/** km/s, while it is much slower than light */
export const speedOf = (z: number) => z * C_KM

/** Galaxies as they are measured: Mpc and km/s. They also move on their own, so they are not quite on the line. */
export const GALAXIES: [d: number, v: number][] = [18, 34, 52, 71, 88, 107, 126, 143, 165, 184].map((d, i) => [d, Math.round((H0 * d + 420 * error(9, i)) / 50) * 50])

/** What happened when: seconds after the start, and how hot it was (K) */
export type Epoch = { id: string; name: string; t: number; T: number; says: string }
export const EPOCHS: Epoch[] = [
  { id: 'q', name: 'kvarkkeja', t: 1e-7, T: 3e13, says: 'Kvarkit ja gluonit liikkuvat vapaasti. On liian kuumaa protoneille.' },
  { id: 'n', name: 'protonit ja neutronit', t: 1e-6, T: 1e13, says: 'Kvarkit ovat yhdistyneet protoneiksi ja neutroneiksi.' },
  { id: 'y', name: 'ensimmäiset ytimet', t: 180, T: 1e9, says: 'Protonit ja neutronit yhdistyvät heliumytimiksi. Elektronit ovat vielä irti.' },
  { id: 'a', name: 'atomit', t: 380000 * YEAR, T: 3000, says: 'Ytimet saavat elektroneja, ja atomit syntyvät. Valo pääsee vihdoin liikkumaan vapaasti.' },
  { id: 's', name: 'ensimmäiset tähdet', t: 2e8 * YEAR, T: 55, says: 'Gravitaatio kokoaa kaasua. Ensimmäiset tähdet syttyvät.' },
  { id: 'e', name: 'Aurinkokunta', t: 9.2e9 * YEAR, T: 3.9, says: 'Aurinko ja planeetat syntyvät vanhojen tähtien tuhkasta.' },
  { id: 'now', name: 'nykyhetki', t: 13.8e9 * YEAR, T: 2.73, says: 'Maailmankaikkeus on 13,8 miljardia vuotta vanha.' },
]
/** Between two of them in powers of ten. The time axis has the same room for each step: 0…6 */
const between = (p: number, k: 't' | 'T') => {
  const i = Math.max(0, Math.min(EPOCHS.length - 2, Math.floor(p)))
  return EPOCHS[i][k] * (EPOCHS[i + 1][k] / EPOCHS[i][k]) ** Math.max(0, Math.min(1, p - i))
}
/** s */
export const timeAt = (p: number) => between(p, 't')
/** K */
export const heatAt = (p: number) => between(p, 'T')
/** The last thing that had happened by then */
export const epochAt = (p: number) => EPOCHS[Math.max(0, Math.min(EPOCHS.length - 1, Math.floor(p + 0.011)))]

/** All neutrons end up in helium: two of them with two protons. The share of the mass, 0…1 */
export const helium = (neutrons: number, all: number) => (4 * Math.floor(neutrons / 2)) / all

const G = 6.67e-11
export const SUN = 1.99e30
/** m */
export const KPC = 3.09e19
/** kg inside r metres of a round orbit at v m/s */
export const inside = (v: number, r: number) => (v * v * r) / G
/** kg that can be seen inside r kiloparsecs of a galaxy like ours: most of it is near the middle */
const seen = (r: number) => 1.25e41 * (1 - Math.exp(-r / 2.6) * (1 + r / 2.6))
/** km/s of a star r kiloparsecs from the middle. `dark`: how much unseen matter there is, 1 = as much as the measurements need */
export function orbit(r: number, dark = 0): number {
  const halo = 1.68e40 * dark * (r - 3.2 * Math.atan(r / 3.2))
  return Math.sqrt((G * (seen(r) + halo)) / (r * KPC)) / 1000
}
export const MEASURED: [r: number, v: number][] = [2, 4, 6, 8, 11, 14, 17, 20, 23, 26].map((r, i) => [r, Math.round(orbit(r, 1) + 5 * error(12, i))])
/** Difference from the measurements on average, km/s */
export const offBy = (dark: number) => MEASURED.reduce((n, [r, v]) => n + Math.abs(v - orbit(r, dark)), 0) / MEASURED.length

/** Years that a star of M suns shines */
export const life = (M: number) => 1e10 * M ** -2.5
/** What is left of it */
export const leftover = (M: number): 'dwarf' | 'neutron' | 'hole' => (M < 8 ? 'dwarf' : M < 20 ? 'neutron' : 'hole')
