/** Magnetic flux and the voltage of its change. SI units unless told. No page here: the tests run it too. */

/** Wb through a loop; `a`: degrees between the field and the normal of the loop */
export const flux = (B: number, A: number, a = 0) => B * A * Math.cos((a * Math.PI) / 180)
/** V, the size of it */
export const induced = (N: number, change: number, time: number) => Math.abs((N * change) / time)

/** Wb through one turn when the middle of a small magnet is `x` cm from the middle of a coil */
export const TOP = 60e-6
const WIDE = 3.4
export const magnetFlux = (x: number, top = TOP) => top / (1 + (x / WIDE) ** 2) ** 1.5
/** Wb for every cm */
export const fluxSlope = (x: number, top = TOP) => (-3 * x * top) / (WIDE * WIDE * (1 + (x / WIDE) ** 2) ** 2.5)
/** V while the distance changes by `v` cm/s. Positive when the flux grows: the wires of the meter are joined that way. */
export const pulse = (N: number, x: number, v: number, top = TOP) => N * fluxSlope(x, top) * v

/** Flux against time in straight pieces: [s, Wb] */
export type Piece = [number, number]
export function fluxAt(list: Piece[], t: number): number {
  for (let i = 1; i < list.length; i++) {
    const [[a, x], [b, y]] = [list[i - 1], list[i]]
    if (t <= b) return x + ((y - x) * (t - a)) / (b - a)
  }
  return list[list.length - 1][1]
}
export function slopeAt(list: Piece[], t: number): number {
  for (let i = 1; i < list.length; i++) if (t <= list[i][0]) return (list[i][1] - list[i - 1][1]) / (list[i][0] - list[i - 1][0])
  return 0
}

/** A rod on rails: voltage, current, the force that brakes it and the power that goes into heat */
export const rails = (B: number, l: number, v: number, R: number) => {
  const e = B * l * v
  const I = e / R
  return { e, I, F: B * I * l, P: e * I }
}

export type Plate = 'solid' | 'slots' | 'plastic'
/** 1/s: how hard the field brakes a plate that is in the middle of it */
const BRAKE: { [k in Plate]: number } = { solid: 11, slots: 1.5, plastic: 0 }
/** A plate swings through a magnet: its angle in degrees for every 1/n of `end` seconds */
export function swinging(plate: Plate, end: number, n: number, start = 40): number[] {
  const w2 = 9.81 / 0.62
  let [a, w] = [(start * Math.PI) / 180, 0]
  const out = [start]
  const m = 10
  const dt = end / n / m
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < m; k++) {
      w += (-w2 * Math.sin(a) - (BRAKE[plate] * Math.exp(-((a / 0.2) ** 2)) + 0.015) * w) * dt
      a += w * dt
    }
    out.push((a * 180) / Math.PI)
  }
  return out
}
/** s, after which it does not swing further than `deg` any more; the end of the list when it still does */
export function restsAfter(list: number[], end: number, deg = 3): number {
  for (let i = list.length - 1; i >= 0; i--) if (Math.abs(list[i]) > deg) return (end * i) / (list.length - 1)
  return 0
}

/** A magnet falls from `h` cm above a coil: where it is (cm above the middle), and the voltage */
export const falling = (h: number, t: number) => h - 0.5 * 981 * t * t
export const fallPulse = (N: number, h: number, t: number, top = TOP) => pulse(N, falling(h, t), -981 * t, top)
