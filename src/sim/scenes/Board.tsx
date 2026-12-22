import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { fi } from '../format'
import type { Part, Solution, Wire } from '../physics/circuit'
import { Stage, Sym } from '../player/Svg'

/** A part and its place on the board: shares of the width and the height, and quarter turns clockwise. */
export type Placed = Part & {
  x: number
  y: number
  turn?: 0 | 1 | 2 | 3
  /** "lamppu"; also what a screen reader says */
  name: string
  /** under the name: "3,0 Ω", or what a meter shows */
  value?: string
  /** quantity of the value: "R_1" */
  sym?: string
  /** power at which a lamp shines as it should, or a resistor glows, W */
  full?: number
  /** no name beside it on a narrow board: its letter is enough there */
  brief?: boolean
  /** taken out: only its place is left */
  empty?: boolean
  /** a place where the meter could be; a tap (`onPick`) moves it there */
  ghost?: boolean
}

/** Half the length of a part, from its middle to a terminal */
const LONG = 36
const WAYS = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
]
type Point = { x: number; y: number }
type Socket = Point & { id: string; /** away from the part */ dx: number; dy: number; name: string }

function socketsOf(parts: Placed[], w: number, h: number): Map<string, Socket> {
  const out = new Map<string, Socket>()
  for (const p of parts) {
    const [ux, uy] = WAYS[p.turn ?? 0]
    const [cx, cy] = [p.x * w, p.y * h]
    if (p.kind === 'node') {
      out.set(`${p.id}.a`, { id: `${p.id}.a`, x: cx, y: cy, dx: 0, dy: 0, name: p.name })
      continue
    }
    const side = (k: 1 | -1) => (p.kind === 'battery' ? (k < 0 ? 'plusnapa' : 'miinusnapa') : ux * k < 0 ? 'vasen pää' : ux * k > 0 ? 'oikea pää' : uy * k < 0 ? 'yläpää' : 'alapää')
    for (const [end, k] of [['a', -1], ['b', 1]] as const)
      out.set(`${p.id}.${end}`, { id: `${p.id}.${end}`, x: cx + ux * LONG * k, y: cy + uy * LONG * k, dx: ux * k, dy: uy * k, name: `${p.name}, ${side(k)}` })
  }
  return out
}

/** A cable leaves its socket straight and then bends to the other one; between the ends of one part it goes around it. */
function cable(a: Socket, b: Point & Partial<Socket>, h: number) {
  const d = Math.hypot(b.x - a.x, b.y - a.y)
  const around = b.id !== undefined && b.id.split('.')[0] === a.id.split('.')[0]
  const k = around ? 34 : Math.min(70, 14 + d * 0.38)
  // to the side where the board has room
  const bow = around ? (a.dx ? { x: 0, y: a.y > h / 2 ? -76 : 76 } : { x: 76, y: 0 }) : { x: 0, y: 0 }
  const c1 = { x: a.x + a.dx * k + bow.x, y: a.y + a.dy * k + bow.y }
  const c2 = { x: b.x + (b.dx ?? 0) * k + bow.x, y: b.y + (b.dy ?? 0) * k + bow.y }
  const f = (n: number) => n.toFixed(1)
  return {
    there: `M${f(a.x)} ${f(a.y)}C${f(c1.x)} ${f(c1.y)} ${f(c2.x)} ${f(c2.y)} ${f(b.x)} ${f(b.y)}`,
    back: `M${f(b.x)} ${f(b.y)}C${f(c2.x)} ${f(c2.y)} ${f(c1.x)} ${f(c1.y)} ${f(a.x)} ${f(a.y)}`,
    mid: { x: (a.x + 3 * c1.x + 3 * c2.x + b.x) / 8, y: (a.y + 3 * c1.y + 3 * c2.y + b.y) / 8 },
  }
}
/** A wire with corners, as in a drawn circuit */
function drawn(a: Point, corners: [number, number][], b: Point, w: number, h: number) {
  const list = [a, ...corners.map(([x, y]) => ({ x: x * w, y: y * h })), b]
  const d = (points: Point[]) => points.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('')
  return { there: d(list), back: d([...list].reverse()), mid: a }
}
/** How long the dots take from one place to the next; `pace`: pixels in a second for every ampere */
const flowTime = (I: number, pace: number) => `${(18 / Math.min(110, Math.max(7, Math.abs(I) * pace))).toFixed(2)}s`
const same = (a: Wire, b: Wire) => (a[0] === b[0] && a[1] === b[1]) || (a[0] === b[1] && a[1] === b[0])

/**
 * Parts with sockets, and cables between them. With `onWires` cables can be added (drag from socket to socket, or tap
 * one and then the other), moved (drag an end) and taken away (tap the cable, then ×). With `via` it is a drawn
 * circuit instead: straight wires with corners, nothing to plug in. Dots run the way of the current, the faster the
 * more there is of it.
 */
export function Board({ parts, wires, solution, onWires, onToggle, onPick, via, frames = [], pace = 20, label, height = (w) => (w < 420 ? 380 : 400), note, still, most = 14 }: {
  parts: Placed[]
  wires: Wire[]
  solution: Solution
  onWires?: (wires: Wire[]) => void
  /** press a switch */
  onToggle?: (id: string) => void
  /** move the meter to a place marked with `ghost` */
  onPick?: (id: string) => void
  /** the corners of every wire, in shares of the width and the height */
  via?: [number, number][][]
  /** a line around parts that belong together, in shares: what is inside a battery */
  frames?: { x: number; y: number; w: number; h: number; name: string }[]
  pace?: number
  label: string
  height?: number | ((w: number) => number)
  note?: string
  /** no dots */
  still?: boolean
  most?: number
}) {
  const ns = useId()
  /** the socket a new cable starts from; `moved`: which cable it was before */
  const [from, setFrom] = useState<string>()
  const [drag, setDrag] = useState<{ from: string; x: number; y: number; moved?: number }>()
  const [picked, setPicked] = useState<number>()
  const start = useRef<{ x: number; y: number; on?: string; wire?: number; keep?: string }>()
  const svg = useRef<SVGGElement>(null)
  const edit = !!onWires
  const place = (e: PointerEvent) => {
    const m = svg.current!.ownerSVGElement!.getScreenCTM()!
    return { x: (e.clientX - m.e) / m.a, y: (e.clientY - m.f) / m.d }
  }
  useEffect(() => {
    if (picked !== undefined && picked >= wires.length) setPicked(undefined)
  }, [wires, picked])
  const connect = (a: string, b: string, without?: number) => {
    const rest = wires.filter((_, i) => i !== without)
    const w: Wire = [a, b]
    if (a === b || rest.some((x) => same(x, w)) || rest.length >= most) return onWires?.(rest.length === wires.length ? wires : rest)
    onWires?.([...rest, w])
  }
  const remove = (i: number) => {
    setPicked(undefined)
    onWires?.(wires.filter((_, k) => k !== i))
  }
  /** Enter or a tap on a socket: the first one starts a cable, the second one ends it. */
  const choose = (id: string) => {
    setPicked(undefined)
    if (from === undefined) return setFrom(id)
    if (from !== id) connect(from, id)
    setFrom(undefined)
  }

  return (
    <Stage height={height} label={label} note={note} className="sim-board">
      {(w, h) => {
        const sockets = socketsOf(parts, w, h)
        const near = (p: Point, not?: string) => {
          let best: Socket | undefined
          let least = 38
          for (const s of sockets.values()) {
            const d = Math.hypot(s.x - p.x, s.y - p.y)
            if (d < least && s.id !== not) [best, least] = [s, d]
          }
          return best
        }
        const target = drag && near(drag, drag.from)
        const move = (e: PointerEvent) => {
          const s0 = start.current
          if (!s0) return
          const p = place(e)
          if (!drag && Math.hypot(p.x - s0.x, p.y - s0.y) < 7) return
          setPicked(undefined)
          setFrom(undefined)
          const src = s0.on ?? s0.keep!
          setDrag({ from: src, ...p, moved: s0.wire })
        }
        const drop = () => {
          const s0 = start.current
          start.current = undefined
          if (!s0) return
          if (!drag) {
            // a tap
            if (s0.on) choose(s0.on)
            else setPicked(picked === s0.wire ? undefined : s0.wire)
            return
          }
          setDrag(undefined)
          if (target) connect(drag.from, target.id, drag.moved)
          // pulled out and let go
          else if (drag.moved !== undefined) remove(drag.moved)
        }
        const hold = (e: PointerEvent<SVGElement>, what: { on?: string; wire?: number; keep?: string }) => {
          if (!edit || e.button) return
          e.currentTarget.setPointerCapture(e.pointerId)
          start.current = { ...place(e), ...what }
        }
        const gestures = { onPointerMove: move, onLostPointerCapture: drop }
        return (
          <g
            ref={svg}
            onPointerDown={(e) => {
              if ((e.target as Element).closest('.sim-socket-hit, .sim-wire, .sim-unplug')) return
              setPicked(undefined)
              setFrom(undefined)
            }}
            onKeyDown={(e: KeyboardEvent) => {
              if (e.key !== 'Escape' || (from === undefined && picked === undefined)) return
              setFrom(undefined)
              setPicked(undefined)
            }}
          >
            {frames.map((f) => (
              <g key={f.name} className="sim-frame">
                <rect x={f.x * w} y={f.y * h} width={f.w * w} height={f.h * h} rx={14} />
                <text className="sim-small strong" x={f.x * w + 12} y={f.y * h + 18}>
                  {f.name}
                </text>
              </g>
            ))}
            {parts.map((p) => p.kind !== 'node' && <PartView key={p.id} p={p} w={w} h={h} solution={solution} onToggle={onToggle} onPick={onPick} pace={pace} still={still} />)}
            {wires.map((wire, i) => {
              const [a, b] = [sockets.get(wire[0]), sockets.get(wire[1])]
              if (!a || !b) return null
              const { there: d, back, mid } = via ? drawn(a, via[i], b, w, h) : cable(a, b, h)
              const I = solution.wires[i] ?? 0
              const on = !still && Math.abs(I) > 2e-3
              const gone = drag?.moved === i
              return (
                <g key={`${wire[0]} ${wire[1]}`} className={`sim-wire${picked === i ? ' picked' : ''}${gone ? ' gone' : ''}`}>
                  <path className="cable" d={d} />
                  {on && !gone && <path className="flow" d={I > 0 ? d : back} style={{ animationDuration: flowTime(I, pace) }} />}
                  {edit && (
                    <path
                      className="hit"
                      d={d}
                      tabIndex={0}
                      role="button"
                      aria-label={`Johto: ${a.name} – ${b.name}. Poista painamalla Delete.`}
                      onPointerDown={(e) => {
                        const p = place(e)
                        // the end nearer to the finger comes loose
                        const first = Math.hypot(p.x - a.x, p.y - a.y) < Math.hypot(p.x - b.x, p.y - b.y)
                        hold(e, { wire: i, keep: first ? b.id : a.id })
                      }}
                      {...gestures}
                      onKeyDown={(e) => {
                        if (e.key !== 'Delete' && e.key !== 'Backspace' && e.key !== 'Enter') return
                        e.preventDefault()
                        // the keyboard goes on from where the wire was
                        e.currentTarget.ownerSVGElement?.querySelector<SVGElement>(`.sim-socket-hit[aria-label="${a.name}"]`)?.focus()
                        remove(i)
                      }}
                    />
                  )}
                  {picked === i && (
                    <g className="sim-unplug" role="button" aria-label="Poista johto" transform={`translate(${mid.x} ${mid.y})`} onClick={() => remove(i)}>
                      <circle r={20} className="reach" />
                      <circle r={13} />
                      <path d="M-4.5-4.5l9 9m0-9l-9 9" />
                    </g>
                  )}
                </g>
              )
            })}
            {drag && (
              <path className="sim-newwire" d={cable(sockets.get(drag.from)!, target ?? { x: drag.x, y: drag.y }, h).there} />
            )}
            {parts.map((p) => p.kind === 'node' && <Joint key={p.id} p={p} w={w} h={h} />)}
            {!via && [...sockets.values()].map((s) => {
              const lit = from === s.id || drag?.from === s.id || target?.id === s.id
              return (
                <g key={s.id} className={`sim-plug${lit ? ' lit' : ''}${from !== undefined && !lit ? ' call' : ''}`}>
                  <circle cx={s.x} cy={s.y} r={lit ? 8 : 6} />
                  {edit && (
                    <circle
                      className="sim-socket-hit"
                      cx={s.x}
                      cy={s.y}
                      r={21}
                      tabIndex={0}
                      role="button"
                      aria-pressed={from === s.id}
                      aria-label={s.name}
                      aria-describedby={`${ns}how`}
                      onPointerDown={(e) => hold(e, { on: s.id })}
                      {...gestures}
                      onKeyDown={(e) => {
                        if (e.key !== 'Enter' && e.key !== ' ') return
                        e.preventDefault()
                        choose(s.id)
                      }}
                    />
                  )}
                </g>
              )
            })}
            {edit && <desc id={`${ns}how`}>{from === undefined ? 'Aloita johto painamalla Enter.' : 'Päätä johto tähän painamalla Enter.'}</desc>}
          </g>
        )
      }}
    </Stage>
  )
}

/** A point where wires meet; its name stands over the wire to the right of it, or to the left on the right side. */
function Joint({ p, w, h }: { p: Placed; w: number; h: number }) {
  const left = p.x > 0.5
  return (
    <g className="sim-part joint">
      <circle cx={p.x * w} cy={p.y * h} r={6} />
      <text className="name" x={p.x * w + (left ? -10 : 10)} y={p.y * h - 9} textAnchor={left ? 'end' : 'start'}>
        {p.name}
      </text>
    </g>
  )
}

/** The symbol of a part on its tile. */
function PartView({ p, w, h, solution, onToggle, onPick, pace, still }: { p: Placed; w: number; h: number; solution: Solution; onToggle?: (id: string) => void; onPick?: (id: string) => void; pace: number; still?: boolean }) {
  const [cx, cy] = [p.x * w, p.y * h]
  const turn = p.turn ?? 0
  const upright = turn % 2 === 1
  // a lamp shines; a resistor gets warm, where that is the point
  const shines = p.kind === 'lamp' || (p.kind === 'resistor' && !!p.full)
  const glow = shines ? Math.min(1, Math.sqrt((solution.U(p.id) * solution.I(p.id)) / (p.full ?? 12))) : 0
  const press = p.kind === 'switch' && onToggle ? () => onToggle(p.id) : undefined
  // the name stays level and beside the part: under it, or to the side where there is room
  if (p.empty)
    return (
      <g className="sim-part gone">
        <rect className="tile" x={cx - (upright ? 25 : LONG)} y={cy - (upright ? LONG : 25)} width={upright ? 50 : LONG * 2} height={upright ? LONG * 2 : 50} rx={12} />
        <text className="name" x={cx} y={cy + 42} textAnchor="middle">
          {p.name}
        </text>
      </g>
    )
  if (p.ghost) {
    const I = solution.i[p.id] ?? 0
    const [ux, uy] = WAYS[turn]
    const lead = (k: 1 | -1) => `M${cx - ux * LONG * k} ${cy - uy * LONG * k}L${cx + ux * LONG * k} ${cy + uy * LONG * k}`
    const pick = () => onPick?.(p.id)
    return (
      <g
        className={`sim-part ghost ${p.kind}`}
        role="button"
        tabIndex={0}
        aria-label={`Siirrä mittari tähän: ${p.name}`}
        onClick={pick}
        onKeyDown={(e: KeyboardEvent<SVGElement>) => {
          if (e.key !== 'Enter' && e.key !== ' ') return
          e.preventDefault()
          const svg = e.currentTarget.ownerSVGElement
          pick()
          // the meter stands here now: the keyboard goes on from the next place
          requestAnimationFrame(() => svg?.querySelector<SVGElement>('.sim-part.ghost')?.focus())
        }}
      >
        {p.kind === 'ammeter' && (
          <g className="sim-wire">
            <path className="cable" d={lead(1)} />
            {!still && Math.abs(I) > 2e-3 && <path className="flow" d={lead(I > 0 ? 1 : -1)} style={{ animationDuration: flowTime(I, pace) }} />}
          </g>
        )}
        <circle className="reach" cx={cx} cy={cy} r={26} />
        <circle className="body" cx={cx} cy={cy} r={15} />
        <text className="letter" x={cx} y={cy + 5.5} textAnchor="middle">
          {p.kind === 'ammeter' ? 'A' : 'V'}
        </text>
        <text className={p.value ? 'value' : 'name'} x={upright ? cx + 23 : cx} y={cy + (upright ? 5 : 36)} textAnchor={upright ? 'start' : 'middle'}>
          {p.value ?? p.name}
        </text>
      </g>
    )
  }
  const named = !!p.name && !(p.brief && w < 420)
  const label = upright ? { x: p.x > 0.55 ? cx - 29 : cx + 29, y: cy + (named && !p.value ? 5 : -2), anchor: p.x > 0.55 ? ('end' as const) : ('start' as const) } : { x: cx, y: cy + 42, anchor: 'middle' as const }
  return (
    <g
      className={`sim-part ${p.kind}${press ? ' press' : ''}`}
      {...(press && {
        role: 'switch',
        'aria-checked': (p as { closed: boolean }).closed,
        'aria-label': `${p.name}: ${(p as { closed: boolean }).closed ? 'kiinni' : 'auki'}`,
        tabIndex: 0,
        onClick: press,
        onKeyDown: (e: KeyboardEvent) => {
          if (e.key !== 'Enter' && e.key !== ' ') return
          e.preventDefault()
          press()
        },
      })}
    >
      {glow > 0.02 && <circle className={`glow${p.kind === 'resistor' ? ' heat' : ''}`} cx={cx} cy={cy} r={24 + 22 * glow} style={{ opacity: 0.25 + 0.75 * glow }} />}
      <g transform={`translate(${cx} ${cy}) rotate(${turn * 90})`}>
        <rect className="tile" x={-LONG} y={-25} width={LONG * 2} height={50} rx={12} />
        {p.kind === 'battery' && (
          <>
            <path className="lead" d={`M${-LONG} 0H-5M5 0H${LONG}`} />
            <path className="plate" d="M-5-15V15" />
            <path className="plate minus" d="M5-8V8" />
          </>
        )}
        {p.kind === 'lamp' && (
          <>
            <path className="lead" d={`M${-LONG} 0H-15M15 0H${LONG}`} />
            <circle className="body" r={15} style={glow > 0.02 ? { fill: `color-mix(in srgb, #ffd23f ${Math.round(100 * glow)}%, var(--surface))` } : undefined} />
            <path className="lead" d="M-10.6-10.6L10.6 10.6M10.6-10.6L-10.6 10.6" />
          </>
        )}
        {p.kind === 'resistor' && (
          <>
            <path className="lead" d={`M${-LONG} 0H-19M19 0H${LONG}`} />
            <rect className="body" x={-19} y={-8} width={38} height={16} style={glow > 0.02 ? { fill: `color-mix(in srgb, #ff6a2b ${Math.round(100 * glow)}%, var(--surface))` } : undefined} />
          </>
        )}
        {p.kind === 'switch' && (
          <>
            <path className="lead" d={`M${-LONG} 0H-15M15 0H${LONG}`} />
            <path className="lever" d="M-15 0H15" style={{ transform: `rotate(${p.closed ? 0 : -32}deg)`, transformOrigin: '-15px 0' }} />
            <circle className="pin" cx={-15} r={3.4} />
            <circle className="pin" cx={15} r={3.4} />
          </>
        )}
        {(p.kind === 'ammeter' || p.kind === 'voltmeter') && (
          <>
            <path className="lead" d={`M${-LONG} 0H-17M17 0H${LONG}`} />
            <circle className="body" r={17} />
            <text className="letter" textAnchor="middle" y={6.5} transform={`rotate(${-turn * 90})`}>
              {p.kind === 'ammeter' ? 'A' : 'V'}
            </text>
          </>
        )}
      </g>
      {p.kind === 'battery' && (
        <>
          <Sign x={cx - WAYS[turn][0] * 21 + WAYS[turn][1] * 14} y={cy - WAYS[turn][1] * 21 - WAYS[turn][0] * 14} s="+" />
          <Sign x={cx + WAYS[turn][0] * 21 + WAYS[turn][1] * 14} y={cy + WAYS[turn][1] * 21 - WAYS[turn][0] * 14} s="−" />
        </>
      )}
      {named && (
        <text className="name" x={label.x} y={label.y} textAnchor={label.anchor}>
          {p.name}
        </text>
      )}
      {p.value && (
        <text className="value" x={label.x} y={label.y + (named ? 16 : 6)} textAnchor={label.anchor}>
          {p.value}
        </text>
      )}
      {p.sym && <Sym x={cx} y={cy - 31} s={p.sym} anchor="middle" size={15} />}
    </g>
  )
}
const Sign = ({ x, y, s }: Point & { s: string }) => (
  <text className="sign" x={x} y={y + 5} textAnchor="middle">
    {s}
  </text>
)

/**
 * A meter with a needle. `value` undefined: nothing to show (short circuit, …). The scale must be read; `show` adds
 * the number for those who listen, and for lessons where reading is not the point.
 */
export function Dial({ value, max, unit, name, show, label }: { value?: number; max: number; unit: 'A' | 'V'; name: string; show?: boolean; label?: string }) {
  const W = 190
  const [cx, cy, R] = [W / 2, 104, 78]
  const angle = (x: number) => 180 + 20 + (x / max) * 140
  const at = (x: number, r: number) => {
    const a = (angle(x) * Math.PI) / 180
    return `${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`
  }
  // tenths of a round step
  const big = max <= 1.2 ? 0.2 : max <= 3 ? 1 : max <= 6 ? 1 : max <= 12 ? 2 : 5
  const small = big / (big === 1 ? 5 : big === 2 ? 4 : big === 0.2 ? 4 : 5)
  const marks = Array.from({ length: Math.round(max / small) + 1 }, (_, i) => Number((i * small).toFixed(6)))
  const isBig = (x: number) => Math.abs(x / big - Math.round(x / big)) < 1e-6
  const x = value === undefined ? 0 : Math.min(value, max * 1.06)
  const said = value === undefined ? 'ei lukemaa' : value > max * 1.005 ? 'yli asteikon' : `noin ${fi(Math.round(value / (small / 2)) * (small / 2), big < 1 ? 2 : 1)} ${unit === 'A' ? 'ampeeria' : 'volttia'}`
  return (
    <figure className={`sim-dial ${unit}`}>
      <svg viewBox={`0 0 ${W} 118`} role="img" aria-label={`${name}: ${said}`}>
        <path className="face" d={`M8 118V${cy - 8}A${W / 2 - 8} ${W / 2 - 8} 0 0 1 ${W - 8} ${cy - 8}V118Z`} />
        <path className="arc" d={`M${at(0, R)}A${R} ${R} 0 0 1 ${at(max, R)}`} />
        {marks.map((m) => (
          <g key={m}>
            <path className={isBig(m) ? 'big' : 'small'} d={`M${at(m, R)}L${at(m, R - (isBig(m) ? 11 : 6))}`} />
            {isBig(m) && (
              <text x={at(m, R - 22).split(' ')[0]} y={Number(at(m, R - 22).split(' ')[1]) + 4.5} textAnchor="middle">
                {fi(m, big < 1 ? 1 : 0)}
              </text>
            )}
          </g>
        ))}
        <text className="unit" x={cx} y={cy - 22} textAnchor="middle">
          {unit}
        </text>
        <g className="needle" style={{ transform: `rotate(${angle(x) - 270}deg)`, transformOrigin: `${cx}px ${cy}px` }}>
          <path d={`M${cx - 1.8} ${cy}L${cx} ${cy - R + 3}L${cx + 1.8} ${cy}Z`} />
        </g>
        <circle className="hub" cx={cx} cy={cy} r={6} />
      </svg>
      <figcaption>
        {label ?? name}
        {show && <b>{value === undefined ? ' –' : ` ${fi(value, 2)} ${unit}`}</b>}
      </figcaption>
    </figure>
  )
}
