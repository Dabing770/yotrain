/** Things that grow when they get warmer. No page here: the tests run it too. */

/** 1/K, lengths */
export const ALPHA = { al: 23e-6, cu: 17e-6, steel: 12e-6, glass: 8e-6 } as const
export type Solid = keyof typeof ALPHA
export const longer = (alpha: number, l0: number, dT: number) => alpha * l0 * dT

/** 1/K, volumes */
export const PETROL = 0.95e-3
export const more = (gamma: number, V0: number, dT: number) => gamma * V0 * dT

/** kg/m³ of fresh water between 0 and 40 °C (Kell), heaviest at 4 °C */
export const density = (t: number) =>
  (999.83952 + 16.945176 * t - 7.9870401e-3 * t ** 2 - 46.170461e-6 * t ** 3 + 105.56302e-9 * t ** 4 - 280.54253e-12 * t ** 5) / (1 + 16.87985e-3 * t)

/**
 * A strip of two metals, straight at 20 °C: how much it turns along its length, in radians. Both layers are equally
 * thick, `thick` for the pair; the one that grows more is on the outside.
 */
export const bent = (a: number, b: number, length: number, thick: number, dT: number) => (1.5 * (a - b) * dT * length) / thick

/** A lake that cools from above: the temperature of each layer, top first. Water that is heavier than the one below it sinks. */
export function settle(layers: number[]): number[] {
  const out = [...layers]
  for (let pass = 0; pass < out.length; pass++)
    for (let i = 0; i < out.length - 1; i++)
      if (density(out[i]) > density(out[i + 1]) + 1e-9) {
        const mean = (out[i] + out[i + 1]) / 2
        ;[out[i], out[i + 1]] = [mean, mean]
      }
  return out
}
export type Lake = { layers: number[]; ice: number }
/** `weeks` of air at `air` degrees over a lake of `n` layers that is `from` degrees warm to begin with, ten pictures a week */
export function lakeFilm(from: number, air: number, weeks: number, n = 8): Lake[] {
  let layers = Array.from({ length: n }, () => from)
  let ice = 0
  const film: Lake[] = [{ layers, ice }]
  const step = 0.004
  for (let i = 1; i <= Math.round(weeks / step); i++) {
    if (air < 0 && layers[0] <= 0) {
      // the ice grows slower the thicker it is
      ice += ((-air * 0.00255) / (ice + 0.02)) * step
    } else {
      layers = [Math.max(0, layers[0] + (air - layers[0]) * 2.2 * step), ...layers.slice(1)]
      layers = settle(layers)
    }
    if (i % 25 === 0) film.push({ layers, ice })
  }
  return film
}
