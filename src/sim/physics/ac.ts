/** Alternating voltage, transformers and a power line. SI units. No page here: the tests run it too. */

/** V: the greatest voltage of a coil that turns `f` times in a second */
export const peakOf = (N: number, B: number, A: number, f: number) => N * B * A * 2 * Math.PI * f
export const rms = (peak: number) => peak / Math.SQRT2
export const wave = (peak: number, f: number, t: number) => peak * Math.sin(2 * Math.PI * f * t)
/** Mean power in a resistor over whole periods, W */
export const heat = (U: number, R: number) => (U * U) / R

/** V on the second side of a transformer; nothing with a steady voltage */
export const second = (U1: number, N1: number, N2: number, steady = false) => (steady ? 0 : (U1 * N2) / N1)
/** A on the first side when nothing is lost */
export const firstCurrent = (U1: number, U2: number, I2: number, share = 1) => (U2 * I2) / (share * U1)

/** A line that brings P watts at U volts: its current, and what the line of R ohms turns into heat */
export function line(P: number, U: number, R: number): { I: number; lost: number; share: number } {
  const I = P / U
  const lost = R * I * I
  return { I, lost, share: lost / P }
}
