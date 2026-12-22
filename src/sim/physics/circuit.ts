/**
 * Direct current in a network of a few parts and wires, by node potentials. Wires, closed switches and ammeters have
 * a resistance too small to be read anywhere, so that the current through each of them comes out of the same
 * equations. SI units.
 */
export type Part =
  /** a battery without inner resistance; `a` is its + */
  | { id: string; kind: 'battery'; U: number }
  | { id: string; kind: 'resistor' | 'lamp'; R: number }
  | { id: string; kind: 'switch'; closed: boolean }
  /** a point where wires meet, for drawing it: every wire goes to its `a` */
  | { id: string; kind: 'node' }
  | { id: string; kind: 'ammeter' | 'voltmeter'; /** its own resistance; a good meter when left out */ R?: number }
/** Two terminals: "lamppu.a", "paristo.b" */
export type Wire = [string, string]

const WIRE = 1e-4
export const GOOD_AMMETER = 1e-4
export const GOOD_VOLTMETER = 1e7
/** More than this and the battery is short-circuited: no reading means anything. */
const SHORT = 100

export type Solution = {
  /** potentials of the terminals, from the − of the battery */
  v: Record<string, number>
  /** currents through the parts from a to b; out of the + of a battery */
  i: Record<string, number>
  /** currents along the wires, from the first end to the second; 0 for a wire that goes nowhere */
  wires: number[]
  short: boolean
  /** voltage over a part, without its sign */
  U: (id: string) => number
  /** current through a part, without its sign */
  I: (id: string) => number
}

export const ends = (id: string): [string, string] => [`${id}.a`, `${id}.b`]
function ohms(p: Part): number {
  if (p.kind === 'resistor' || p.kind === 'lamp') return p.R
  if (p.kind === 'switch') return p.closed ? WIRE : Infinity
  if (p.kind === 'node') return WIRE
  if (p.kind === 'ammeter') return Math.max(p.R ?? GOOD_AMMETER, GOOD_AMMETER)
  return p.kind === 'voltmeter' ? (p.R ?? GOOD_VOLTMETER) : 0
}

/** Gauss with row swaps; `m` holds the right side in its last column. */
function solveLinear(m: number[][]): number[] | undefined {
  const n = m.length
  for (let c = 0; c < n; c++) {
    let p = c
    for (let r = c + 1; r < n; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r
    if (Math.abs(m[p][c]) < 1e-14) return
    ;[m[c], m[p]] = [m[p], m[c]]
    for (let r = c + 1; r < n; r++) {
      const f = m[r][c] / m[c][c]
      if (f) for (let k = c; k <= n; k++) m[r][k] -= f * m[c][k]
    }
  }
  const x = new Array<number>(n)
  for (let r = n - 1; r >= 0; r--) {
    let s = m[r][n]
    for (let k = r + 1; k < n; k++) s -= m[r][k] * x[k]
    x[r] = s / m[r][r]
  }
  return x
}

export function solve(parts: Part[], wires: Wire[]): Solution {
  const nodes = parts.flatMap((p) => ends(p.id))
  const at = new Map(nodes.map((n, i) => [n, i]))
  type Branch = { from: number; to: number; G: number }
  const branch = (a: string, b: string, R: number): Branch | undefined => {
    const [from, to] = [at.get(a), at.get(b)]
    return from === undefined || to === undefined || from === to || !(R < Infinity) ? undefined : { from, to, G: 1 / Math.max(R, WIRE) }
  }
  const inParts = parts.map((p) => (p.kind === 'battery' ? undefined : branch(`${p.id}.a`, `${p.id}.b`, ohms(p))))
  const inWires = wires.map(([a, b]) => branch(a, b, WIRE))
  const batteries = parts.filter((p) => p.kind === 'battery')
  const all = [...inParts, ...inWires].filter((b) => !!b)

  // Every island of the network needs a zero of its own: the − of its battery, if it has one.
  const root = nodes.map((_, i) => i)
  const find = (i: number): number => (root[i] === i ? i : (root[i] = find(root[i])))
  const join = (a: number, b: number) => void (root[find(b)] = find(a))
  for (const p of batteries) join(at.get(`${p.id}.b`)!, at.get(`${p.id}.a`)!)
  for (const b of all) {
    // the root stays the − of a battery
    const [f, t] = [find(b.from), find(b.to)]
    const minus = (i: number) => batteries.some((p) => at.get(`${p.id}.b`) === i)
    if (minus(t) && !minus(f)) join(t, f)
    else join(f, t)
  }
  const free = nodes.map((_, i) => i).filter((i) => find(i) !== i)
  const col = new Map(free.map((i, k) => [i, k]))
  const n = free.length + batteries.length
  const m = Array.from({ length: n }, () => new Array<number>(n + 1).fill(0))
  const add = (r: number | undefined, c: number | undefined, x: number) => {
    if (r !== undefined && c !== undefined) m[r][c] += x
  }
  for (const { from, to, G } of all) {
    const [f, t] = [col.get(from), col.get(to)]
    add(f, f, G)
    add(t, t, G)
    add(f, t, -G)
    add(t, f, -G)
  }
  batteries.forEach((p, k) => {
    const [a, b] = [col.get(at.get(`${p.id}.a`)!), col.get(at.get(`${p.id}.b`)!)]
    const row = free.length + k
    // out of the + into the network
    add(a, row, -1)
    add(b, row, 1)
    add(row, a, 1)
    add(row, b, -1)
    m[row][n] = p.U
  })
  const x = solveLinear(m)
  const short = !x || batteries.some((_, k) => Math.abs(x[free.length + k]) > SHORT)
  const V = nodes.map((_, i) => (short ? 0 : col.has(i) ? x[col.get(i)!] : 0))
  const flow = (b: Branch | undefined) => (b ? (V[b.from] - V[b.to]) * b.G : 0)
  const v = Object.fromEntries(nodes.map((name, i) => [name, V[i]]))
  const i = Object.fromEntries(parts.map((p, k) => [p.id, p.kind === 'battery' ? (short ? 0 : x[free.length + batteries.indexOf(p)]) : flow(inParts[k])]))
  return {
    v,
    i,
    wires: inWires.map(flow),
    short,
    U: (id) => Math.abs(v[`${id}.a`] - v[`${id}.b`]),
    I: (id) => Math.abs(i[id]),
  }
}

/** Do wires (and closed switches) join these two terminals? */
export function joined(parts: Part[], wires: Wire[], a: string, b: string): boolean {
  const seen = new Set([a])
  const list = [a]
  const links: Wire[] = [...wires, ...parts.flatMap((p) => ((p.kind === 'switch' && p.closed) || p.kind === 'node' ? [ends(p.id)] : []))]
  while (list.length) {
    const x = list.pop()!
    if (x === b) return true
    for (const [p, q] of links) {
      const y = p === x ? q : q === x ? p : undefined
      if (y !== undefined && !seen.has(y)) {
        seen.add(y)
        list.push(y)
      }
    }
  }
  return false
}
/** Is `x` beside `y`: both of its ends on the ends of the other? */
export function beside(parts: Part[], wires: Wire[], x: string, y: string): boolean {
  const j = (p: string, q: string) => joined(parts, wires, p, q)
  return (j(`${x}.a`, `${y}.a`) && j(`${x}.b`, `${y}.b`)) || (j(`${x}.a`, `${y}.b`) && j(`${x}.b`, `${y}.a`))
}
