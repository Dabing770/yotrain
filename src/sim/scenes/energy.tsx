import type { ReactNode } from 'react'
import { fi } from '../format'
import { momentAt, type Moment, type Track } from '../physics/track'
import { Arrow, Stage, Sym } from '../player/Svg'

/** p: height, k: motion, q: heat, e: electricity, l: light, f: fuel; each has a colour of its own everywhere. */
export type Kind = 'p' | 'k' | 'q' | 'e' | 'l' | 'f'
/** the name, and how it is written under a narrow bar */
const KINDS: Record<Kind, { name: string; two: string[] }> = {
  p: { name: 'potentiaalienergia', two: ['potentiaali-', 'energia'] },
  k: { name: 'liike-energia', two: ['liike-', 'energia'] },
  q: { name: 'lämpö', two: ['lämpö'] },
  e: { name: 'sähköenergia', two: ['sähkö-', 'energia'] },
  l: { name: 'valo', two: ['valo'] },
  f: { name: 'polttoaine', two: ['polttoaine'] },
}

/** Amounts of energy next to each other, and piled up: the pile shows what stays the same. */
export function EnergyBars({ list, max, unit = 'J', digits = 0, pile, height = 250, label }: {
  list: { kind: Kind; value: number; hidden?: boolean }[]
  max: number
  unit?: string
  digits?: number
  /** all of them on top of each other as a last bar */
  pile?: boolean
  height?: number
  label: string
}) {
  const n = list.length + (pile ? 1 : 0)
  const whole = list.reduce((a, x) => a + x.value, 0)
  return (
    <Stage height={height} label={`${label} ${list.map((x) => `${KINDS[x.kind].name} ${x.hidden ? 'ei vielä tiedossa' : `${fi(x.value, digits)} ${unit}`}`).join(', ')}.`}>
      {(w, h) => {
        const col = Math.min(118, (w - 16) / n)
        const left = (w - col * n) / 2
        const wide = Math.min(56, col - 22)
        const [top, foot] = [34, h - 44]
        const k = (foot - top) / max
        const mid = (i: number) => left + col * (i + 0.5)
        let from = foot
        return (
          <g className="sim-bars">
            <path className="floor" d={`M${left} ${foot}H${left + col * n}`} />
            {list.map((x, i) => {
              const tall = Math.max(0, x.value * k)
              return (
                <g key={x.kind}>
                  <rect className={`energy ${x.kind}`} x={mid(i) - wide / 2} y={foot - tall} width={wide} height={tall} rx={Math.min(4, tall / 2)} />
                  <text className="sim-small strong" x={mid(i)} y={foot - tall - 8} textAnchor="middle">
                    {x.hidden ? '?' : fi(x.value, digits)} {unit}
                  </text>
                  {KINDS[x.kind].two.map((word, j) => (
                    <text key={j} className="sim-small" x={mid(i)} y={foot + 17 + j * 15} textAnchor="middle">
                      {word}
                    </text>
                  ))}
                </g>
              )
            })}
            {pile && (
              <>
                {list.map((x) => {
                  const tall = Math.max(0, x.value * k)
                  from -= tall
                  return <rect key={x.kind} className={`energy ${x.kind}`} x={mid(n - 1) - wide / 2} y={from} width={wide} height={tall} />
                })}
                <rect className="whole" x={mid(n - 1) - wide / 2} y={from} width={wide} height={foot - from} />
                <text className="sim-small strong" x={mid(n - 1)} y={from - 8} textAnchor="middle">
                  {fi(whole, digits)} {unit}
                </text>
                <text className="sim-small" x={mid(n - 1)} y={foot + 17} textAnchor="middle">
                  yhteensä
                </text>
              </>
            )}
          </g>
        )
      }}
    </Stage>
  )
}

export type FlowStep = {
  name: string
  /** what comes out of it to be used */
  kind: Kind
  out: number
  /** the loss is not said */
  ask?: boolean
  /** … nor what comes out */
  hidden?: boolean
}
/**
 * Energy on its way through machines: the bands are as wide as the amounts, and what turns into heat leaves
 * downwards. `shown`: how many of the machines have been measured.
 */
export function EnergyFlow({ from, steps, shown = steps.length, unit = 'kJ', digits = 1, height = 238, label }: {
  from: { name: string; kind: Kind; value: number; ask?: boolean }
  steps: FlowStep[]
  shown?: number
  unit?: string
  digits?: number
  height?: number
  label: string
}) {
  const say = (x: number) => `${fi(x, digits)} ${unit}`
  return (
    <Stage height={height} label={label} className="sim-flow">
      {(w) => {
        const n = steps.length
        const [x0, x1, y] = [6, w - 26, 44]
        const col = (x1 - x0) / (n + 0.86)
        const k = 84 / from.value
        const cut = (i: number) => x0 + col * (i + 0.86)
        let come = from.value
        return (
          <>
            <rect className={`energy ${from.kind}`} x={x0} y={y} width={cut(0) - x0} height={84} />
            <text className="sim-small" x={x0} y={y + 102}>
              {from.name}
            </text>
            <text className="sim-small strong" x={(x0 + cut(0) - 8) / 2 + 2} y={y + 47} textAnchor="middle">
              {from.ask ? `? ${unit}` : say(from.value)}
            </text>
            {steps.map((s, i) => {
              const a = cut(i)
              const b = i === n - 1 ? x1 : cut(i + 1)
              const [ya, yb] = [y + s.out * k, y + come * k]
              const loss = come - s.out
              const t = yb - ya
              const r = 9
              const end = 172
              const open = i < shown
              come = s.out
              const mid = (a + b) / 2 + (i === n - 1 ? 2 : 6)
              return (
                <g key={s.name}>
                  {open && t > 0.3 && (
                    <>
                      <path
                        className="energy q"
                        d={`M${a} ${ya}A${r + t} ${r + t} 0 0 1 ${a + r + t} ${yb + r}V${end}h5L${a + r + t / 2} ${end + 13}L${a + r - 5} ${end}h5V${yb + r}A${r} ${r} 0 0 0 ${a} ${yb}z`}
                      />
                      <text className="sim-small" x={a + r + t / 2} y={end + 29} textAnchor="middle">
                        lämpö
                      </text>
                      <text className="sim-small strong" x={a + r + t / 2} y={end + 45} textAnchor="middle">
                        {s.ask ? `? ${unit}` : say(loss)}
                      </text>
                    </>
                  )}
                  {open && (
                    <>
                      <path className={`energy ${s.kind}`} d={`M${a} ${y}H${b}${i === n - 1 ? `l16 ${(s.out * k) / 2}l-16 ${(s.out * k) / 2}` : `v${s.out * k}`}H${a}z`} />
                      <text className="sim-small strong" x={mid} y={y + Math.max(16, (s.out * k) / 2 + 5)} textAnchor="middle">
                        {s.hidden ? `? ${unit}` : say(s.out)}
                      </text>
                    </>
                  )}
                  <rect className={`machine${open ? '' : ' closed'}`} x={a - 4} y={y - 12} width={8} height={108} rx={3} />
                  <text className="sim-small strong" x={a} y={y - 24} textAnchor="middle">
                    {s.name}
                  </text>
                </g>
              )
            })}
          </>
        )
      }}
    </Stage>
  )
}

/** The energy at the numbered places of a picture, one after the other. */
export function EnergyChain({ list }: { list: { at: string; kind?: Kind; name?: string }[] }) {
  return (
    <ol className="sim-chain">
      {list.map((x, i) => (
        <li key={x.at} className={x.kind ? `known ${x.kind}` : ''}>
          <b>{i + 1}</b>
          <span>
            <small>{x.at}</small>
            {x.kind ? (x.name ?? KINDS[x.kind].name.replace(/(ali|ö)(?=energia)/, '$1\u00ad')) : '?'}
          </span>
        </li>
      ))}
    </ol>
  )
}

/** A lake behind a dam, a pipe down to a turbine, a generator and a lamp. */
export function Plant({ open, height = 270, tags, label }: { open: boolean; height?: number; /** the energy at the lake, before the turbine, on the wire and from the lamp, as far as it is known */ tags?: (Kind | undefined)[]; label: string }) {
  return (
    <Stage height={height} label={label} className="sim-plant">
      {(w, h) => {
        const floor = h - 44
        const [dam, ty] = [w * 0.29, floor - 26]
        const [tx, gx, lx] = [w * 0.55, w * 0.55 + 50, Math.min(w - 40, w * 0.9)]
        const lake = 62
        const top = { x: dam - 4, y: lake + 34 }
        const pipe = `M${top.x} ${top.y}H${dam + 24}L${tx - 44} ${ty}H${tx - 16}`
        return (
          <>
            <path className="land" d={`M0 ${h}V${lake + 74}L${dam - 16} ${lake + 100}V${floor}H${w}V${h}z`} />
            <path className="water" d={`M0 ${lake}H${dam}V${lake + 104}L0 ${lake + 76}z`} />
            <path className="surface" d={`M0 ${lake}H${dam}`} />
            <path className="dam" d={`M${dam} ${lake - 16}h13l20 ${floor - lake + 16}h-33z`} />
            <path className="pipe" d={pipe} />
            {open && <path className="stream" d={pipe} />}
            {!open && <path className="gate" d={`M${dam + 4} ${top.y - 13}v26`} />}
            {/* the turbine, and the generator on the same axle */}
            <path className="axle" d={`M${tx} ${ty}H${gx}`} />
            <circle className="wheel" cx={tx} cy={ty} r={20} />
            <g className={open ? 'spin' : ''} style={{ transformOrigin: `${tx}px ${ty}px` }}>
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <path key={i} className="blade" d={`M${tx} ${ty}q7-8 2-17`} transform={`rotate(${i * 60} ${tx} ${ty})`} />
              ))}
            </g>
            <rect className="generator" x={gx - 17} y={ty - 17} width={36} height={34} rx={6} />
            <text className="letter" x={gx + 1} y={ty + 6} textAnchor="middle">
              G
            </text>
            <path className="wire" d={`M${gx + 8} ${ty - 17}V${floor - 92}Q${(gx + lx) / 2} ${floor - 78} ${lx - 13} ${floor - 92}`} />
            <path className="post" d={`M${lx} ${floor}V${floor - 62}`} />
            {open && <circle className="shine" cx={lx} cy={floor - 82} r={36} />}
            <circle className={`bulb${open ? ' on' : ''}`} cx={lx} cy={floor - 82} r={15} />
            <path className="cap" d={`M${lx - 7} ${floor - 67}h14v9h-14z`} />
            <text className="sim-small" x={tx} y={floor + 18} textAnchor="middle">
              turbiini
            </text>
            <text className="sim-small" x={gx + 10} y={floor + 35} textAnchor="middle">
              generaattori
            </text>
            <text className="sim-small" x={lx} y={floor + 18} textAnchor="middle">
              lamppu
            </text>
            <text className="sim-small" x={10} y={lake - 12}>
              järvi
            </text>
            {/* the places the chain under the picture tells about */}
            {tags && [
              { x: w * 0.12, y: lake + 34 },
              { x: tx - 38, y: ty - 26 },
              { x: gx + 8, y: floor - 104 },
              { x: lx, y: floor - 122 },
            ].map((at, i) => (
              <g key={i} className={`place ${tags[i] ?? ''}`}>
                <circle cx={at.x} cy={at.y} r={12} />
                <text x={at.x} y={at.y + 5} textAnchor="middle">
                  {i + 1}
                </text>
              </g>
            ))}
          </>
        )
      }}
    </Stage>
  )
}

/** `side`: the name stands to the left, where the track is steep */
export type Mark = { x: number; name: string; side?: boolean }
/** The track from the side, with what rides on it. Lengths and heights are to the same scale, unless `tall` says more. */
export function TrackView({ track, list, t, tall, marks = [], heights = [], who = 'cart', big, arrow, note, height = 260, label, children }: {
  track: Track
  list: Moment[]
  t: number
  /** highest point the picture has room for, m */
  tall: number
  marks?: Mark[]
  /** heights written beside the track */
  heights?: number[]
  who?: 'cart' | 'board'
  /** a heavier load */
  big?: boolean
  arrow?: boolean
  note?: string
  height?: number | ((w: number) => number)
  label: string
  children?: (X: (x: number) => number, Y: (h: number) => number, w: number, h: number) => ReactNode
}) {
  const m = momentAt(list, t)
  return (
    <Stage height={height} label={label} className="sim-hills" note={note} mild>
      {(w, h) => {
        const [x0, x1] = [heights.length ? 44 : 12, w - 12]
        const [low, high] = [h - 30, 46]
        const X = (x: number) => x0 + ((x - track.from) / (track.to - track.from)) * (x1 - x0)
        const Y = (y: number) => low - (y / tall) * (low - high)
        const n = 120
        const line = Array.from({ length: n + 1 }, (_, i) => track.from + ((track.to - track.from) * i) / n)
          .map((x, i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(track.h(x)).toFixed(1)}`)
          .join('')
        const e = (track.to - track.from) / 400
        const deg = (Math.atan2(Y(track.h(m.x + e)) - Y(track.h(m.x - e)), X(m.x + e) - X(m.x - e)) * 180) / Math.PI
        const [px, py] = [X(m.x), Y(track.h(m.x))]
        const rad = (deg * Math.PI) / 180
        const len = Math.abs(m.v) * (who === 'board' ? 5 : 2.6)
        // over the cart, or over the head of the skater
        const off = who === 'board' ? 66 : 38
        return (
          <>
            <path className="hill" d={`${line}V${h}H${x0}z`} />
            {track.rough?.map(([a, b]) => (
              <path key={a} className="rough" d={Array.from({ length: 25 }, (_, i) => a + ((b - a) * i) / 24).map((x, i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${(Y(track.h(x)) + 3).toFixed(1)}`).join('')} />
            ))}
            {heights.map((v) => (
              <g key={v}>
                <path className="level" d={`M${x0 - 6} ${Y(v)}H${x1}`} />
                <text className="sim-small" x={x0 - 9} y={Y(v) + 4} textAnchor="end">
                  {fi(v, v % 1 ? 1 : 0)} m
                </text>
              </g>
            ))}
            <path className="rail" d={line} />
            {marks.map((p) => (
              <g key={p.name}>
                <circle className="mark" cx={X(p.x)} cy={Y(track.h(p.x))} r={4} />
                <text className="sim-small strong" x={X(p.x) - (p.side ? 13 : 0)} y={Y(track.h(p.x)) + (p.side ? 17 : 20)} textAnchor="middle">
                  {p.name}
                </text>
              </g>
            ))}
            {children?.(X, Y, w, h)}
            <g transform={`translate(${px} ${py}) rotate(${deg})`}>
              {who === 'cart' ? (
                <g className="cart">
                  {big && <rect className="load" x={-11} y={-28} width={22} height={13} rx={2} />}
                  <path className="body" d="M-17-16h34l-4 11h-26z" />
                  <circle className="tyre" cx={-9} cy={-3.5} r={3.5} />
                  <circle className="tyre" cx={9} cy={-3.5} r={3.5} />
                </g>
              ) : (
                <g className="skater">
                  <path className="deck" d="M-17-9l5 2h24l5-2" />
                  <circle className="tyre" cx={-9} cy={-3.2} r={3.2} />
                  <circle className="tyre" cx={9} cy={-3.2} r={3.2} />
                  <path className="limb" d="M-7-8l4-11 5-6M7-8l-1-11-4-6M2-25l-1-15" />
                  <path className="limb" d="M-11-33l12-4 12 5" />
                  <circle className="head" cx={1} cy={-46} r={6} />
                </g>
              )}
            </g>
            {arrow && len > 4 && <Arrow x={px + Math.sin(rad) * off} y={py - Math.cos(rad) * off} dx={Math.cos(rad) * len * Math.sign(m.v)} dy={Math.sin(rad) * len * Math.sign(m.v)} kind="v" label="v" at={m.v > 0 === (who === 'cart') ? 'other' : 'side'} />}
          </>
        )
      }}
    </Stage>
  )
}

/** A sack on a hoist beside a scale of heights. */
export function Hoist({ h: up, top, m, other, height = 300 }: { h: number; top: number; m: number; /** an earlier place of it */ other?: number; height?: number }) {
  return (
    <Stage height={height} label={`Nosturi. ${fi(m)} kilogramman säkki on ${fi(up, 1)} metrin korkeudella lattiasta.`} className="sim-hoist">
      {(w, h) => {
        const floor = h - 30
        const Y = (y: number) => floor - (y / top) * (floor - 78)
        const cx = w * 0.58
        const sack = (y: number, ghost?: boolean) => (
          <g className={ghost ? 'sack ghost' : 'sack'}>
            <path d={`M${cx - 20} ${Y(y)}q-9-20 6-34h28q15 14 6 34z`} />
            <path className="tie" d={`M${cx - 12} ${Y(y) - 34}q12-11 24 0`} />
            {!ghost && (
              <text x={cx} y={Y(y) - 11} textAnchor="middle">
                {fi(m)} kg
              </text>
            )}
          </g>
        )
        return (
          <>
            <path className="floor" d={`M0 ${floor}H${w}V${h}H0z`} />
            <path className="frame" d={`M${cx + 66} ${floor}V26H${cx - 26}`} />
            <circle className="pulley" cx={cx} cy={30} r={7} />
            <path className="cable" d={`M${cx} 36V${Y(up) - 40}`} />
            {Array.from({ length: Math.round(top) + 1 }, (_, i) => (
              <g key={i}>
                {i > 0 && <path className="level" d={`M44 ${Y(i)}H${w - 12}`} />}
                <text className="sim-small" x={38} y={Y(i) + (i ? 4 : -1)} textAnchor="end">
                  {i} m
                </text>
              </g>
            ))}
            <text className="sim-small strong" x={10} y={h - 9}>
              nollataso
            </text>
            {other !== undefined && other !== up && sack(other, true)}
            {sack(up)}
            <path className="line part" d={`M${cx - 58} ${floor}V${Y(up)}`} />
            <Sym x={cx - 74} y={(floor + Y(up)) / 2 + 5} s="h" />
          </>
        )
      }}
    </Stage>
  )
}

/** A ball beside a scale: how high does it come after a bounce? */
export function BallDrop({ h: up, tall, tops, height = 320, label }: { h: number; tall: number; /** heights reached so far, the first one is where it was let go */ tops: number[]; height?: number; label: string }) {
  return (
    <Stage height={height} label={label} className="sim-drop">
      {(w, h) => {
        const floor = h - 26
        const Y = (y: number) => floor - (y / tall) * (floor - 24)
        const cx = w / 2 + 10
        const r = 13
        // it is flat for a moment when it hits the floor
        const squash = up < 0.03 ? 0.82 : 1
        return (
          <>
            <path className="floor" d={`M0 ${floor}H${w}V${h}H0z`} />
            {Array.from({ length: Math.round(tall * 10) + 1 }, (_, i) => (
              <g key={i}>
                <path className={i % 2 ? 'tick' : 'tick big'} d={`M52 ${Y(i / 10)}h${i % 2 ? 7 : 13}`} />
                {i % 2 === 0 && (
                  <text className="sim-small" x={46} y={Y(i / 10) + (i ? 4 : 0)} textAnchor="end">
                    {fi(i / 10, 1)}
                  </text>
                )}
              </g>
            ))}
            <text className="sim-small" x={8} y={16}>
              m
            </text>
            <path className="pole" d={`M52 ${Y(tall)}V${floor}`} />
            {tops.map((y, i) => (
              <path key={i} className="level" d={`M52 ${Y(y)}H${w - 16}`} />
            ))}
            <ellipse className="ball" cx={cx} cy={Y(up) - r * squash} rx={r / squash} ry={r * squash} />
          </>
        )
      }}
    </Stage>
  )
}
