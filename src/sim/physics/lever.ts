/** Forces that turn things. SI units, angles in degrees, anticlockwise is positive. No page here: the tests run it too. */
import { G } from './swing'

const rad = (deg: number) => (deg * Math.PI) / 180
/** m, how far the line of a force passes from the axis: it acts r metres away at an angle to the arm */
export const leverArm = (r: number, deg = 90) => r * Math.sin(rad(deg))
/** N·m */
export const torque = (F: number, r: number, deg = 90) => F * leverArm(r, deg)

/** A plank of L metres and m kilograms on supports at a and b; someone of M kilograms stands at x. Metres from the left end. */
export type Plank = { L: number; m: number; a: number; b: number; M: number; x: number }
/** What the two supports carry, N. One that would have to pull is negative: there the plank lifts off. */
export function supports({ L, m, a, b, M, x }: Plank): [number, number] {
  const right = (G * (M * (x - a) + m * (L / 2 - a))) / (b - a)
  return [G * (M + m) - right, right]
}

/** The slope on which something falls over: `wide` metres between its feet, its centre of gravity h metres up, in the middle. */
export const tipsAt = (wide: number, h: number) => (Math.atan(wide / 2 / h) * 180) / Math.PI
