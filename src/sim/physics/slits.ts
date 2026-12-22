/** Light behind narrow slits, polarised light and soap films. SI units. No page here: the tests run it too. */
const RAD = Math.PI / 180
const sinc2 = (x: number) => (Math.abs(x) < 1e-9 ? 1 : (Math.sin(x) / x) ** 2)
const sinTo = (x: number, L: number) => x / Math.hypot(x, L)

/** 0…1 on a screen L metres away, x metres from the middle; `a`: width of the slit */
export const single = (x: number, wave: number, a: number, L: number) => sinc2((Math.PI * a * sinTo(x, L)) / wave)
/** The same behind two slits, `d` metres from middle to middle */
export const double = (x: number, wave: number, d: number, a: number, L: number) => Math.cos((Math.PI * d * sinTo(x, L)) / wave) ** 2 * single(x, wave, a, L)
/** m between two bright lines next to each other */
export const spacing = (wave: number, L: number, d: number) => (wave * L) / d
/** m: how wide the bright middle behind one slit is */
export const middle = (wave: number, L: number, a: number) => (2 * wave * L) / a

/** Degrees; NaN when there is no such order */
export const orderAngle = (k: number, wave: number, d: number) => Math.asin((k * wave) / d) / RAD
export const highest = (wave: number, d: number) => Math.floor(d / wave + 1e-9)
/** m from the middle of a flat screen */
export const spotAt = (k: number, wave: number, d: number, L: number) => L * Math.tan(orderAngle(k, wave, d) * RAD)

/** 0…1 of polarised light behind a filter that is turned by `a` degrees */
export const filtered = (a: number) => Math.cos(a * RAD) ** 2

/**
 * 0…1: how much light of one colour a soap film of `t` metres reflects. The wave turns over on the front side only, so
 * a very thin film is dark.
 */
export const film = (t: number, wave: number, n = 1.33) => Math.sin((2 * Math.PI * n * t) / wave) ** 2
