import { fi } from '../format'
import { back, glow, SUN, toSpace, ZERO } from '../physics/earth'
import { Stage } from '../player/Svg'

/** A wind turbine: the blades go round as fast as the wind lets them. */
export function Turbine({ v, r, height = 230 }: { v: number; r: number; height?: number }) {
  return (
    <Stage height={height} label={`Tuulivoimala. Tuulen nopeus on ${fi(v, 1)} metriä sekunnissa. Lavan pituus on ${fi(r)} metriä.`} className="sim-turbine">
      {(w, h) => {
        const [cx, cy] = [w * 0.56, 92]
        const R = Math.min(74, w * 0.24)
        const blade = `M${cx - 4} ${cy}Q${cx - 9} ${cy - R * 0.35} ${cx - 1.5} ${cy - R}Q${cx + 5} ${cy - R * 0.3} ${cx + 4} ${cy}z`
        return (
          <>
            <path className="land" d={`M0 ${h}V${h - 26}Q${w * 0.4} ${h - 46} ${w} ${h - 22}V${h}z`} />
            {v > 0 &&
              [0, 1, 2, 3, 4, 5].map((i) => (
                <path
                  key={i}
                  className="wind"
                  d={`M${8 + (i % 2) * 22} ${34 + i * 24}h${26 + v * 4}`}
                  style={{ animationDuration: `${(9 / Math.max(1, v)).toFixed(2)}s`, animationDelay: `${i * -0.37}s` }}
                />
              ))}
            <path className="tower" d={`M${cx - 4} ${cy}L${cx - 7} ${h - 34}h14L${cx + 4} ${cy}z`} />
            <g className={v > 0 ? 'spin' : ''} style={{ transformOrigin: `${cx}px ${cy}px`, animationDuration: v > 0 ? `${(26 / v).toFixed(2)}s` : undefined }}>
              {[0, 120, 240].map((d) => (
                <path key={d} className="blade" d={blade} transform={`rotate(${d} ${cx} ${cy})`} />
              ))}
            </g>
            <circle className="hub" cx={cx} cy={cy} r={6} />
            <text className="sim-small strong" x={12} y={20}>
              tuuli {fi(v, v % 1 ? 1 : 0)} m/s
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** Sunlight in, thermal radiation out, and what the gases in the air send back. The arrows are as wide as the powers. */
export function Greenhouse({ T, a, height = 320, note }: { T: number; a: number; height?: number; note?: string }) {
  const list = { sun: SUN, up: glow(T), out: toSpace(T, a), down: back(T, a) }
  return (
    <Stage
      height={height}
      className="sim-earth"
      note={note}
      mild
      label={`Maan säteilytase. Auringosta tulee ${fi(list.sun)} wattia neliömetrille. Maanpinnan lämpötila on ${fi(T - ZERO)} celsiusastetta, ja se säteilee ${fi(list.up)} wattia. Avaruuteen pääsee ${fi(list.out)}, ilmakehästä palaa ${fi(list.down)}.`}
    >
      {(w, h) => {
        const [sky, ground] = [104, h - 62]
        const k = Math.min(0.13, w / 3400)
        const x = [w * 0.15, w * 0.41, w * 0.64, w * 0.87]
        const arrow = (cx: number, from: number, to: number, W: number, kind: string) => {
          const half = Math.max(1, (W * k) / 2)
          const way = Math.sign(to - from)
          const head = Math.min(18, 7 + half * 0.6)
          return W < 1 ? null : (
            <path className={`ray ${kind}`} d={`M${cx - half} ${from}V${to - way * head}h${-7}L${cx} ${to}L${cx + half + 7} ${to - way * head}h${-7}V${from}z`} />
          )
        }
        return (
          <>
            <defs>
              <linearGradient id="sim-air" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#5aa9e6" stopOpacity={0.1} />
                <stop offset="1" stopColor="#5aa9e6" stopOpacity={0.36} />
              </linearGradient>
            </defs>
            <rect x={0} y={sky} width={w} height={ground - sky} fill="url(#sim-air)" />
            {Array.from({ length: Math.round(a * 60) }, (_, i) => (
              <circle key={i} className="gas" cx={((i * 73.7) % (w - 16)) + 8} cy={sky + 8 + ((i * 41.3) % 52)} r={2.4} />
            ))}
            <path className="land" d={`M0 ${h}V${ground + 5}Q${w / 2} ${ground - 7} ${w} ${ground + 5}V${h}z`} />
            <circle className="sun" cx={8} cy={6} r={30} />
            {arrow(x[0], 32, ground, list.sun, 'light')}
            {arrow(x[1], ground, sky + 58, list.up, 'heat')}
            {arrow(x[2], sky + 40, 26, list.out, 'heat')}
            {arrow(x[3], sky + 40, ground, list.down, 'heat back')}
            {[
              { x: x[0], y: ground + 23, t: 'Auringosta', v: list.sun },
              { x: x[1], y: ground + 23, t: 'maasta ylös', v: list.up },
              { x: x[2], y: 0, t: 'avaruuteen', v: list.out },
              { x: x[3], y: ground + 23, t: 'takaisin', v: list.down },
            ].map((p, i) => (
              <g key={p.t}>
                <text className="sim-small" x={i === 2 ? p.x + 22 : p.x} y={i === 2 ? 34 : p.y} textAnchor={i === 2 ? 'start' : 'middle'}>
                  {p.t}
                </text>
                <text className="sim-small strong" x={i === 2 ? p.x + 22 : p.x} y={i === 2 ? 51 : p.y + 17} textAnchor={i === 2 ? 'start' : 'middle'}>
                  {fi(p.v)}
                </text>
              </g>
            ))}
            <text className="sim-small" x={w - 8} y={sky - 7} textAnchor="end">
              ilmakehä
            </text>
          </>
        )
      }}
    </Stage>
  )
}
