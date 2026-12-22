/** Motion along a straight line: a speed at the start, and then one constant acceleration after another. SI units. */
export type Leg = { a: number; T: number }
export type Motion = { v0: number; legs: Leg[] }

export const lasts = (m: Motion) => m.legs.reduce((t, l) => t + l.T, 0)

/** Place, speed and acceleration at a moment; before the start as at the start, after the end as at the end. */
export function at(m: Motion, t: number): { s: number; v: number; a: number } {
  let [s, v, left] = [0, m.v0, Math.max(0, t)]
  for (const [i, { a, T }] of m.legs.entries()) {
    const dt = Math.min(left, T)
    s += v * dt + (a * dt * dt) / 2
    v += a * dt
    left -= dt
    if (left <= 0 && (dt < T || i === m.legs.length - 1)) return { s, v, a }
  }
  return { s, v, a: 0 }
}

/** Constant acceleration for T seconds; one that brakes stops and does not go backwards. */
export function drive(v0: number, a: number, T: number): Motion {
  const stop = a < 0 ? v0 / -a : Infinity
  return { v0, legs: stop < T ? [{ a, T: stop }, { a: 0, T: T - stop }] : [{ a, T }] }
}
