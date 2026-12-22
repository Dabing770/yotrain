/** Batteries that have a resistance of their own. SI units, capacity in Ah. No page here: the tests run it too. */
/** A, through a load of R ohms */
export const currentOf = (E: number, Rs: number, R: number) => E / (R + Rs)
/** V, between the terminals while it gives I amperes; a negative I charges it */
export const terminal = (E: number, Rs: number, I: number) => E - Rs * I
/** Ω, from the voltage under load */
export const innerOf = (E: number, U: number, I: number) => (E - U) / I
/** A into the battery from a charger of U volts, + to +; negative: the battery empties into it */
export const charging = (U: number, E: number, Rs: number) => (U - E) / Rs
/** V, what the charger must give for I amperes */
export const chargerFor = (I: number, E: number, Rs: number) => E + Rs * I
/** Light of a filament lamp, share of what it gives at its own voltage: about the third power and a half */
export const shine = (U: number, own: number) => Math.max(0, U / own) ** 3.4
/** Wh */
export const energyOf = (Ah: number, U: number) => Ah * U
/** h */
export const lasting = (Ah: number, I: number) => Ah / I

export type Way = 'series' | 'parallel'
/** n equal batteries as one */
export const packOf = (n: number, way: Way, one: { E: number; Rs: number; Ah: number }) =>
  way === 'series' ? { E: n * one.E, Rs: n * one.Rs, Ah: one.Ah } : { E: one.E, Rs: one.Rs / n, Ah: n * one.Ah }

/** V, between the terminals of a car battery: lights on, from `from` to `to` seconds the starter, too */
export function startUp(t: number, E: number, Rs: number, light: number, all: number, from: number, to: number) {
  if (t < from || t > to) return terminal(E, Rs, light)
  // the motor takes most at the very start
  const kick = 1 + 0.35 * Math.exp(-(t - from) / 0.09)
  return terminal(E, Rs, all * (t - from < 0.6 ? kick : 1))
}
