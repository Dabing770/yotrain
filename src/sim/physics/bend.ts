/**
 * A car on a level bend: a point mass at constant speed, and nothing but the road pushes it sideways. No banking,
 * drag, driving or braking. SI units.
 */
export const G = 9.81
export type Bend = {
  /** m/s */
  v: number
  /** m */
  r: number
  /** coefficient of static friction */
  mu: number
  /** kg */
  m: number
}

export const ms = (kmh: number) => kmh / 3.6
export const kmh = (ms: number) => ms * 3.6

/** The force towards the centre that this speed needs on this bend. */
export const need = (b: Bend) => (b.m * b.v ** 2) / b.r
/** The most the road can give: full static friction, as the normal force is mg. */
export const grip = (b: Bend) => b.mu * b.m * G
/** Exactly at the limit it still holds. */
export const holds = (b: Bend) => need(b) <= grip(b)
/** The speed at which both are equal, m/s. The mass cancels out. */
export const fastest = (b: Pick<Bend, 'mu' | 'r'>) => Math.sqrt(b.mu * G * b.r)

/** Straight on, a quarter of a circle to the right, straight on. Metres. */
export type Track = { r: number; lead: number; tail: number }
/**
 * How large a bend is drawn, as a share of the largest one: small bends would be too small for the car if the road
 * were to scale. The straights look equally long beside every bend, so they grow and shrink with it in metres.
 */
export const drawn = (r: number) => 0.36 + 0.64 * ((r - 10) / 140)
export const trackFor = (r: number, share = 1): Track => ({ r, lead: (0.3 * r) / share, tail: (0.6 * r) / share })
export type Place = {
  /** from the centre of the bend, x to the right and y up */
  x: number
  y: number
  /** the way it goes, degrees anticlockwise from x */
  way: number
  /** degrees into the bend; negative before it, over 90 after it */
  turned: number
}

/** Where the car is after `s` metres. */
export function along({ r, lead }: Track, s: number): Place {
  if (s <= lead) return { x: -r, y: s - lead, way: 90, turned: ((s - lead) / r) * (180 / Math.PI) }
  const a = (s - lead) / r
  if (a <= Math.PI / 2) return { x: -r * Math.cos(a), y: r * Math.sin(a), way: 90 - (a * 180) / Math.PI, turned: (a * 180) / Math.PI }
  return { x: s - lead - (r * Math.PI) / 2, y: r, way: 0, turned: (a * 180) / Math.PI }
}

/** How far a run goes: to the end, or to where the grip is not enough, which is the beginning of the bend. */
export const reach = (b: Bend, track: Track) => (holds(b) ? track.lead + (Math.PI / 2) * track.r + track.tail : track.lead)

/** With no force at all from here on: straight ahead at the same speed. */
export function glide(from: Place, s: number): Place {
  const a = (from.way * Math.PI) / 180
  return { ...from, x: from.x + Math.cos(a) * s, y: from.y + Math.sin(a) * s }
}

/** The change of velocity while the car turns by `gap` degrees from `way` on: size (m/s) and direction. */
export function change(v: number, way: number, gap: number) {
  return { size: 2 * v * Math.sin((gap * Math.PI) / 360), way: way - gap / 2 - 90 }
}
