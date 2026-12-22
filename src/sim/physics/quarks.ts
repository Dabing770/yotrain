import { dice } from './noise'

/** Quarks, what they make, and what never changes in a reaction. No page here: the tests run it too. */
export type Quark = 'u' | 'd' | 's' | 'U' | 'D' | 'S'
/** Charge in thirds of e; a capital letter is the antiquark */
export const THIRDS: { [k in Quark]: number } = { u: 2, d: -1, s: -1, U: -2, D: 1, S: 1 }
export const charge = (list: Quark[]) => list.reduce((n, q) => n + THIRDS[q], 0) / 3
/** as it is written: an antiquark has a line above it */
export const plain = (q: Quark) => q.toLowerCase()
export const anti = (q: Quark) => q !== plain(q)

const NAMES: { [k: string]: string } = {
  uuu: 'Δ⁺⁺', uud: 'protoni', udd: 'neutroni', ddd: 'Δ⁻', uus: 'Σ⁺', uds: 'Λ', dds: 'Σ⁻', uss: 'Ξ⁰', dss: 'Ξ⁻', sss: 'Ω⁻',
  uD: 'pioni π⁺', dU: 'pioni π⁻', uU: 'pioni π⁰', dD: 'pioni π⁰', uS: 'kaoni K⁺', sU: 'kaoni K⁻', dS: 'kaoni K⁰', sD: 'kaoni K⁰', sS: 'φ',
}
/** The particle that these quarks make, or nothing when they do not go together */
export function hadron(list: Quark[]): string | undefined {
  const order = 'udsUDS'
  return NAMES[[...list].sort((a, b) => order.indexOf(a) - order.indexOf(b)).join('')]
}

/** Sign, charge, baryon number, lepton number */
export type Part = { sign: string; name: string; Q: number; B: number; L: number }
export const PARTS: { [k: string]: Part } = {
  p: { sign: 'p', name: 'protoni', Q: 1, B: 1, L: 0 },
  n: { sign: 'n', name: 'neutroni', Q: 0, B: 1, L: 0 },
  e: { sign: 'e⁻', name: 'elektroni', Q: -1, B: 0, L: 1 },
  ep: { sign: 'e⁺', name: 'positroni', Q: 1, B: 0, L: -1 },
  nu: { sign: 'ν', name: 'neutriino', Q: 0, B: 0, L: 1 },
  pim: { sign: 'π⁻', name: 'pioni', Q: -1, B: 0, L: 0 },
  g: { sign: 'γ', name: 'fotoni', Q: 0, B: 0, L: 0 },
}
export type Reaction = { before: string[]; after: string[] }
export const sumOf = (list: string[], k: 'Q' | 'B' | 'L') => list.reduce((n, x) => n + PARTS[x][k], 0)
/** The first thing that would change: charge, baryon number or lepton number; '' when the reaction can happen */
export const broken = (r: Reaction): 'Q' | 'B' | 'L' | '' => (['Q', 'B', 'L'] as const).find((k) => sumOf(r.before, k) !== sumOf(r.after, k)) ?? ''
export const REACTIONS: Reaction[] = [
  { before: ['p', 'e'], after: ['n', 'nu'] },
  { before: ['p', 'p'], after: ['p', 'p', 'n'] },
  { before: ['pim'], after: ['e', 'nu'] },
  { before: ['n'], after: ['p', 'ep', 'nu'] },
]

/** Two photons fly apart from a place near (x, y): where they meet a ring with the radius 1. `i`: which pair */
export function pair(i: number, x: number, y: number, seed = 61): [[number, number], [number, number]] {
  const [px, py] = [x + 0.05 * (dice(seed, 3 * i) - 0.5), y + 0.05 * (dice(seed, 3 * i + 1) - 0.5)]
  const a = Math.PI * dice(seed, 3 * i + 2)
  const [ux, uy] = [Math.cos(a), Math.sin(a)]
  const b = px * ux + py * uy
  const root = Math.sqrt(b * b + 1 - px * px - py * py)
  return [
    [px + (root - b) * ux, py + (root - b) * uy],
    [px - (root + b) * ux, py - (root + b) * uy],
  ]
}
