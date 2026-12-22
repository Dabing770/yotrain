/** Things that fall round a planet or a star. SI units. No page here: the tests run it too. */
export const GAMMA = 6.67e-11
export const EARTH = { M: 5.97e24, R: 6.37e6 }
export const MARS = { M: 6.42e23, R: 3.39e6 }
export const MOON = { M: 7.35e22, R: 1.74e6 }
/** kg */
export const SUN = 1.99e30

/** N, between two bodies r metres apart, counted from their centres */
export const attraction = (m1: number, m2: number, r: number) => (GAMMA * m1 * m2) / (r * r)
/** m/s², how fast things fall there */
export const fallAt = (M: number, r: number) => (GAMMA * M) / (r * r)
/** m/s, on a circle */
export const circular = (M: number, r: number) => Math.sqrt((GAMMA * M) / r)
/** s, once round a circle */
export const lap = (M: number, r: number) => (2 * Math.PI * r) / circular(M, r)
/** m/s, never to come back */
export const escape = (M: number, r: number) => Math.sqrt(2) * circular(M, r)

/** Metres from the centre of the planet, x to the right and y up; v in m/s */
export type Place = { t: number; x: number; y: number; v: number }
export type Flight = { list: Place[]; end: 'ground' | 'round' | 'away' }
/**
 * Let go at the height of `r` metres from the centre with the speed v to the right, no engine: until it hits the
 * ground, comes back to where it started, or `most` seconds have passed.
 */
export function fly(M: number, R: number, r: number, v: number, most: number, keep = 360): Flight {
  const GM = GAMMA * M
  const n = 6000
  const dt = most / n
  const f = ([x, y, vx, vy]: number[]) => {
    const k = -GM / Math.pow(x * x + y * y, 1.5)
    return [vx, vy, k * x, k * y]
  }
  const move = (s: number[], d: number[], k: number) => s.map((q, i) => q + d[i] * k)
  let s = [0, r, v, 0]
  let turned = 0
  const all: Place[] = [{ t: 0, x: 0, y: r, v }]
  let end: Flight['end'] = 'away'
  for (let i = 1; i <= n; i++) {
    const a = f(s)
    const b = f(move(s, a, dt / 2))
    const c = f(move(s, b, dt / 2))
    const d = f(move(s, c, dt))
    const next = s.map((q, j) => q + ((a[j] + 2 * b[j] + 2 * c[j] + d[j]) * dt) / 6)
    turned += Math.atan2(s[1] * next[0] - s[0] * next[1], s[0] * next[0] + s[1] * next[1])
    const far = Math.hypot(next[0], next[1])
    if (far < R) {
      const was = Math.hypot(s[0], s[1])
      const u = (was - R) / (was - far)
      all.push({ t: (i - 1 + u) * dt, x: s[0] + (next[0] - s[0]) * u, y: s[1] + (next[1] - s[1]) * u, v: Math.hypot(next[2], next[3]) })
      end = 'ground'
      break
    }
    s = next
    if (turned >= 2 * Math.PI) {
      all.push({ t: i * dt, x: 0, y: r, v })
      end = 'round'
      break
    }
    all.push({ t: i * dt, x: s[0], y: s[1], v: Math.hypot(s[2], s[3]) })
  }
  const each = Math.max(1, Math.floor(all.length / keep))
  return { list: all.filter((_, i) => i % each === 0 || i === all.length - 1), end }
}

export function placeAt(list: Place[], t: number): Place {
  let i = 1
  while (i < list.length - 1 && list[i].t < t) i++
  const [a, b] = [list[i - 1], list[i]]
  const u = Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t || 1)))
  const mix = (p: number, q: number) => p + (q - p) * u
  return { t, x: mix(a.x, b.x), y: mix(a.y, b.y), v: mix(a.v, b.v) }
}

/** An ellipse round a star that is `near` metres away at the closest and `far` at the farthest place. */
export const ellipse = (near: number, far: number) => ({ a: (near + far) / 2, b: Math.sqrt(near * far), e: (far - near) / (far + near) })
/** s, Kepler's third law */
export const yearOf = (M: number, near: number, far: number) => 2 * Math.PI * Math.sqrt(Math.pow((near + far) / 2, 3) / (GAMMA * M))
/** Where it is a share of its year after the closest place, which lies at +x; the star is at the origin. */
export function onEllipse(M: number, near: number, far: number, share: number) {
  const { a, b, e } = ellipse(near, far)
  const m = 2 * Math.PI * (share - Math.floor(share))
  let E = m + e * Math.sin(m)
  for (let i = 0; i < 40; i++) E -= (E - e * Math.sin(E) - m) / (1 - e * Math.cos(E))
  const [x, y] = [a * (Math.cos(E) - e), b * Math.sin(E)]
  const r = Math.hypot(x, y)
  return { x, y, r, v: Math.sqrt(GAMMA * M * (2 / r - 1 / a)) }
}
