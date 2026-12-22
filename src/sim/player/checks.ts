import { near, num } from '../format'
import type { Verdict } from '../types'

/**
 * A number typed by the student against the right one, and against the usual wrong ones, each with something to
 * think about. Nothing when it is right.
 */
export function wrongNumber(text: string, right: number, tol: number, o: {
  at: string
  unit?: string
  /** nothing typed yet */
  empty: string
  /** wrong, but not in one of the usual ways */
  far: string
  usual?: [value: number, say: string, tol?: number][]
}): Verdict | undefined {
  const x = num(text, o.unit)
  if (Number.isNaN(x)) return { ok: false, at: o.at, say: text.trim() ? 'Kirjoita pelkkä luku, esimerkiksi 2,5.' : o.empty }
  if (near(x, right, tol)) return
  const known = o.usual?.find(([value, , t]) => near(x, value, t ?? tol) && !near(value, right, tol))
  return { ok: false, at: o.at, say: known ? known[1] : o.far }
}
/** One of several answers against the right one; every wrong one has something to think about. Nothing when it is right. */
export function wrongChoice(value: string, right: string, o: { at: string; /** nothing chosen yet */ empty: string; wrong: Record<string, string> }): Verdict | undefined {
  if (value === right) return
  return { ok: false, at: o.at, say: o.wrong[value] ?? o.empty }
}
/** The first thing that is wrong. */
export const first = (...list: (Verdict | undefined | false)[]) => list.find((v): v is Verdict => !!v)
