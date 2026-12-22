/** Diodes, LEDs, a solar panel and a rectifier. SI units. No page here: the tests run it too. */
/** `Ut`: where the current begins, V; `r`: V/A after that; `s`: how round the bend is, V */
export type Diode = { Ut: number; r: number; s: number }
export const SILICON: Diode = { Ut: 0.7, r: 1.5, s: 0.016 }
export const led = (Ut: number, r = 12): Diode => ({ Ut, r, s: 0.028 })
/** The LED that shines as it should at U volts and I amperes */
export const ledAt = (U: number, I: number, r = 14) => led(U - I * r, r)

/** The rounded values that the exam tables use, so that a student gets the same digits: Js, m/s, C */
export const H = 6.63e-34
export const C0 = 3e8
export const E = 1.6e-19

/** A at U volts; nothing the wrong way round */
export function through(d: Diode, U: number): number {
  if (U <= 0) return 0
  const x = (U - d.Ut) / d.s
  return (d.s / d.r) * (x > 40 ? x : Math.log1p(Math.exp(x)))
}
/** A diode, a resistor and a source in one loop */
export function inLoop(d: Diode, E: number, R: number): { U: number; I: number } {
  if (E <= 0) return { U: E, I: 0 }
  if (R <= 0) return { U: E, I: through(d, E) }
  let [a, b] = [0, E]
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2
    if (m + R * through(d, m) < E) a = m
    else b = m
  }
  return { U: a, I: through(d, a) }
}
/** Ω for the resistor before a LED */
export const resistorFor = (E: number, U: number, I: number) => (E - U) / I
/** m, when all the energy of one electron goes to one photon */
export const wavelength = (U: number) => (H * C0) / (E * U)

/** A solar panel: `Isc` A at no voltage, `Uoc` V at no current */
export type Panel = { Isc: number; Uoc: number; a: number }
export const panelCurrent = (p: Panel, U: number) => p.Isc - (p.Isc * (Math.exp(U / p.a) - 1)) / (Math.exp(p.Uoc / p.a) - 1)
/** where the panel works with a load of R ohms */
export function onLoad(p: Panel, R: number): { U: number; I: number; P: number } {
  let [a, b] = [0, p.Uoc]
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2
    if (panelCurrent(p, m) > m / R) a = m
    else b = m
  }
  return { U: a, I: a / R, P: (a * a) / R }
}
/** the greatest power there is, and the load that takes it */
export function bestLoad(p: Panel): { U: number; I: number; P: number; R: number } {
  let U = 0
  for (let x = 0; x < p.Uoc; x += p.Uoc / 4000) if (x * panelCurrent(p, x) > U * panelCurrent(p, U)) U = x
  const I = panelCurrent(p, U)
  return { U, I, P: U * I, R: U / I }
}

export type Rectifier = { peak: number; drop: number; R: number; /** F; 0: none */ C: number; T: number }
export const source = (r: Rectifier, t: number) => r.peak * Math.sin((2 * Math.PI * t) / r.T)
/** [t, V over the resistor] from the start; one diode, then a resistor with a capacitor beside it */
export function rectified(r: Rectifier, end: number, n = 600): [number, number][] {
  const out: [number, number][] = [[0, 0]]
  let u = 0
  for (let i = 1; i <= n; i++) {
    const t = (end * i) / n
    const now = source(r, t) - r.drop
    u = r.C > 0 ? Math.max(now, u * Math.exp(-end / n / (r.R * r.C))) : Math.max(0, now)
    out.push([t, u])
  }
  return out
}
/** V, the lowest there is once it runs */
export const lowest = (r: Rectifier) => Math.min(...rectified(r, 3 * r.T, 1200).filter(([t]) => t > r.T).map(([, u]) => u))
