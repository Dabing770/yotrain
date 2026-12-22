/** Resistors that heat water. All of the heat stays in the water. SI units. */
export type Heater = { R: number; I: number; /** how long the current is on */ T: number }

/** Heat in a second, W: Joule's law */
export const power = ({ R, I }: Pick<Heater, 'R' | 'I'>) => R * I * I
/** Heat given by the moment t, J */
export const heat = (h: Heater, t = Infinity) => power(h) * Math.min(Math.max(t, 0), h.T)
/** What a kilogram of water needs for one degree, J */
export const WATER = 4190
/** How much warmer E makes m kilograms of water, °C */
export const warmer = (E: number, m: number) => E / (WATER * m)
