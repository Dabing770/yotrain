/** Mass and energy of nuclei, a small reactor model and fusion. No page here: the tests run it too. */
/** MeV for one u */
export const MEV = 931.5
/** u: a hydrogen atom (so that the electrons cancel) and a neutron */
export const [MH, MN] = [1.007825, 1.008665]
/** u, of whole atoms */
export const MASS: { [k: string]: number } = {
  n: MN,
  'H-1': MH,
  'He-4': 4.002603,
  'Li-7': 7.016003,
  'Be-9': 9.012183,
  'B-10': 10.012937,
  'C-12': 12,
  'C-14': 14.003242,
  'N-14': 14.003074,
  'O-16': 15.994915,
  'Al-27': 26.981538,
  'P-30': 29.978314,
  'Fe-56': 55.934936,
  'Po-210': 209.982874,
  'Pb-206': 205.974466,
}
/** u that are missing from a nucleus when it is put together */
export const defect = (Z: number, A: number, m: number) => Z * MH + (A - Z) * MN - m
/** MeV set free (more than 0) or needed (less than 0) in a reaction */
export const released = (before: string[], after: string[]) => (before.reduce((n, k) => n + MASS[k], 0) - after.reduce((n, k) => n + MASS[k], 0)) * MEV

/** Name, mass number, binding energy for one nucleon in MeV */
export const BOUND: [name: string, A: number, E: number][] = [
  ['H-2', 2, 1.112], ['H-3', 3, 2.827], ['He-4', 4, 7.074], ['Li-6', 6, 5.332], ['Li-7', 7, 5.606], ['Be-9', 9, 6.463], ['B-11', 11, 6.928], ['C-12', 12, 7.68], ['N-14', 14, 7.476], ['O-16', 16, 7.976],
  ['F-19', 19, 7.779], ['Ne-20', 20, 8.032], ['Na-23', 23, 8.112], ['Mg-24', 24, 8.261], ['Al-27', 27, 8.332], ['Si-28', 28, 8.448], ['P-31', 31, 8.481], ['S-32', 32, 8.493], ['Cl-35', 35, 8.52], ['Ar-40', 40, 8.595],
  ['Ti-48', 48, 8.723], ['Cr-52', 52, 8.776], ['Fe-56', 56, 8.79], ['Ni-62', 62, 8.795], ['Zn-66', 66, 8.76], ['Ge-74', 74, 8.725], ['Se-80', 80, 8.711], ['Kr-84', 84, 8.717], ['Sr-88', 88, 8.733], ['Sr-94', 94, 8.594],
  ['Rh-103', 103, 8.584], ['Cd-114', 114, 8.532], ['Sn-120', 120, 8.504], ['I-127', 127, 8.445], ['Ba-138', 138, 8.393], ['Xe-140', 140, 8.291], ['Sm-152', 152, 8.244], ['Yb-174', 174, 8.084], ['Hf-180', 180, 8.035], ['Au-197', 197, 7.916],
  ['Pb-208', 208, 7.867], ['Th-232', 232, 7.615], ['U-235', 235, 7.591], ['U-238', 238, 7.57],
]
/** The nucleus of the list with the mass number nearest to A */
export const nucleusAt = (A: number) => BOUND.reduce((a, b) => (Math.abs(b[1] - A) < Math.abs(a[1] - A) ? b : a))
export const bound = (name: string) => BOUND.find((x) => x[0] === name)!

/** How many new fissions each fission leads to. `rods`: 0…100, how deep the control rods are; without water the neutrons stay too fast */
export const multiply = (rods: number, water: boolean) => (1.1 - 0.002 * rods) * (water ? 1 : 0.7)
/** Generations of neutrons in a second of the clip (in a real reactor there are far more) */
export const GENERATIONS = 3
export const power = (rods: number, water: boolean, t: number) => 100 * multiply(rods, water) ** (GENERATIONS * t)

/** 1 keV in million degrees */
export const KEV = 11.6
/** m³/s: how readily deuterium and tritium fuse at a temperature in million degrees (the fit of Bosch and Hale, 1992) */
export function reactivity(T: number): number {
  const k = T / KEV
  const th = k / (1 - (k * (1.51361e-2 + k * (4.60643e-3 - k * 1.0675e-4))) / (1 + k * (7.51886e-2 + k * (1.35e-2 + k * 1.366e-5))))
  const xi = (34.3827 ** 2 / (4 * th)) ** (1 / 3)
  return 1.17302e-9 * th * Math.sqrt(xi / (1124656 * k ** 3)) * Math.exp(-3 * xi) * 1e-6
}
/** Fusions in one run of the clip */
export const fusions = (T: number) => Math.round((40 * reactivity(T)) / 8.9e-22)
