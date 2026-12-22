/** Electromagnetic waves and the radiation of hot bodies. SI units unless told. No page here: the tests run it too. */
/** The rounded values of the exam tables: m/s, m·K, W/(m²·K⁴) */
export const C = 3e8
export const WIEN = 2.9e-3
export const SIGMA = 5.67e-8
/** W/m² from the Sun where the Earth is */
export const SUN = 1361

export type Band = 'gamma' | 'xray' | 'uv' | 'light' | 'infra' | 'micro' | 'radio'
/** From the shortest to the longest; `to`: the longest wavelength of the band, m */
export const BANDS: { id: Band; name: string; short: string; to: number; use: string }[] = [
  { id: 'gamma', name: 'gammasäteily', short: 'gamma', to: 1e-11, use: 'syövän hoito' },
  { id: 'xray', name: 'röntgensäteily', short: 'röntgen', to: 1e-8, use: 'luiden kuvaus' },
  { id: 'uv', name: 'ultraviolettisäteily', short: 'UV', to: 4e-7, use: 'desinfiointi' },
  { id: 'light', name: 'näkyvä valo', short: 'valo', to: 7e-7, use: 'näkeminen' },
  { id: 'infra', name: 'infrapunasäteily', short: 'infrapuna', to: 1e-3, use: 'lämpökamera' },
  { id: 'micro', name: 'mikroaallot', short: 'mikro', to: 1, use: 'puhelin, tutka, uuni' },
  { id: 'radio', name: 'radioaallot', short: 'radio', to: Infinity, use: 'radio, magneettikuvaus' },
]
export const bandOf = (metres: number) => BANDS.find((b) => metres < b.to) ?? BANDS[BANDS.length - 1]
/** Something of about that size */
export function sizeOf(metres: number): string {
  const list: [number, string][] = [
    [3e-14, 'atomin ydin'],
    [3e-12, 'paljon pienempi kuin atomi'],
    [1e-9, 'atomi'],
    [3e-8, 'pieni molekyyli'],
    [3e-7, 'virus'],
    [5e-6, 'bakteeri'],
    [2e-4, 'hiuksen paksuus'],
    [3e-3, 'suolanjyvä'],
    [0.03, 'herne'],
    [0.3, 'käsi'],
    [5, 'ihminen'],
    [60, 'talo'],
    [Infinity, 'vuori'],
  ]
  return list.find(([to]) => metres < to)![1]
}

/** How much a black body radiates at a wavelength, W/m² for every metre of wavelength */
export function planck(metres: number, T: number): number {
  const x = (6.626e-34 * 2.998e8) / (metres * 1.381e-23 * T)
  if (x > 600) return 0
  return (2 * Math.PI * 6.626e-34 * 2.998e8 ** 2) / (metres ** 5 * Math.expm1(x))
}
export const peakAt = (T: number) => WIEN / T
/** W from a black surface of A m² */
export const radiated = (A: number, T: number) => SIGMA * A * T ** 4

/** W/m² at so many distances of the Earth from the Sun */
export const sunAt = (d: number) => SUN / (d * d)
/** K, where a ball without air sends out as much as it takes in. `a`: the share it reflects */
export const balance = (I: number, a: number) => ((I * (1 - a)) / (4 * SIGMA)) ** 0.25

const hex = (list: number[]) => `#${list.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`
/** The colour that an eye sees on a black body, 1000…15000 K */
export function heatColour(T: number): string {
  const t = T / 100
  const red = t <= 66 ? 255 : 329.7 * (t - 60) ** -0.1332
  const green = t <= 66 ? 99.47 * Math.log(t) - 161.1 : 288.1 * (t - 60) ** -0.0755
  const blue = t >= 66 ? 255 : t <= 19 ? 0 : 138.5 * Math.log(t - 10) - 305
  return hex([red, green, blue])
}
/** The colour of light of one wavelength, nm; black outside the visible part */
export function lightColour(nm: number): string {
  let [r, g, b] = [0, 0, 0]
  if (nm < 380 || nm > 780) return '#000000'
  if (nm < 440) [r, b] = [(440 - nm) / 60, 1]
  else if (nm < 490) [g, b] = [(nm - 440) / 50, 1]
  else if (nm < 510) [g, b] = [1, (510 - nm) / 20]
  else if (nm < 580) [r, g] = [(nm - 510) / 70, 1]
  else if (nm < 645) [r, g] = [1, (645 - nm) / 65]
  else r = 1
  const edge = nm < 420 ? 0.35 + (0.65 * (nm - 380)) / 40 : nm > 690 ? 0.35 + (0.65 * (780 - nm)) / 90 : 1
  return hex([r, g, b].map((v) => 255 * (v * edge) ** 0.8))
}
