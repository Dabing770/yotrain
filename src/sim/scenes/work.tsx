import { clamp, fi } from '../format'
import { areaTo, forceAt, type Course } from '../physics/work'
import { AimArrow, Arrow, Plot, Stage, type Axis } from '../player/Svg'

/** A spring scale with a weight on its hook: the pointer goes down as the spring gets longer. */
export function SpringScale({ m, F, max, moon, height = 330 }: { m: number; F: number; max: number; moon?: boolean; height?: number }) {
  return (
    <Stage height={height} className={`sim-spring${moon ? ' moon' : ''}`} label={`Jousivaaka ${moon ? 'Kuussa' : 'Maassa'}. Koukussa on ${fi(m, 1)} kilogramman punnus. Vaaka näyttää ${fi(F, 1)} newtonia.`}>
      {(w, h) => {
        const cx = w / 2
        const [top, long] = [34, 150]
        const y = top + 16 + (clamp(F / max, 0, 1.02) * (long - 32))
        const hook = y + long - 6
        const a = 26 + 11 * Math.cbrt(m)
        return (
          <>
            <path className="beam" d={`M${cx - 70} 10h140`} />
            <path className="rod" d={`M${cx} 12v22`} />
            <path className="ground" d={moon ? `M0 ${h}v-26q${w * 0.2}-14 ${w * 0.4}-4t${w * 0.6} 2v28z` : `M0 ${h}v-24h${w}v24z`} />
            <path className="rod" d={`M${cx} ${y}V${hook}q0 9 8 9t8-8`} />
            <rect className="case" x={cx - 27} y={top} width={54} height={long} rx={10} />
            <rect className="slot" x={cx - 3} y={top + 12} width={6} height={long - 24} rx={3} />
            {Array.from({ length: 11 }, (_, i) => (
              <g key={i}>
                <path className="tick" d={`M${cx - 20} ${top + 16 + (i * (long - 32)) / 10}h${i % 5 ? 8 : 13}`} />
                {i % 5 === 0 && (
                  <text className="sim-small" x={cx - 34} y={top + 20 + (i * (long - 32)) / 10} textAnchor="end">
                    {fi((max * i) / 10)}
                  </text>
                )}
              </g>
            ))}
            <text className="sim-small" x={cx - 34} y={top - 2} textAnchor="end">
              N
            </text>
            <path className="pointer" d={`M${cx - 8} ${y}h30`} />
            <text className="sim-small strong" x={cx + 36} y={y + 5}>
              {fi(F, 1)} N
            </text>
            {m > 0 && (
              <g className="sim-weight">
                <path d={`M${cx - 5} ${hook + 12}h10v7h${a / 2 - 8}q4 0 4 4v${a * 0.8}q0 4-4 4H${cx - a / 2 + 1}q-4 0-4-4v${-a * 0.8}q0-4 4-4h${a / 2 - 6}z`} />
                <text x={cx} y={hook + 27 + a * 0.38} textAnchor="middle">
                  {fi(m, 1)}
                </text>
              </g>
            )}
            <text className="sim-small" x={10} y={22}>
              {moon ? 'Kuussa' : 'Maassa'}
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** Work on both sides of zero. */
export function WorkBar({ W, max, label = 'Voiman tekemä työ', unit = 'J', digits = 0, hidden }: { W: number; max: number; label?: string; unit?: string; digits?: number; hidden?: boolean }) {
  const x = Number(W.toFixed(digits)) === 0 ? 0 : W
  const kind = x > 0 ? 'plus' : x < 0 ? 'minus' : 'zero'
  return (
    <div className={`sim-signed ${hidden ? 'zero' : kind}`}>
      <span>{label}</span>
      <b>{hidden ? `? ${unit}` : `${x > 0 ? '+' : ''}${fi(x, digits)} ${unit}`}</b>
      <span className="track" aria-hidden>
        {!hidden && <i style={{ left: `${x < 0 ? 50 - (Math.min(-x, max) / max) * 50 : 50}%`, width: `${(Math.min(Math.abs(x), max) / max) * 50}%` }} />}
      </span>
    </div>
  )
}

/** A crate gliding to the right on ice, and one force on it that can be turned. */
export function Glide({ u, s, deg, F, onAim, height = 262 }: { u: number; s: number; deg: number; F: number; onAim?: (deg: number, live: boolean) => void; height?: number }) {
  return (
    <Stage height={height} className="sim-ice" label={`Laatikko liukuu jäällä oikealle ${fi(s, 1)} metriä. Siihen vaikuttaa ${fi(F)} newtonin voima, jonka kulma liikkeen suuntaan on ${fi(Math.min(deg, 360 - deg))} astetta.`}>
      {(w, h) => {
        const floor = h - 88
        const [x0, x1] = [94, w - 94]
        const cx = x0 + u * (x1 - x0)
        return (
          <>
            <path className="ice" d={`M0 ${floor}H${w}V${h}H0z`} />
            <path className="line part" d={`M${x0} ${h - 34}H${x1}`} />
            <path className="ends" d={`M${x0} ${h - 42}v16M${x1} ${h - 42}v16`} />
            <text className="sim-small strong" x={w / 2} y={h - 12} textAnchor="middle">
              matka {fi(s, 1)} m →
            </text>
            <rect className="crate" x={cx - 30} y={floor - 50} width={60} height={50} rx={4} />
            <path className="crate-line" d={`M${cx - 30} ${floor - 36}h60M${cx - 30} ${floor - 14}h60`} />
            <AimArrow x={cx} y={floor - 25} deg={deg} len={66} kind="pull" label="F" name={`Voiman F suunta, ${fi(F)} newtonia`} snap={15} fixed={!onAim} onAim={(d, live) => onAim?.(d, live)} />
          </>
        )
      }}
    </Stage>
  )
}

/** Force along the way; what is under the line so far is the work. */
export function ForcePlot({ course, s, x, y, height = 280, label, marks }: { course: Course; s: number; x: Axis; y: Axis; height?: number; label: string; /** lines down from these places */ marks?: number[] }) {
  const inside = [...course.filter(([a]) => a < s), [s, forceAt(course, s)] as [number, number]]
  return (
    <Stage height={height} label={label}>
      {(w, h) => (
        <Plot w={w} h={h} x={x} y={y}>
          {(X, Y) => (
            <>
              {s > 0 && <path className="use work-area" d={`M${X(0)} ${Y(0)}${inside.map(([a, F]) => `L${X(a)} ${Y(F)}`).join('')}L${X(s)} ${Y(0)}z`} />}
              {marks?.map((a) => <path key={a} className="line part" d={`M${X(a)} ${Y(0)}V${Y(forceAt(course, a))}`} />)}
              <path className="line of of-f" d={course.map(([a, F], i) => `${i ? 'L' : 'M'}${X(a)} ${Y(F)}`).join('')} />
              <circle className="dot read" cx={X(s)} cy={Y(forceAt(course, s))} r={6} />
            </>
          )}
        </Plot>
      )}
    </Stage>
  )
}
export const areaText = (c: Course, s: number) => `${fi(areaTo(c, s))} J`

/** A box pushed up a slope, or lifted straight up when there is none. */
export function SlopeView({ L, h: high, u, m, F }: { L: number; h: number; u: number; m: number; F: number }) {
  const scale = (w: number) => Math.min((w - 122) / 6, 76)
  return (
    <Stage height={(w) => 128 + 1.4 * scale(w)} className="sim-slope" label={`Luiska, pituus ${fi(L, 1)} metriä ja korkeus ${fi(high, 1)} metriä. ${fi(m)} kilogramman laatikkoa työnnetään voimalla ${fi(F)} newtonia.`}>
      {(w, h) => {
        const floor = h - 34
        const k = scale(w)
        const base = Math.sqrt(Math.max(0, L * L - high * high))
        const x1 = w - 66
        const [x0, y1] = [x1 - base * k, floor - high * k]
        const a = Math.atan2(high, base)
        // all of the box stands on the slope from the start
        const along = 18 / (L * k) + u * (1 - 18 / (L * k))
        const [px, py] = [x0 + (x1 - x0) * along, floor + (y1 - floor) * along]
        const deg = (-a * 180) / Math.PI
        return (
          <>
            <path className="floor" d={`M0 ${floor}H${w}V${h}H0z`} />
            <path className="deck" d={`M${x1} ${floor}V${y1}H${w}V${floor}z`} />
            <path className="ramp" d={`M${x0} ${floor}L${x1} ${y1}V${floor}z`} />
            <path className="line part" d={`M${w - 14} ${floor}V${y1}`} />
            <text className="sim-small strong" x={w - 20} y={(floor + y1) / 2 + 5} textAnchor="end">
              {fi(high, 1)} m
            </text>
            <text className="sim-small strong" x={(x0 + x1) / 2} y={floor + 20} textAnchor="middle">
              luiska {fi(L, 1)} m
            </text>
            <g transform={`translate(${px} ${py}) rotate(${deg})`}>
              <rect className="crate" x={-18} y={-36} width={36} height={36} rx={3} />
              <path className="crate-line" d="M-18-26h36M-18-10h36" />
              <Arrow x={-18 - Math.min(96, F * 0.14)} y={-18} dx={Math.min(96, F * 0.14)} dy={0} kind="pull" />
            </g>
            <text className="sim-small strong of-pull" x={Math.max(6, px - 18 - Math.cos(a) * Math.min(96, F * 0.14) - 14)} y={Math.min(floor - 30, py - 44)} textAnchor="start">
              {fi(F)} N
            </text>
          </>
        )
      }}
    </Stage>
  )
}

/** A cyclist at an even speed: what drives the bike is as large as what holds it back. */
export function Cyclist({ v, R, height = 210 }: { v: number; R: number; height?: number }) {
  return (
    <Stage height={height} className="sim-road bike" label={`Pyöräilijä ajaa tasaista nopeutta ${fi(v * 3.6)} kilometriä tunnissa. Vastusvoimat ovat ${fi(R, 1)} newtonia, ja eteenpäin vievä voima on yhtä suuri.`}>
      {(w, h) => {
        const floor = h - 34
        const cx = w / 2 - 4
        const len = 14 + R * 1.9
        const spin = { transformBox: 'fill-box' as const, transformOrigin: 'center', animationDuration: v > 0 ? `${(5.5 / v).toFixed(2)}s` : undefined }
        return (
          <>
            <path className="asphalt" d={`M0 ${floor}H${w}V${h}H0z`} />
            <path className="dashes" d={`M-60 ${floor + 17}H${w + 60}`} style={{ animationDuration: v > 0 ? `${(6 / v).toFixed(2)}s` : undefined, animationPlayState: v > 0 ? 'running' : 'paused' }} />
            <g transform={`translate(${cx} ${floor})`} className="bike">
              {[-30, 30].map((x) => (
                <g key={x} transform={`translate(${x} -19)`}>
                  <circle className="tyre" r={18} />
                  <g className={v > 0 ? 'spin' : ''} style={spin}>
                    <path className="spoke" d="M-17 0h34M0-17v34M-12-12l24 24M12-12l-24 24" />
                  </g>
                </g>
              ))}
              <path className="tube" d="M-30-19L-8-22 12-48-16-48zM12-48L30-19M-16-48L-8-22M12-48l-2-8h8M-16-48l-3-7m-6 0h13" />
              <path className="rider" d="M-18-58L2-84 18-58M-18-58L0-42-8-22M2-84l3-6" />
              <circle className="face" cx={9} cy={-96} r={8} />
            </g>
            <Arrow x={cx + 52} y={floor - 44} dx={len} dy={0} kind="pull" label="F" bar gap={9} />
            <Arrow x={cx - 52} y={floor - 44} dx={-len} dy={0} kind="mu" />
            <text className="sim-small of-a" x={cx - 58} y={floor - 60} textAnchor="end">
              vastusvoimat
            </text>
          </>
        )
      }}
    </Stage>
  )
}
