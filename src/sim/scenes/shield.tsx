import { fi } from '../format'
import { dice } from '../physics/noise'
import { type Ray, type Wall } from '../physics/shield'
import { Stage } from '../player/Svg'
import { Packet } from './photon'

/** One bit of radiation: alpha is large, beta small, gamma a wave. `hidden`: nobody knows what it is */
function Bit({ ray, x, y, hidden }: { ray: Ray; x: number; y: number; hidden?: boolean }) {
  if (hidden) return <circle className="bit unknown" cx={x} cy={y} r={3.6} />
  if (ray === 'g') return <Packet x={x} y={y} nm={395} size={0.75} />
  return <circle className={`bit ${ray === 'a' ? 'alpha' : 'beta'}`} cx={x} cy={y} r={ray === 'a' ? 6 : 3.4} />
}

/**
 * Radiation from a source on the left, a plate in the middle, a counter on the right. `share`: 0…1 that gets through;
 * `t`: seconds, `shown`: what the counter says. `thick`: px of the plate, `inside`: how far the stopped bits come, 0…1
 */
export function BeamView({ ray, hidden, name, share, thick, look, t, shown, plate, inside = 0.5, height = 220, label }: {
  ray: Ray
  hidden?: boolean
  name: string
  share: number
  thick: number
  look: 'none' | 'paper' | 'alu' | 'lead' | 'concrete' | 'steel' | 'body' | 'air'
  t: number
  shown: string
  plate: string
  inside?: number
  height?: number
  label: string
}) {
  return (
    <Stage height={height} label={label} className="sim-shield">
      {(w, h) => {
        const y = h / 2 - 4
        const xs = Math.max(34, w * 0.1)
        const xd = w - Math.max(66, w * 0.13)
        const xm = (xs + xd) / 2 - thick / 2
        const speed = 190
        const bits = []
        const every = 0.13
        for (let i = Math.max(0, Math.floor((t - 6) / every)); i * every < t; i++) {
          const s = (t - i * every) * speed
          const x = xs + 20 + s
          const passes = dice(130, i) < share
          const end = passes ? xd - 24 : xm + thick * (thick < 6 ? 0.2 : inside * (0.4 + 1.2 * dice(131, i)))
          if (x > end) continue
          const spread = (dice(132, i) - 0.5) * 62
          bits.push(<Bit key={i} ray={ray} hidden={hidden} x={x} y={y + spread} />)
        }
        return (
          <>
            <rect className="source-box" x={xs - 24} y={y - 42} width={44} height={84} rx={6} />
            <text className="source-name" x={xs - 2} y={y + 8} textAnchor="middle">
              {name}
            </text>
            {look !== 'none' && <rect className={`slab ${look}`} x={xm} y={y - 74} width={Math.max(2.5, thick)} height={148} rx={look === 'body' ? 26 : 1.5} />}
            {bits}
            {look !== 'none' && (
              <text className="sim-small strong" x={xm + thick / 2} y={y + 94} textAnchor="middle">
                {plate}
              </text>
            )}
            <rect className="counter-box" x={xd - 22} y={y - 34} width={82} height={68} rx={8} />
            <text className="counter-digits" x={xd + 19} y={y + 4} textAnchor="middle">
              {shown}
            </text>
            <text className="counter-unit" x={xd + 19} y={y + 22} textAnchor="middle">
              tulee läpi
            </text>
          </>
        )
      }}
    </Stage>
  )
}
export const LOOK: { [k in Wall]: { thick: number; name: string } } = { none: { thick: 0, name: '' }, paper: { thick: 2.5, name: 'paperi' }, alu: { thick: 16, name: 'alumiini 5 mm' }, lead: { thick: 46, name: 'lyijy 2 cm' } }

/** Cells of the body and what radiation does in them. Every dot is one broken-off electron: the same number means the same energy. */
export function TissueView({ ray, t, label }: { ray: Ray; t: number; label: string }) {
  return (
    <Stage height={230} label={label} className="sim-shield">
      {(w, h) => {
        const s = 58
        const cols = Math.ceil(w / s) + 1
        const rows = Math.ceil(h / s) + 1
        const n = Math.round(72 * t)
        const y0 = h * 0.52
        const dots = Array.from({ length: n }, (_, i) => {
          if (ray === 'a') return { x: 20 + (i / 72) * 118 + 3 * (dice(140, i) - 0.5), y: y0 - 14 + (i / 72) * 22 + 9 * (dice(141, i) - 0.5) }
          if (ray === 'b') return { x: 20 + (i / 72) * (w - 40), y: y0 + 46 * Math.sin(i / 11) * Math.sin(i / 29 + 0.4) + 8 * (dice(142, i) - 0.5) }
          return { x: 12 + dice(143, i) * (w - 24), y: 12 + dice(144, i) * (h - 24) }
        })
        return (
          <>
            <rect className="tissue" width={w} height={h} />
            {Array.from({ length: cols * rows }, (_, i) => {
              const row = Math.floor(i / cols)
              const x = (i % cols) * s + (row % 2 ? s / 2 : 0)
              return (
                <g key={i}>
                  <ellipse className="cell" cx={x} cy={row * s + 6} rx={s / 2 - 2} ry={s / 2 - 2} />
                  <circle className="cell-heart" cx={x + 3} cy={row * s + 4} r={9} />
                </g>
              )
            })}
            {dots.map((d, i) => (
              <circle key={i} className="ion" cx={d.x} cy={d.y} r={3} />
            ))}
          </>
        )
      }}
    </Stage>
  )
}

/** A person at r metres from a small source. `glass`: a lead glass between them */
export function WorkerView({ r, glass, shown, label }: { r: number; glass: boolean; shown: string; label: string }) {
  return (
    <Stage height={250} label={label} className="sim-shield">
      {(w, h) => {
        const floor = h - 40
        const xs = 40
        const m = (w - 96) / 4.2
        const x = xs + r * m
        const y = floor - 92
        return (
          <>
            <path className="floor-line" d={`M0 ${floor}H${w}`} />
            {Array.from({ length: 24 }, (_, i) => {
              const a = (i / 24) * 2 * Math.PI
              const L = 30 + 10 * (i % 3)
              return <path key={i} className="radiation" style={{ opacity: 0.55 }} d={`M${xs + 13 * Math.cos(a)} ${y + 13 * Math.sin(a)}l${L * Math.cos(a)} ${L * Math.sin(a)}`} />
            })}
            <path className="stand" d={`M${xs} ${y + 10}V${floor}M${xs - 16} ${floor}h32`} />
            <circle className="source-ball" cx={xs} cy={y} r={11} />
            {glass && <rect className="lead-glass" x={xs + (x - xs) * 0.5 - 5} y={floor - 150} width={10} height={150} rx={2} />}
            <g className="worker" transform={`translate(${x} ${floor})`}>
              <circle cx={0} cy={-120} r={13} />
              <path d="M-15-103H15L18-52H11V0H2V-46H-2V0H-11V-52H-18z" />
              <rect className="badge" x={-5} y={-92} width={10} height={13} rx={2} />
            </g>
            <path className="ruler-line" d={`M${xs} ${floor + 9}H${x}m0-4v8M${xs} ${floor + 5}v8`} />
            <text className="sim-small strong" x={(xs + x) / 2} y={floor + 28} textAnchor="middle">
              {fi(r, 1)} m
            </text>
            <text className="sim-small strong" x={Math.min(w - 48, Math.max(60, x))} y={floor - 142} textAnchor="middle">
              {shown}
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** An X-ray tube: fast electrons hit a metal, and the light goes through a hand to a plate. `seen`: 0…1 how bright the picture is */
export function XrayView({ kV, t, seen, label }: { kV: number; t: number; seen: number; label: string }) {
  return (
    <Stage height={236} label={label} className="sim-night sim-quanta sim-shield">
      {(w, h) => {
        const y = 62
        const [x0, x1] = [w * 0.1, w * 0.52]
        const n = 9
        const k = Math.sqrt(kV / 60)
        const target = { x: x1 - 8, y }
        const film = { x: w * 0.42, y: h - 26, w: Math.min(w * 0.5, 230) }
        return (
          <>
            <rect className="glass-tube" x={x0 - 14} y={y - 38} width={x1 - x0 + 40} height={76} rx={34} />
            <path className="filament" d={`M${x0} ${y - 14}l8 5-8 5 8 5-8 5 8 5`} />
            <path className="target-metal" d={`M${x1 - 2} ${y - 24}h26v48h-44z`} />
            <text className="sim-small strong" x={x0 - 12} y={16}>
              {fi(kV)} kV
            </text>
            {t > 0 &&
              Array.from({ length: n }, (_, i) => {
                const s = (t * 1.6 * k + i / n) % 1
                return <circle key={i} className="electron" cx={x0 + 14 + (target.x - x0 - 14) * s * s} cy={y + (dice(150, i) - 0.5) * 18} r={4} />
              })}
            {t > 0 &&
              Array.from({ length: 6 }, (_, i) => {
                const s = (t * 0.9 + i / 6) % 1
                const to = film.x + 16 + ((i + 0.5) / 6) * (film.w - 32)
                const a = Math.atan2(film.y - target.y, to - target.x)
                return <Packet key={i} x={target.x + (to - target.x) * s} y={target.y + 8 + (film.y - target.y - 12) * s} nm={395} a={(a * 180) / Math.PI} size={0.6} />
              })}
            <g transform={`translate(${film.x + film.w / 2 - 62} ${film.y - 62})`} style={{ opacity: 0.28 + 0.72 * seen }}>
              <path className="hand" d="M4 52V34q0-8 8-8h18L44 6q4-5 9-2t2 9L48 26h62q8 0 8 7t-8 7h-20q8 0 8 6t-8 6z" />
              <path className="bone" d="M12 44h26M42 34h20M66 34h18M88 34h20M44 45h18M66 45h16M36 28l9-14M12 33h22" />
            </g>
            <rect className="film" x={film.x} y={film.y} width={film.w} height={8} rx={2} />
          </>
        )
      }}
    </Stage>
  )
}

/** A house on ground that gives radon. `level`: Bq/m³, `fan`: a suction under the floor */
export function HouseView({ level, changes, fan, t, label }: { level: number; changes: number; fan: boolean; t: number; label: string }) {
  return (
    <Stage height={260} label={label} className="sim-shield">
      {(w, h) => {
        const ground = h - 62
        const [x0, x1] = [w * 0.2, w * 0.8]
        const top = 78
        const n = Math.min(110, Math.round(level / 9))
        return (
          <>
            <rect className="sky-room" width={w} height={ground} />
            <rect className="soil" y={ground} width={w} height={h - ground} />
            <path className="roof" d={`M${x0 - 18} ${top}L${w / 2} 22L${x1 + 18} ${top}z`} />
            <rect className="room" x={x0} y={top} width={x1 - x0} height={ground - top} />
            <rect className="window-pane" x={x1 - 58} y={top + 26} width={36} height={36} rx={2} />
            {Array.from({ length: n }, (_, i) => (
              <circle key={i} className="radon" cx={x0 + 8 + dice(160, i) * (x1 - x0 - 16)} cy={top + 8 + ((dice(161, i) + t * 0.03 * (0.5 + dice(162, i))) % 1) * (ground - top - 14)} r={3} />
            ))}
            {Array.from({ length: 16 }, (_, i) => {
              const s = (t * 0.35 + dice(163, i)) % 1
              return <circle key={i} className="radon" cx={fan ? x0 + 30 + dice(164, i) * (x1 - x0 - 60) * (1 - s) + (x1 + 6 - x0 - 30) * s : x0 + 20 + dice(164, i) * (x1 - x0 - 40)} cy={ground + 46 - (fan ? 12 : 44) * s} r={3} />
            })}
            {fan && <path className="pipe" d={`M${x0 + 24} ${ground + 32}H${x1 + 10}V${top - 34}`} />}
            {Array.from({ length: Math.max(1, Math.round(changes * 4)) }, (_, i) => {
              const s = (t * 0.6 + i / 4) % 1
              return <path key={i} className="draught" d={`M${x1 - 40 + 74 * s} ${top + 32 + 7 * (i % 4)}h14`} style={{ opacity: 1 - s }} />
            })}
          </>
        )
      }}
    </Stage>
  )
}
