/** Heat and work into a gas, heat out of a mug, engines and heat pumps. No page here: the tests run it too. */
import { kelvin, P0 } from './state'

export const R = 8.314
/** moles of a gas at p, V, T */
export const moles = (p: number, V: number, T: number) => (p * V) / (R * T)

/** Air pressed (or let out) from V1 to V2 cubic metres. Quickly: no heat gets away. Slowly: it stays as warm as the room. */
export type Stroke = { V1: number; V2: number; quick: boolean }
const T0 = kelvin(20)
export function squeezed({ V1, V2, quick }: Stroke) {
  const n = moles(P0, V1, T0)
  if (!quick) {
    const W = n * R * T0 * Math.log(V1 / V2)
    return { T: T0, p: (P0 * V1) / V2, W, Q: -W }
  }
  const T = T0 * (V1 / V2) ** 0.4
  return { T, p: P0 * (V1 / V2) ** 1.4, W: 2.5 * n * R * (T - T0), Q: 0 }
}

/** What a mug loses for each degree over the room, W/K: over the rim, through the wall, and as radiation */
export type Mug = { lid: boolean; gap: boolean; shiny: boolean }
export const leaks = (m: Mug) => ({ top: m.lid ? 0.03 : 0.4, wall: m.gap ? 0.01 : 0.25, glow: m.shiny ? 0.015 : 0.15 })
const HOLDS = 0.35 * 4190
export const coffee = (m: Mug, minutes: number, from = 85, room = 20) => {
  const k = leaks(m)
  return room + (from - room) * Math.exp((-(k.top + k.wall + k.glow) * minutes * 60) / HOLDS)
}

/** Two equal blocks that touch, after a share `u` of the time (1: practically the same temperature) */
export const evened = (hot: number, cold: number, u: number) => {
  const gap = ((hot - cold) / 2) * (Math.exp(-4 * u) - Math.exp(-4) * u)
  return [(hot + cold) / 2 + gap, (hot + cold) / 2 - gap] as const
}

/** The best efficiency there can be between two temperatures in kelvins */
export const best = (T1: number, T2: number) => 1 - T2 / T1

/** Joules of heat for each joule of electricity, when the pump gives off air of 35 °C */
export const cop = (outside: number) => (0.4 * kelvin(35)) / (35 - outside)
