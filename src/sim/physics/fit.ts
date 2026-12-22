/** Lines through measurements, by least squares. No page here: the tests run it too. */

export type Pair = [x: number, y: number]

/** y = kx, through the origin */
export const slopeOf = (list: Pair[]) => list.reduce((n, [x, y]) => n + x * y, 0) / list.reduce((n, [x]) => n + x * x, 0)

/** y = kx + b */
export function lineOf(list: Pair[]): { k: number; b: number } {
  const n = list.length
  const mx = list.reduce((a, [x]) => a + x, 0) / n
  const my = list.reduce((a, [, y]) => a + y, 0) / n
  const k = list.reduce((a, [x, y]) => a + (x - mx) * (y - my), 0) / list.reduce((a, [x]) => a + (x - mx) ** 2, 0)
  return { k, b: my - k * mx }
}

/** How far the measurements are from a curve on average, in the units of y */
export const miss = (list: Pair[], f: (x: number) => number) => list.reduce((n, [x, y]) => n + Math.abs(y - f(x)), 0) / list.length
