/** Something that slides or rolls along a track of hills, by its energy alone. No page here: the tests run it too. */
import { G } from './swing'

/** Height of the track at x metres. A rough part turns μ·m·g into heat for every metre along the ground. */
export type Track = { h: (x: number) => number; from: number; to: number; rough?: [from: number, to: number, mu: number][] }
/** `v` to the right is positive; `q`: heat so far for every kilogram, J/kg */
export type Moment = { t: number; x: number; v: number; q: number }

/** The heights of a ride through these points, level at every one of them but the first: there it starts to roll. */
export function hills(points: [x: number, h: number][]): (x: number) => number {
  return (x) => {
    const last = points.length - 1
    if (x <= points[0][0]) return points[0][1] + ((points[0][0] - x) * (points[0][1] - points[1][1]) * Math.PI) / 2 / (points[1][0] - points[0][0])
    if (x >= points[last][0]) return points[last][1]
    const i = points.findIndex((p) => p[0] > x) - 1
    const [[a, ha], [b, hb]] = [points[i], points[i + 1]]
    const u = (x - a) / (b - a)
    return i ? ha + ((hb - ha) * (1 - Math.cos(Math.PI * u))) / 2 : ha + (hb - ha) * Math.sin((Math.PI / 2) * u)
  }
}

const roughness = (k: Track, x: number) => k.rough?.find(([a, b]) => x >= a && x <= b)?.[2] ?? 0
/** J/kg of heat between two places next to each other */
const rub = (k: Track, a: number, b: number) =>
  (k.rough ?? []).reduce((n, [from, to, mu]) => n + mu * G * Math.max(0, Math.min(to, Math.max(a, b)) - Math.max(from, Math.min(a, b))), 0)

/** From x0 with the speed v0 (0: it starts downhill) until it leaves the track, stops, or `most` seconds are over. */
export function ride(k: Track, x0: number, v0 = 0, most = 60, n = 500): Moment[] {
  const dx = (k.to - k.from) / n
  const slope = (x: number) => (k.h(x + 1e-4) - k.h(x - 1e-4)) / 2e-4
  const whole = G * k.h(x0) + (v0 * v0) / 2
  let dir = v0 ? Math.sign(v0) : slope(x0) < 0 ? 1 : -1
  let now: Moment = { t: 0, x: x0, v: v0, q: 0 }
  const list = [now]
  while (now.t < most && list.length < 60_000) {
    const from = now
    const go = (f: number) => {
      const x = Math.min(k.to, Math.max(k.from, from.x + dir * dx * f))
      const q = from.q + rub(k, from.x, x)
      return { x, q, vv: 2 * (whole - q - G * k.h(x)) }
    }
    let to = go(1)
    const turns = to.vv < 0
    if (turns) {
      let [a, b] = [0, 1]
      for (let i = 0; i < 40; i++) go((a + b) / 2).vv < 0 ? (b = (a + b) / 2) : (a = (a + b) / 2)
      to = { ...go(a), vv: 0 }
    }
    const v = Math.sqrt(Math.max(0, to.vv))
    const mean = (Math.abs(from.v) + v) / 2
    const ds = Math.hypot(to.x - from.x, k.h(to.x) - k.h(from.x))
    if (ds > 1e-9 && mean > 0) {
      now = { t: from.t + ds / mean, x: to.x, v: dir * v, q: to.q }
      list.push(now)
    }
    if (turns) {
      const down = slope(to.x)
      // too rough to slide back
      if (Math.abs(down) <= Math.max(1e-4, roughness(k, to.x))) break
      const back = down < 0 ? 1 : -1
      if (back === dir && ds <= 1e-9) break
      dir = back
    } else if (now.x >= k.to - 1e-9 || now.x <= k.from + 1e-9 || ds <= 1e-9) break
  }
  return list
}

/** Where it is at a moment; the pieces between are short, with an even acceleration. */
export function momentAt(list: Moment[], t: number): Moment {
  const last = list[list.length - 1]
  if (t <= 0) return list[0]
  if (t >= last.t) return last
  let [a, b] = [0, list.length - 1]
  while (b - a > 1) {
    const c = (a + b) >> 1
    if (list[c].t <= t) a = c
    else b = c
  }
  const [p, q] = [list[a], list[b]]
  const u = (t - p.t) / (q.t - p.t)
  const [v, w] = [Math.abs(p.v), Math.abs(q.v)]
  const f = (2 * v * u + (w - v) * u * u) / (v + w)
  return { t, x: p.x + (q.x - p.x) * f, v: Math.sign(p.v || q.v) * (v + (w - v) * u), q: p.q + (q.q - p.q) * f }
}
/** The first moment at a place, or undefined. */
export const whenAt = (list: Moment[], x: number) => list.find((m, i) => i > 0 && (list[i - 1].x - x) * (m.x - x) <= 0)
