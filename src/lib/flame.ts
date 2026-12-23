// Each stop sets the rim, inner flame, core and a deeper shade for the white
// weekday glyphs. In between, the browser interpolates each layer in OKLab.
const colours = [
  [1,  '#D8351C', '#FF792E', '#FFC267', '#BF351B'],
  [3,  '#FF6818', '#FFA438', '#FFEA99', '#C84D0C'],
  [5,  '#FFA313', '#FFD13F', '#FFF7CB', '#AA6300'],
  [6,  '#FFCC65', '#FFF2C1', '#FFFFFF', '#A66B13'],
  [7,  '#1F6BFF', '#5CC3FF', '#E4F6FF', '#205FE0'],
  [10, '#00B6E9', '#78E7FF', '#E8FDFF', '#007CA9'],
  [14, '#8D45F5', '#C895FF', '#F6E8FF', '#7F3BD8'],
  [20, '#FF4F9A', '#FF93C7', '#FFE6F4', '#CA2E73'],
  [30, '#FF574A', '#FF9981', '#FFEADF', '#C83B36'],
  [40, '#F8950D', '#FFCF44', '#FFF5CB', '#AB6000'],
  [50, '#14B870', '#6FE595', '#E4FFE5', '#098351'],
  [60, '#00B9B0', '#6DEED3', '#E0FFFC', '#007D79'],
  [70, '#464DED', '#859CFF', '#E4EEFF', '#4247C9'],
  [80, '#A43FED', '#D98CFF', '#F9E4FF', '#9034C8'],
  [90, '#F33578', '#FF83B5', '#FFE3EF', '#C82C64'],
] as const

// From rose on day 90, blend back to coral on day 100 and repeat every 70 days.
const loopStart = 30
const period = 70
const coral = colours.find(([d]) => d === loopStart)!

export function flameFor(n: number, today: boolean, rest = false) {
  const day = n >= loopStart ? loopStart + (n - loopStart) % period : Math.max(1, n)
  let i = 0
  while (i + 1 < colours.length && colours[i + 1][0] <= day) i++
  const from = colours[i]
  const to = colours[i + 1] ?? coral
  const nextDay = to[0] > day ? to[0] : loopStart + period
  const fraction = (day - from[0]) / (nextDay - from[0])
  const blend = (layer: 1 | 2 | 3 | 4) => fraction === 0 ? from[layer] : `color-mix(in oklab, ${from[layer]}, ${to[layer]} ${fraction * 100}%)`
  const message = n === 2 || n === 4 ? n : n === 8 || n === 9 ? 8 : from[0]
  return {
    milestone: n > 0 && day === from[0],
    hint: today ? (`streak${message}` as const) : n ? (rest ? 'streakRest' : 'streakWait') : 'streakStart',
    style: {
      '--t': Math.min(n, 7), // Only the size stops growing at a week.
      '--on': today || (rest && n) ? 1 : n ? 0.4 : 0,
      '--flame-rim': blend(1),
      '--flame-mid': blend(2),
      '--flame-core': blend(3),
      '--lit': blend(4),
    },
  } as const
}
