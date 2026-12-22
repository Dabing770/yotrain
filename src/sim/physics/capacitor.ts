import { E0, ELECTRON } from './electro'

/** Potential, plate capacitors and how they empty. SI units. No page here: the tests run it too. */
/** F/m */
export const EPS0 = 8.854e-12
export type Stuff = 'air' | 'paper' | 'glass'
/** relative permittivity, and the field in V/m that it stands */
export const STUFF: { [k in Stuff]: { name: string; er: number; most: number } } = {
  air: { name: 'ilma', er: 1, most: 3e6 },
  paper: { name: 'paperi', er: 3.5, most: 1.6e7 },
  glass: { name: 'lasi', er: 6, most: 1e7 },
}
/** V at x metres from the plus plate; the other plate is the zero */
export const potential = (U: number, d: number, x: number) => U * (1 - x / d)
/** F */
export const capacity = (A: number, d: number, er = 1) => (EPS0 * er * A) / d
export const chargeOf = (C: number, U: number) => C * U
/** J */
export const stored = (C: number, U: number) => (C * U * U) / 2
/** m/s, of a particle that started from rest */
export const speedAfter = (U: number, q = E0, m = ELECTRON) => Math.sqrt((2 * q * U) / m)
/** V left after t seconds; tau = RC */
export const emptying = (U0: number, t: number, tau: number) => U0 * Math.exp(-t / tau)
export const filling = (U0: number, t: number, tau: number) => U0 * (1 - Math.exp(-t / tau))
/** Does the insulation hold? */
export const sparks = (U: number, d: number, stuff: Stuff) => U / d > STUFF[stuff].most
