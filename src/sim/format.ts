/** Numbers the Finnish way, and reading the ones a student types. */

/** 7063.2 -> "7 063,2": decimal comma, a narrow space between thousands, a real minus sign. */
export function fi(x: number, digits = 0): string {
  const [int, dec] = Math.abs(x).toFixed(digits).split('.')
  const minus = x < 0 && Number(x.toFixed(digits)) !== 0 ? '−' : ''
  return minus + int.replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f') + (dec ? ',' + dec : '')
}

/** Decimals only where there are any: 22 -> "22", 5.5 -> "5,5" */
export const brief = (x: number, digits = 1) => fi(x, Math.abs(x - Math.round(x)) < 1e-6 ? 0 : digits)

/** The same inside $…$ */
export const tex = (x: number, digits = 0) => fi(x, digits).replace(',', '{,}').replace(/\u202f/g, '\\,').replace('−', '-')

/** Three significant figures, as in an answer: 24.26 -> "24,3", 6666.7 -> "6670" */
export const digitsFor = (x: number, n = 3) => Math.max(0, n - 1 - Math.floor(Math.log10(Math.abs(x) || 1)))

/** "87,3", "87.3", "1 200", "1,7 kN" (with the unit asked for); NaN when it is no number. */
export function num(text: string, unit = ''): number {
  let s = text.replace(/[\s\u00a0\u202f]/g, '')
  const u = unit.replace(/\s/g, '')
  if (u && s.toLowerCase().endsWith(u.toLowerCase())) s = s.slice(0, -u.length)
  s = s.replace(/[−–]/g, '-').replace(',', '.')
  return /^[-+]?(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : NaN
}

/** -10 -> "⁻¹⁰", for pictures and buttons; in the texts it is a formula */
export const sup = (n: number) => [...String(n)].map((c) => (c === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(c)])).join('')

/** How many significant figures were typed: "0,0320" -> 3 */
export const figures = (text: string) => text.replace(/[^\d]/g, '').replace(/^0+/, '').length

/** Within `tol` of the right value */
export const near = (x: number, right: number, tol: number) => Math.abs(x - right) <= tol + 1e-9
/** Within a share of the right value (0.02 = 2 %) */
export const about = (x: number, right: number, share = 0.02) => near(x, right, Math.abs(right) * share)

export const clamp = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x))
/** The difference between two directions, 0–180° */
export const turn = (a: number, b: number) => Math.abs(((((a - b) % 360) + 540) % 360) - 180)
