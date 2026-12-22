/** Waves that travel. SI units, angles in degrees. No page here: the tests run it too. */
/** m */
export const lengthOf = (v: number, f: number) => v / f

/** A single bump, 1 at its top; `w` is about a third of its length. */
export const bump = (u: number, w: number) => Math.exp(-((u / w) ** 2))

/** A rope of L metres with one pulse: at t = 0 its top is in the hand on the left. */
export type Rope = { L: number; v: number; A: number; w: number; /** what comes back from the right end: −1 upside down (tied), 1 as it was (free), 0 nothing */ back: -1 | 0 | 1 }
/** m, sideways, at the place x and the moment t */
export const ropeAt = (r: Rope, x: number, t: number) => {
  const at = r.v * t
  return r.A * (bump(x - at, r.w) + r.back * bump(2 * r.L - x - at, r.w))
}
/** s, when the top of the pulse is x metres from the hand for the first time, or on its way back */
export const passes = (r: Rope, x: number, back = false) => (back ? 2 * r.L - x : x) / r.v

/** The hand goes up and down f times a second from t = 0 on: sideways at x, as a share of the hand's own. */
export const shaken = (L: number, v: number, f: number, back: -1 | 0 | 1, x: number, t: number) => {
  const part = (way: number) => (way < v * t ? Math.sin(2 * Math.PI * f * (t - way / v)) : 0)
  return part(x) + back * part(2 * L - x)
}

/** How deep an echo after t seconds comes from */
export const depthFrom = (v: number, t: number) => (v * t) / 2

/** The direction after a boundary, from the normal; NaN when nothing goes through. */
export function refracted(v1: number, v2: number, deg: number): number {
  const s = (v2 / v1) * Math.sin((deg * Math.PI) / 180)
  return s > 1 ? NaN : (Math.asin(s) * 180) / Math.PI
}

/** An earthquake s metres away: how much later the slower waves come */
export const lag = (s: number, fast: number, slow: number) => s / slow - s / fast

/** A lake, metres deep, x metres from the shore; the deepest place is at 290. */
export const lakeAt = (x: number) => 20 + 7 * Math.sin(x / 52) + 38 * bump(x - 290, 62) - 6 * bump(x - 120, 30) + 0.012 * x
