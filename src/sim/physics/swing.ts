/** A small weight on a string. No page here: the tests run it too. */

/** m/s² */
export const G = 9.81

/** Seconds for one swing there and back, for a string of `l` metres let go at `deg` degrees; right for wide swings, too. */
export function period(l: number, deg = 0): number {
  let [a, b] = [1, Math.cos((deg * Math.PI) / 360)]
  for (let i = 0; i < 6; i++) [a, b] = [(a + b) / 2, Math.sqrt(a * b)]
  return (2 * Math.PI * Math.sqrt(l / G)) / a
}

/** The angle at a moment, as close as an eye can see. */
export const angleAt = (l: number, deg: number, t: number) => deg * Math.cos((2 * Math.PI * t) / period(l, deg))

/** How far something falls from rest, m */
export const fallen = (t: number) => (G * t * t) / 2
/** … and how long it takes */
export const fallTime = (h: number) => Math.sqrt((2 * h) / G)
