/** Warming, melting, boiling and mixing. No page here: the tests run it too. J, kg, °C */

/** J/(kg·K) */
export const C = { ice: 2100, water: 4190 }
/** J/kg to melt and to boil away */
export const MELT = 333_000
export const BOIL = 2_260_000

/** What each part of the way from ice at `T0` ≤ 0 °C to steam at 100 °C takes: warm the ice, melt, warm the water, boil */
export const costs = (m: number, T0: number) => [C.ice * m * -T0, MELT * m, C.water * m * 100, BOIL * m]

/** The same water after Q joules. `part`: which part of the way it is on, 0…4 */
export function warmed(m: number, T0: number, Q: number): { T: number; solid: number; gas: number; part: number } {
  const [a, b, c, d] = costs(m, T0)
  if (Q < a) return { T: T0 + Q / (C.ice * m), solid: 1, gas: 0, part: 0 }
  if (Q < a + b) return { T: 0, solid: 1 - (Q - a) / b, gas: 0, part: 1 }
  if (Q < a + b + c) return { T: (Q - a - b) / (C.water * m), solid: 0, gas: 0, part: 2 }
  if (Q < a + b + c + d) return { T: 100, solid: 0, gas: (Q - a - b - c) / d, part: 3 }
  return { T: 100, solid: 0, gas: 1, part: 4 }
}

/** Where things of different temperature meet when nothing gets out */
export type Thing = { m: number; c: number; T: number }
export const mixed = (...list: Thing[]) => list.reduce((n, x) => n + x.m * x.c * x.T, 0) / list.reduce((n, x) => n + x.m * x.c, 0)

/** A drink (as water) with `ice` kilograms of ice of 0 °C, and how much of the ice is left */
export function iced(m: number, T: number, ice: number): { T: number; left: number } {
  const has = m * C.water * T
  if (has <= ice * MELT) return { T: 0, left: ice - has / MELT }
  return { T: (has - ice * MELT) / ((m + ice) * C.water), left: 0 }
}
/** … and the ice it takes to cool the drink to `to` degrees */
export const iceFor = (m: number, T: number, to: number) => (m * C.water * (T - to)) / (MELT + C.water * to)

/** kPa at which water boils at `T` °C (Antoine), and the other way round */
const MMHG = 0.1333224
export const boilsAt = (T: number) => (T <= 100 ? 10 ** (8.07131 - 1730.63 / (233.426 + T)) : 10 ** (8.14019 - 1810.94 / (244.485 + T))) * MMHG
export const boiling = (p: number) => {
  const x = Math.log10(p / MMHG)
  return p <= 101.33 ? 1730.63 / (8.07131 - x) - 233.426 : 1810.94 / (8.14019 - x) - 244.485
}
