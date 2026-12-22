/** One gas at different pressures, volumes and temperatures. No page here: the tests run it too. */
import { R } from './heatwork'
import { error, shown } from './noise'
import { celsius, kelvin, sealed } from './state'

/** The volume that the same gas takes at another pressure and temperature (in kelvins); any units of p and V */
export const refit = (V1: number, p1: number, T1: number, p2: number, T2: number) => (V1 * p1 * T2) / (p2 * T1)
export const pressureOf = (n: number, V: number, T: number) => (n * R * T) / V

/** A closed bottle with 101 kPa at 20 °C, as its gauge shows it: kPa, a little off */
export const gauge = (T: number) => shown(sealed(101, kelvin(20), T) + 0.35 * error(17, Math.round(celsius(T))), 1)

/** The standard atmosphere up to 32 kilometres: kelvins and pascals */
export function sky(h: number): { T: number; p: number } {
  if (h <= 11) {
    const T = 288.15 - 6.5 * h
    return { T, p: 101_325 * (T / 288.15) ** 5.2559 }
  }
  if (h <= 20) return { T: 216.65, p: 22_632 * Math.exp((11 - h) / 6.3416) }
  const T = 196.65 + h
  return { T, p: 5475 * (216.65 / T) ** 34.163 }
}
/** A weather balloon with V0 cubic metres on the ground, `h` kilometres up */
export const swollen = (V0: number, h: number) => refit(V0, sky(0).p, sky(0).T, sky(h).p, sky(h).T)
/** km at which it has grown to `V` */
export function reaches(V0: number, V: number): number {
  let [a, b] = [0, 32]
  for (let i = 0; i < 50; i++) {
    const m = (a + b) / 2
    if (swollen(V0, m) < V) a = m
    else b = m
  }
  return (a + b) / 2
}

/** Three ways from the same state, `u` from 0 to 1: the pressure, the volume or the temperature stays as it is */
export type Way = 'bar' | 'koo' | 'ter'
export type State = { p: number; V: number; T: number }
export function along(way: Way, u: number, from: State): State {
  const k = 1 + u
  if (way === 'bar') return { p: from.p, V: from.V * k, T: from.T * k }
  if (way === 'koo') return { p: from.p * k, V: from.V, T: from.T * k }
  return { p: from.p / k, V: from.V * k, T: from.T }
}
