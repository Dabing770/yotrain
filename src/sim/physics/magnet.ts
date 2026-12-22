import { fieldAt, linesOf, type Box, type Charge } from './electro'

/** Bar magnets, iron and a compass. No page here: the tests run it too. */
/** A bar in the units of a picture. `a`: degrees clockwise, 0: the N end to the right; `l`: from the middle to a pole */
export type Magnet = { x: number; y: number; a: number; l: number; /** strength of a pole */ q?: number }
const RAD = Math.PI / 180

/** Seen from outside, a bar acts like two poles near its ends. */
export const poles = (m: Magnet): Charge[] => {
  const [ux, uy] = [Math.cos(m.a * RAD) * m.l, Math.sin(m.a * RAD) * m.l]
  const q = m.q ?? 1
  return [
    { x: m.x + ux, y: m.y + uy, q },
    { x: m.x - ux, y: m.y - uy, q: -q },
  ]
}
export const around = (list: Magnet[], x: number, y: number) => fieldAt(list.flatMap(poles), x, y, 1)
/** From every N pole to the S poles, for a picture */
export const magnetLines = (list: Magnet[], box: Box, n = 10) => linesOf(list.flatMap(poles), box, n)
/** Which way the N end of a needle points: degrees clockwise, 0: to the right */
export const needle = (f: { x: number; y: number }) => (Math.atan2(f.y, f.x) / RAD + 360) % 360

const far = (r: number) => 1 / (1 + (r / 6) ** 3)
/** 0…1: how much a magnet `r` cm away turns the domains of iron; nothing any more at 20 cm */
export const reach = (r: number) => Math.max(0, (far(r) - far(20)) / (1 - far(20)))
export type Stuff = 'iron' | 'steel' | 'copper'
/** 0…1: how well the domains point the same way. Hard steel keeps most of what it had at best, soft iron very little. */
export function aligned(stuff: Stuff, r: number, best: number): number {
  if (stuff === 'copper') return 0
  return Math.max(reach(r), best * (stuff === 'steel' ? 0.8 : 0.06))
}
/** Directions of `n` domains in degrees; with nothing outside they cancel each other exactly. */
export function domains(n: number, share: number): number[] {
  // a number that has no common factor with n mixes them
  const k = [8, 5, 11, 13].find((p) => n % p !== 0 && gcd(p, n) === 1) ?? 1
  return Array.from({ length: n }, (_, i) => (-180 + (360 * (((i * k) % n) + 0.5)) / n) * (1 - share) ** 1.1)
}
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)
/** 0…1: what is left when all of them are added */
export const together = (list: number[]) => list.reduce((s, a) => s + Math.cos(a * RAD), 0) / list.length

/** µT at r cm from a small magnet, when it is `k` µT at 10 cm */
export const smallMagnet = (k: number, r: number) => k * (10 / r) ** 3
/** degrees from the north, when a field at right angles to that of the Earth is added */
export const deflection = (B: number, earth: number) => Math.atan2(B, earth) / RAD
/** N between two small magnets `d` cm apart */
export const between = (k: number, d: number) => k / d ** 4
