/** How much current a component lets through at a voltage: a resistor, a lamp that gets hot, and one that conducts the better the hotter it is. */
export type Component = { kind: 'ohm'; R: number } | { kind: 'lamp' | 'ntc'; /** cold */ R0: number; /** change of the resistance for every volt, Ω */ k: number }

export function resistance(c: Component, U: number): number {
  if (c.kind === 'ohm') return c.R
  // the second one falls towards a third of what it was
  return c.kind === 'lamp' ? c.R0 + c.k * U : c.R0 / 3 + ((2 * c.R0) / 3) * Math.exp((-c.k * U) / c.R0)
}
export const current = (c: Component, U: number) => U / resistance(c, U)
