/** Waves that meet. SI units. No page here: the tests run it too. */
import { bump } from './wave'

/** Two pulses on one rope, A from the left and B from the right; both x0 metres from the middle at t = 0. */
export const meeting = (A: number, B: number, x0: number, v: number, w: number, x: number, t: number) => A * bump(x + x0 - v * t, w) + B * bump(x - x0 + v * t, w)

/** Listener x metres aside from the middle, `far` metres in front of two loudspeakers that are d metres apart */
export const ways = (d: number, far: number, x: number): [number, number] => [Math.hypot(far, x + d / 2), Math.hypot(far, x - d / 2)]
/** 0…1: how strong two equal waves are together after ways that differ by ds */
export const together = (ds: number, lambda: number) => Math.abs(Math.cos((Math.PI * ds) / lambda))
/** The place, to the right of the middle, where the ways differ by ds */
export function placeFor(d: number, far: number, ds: number): number {
  let [a, b] = [0, 50]
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2
    const [p, q] = ways(d, far, m)
    if (p - q < ds) a = m
    else b = m
  }
  return a
}

export type Source = { x: number; y: number; a: number }
/** A picture of waves: at every place C·cos(ωt) + S·sin(ωt). */
export type Waves = { cols: number; rows: number; C: Float32Array; S: Float32Array }
/** Round waves from points; the picture is w × h metres with its upper left corner at (x0, y0). */
export function round(list: Source[], lambda: number, cols: number, rows: number, x0: number, y0: number, w: number, h: number, from = -Infinity): Waves {
  const [C, S] = [new Float32Array(cols * rows), new Float32Array(cols * rows)]
  const k = (2 * Math.PI) / lambda
  for (let j = 0; j < rows; j++) {
    const y = y0 + ((j + 0.5) / rows) * h
    if (y < from) continue
    for (let i = 0; i < cols; i++) {
      const x = x0 + ((i + 0.5) / cols) * w
      let [c, s] = [0, 0]
      for (const p of list) {
        const r = Math.hypot(x - p.x, y - p.y)
        const a = p.a / Math.sqrt(1 + r / lambda)
        c += a * Math.cos(k * r)
        s += a * Math.sin(k * r)
      }
      C[j * cols + i] = c
      S[j * cols + i] = s
    }
  }
  return { cols, rows, C, S }
}
/**
 * A straight wave that comes down to a wall at y = 0 and goes on through an opening of `a` metres in its middle: every
 * point of the opening sends round waves (Huygens).
 */
export function opening(a: number, lambda: number, cols: number, rows: number, w: number, up: number, down: number): Waves {
  const n = Math.max(5, Math.ceil((a / lambda) * 9))
  const list = Array.from({ length: n }, (_, i) => ({ x: ((i + 0.5) / n - 0.5) * a, y: 0, a: 1 }))
  const all = round(list, lambda, cols, rows, -w / 2, -up, w, up + down, 0)
  // as strong in the middle of the opening as the wave that comes
  const k = (2 * Math.PI) / lambda
  const size = (a / lambda) * 0.9 + 0.35
  for (let j = 0; j < rows; j++) {
    const y = -up + ((j + 0.5) / rows) * (up + down)
    for (let i = 0; i < cols; i++) {
      const at = j * cols + i
      if (y < 0) {
        all.C[at] = Math.cos(k * y)
        all.S[at] = Math.sin(k * y)
      } else {
        const x = (-0.5 + (i + 0.5) / cols) * w
        const tilt = (1 + y / Math.hypot(x, y)) / 2
        const p = (tilt / (n / size)) * 1
        // the phase of a sum of round waves is an eighth of a period behind; it does not show
        all.C[at] *= p
        all.S[at] *= p
      }
    }
  }
  return all
}

/** The strength of a wave behind an opening in a direction, 0…1 */
export const spread = (a: number, lambda: number, deg: number) => {
  const u = (Math.PI * a * Math.sin((deg * Math.PI) / 180)) / lambda
  return u === 0 ? 1 : Math.abs(Math.sin(u) / u)
}
/** Degrees from straight on to where it is half as strong; 90 when it goes everywhere */
export function halfWidth(a: number, lambda: number): number {
  for (let d = 0; d <= 90; d += 0.25) if (spread(a, lambda, d) < 0.5) return d
  return 90
}

/** A string held at x = 0 and shaken a little at x = L: how far it swings at x, for a hand that moves 1. `loss`: small. */
export const swingOf = (x: number, L: number, v: number, f: number, loss = 0.05) => {
  const k = (2 * Math.PI * f) / v
  return Math.sin(k * x) / Math.hypot(Math.sin(k * L), loss)
}
/** Hz, with n loops */
export const tone = (n: number, v: number, L: number) => (n * v) / (2 * L)

/** 0…1: how loud a tube closed by water at one end sounds; the wave reaches `extra` metres out of its mouth. */
export const tubeLoud = (l: number, f: number, v: number, extra: number, loss = 0.09) => loss / Math.hypot(Math.cos((2 * Math.PI * f * (l + extra)) / v), loss)
/** m, the n-th length that sounds (n = 1, 2, …) */
export const tubeAt = (n: number, f: number, v: number, extra: number) => ((2 * n - 1) * v) / (4 * f) - extra
