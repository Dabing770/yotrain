/** Things that swing to and fro. SI units; no page here: the tests run it too. */
/** s, for m kilograms on a spring of k N/m */
export const springTime = (m: number, k: number) => 2 * Math.PI * Math.sqrt(m / k)
/** kg that swing with the period T on that spring */
export const massFor = (T: number, k: number) => k * (T / (2 * Math.PI)) ** 2
/** s, for a pendulum of l metres and small swings */
export const pendulumTime = (l: number, g: number) => 2 * Math.PI * Math.sqrt(l / g)
/** J, all the energy of the swinging */
export const energyOf = (k: number, A: number) => (k * A * A) / 2
/** m/s, in the middle */
export const fastest = (m: number, k: number, A: number) => A * Math.sqrt(k / m)

/** Let go at A; it dies away as e^(−b t). Place and speed at a moment. */
export function swingAt(A: number, T: number, b: number, t: number): { x: number; v: number } {
  const w0 = (2 * Math.PI) / T
  const w = Math.sqrt(Math.max(1e-9, w0 * w0 - b * b))
  const e = A * Math.exp(-b * t)
  return { x: e * (Math.cos(w * t) + (b / w) * Math.sin(w * t)), v: (-e * w0 * w0 * Math.sin(w * t)) / w }
}

/**
 * Something with the natural frequency f0 that is pushed f times a second, long enough. `b`: how fast it would die away
 * alone (1/s); `push`: how hard, as the acceleration of the largest push.
 */
export const driven = (f0: number, f: number, b: number, push: number) => {
  const [w0, w] = [2 * Math.PI * f0, 2 * Math.PI * f]
  return push / Math.hypot(w0 * w0 - w * w, 2 * b * w)
}

/** The same from rest: where it is n times in `most` seconds. */
export function pushed(f0: number, f: number, b: number, push: number, most: number, n: number): number[] {
  const [w0, w] = [2 * Math.PI * f0, 2 * Math.PI * f]
  const many = 8
  const dt = most / n / many
  const a = (t: number, x: number, v: number) => push * Math.sin(w * t) - w0 * w0 * x - 2 * b * v
  let [x, v] = [0, 0]
  const out = [0]
  for (let i = 0; i < n * many; i++) {
    const t = i * dt
    const [k1, l1] = [v, a(t, x, v)]
    const [k2, l2] = [v + (l1 * dt) / 2, a(t + dt / 2, x + (k1 * dt) / 2, v + (l1 * dt) / 2)]
    const [k3, l3] = [v + (l2 * dt) / 2, a(t + dt / 2, x + (k2 * dt) / 2, v + (l2 * dt) / 2)]
    const [k4, l4] = [v + l3 * dt, a(t + dt, x + k3 * dt, v + l3 * dt)]
    x += (dt * (k1 + 2 * k2 + 2 * k3 + k4)) / 6
    v += (dt * (l1 + 2 * l2 + 2 * l3 + l4)) / 6
    if (i % many === many - 1) out.push(x)
  }
  return out
}
