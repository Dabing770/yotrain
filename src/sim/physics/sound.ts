/** Sound: how strong, how far, and what it is made of. SI units. No page here: the tests run it too. */
/** W/m², the weakest sound one can hear */
export const LEAST = 1e-12
/** dB */
export const levelOf = (I: number) => 10 * Math.log10(I / LEAST)
/** W/m² */
export const strengthOf = (L: number) => LEAST * 10 ** (L / 10)
/** dB, n equal sources together */
export const together = (L: number, n: number) => L + 10 * Math.log10(n)
/** dB, r metres from a source that has the level L at r0 and sends its sound everywhere */
export const levelAt = (L: number, r0: number, r: number) => L - 20 * Math.log10(r / r0)
/** m, where the level has come down to `to` */
export const placeOf = (L: number, r0: number, to: number) => r0 * 10 ** ((L - to) / 20)
/** W, from the level at r metres */
export const powerOf = (L: number, r: number) => strengthOf(L) * 4 * Math.PI * r * r
/** h, how long one may stay without harm: eight at 85 dB, half of it for every 3 dB more */
export const safeFor = (L: number) => 8 / 2 ** ((L - 85) / 3)

/** A tone made of its own frequency and the overtones 2f, 3f, …, each with its share. `u`: periods gone by. */
export const mixed = (parts: number[], u: number) => parts.reduce((sum, a, i) => sum + a * Math.sin(2 * Math.PI * (i + 1) * u), 0)

/** Hz, heard when the source comes at vs m/s; negative when it goes away */
export const heard = (f: number, v: number, vs: number) => (f * v) / (v - vs)
