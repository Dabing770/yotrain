import { Arrow, AimArrow, type ArrowKind } from './Svg'

/** Drawing the forces on a body: pick them, turn their arrows, and say what causes each. */
export type ForceDef = { /** "F_μ" */ sym: string; name: string; kind: ArrowKind }
export type Way = { deg: number; mark: string; name: string }
export type Drawn = {
  /** force -> direction; '' while it has none */
  way: Record<string, string>
  by: Record<string, string>
  /** the one being drawn */
  now: string
}
export const NOTHING: Drawn = { way: {}, by: {}, now: '' }

type Set = (patch: Partial<Drawn>, live?: boolean) => void
const open = (way: Drawn['way']) => Object.keys(way).find((f) => !way[f]) ?? ''
/** once an arrow is let go, the next one without a direction is ready to be drawn */
const turnTo = (s: Drawn, set: Set, f: string, d: string, live?: boolean) => {
  const way = { ...s.way, [f]: d }
  set({ way, ...(live ? {} : { now: open(way) || f }) }, live)
}
const chosen = (defs: Record<string, ForceDef>, s: Drawn) => Object.keys(defs).filter((f) => f in s.way)

/** "paino alas, tukivoima ylös", for those who do not see the picture */
export const drawnWords = (defs: Record<string, ForceDef>, ways: Record<string, Way>, s: Drawn) =>
  chosen(defs, s).map((f) => `${defs[f].name}${s.way[f] ? ` ${ways[s.way[f]].name}` : ''}`).join(', ')

/** The arrows, inside a picture. `spot`: where each one starts, `len`: how long it is drawn. */
export function ForceArrows({ defs, ways, s, set, spot, len, side, done }: {
  defs: Record<string, ForceDef>
  ways: Record<string, Way>
  s: Drawn
  set: Set
  spot: (f: string) => [x: number, y: number]
  len: (f: string) => number
  /** forces whose name stands beside the arrow, not at its tip (a rope goes on there) */
  side?: string[]
  done?: boolean
}) {
  return (
    <>
      {chosen(defs, s).map((f) => {
        const [x, y] = spot(f)
        const d = s.way[f]
        const F = defs[f]
        const L = len(f)
        if (done || f !== s.now) {
          if (!d) return null
          const a = (ways[d].deg * Math.PI) / 180
          const [dx, dy] = [Math.cos(a) * L, -Math.sin(a) * L]
          return (
            <g key={f} className={done ? undefined : 'sim-pick'} onClick={() => !done && set({ now: f })}>
              {!done && <path className="sim-grab" d={`M${x} ${y}l${dx} ${dy}`} />}
              <Arrow x={x} y={y} dx={dx} dy={dy} kind={F.kind} label={F.sym} at={side?.includes(f) ? 'other' : 'tip'} />
            </g>
          )
        }
        return (
          <AimArrow
            key={f}
            x={x}
            y={y}
            deg={d ? ways[d].deg : null}
            len={L}
            snap={Object.values(ways).map((w) => w.deg)}
            kind={F.kind}
            label={F.sym}
            name={`${F.name}, suunta`}
            onAim={(deg, live) => turnTo(s, set, f, Object.keys(ways).find((k) => ways[k].deg === deg)!, live)}
          />
        )
      })}
    </>
  )
}

/** The forces to choose from. */
export function ForceChips({ defs, s, set }: { defs: Record<string, ForceDef>; s: Drawn; set: Set }) {
  const toggle = (f: string) => {
    const { [f]: _w, ...way } = s.way
    const { [f]: _b, ...by } = s.by
    set(f in s.way ? { way, by, now: open(way) } : { way: { ...s.way, [f]: '' }, now: f })
  }
  return (
    <div className="sim-chips" role="group" aria-label="Lisää tai poista voima">
      {Object.keys(defs).map((f) => (
        <button key={f} type="button" className={`chip chip-btn${f in s.way ? ' on' : ''}`} aria-pressed={f in s.way} onClick={() => toggle(f)}>
          {f in s.way ? '' : '+ '}
          {defs[f].name}
        </button>
      ))}
    </div>
  )
}

/** The chosen forces with their directions as buttons, and what causes each. */
export function ForceList({ defs, ways, causes, s, set, wrong }: {
  defs: Record<string, ForceDef>
  ways: Record<string, Way>
  causes: [value: string, label: string][]
  s: Drawn
  set: Set
  wrong?: string
}) {
  const list = chosen(defs, s)
  if (!list.length) return <p className="muted small">Lisää voima kuvan alta. Vedä sitten nuoli oikeaan suuntaan ja kerro, mikä kappale aiheuttaa voiman.</p>
  return (
    <ul className="sim-forces">
      {list.map((f) => (
        <li key={f} className={`${wrong === f ? 'wrong' : ''}${s.now === f ? ' now' : ''}`} onPointerDown={() => s.now !== f && set({ now: f })}>
          <strong>{defs[f].name}</strong>
          <span className="sim-ways" role="group" aria-label={`${defs[f].name}: suunta`}>
            {Object.keys(ways).map((d) => (
              <button key={d} type="button" aria-pressed={s.way[f] === d} aria-label={ways[d].name} title={ways[d].name} onClick={() => turnTo(s, set, f, d)}>
                {ways[d].mark}
              </button>
            ))}
          </span>
          <label>
            Aiheuttaja
            <select value={s.by[f] ?? ''} onChange={(e) => set({ by: { ...s.by, [f]: e.target.value } })}>
              <option value="">valitse</option>
              {causes.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </li>
      ))}
    </ul>
  )
}

/** The three tasks that go with it. */
export const forceTasks = (body: string, least = 2) => [
  { text: `Lisää kuvaan voimat, jotka vaikuttavat ${body}.`, done: (s: Drawn) => Object.keys(s.way).length >= least },
  { text: 'Vedä jokainen nuoli oikeaan suuntaan.', done: (s: Drawn) => Object.keys(s.way).length >= least && Object.values(s.way).every(Boolean) },
  { text: 'Kerro jokaisesta voimasta, mikä kappale aiheuttaa sen.', done: (s: Drawn) => Object.keys(s.way).length >= least && Object.keys(s.way).every((f) => s.by[f]) },
]
