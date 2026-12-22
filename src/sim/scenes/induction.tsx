import { fi } from '../format'
import type { Plate } from '../physics/induction'
import { Arrow, Grab, Stage } from '../player/Svg'
import { Bar } from './magnet'
import { Marks } from './particle'

/** A meter with its zero in the middle. `u`: −1…1 */
export function CentreMeter({ x, y, u, unit, r = 58 }: { x: number; y: number; u: number; unit: string; r?: number }) {
  const at = (k: number, q: number) => {
    const a = ((-90 + 58 * k) * Math.PI) / 180
    return `${(x + q * Math.cos(a)).toFixed(1)} ${(y + q * Math.sin(a)).toFixed(1)}`
  }
  const k = Math.max(-1.08, Math.min(1.08, u))
  return (
    <g className="centre-meter">
      <path className="case" d={`M${x - r - 12} ${y + 12}V${y - r - 4}a10 10 0 0 1 10-10H${x + r + 2}a10 10 0 0 1 10 10V${y + 12}z`} />
      <path className="arc" d={`M${at(-1, r)}A${r} ${r} 0 0 1 ${at(1, r)}`} />
      <path className="arc" d={[-1, -0.5, 0, 0.5, 1].map((q) => `M${at(q, r)}L${at(q, r - 8)}`).join('')} />
      <text className="sim-small strong" x={x} y={y - r + 24} textAnchor="middle">
        0
      </text>
      <text className="sim-small strong" x={x - r + 2} y={y + 5} textAnchor="middle">
        −
      </text>
      <text className="sim-small strong" x={x + r - 2} y={y + 5} textAnchor="middle">
        +
      </text>
      <text className="sim-small" x={x + 24} y={y + 4} textAnchor="middle">
        {unit}
      </text>
      <path className="pointer" d={`M${x} ${y}L${at(k, r - 5)}`} />
      <circle className="pin" cx={x} cy={y} r={5} />
    </g>
  )
}

/** A magnet is pushed into a coil by hand. `x`: cm from the middle of the coil, the magnet comes from the left */
export function PushView({ x, north, u, onMove, label }: { x: number; /** its N end goes first */ north: boolean; /** −1…1 of the scale */ u: number; onMove?: (x: number, live: boolean) => void; label: string }) {
  return (
    <Stage height={300} label={label} className="sim-magnet sim-current sim-induced">
      {(w, h) => {
        const px = Math.min(w / 27, 24)
        const cx = w / 2 + 6.2 * px
        const y = 74
        const L = 6.4 * px
        const ry = 40
        const n = 9
        const turns = Array.from({ length: n }, (_, i) => cx - L / 2 + ((i + 0.5) / n) * L)
        const m = cx - x * px
        const l = 7.6 * px
        const [gx, gy] = [w / 2, h - 34]
        return (
          <>
            {turns.map((t) => (
              <path key={t} className="winding back" d={`M${t} ${y - ry}A8 ${ry} 0 0 1 ${t + 8} ${y + ry}`} />
            ))}
            <path className="hand" d={`M${m - l / 2 - 26} ${y - 8}q-22 4-30 26v18h34q14-6 18-20l10-4v-22z`} />
            <Bar x={m} y={y} a={north ? 0 : 180} l={l} t={30} />
            {turns.map((t) => (
              <path key={t} className="winding" d={`M${t} ${y - ry}A8 ${ry} 0 0 0 ${t + 2} ${y + ry}`} />
            ))}
            <path className="lead thin" d={`M${turns[0]} ${y + ry}V${gy - 20}H${gx + 58}M${turns[n - 1]} ${y + ry}V${gy}H${gx + 58}`} />
            <CentreMeter x={gx} y={gy} u={u} unit="mV" />
            {onMove && <Grab x={m} y={y} w={l + 40} h={62} way="ew" value={x} onMove={(p, from, v) => onMove(v - (p.x - from.x) / px, true)} onEnd={() => onMove(x, false)} />}
          </>
        )
      }}
    </Stage>
  )
}

/** A square loop in a field, from above: it is seen as a line. `a`: degrees between the field and the normal */
export function LoopView({ a, label }: { a: number; label: string }) {
  return (
    <Stage height={260} label={label} className="sim-magnet sim-current sim-induced">
      {(w, h) => {
        const [cx, cy] = [w / 2, h / 2]
        const half = 96
        const rad = (a * Math.PI) / 180
        // the loop stands at right angles to its normal
        const [dx, dy] = [Math.sin(rad) * half, Math.cos(rad) * half]
        const n = 11
        const rows = Array.from({ length: n }, (_, i) => cy + (i - (n - 1) / 2) * 21)
        return (
          <>
            {rows.map((y) => {
              const through = Math.abs(y - cy) < Math.abs(dy) - 1
              return (
                <g key={y} className={`fieldline${through ? ' through' : ''}`}>
                  <path d={`M14 ${y}H${w - 14}`} />
                  <path className="tip" d="M-5-4.500L5 0L-5 4.500z" transform={`translate(${w * 0.16} ${y})`} />
                </g>
              )
            })}
            <path className="loop" d={`M${cx - dx} ${cy - dy}L${cx + dx} ${cy + dy}`} />
            <circle className="loop-end" cx={cx - dx} cy={cy - dy} r={7} />
            <circle className="loop-end" cx={cx + dx} cy={cy + dy} r={7} />
            <Arrow x={cx} y={cy} dx={78 * Math.cos(rad)} dy={-78 * Math.sin(rad)} kind="a" />
            <text className="sim-small strong" x={cx + 92 * Math.cos(rad)} y={cy - 92 * Math.sin(rad) + (a > 55 ? -4 : 5)} textAnchor={a > 55 ? 'middle' : 'start'}>
              normaali
            </text>
            {a > 6 && (
              <>
                <path className="angle" d={`M${cx + 44} ${cy}A44 44 0 0 0 ${cx + 44 * Math.cos(rad)} ${cy - 44 * Math.sin(rad)}`} />
                <text className="sim-small strong" x={cx + 60 * Math.cos(rad / 2)} y={cy - 60 * Math.sin(rad / 2) + 5} textAnchor="middle">
                  α
                </text>
              </>
            )}
          </>
        )
      }}
    </Stage>
  )
}

/** A magnet comes to a ring that hangs from threads, and the same ring seen from the side of the magnet. */
export function RingView({ x, north, swing, turn, label }: { /** 0…1: near…far */ x: number; north: boolean; /** −1…1: the ring is pushed away or pulled along */ swing: number; /** the current as seen from the magnet: 1 anticlockwise, −1 clockwise; 0: none; left out: not told */ turn?: number; label: string }) {
  return (
    <Stage height={250} label={label} className="sim-magnet sim-current sim-induced">
      {(w, h) => {
        const y = 122
        const rx = w * 0.49
        const lean = swing * 24
        const l = Math.min(112, w * 0.29)
        // on a phone it comes from outside the picture
        const m = rx - 30 - l / 2 - x * Math.max(74, rx - l - 40)
        const [fx, fy, fr] = [w * 0.85, y, Math.min(42, w * 0.115)]
        const arrow = (a: number) => {
          const b = (a * Math.PI) / 180
          return <path key={a} className="flowtip" d={turn! > 0 ? 'M-8 7L0-8L8 7z' : 'M-8-7L0 8L8-7z'} transform={`translate(${fx + fr * Math.cos(b)} ${fy + fr * Math.sin(b)}) rotate(${a})`} />
        }
        return (
          <>
            <path className="thread" d={`M${rx - 10} 0L${rx + lean} ${y - 62}M${rx + 10} 0L${rx + lean} ${y - 62}`} />
            <ellipse className="ring-back" cx={rx + lean} cy={y} rx={15} ry={62} />
            <Bar x={m} y={y} a={north ? 0 : 180} l={l} t={34} left={north && m - l / 2 < 0 ? '' : undefined} right={!north && m - l / 2 < 0 ? '' : undefined} />
            {swing !== 0 && <Arrow x={rx + lean + 18} y={y} dx={swing > 0 ? 34 : -34} dy={0} kind="pull" />}
            <path className="divide" d={`M${w * 0.715} 18V${h - 14}`} />
            <circle className="ring-front" cx={fx} cy={fy} r={fr} />
            {turn !== undefined && turn !== 0 && [0, 90, 180, 270].map(arrow)}
            <text className="sim-small strong" x={fx} y={fy + 6} textAnchor="middle">
              {turn === undefined ? '?' : turn === 0 ? '0' : turn > 0 ? 'N' : 'S'}
            </text>
            <text className="sim-small" x={fx} y={h - 34} textAnchor="middle">
              magneetin
            </text>
            <text className="sim-small" x={fx} y={h - 17} textAnchor="middle">
              puolelta
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** A rod is pulled along two rails in a field that goes away from the viewer. `s`: 0…1 of the way */
export function RailView({ s, v, brake, I, l, R, label }: { s: number; /** 0…1 */ v: number; /** 0…1; left out: not told */ brake?: number; /** 0…1: how fast the dots go */ I: number; l: string; R: string; label: string }) {
  return (
    <Stage height={236} label={label} className="sim-magnet sim-current sim-induced sim-vacuum">
      {(w, h) => {
        const [x0, x1, top, low] = [58, w - 16, 48, h - 40]
        const x = x0 + 58 + s * (x1 - x0 - 128)
        const y = (top + low) / 2
        const run = `M${x} ${low}V${top}H${x0}V${low}z`
        return (
          <>
            <Marks x0={x0 + 14} y0={top + 6} x1={x1} y1={low - 6} into step={40} />
            <g className="sim-wire">
              <path className="cable" d={`M${x1} ${top}H${x0}V${low}H${x1}`} />
              {I > 0 && <path className="flow" d={run} style={{ animationDuration: `${(18 / Math.max(10, I * 90)).toFixed(2)}s` }} />}
            </g>
            <rect className="resistor" x={x0 - 10} y={y - 26} width={20} height={52} />
            <text className="sim-small strong" x={x0 - 16} y={y + 5} textAnchor="end">
              {R}
            </text>
            <rect className="rod-bar" x={x - 7} y={top - 12} width={14} height={low - top + 24} rx={3} />
            {v > 0 && <Arrow x={x + 8} y={y - 26} dx={26 + 34 * v} dy={0} kind="v" label="v" at="side" />}
            {brake !== undefined && v > 0 && <Arrow x={x - 8} y={y + 26} dx={-(18 + 34 * brake)} dy={0} kind="pull" label="F" at="side" />}
            <path className="measure" d={`M${x0 + 34} ${top + 3}V${low - 3}M${x0 + 28} ${top + 3}h12M${x0 + 28} ${low - 3}h12`} />
            <text className="sim-small strong" x={x0 + 40} y={top + 24}>
              {l}
            </text>
          </>
        )
      }}
    </Stage>
  )
}

const FIT = { solid: '#d98b4f', slots: '#d98b4f', plastic: '#8fbfe0' }
/** A plate swings between the poles of a magnet. `a`: degrees, `flow`: 0…1, how strong the currents in it are */
export function SwingView({ a, plate, flow, label }: { a: number; plate: Plate; flow: number; label: string }) {
  return (
    <Stage height={270} label={label} className="sim-magnet sim-current sim-induced">
      {(w, h) => {
        const cx = w / 2
        const L = 150
        const [pw, ph] = [76, 70]
        const k = Math.max(-1, Math.min(1, flow))
        const loops = plate === 'solid' ? [{ x: 0, r: 25 }] : plate === 'slots' ? [-29, -10, 10, 29].map((x) => ({ x, r: 6 })) : []
        return (
          <>
            <path className="desk" d={`M${cx - 70} 14H${cx + 70}`} />
            <circle className="pole-face" cx={cx} cy={14 + L + ph / 2} r={46} />
            <text className="sim-small strong" x={cx + 58} y={14 + L + ph / 2 + 44}>
              magneetti
            </text>
            <g transform={`rotate(${-a} ${cx} 14)`}>
              <path className="pole-rod" d={`M${cx} 14V${14 + L}`} />
              <g transform={`translate(${cx} ${14 + L + ph / 2})`}>
                <path className="plate-metal" fillRule="evenodd" style={{ fill: FIT[plate] }} d={`M${-pw / 2} ${-ph / 2}h${pw}v${ph}h${-pw}z${plate === 'slots' ? [-19.5, 0, 19.5].map((x) => `M${x - 2} ${-ph / 2 + 14}h4V${ph / 2}h-4z`).join('') : ''}`} />
                {Math.abs(k) > 0.04 &&
                  loops.map((c) => (
                    <g key={c.x} className="eddy" style={{ opacity: Math.min(1, 0.25 + Math.abs(k)) }}>
                      <ellipse cx={c.x} cy={4} rx={c.r} ry={plate === 'solid' ? 24 : 22} />
                      <path className="tip" d={k > 0 ? 'M-6 5L0-6L6 5z' : 'M-6-5L0 6L6-5z'} transform={`translate(${c.x + c.r} 4) scale(${plate === 'solid' ? 1.1 : 0.75})`} />
                    </g>
                  ))}
              </g>
              <circle className="pin" cx={cx} cy={14} r={5} />
            </g>
          </>
        )
      }}
    </Stage>
  )
}

/** A magnet falls through a coil. `y`: cm above the middle of the coil */
export function FallView({ y, north, label }: { y: number; /** N end down */ north: boolean; label: string }) {
  return (
    <Stage height={290} label={label} className="sim-magnet sim-current sim-induced">
      {(w, h) => {
        const cx = w / 2
        const px = 5
        const cy = h * 0.6
        const n = 6
        const rows = Array.from({ length: n }, (_, i) => cy - 26 + i * 10.4)
        return (
          <>
            {rows.map((r) => (
              <path key={r} className="winding back" d={`M${cx - 44} ${r}A44 9 0 0 1 ${cx + 44} ${r}`} />
            ))}
            <Bar x={cx} y={cy - y * px} a={north ? 90 : -90} l={58} t={26} />
            {rows.map((r) => (
              <path key={r} className="winding" d={`M${cx - 44} ${r}A44 9 0 0 0 ${cx + 44} ${r}`} />
            ))}
            <path className="lead thin" d={`M${cx + 44} ${rows[0]}H${w - 60}M${cx + 44} ${rows[n - 1]}H${w - 60}`} />
            <circle className="dial" cx={w - 56} cy={cy} r={17} />
            <text className="letter" x={w - 56} y={cy + 6} textAnchor="middle">
              V
            </text>
            <path className="lead thin" d={`M${w - 56} ${rows[0]}V${cy - 17}M${w - 56} ${rows[n - 1]}V${cy + 17}`} />
            <path className="cushion" d={`M${cx - 60} ${h - 16}q60-16 120 0v16h-120z`} />
            <text className="sim-small" x={14} y={20}>
              korkeus {fi(Math.max(-14, y))} cm
            </text>
          </>
        )
      }}
    </Stage>
  )
}
