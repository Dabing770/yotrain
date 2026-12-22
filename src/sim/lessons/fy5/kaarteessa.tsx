import { useEffect, useRef, useState } from 'react'
import { about, fi, near, num, tex, turn } from '../../format'
import { along, change, drawn, fastest, glide, grip, holds, kmh, ms, need, reach, trackFor, type Bend } from '../../physics/bend'
import { Fixed, Readings, RunBar, Slider } from '../../player/Controls'
import { AimArrow, Arrow, Stage, Sym, wayOf } from '../../player/Svg'
import { useRun } from '../../player/useRun'
import { BendPlot, Car, ForceBars, RoadView, Trail, type Drive } from '../../scenes/bend'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

const CAR = { v: 60, r: 50, mu: 0.6, m: 1200 }
/** The numbers of an experiment (km/h) as the model wants them (m/s). */
const bend = (s: { v: number; r: number; mu: number; m: number }): Bend => ({ v: ms(s.v), r: s.r, mu: s.mu, m: s.m })


// ------------------------------------------------------------------ 1 · which way without grip
type Way = { v: number; r: number; turned: number; dir: number | null; seen: boolean; t: number }

function WayScene({ s, set, solved, verdict }: SceneProps<Way>) {
  const track = trackFor(s.r)
  const v = ms(s.v)
  const lost = (track.lead + (s.turned * Math.PI * s.r) / 180) / v
  const run = useRun({
    end: solved ? lost + 2.6 : lost,
    at: solved ? Infinity : s.t,
    onEnd: () => !solved && set({ seen: true }),
    onRest: (t) => set({ t }),
  })
  // right: now watch it happen
  const was = useRef(solved)
  useEffect(() => {
    if (solved && !was.current) run.play()
    was.current = solved
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [solved])
  const after = Math.max(0, run.t - lost)
  const atPoint = run.t >= lost - 1e-6
  return (
    <>
      <RoadView r={s.r} full bare left={40} label="Tie ja auto ylhäältä kuvattuna. Tie kääntyy oikealle.">
        {(map) => {
          const spot = along(track, v * lost)
          const [x, y] = [map.at(spot).x, map.at(spot).y]
          const dist = v * Math.min(run.t, lost)
          const car = after > 0 ? glide(spot, v * after) : along(track, dist)
          const far = map.at(glide(spot, 300))
          return (
            <>
              {verdict?.show === 'before' &&
                [26, 13].map((d) => {
                  const p = along(track, track.lead + ((s.turned - d) * Math.PI * s.r) / 180)
                  const q = map.at(p)
                  const a = (p.way * Math.PI) / 180
                  return (
                    <g key={d}>
                      <Car map={map} p={p} ghost />
                      <Arrow x={q.x} y={q.y} dx={Math.cos(a) * 48} dy={-Math.sin(a) * 48} kind="v" thin />
                    </g>
                  )
                })}
              {solved && (
                <>
                  <path className="tangent" d={`M${x} ${y}L${far.x} ${far.y}`} />
                  <Trail map={map} v={v} t={after} every={0.4} from={(d) => glide(spot, d)} />
                </>
              )}
              {!atPoint && <Trail map={map} v={v} t={run.t} />}
              <Car map={map} p={car} />
              {atPoint && !solved && (
                <>
                  {s.dir === null && (
                    <text className="sim-small strong" x={x + 16} y={y + 30}>
                      pito katoaa
                    </text>
                  )}
                  <AimArrow x={x} y={y} deg={s.dir} len={88} kind="v" label="v" name="Ennustettu suunta" onAim={(dir, live) => set({ dir }, live)} />
                </>
              )}
              {after > 0 && s.dir !== null && <Arrow x={x} y={y} dx={Math.cos((s.dir * Math.PI) / 180) * 88} dy={-Math.sin((s.dir * Math.PI) / 180) * 88} kind="v" label="v" className="faint" />}
            </>
          )
        }}
      </RoadView>
      <RunBar run={run} />
      {!solved && s.seen && <Turn label="Nuolen suunta" deg={s.dir} onTurn={(dir) => set({ dir })} />}
      <Fixed items={[`Vauhti ${fi(s.v)} km/h`, 'Kun pito katoaa, mikään voima ei vaikuta autoon sivulle.']} />
    </>
  )
}

/** The direction of an arrow without dragging it. */
function Turn({ label, deg, onTurn }: { label: string; deg: number | null; onTurn: (deg: number) => void }) {
  const by = (d: number) => onTurn((((deg ?? 0) + d) % 360 + 360) % 360)
  return (
    <div className="sim-turn">
      <span>{label}</span>
      <button type="button" className="sim-round" aria-label="Käännä vasemmalle" onClick={() => by(5)}>
        ↺
      </button>
      <output>{deg === null ? '–' : `${fi(deg)}°`}</output>
      <button type="button" className="sim-round" aria-label="Käännä oikealle" onClick={() => by(-5)}>
        ↻
      </button>
      <span className="sr-only" role="status">
        {deg === null ? '' : wayOf(deg)}
      </span>
    </div>
  )
}

const way = step<Way>({
  text: 'Auto ajaa [[kaarre|kaarteessa]] tasaisella [[vauhti|vauhdilla]]. Kuvittele, että tie muuttuu yhtäkkiä täysin liukkaaksi. Silloin renkailla ei ole [[pito|pitoa]], eikä mikään voima käännä autoa.',
  start: { v: 45, r: 50, turned: 40, dir: null, seen: false, t: 0 },
  tasks: [
    { text: 'Käynnistä koe ja katso, miten auto ajaa kaarteeseen.', done: (s) => s.seen },
    { text: 'Vedä nuoli siihen suuntaan, johon auto jatkaa, kun pito katoaa.', done: (s) => s.dir !== null },
  ],
  Scene: WayScene,
  hint: 'Katso auton keulaa. Mihin suuntaan auto on juuri nyt menossa?',
  check: (s) => {
    if (!s.seen) return { ok: false, say: 'Käynnistä koe ensin. Auto pysähtyy kohtaan, jossa pito katoaa.' }
    if (s.dir === null) return { ok: false, say: 'Piirrä nuoli: vedä sitä autosta siihen suuntaan, johon auto jatkaa.' }
    const ahead = 90 - s.turned
    const off = ((s.dir - ahead + 540) % 360) - 180
    if (Math.abs(off) <= 10) return { ok: true, say: 'Auto jatkaa suoraan eteenpäin.' }
    if (off > 10 && off < 135) return { ok: false, show: 'before', say: 'Nuoli osoittaa ulospäin kaarteesta. Katso kahta edellistä kohtaa: mihin suuntaan auto oli menossa juuri ennen?' }
    if (off < -10 && off > -135) return { ok: false, show: 'before', say: 'Nuoli kääntyy vielä kaarteen mukana. Mikä kääntäisi autoa, kun pitoa ei ole?' }
    return { ok: false, show: 'before', say: 'Nuoli osoittaa taaksepäin. Auto liikkuu eteenpäin, eikä mikään voima pysäytä sitä.' }
  },
  solve: (s) => ({ ...s, seen: true, dir: 90 - s.turned }),
  vary: (n) => ({ turned: [58, 28, 48][(n - 1) % 3], v: [40, 50, 45][(n - 1) % 3] }),
  after:
    'Kaarteessa auton nopeus osoittaa joka hetki ympyrän [[tangentti|tangentin]] suuntaan. Kun mikään voima ei vaikuta sivulle, suunta ei enää muutu. Tämä on Newtonin ensimmäinen laki.\n\nAuto **ei** siis lähde keskipisteestä poispäin. Se jatkaa suoraan, ja tie kääntyy pois sen alta. Jotta auto kääntyisi, siihen pitää vaikuttaa voima koko ajan.',
  limits: { t: [0, 60] },
})

// ------------------------------------------------------------------ 2 · the acceleration points to the centre
type Turned = { joined: boolean; gap: number; acc: number | null; zero: boolean }
const FIRST = 22
/** Pixels of the arrows in the picture of the velocities */
const LONG = 104

function VelocityScene({ s, set, solved }: SceneProps<Turned>) {
  const v = ms(CAR.v)
  const [w1, w2] = [90 - FIRST, 90 - FIRST - s.gap]
  const dt = (((s.gap * Math.PI) / 180) * CAR.r) / v
  const dv = change(v, w1, s.gap)
  return (
    <div className="sim-two">
      <div>
        <RoadView r={CAR.r} full bare left={56} label="Auto kaarteessa kahtena hetkenä. Nopeuden nuolet ovat yhtä pitkiä mutta osoittavat eri suuntiin.">
          {(map) => {
            const p = [FIRST, FIRST + s.gap].map((d) => along(map.track, map.track.lead + (d * Math.PI * CAR.r) / 180))
            const q = p.map(map.at)
            const tip = (way: number, len: number) => ({ dx: Math.cos((way * Math.PI) / 180) * len, dy: -Math.sin((way * Math.PI) / 180) * len })
            const guide = tip(dv.way, 200)
            return (
              <>
                {(s.joined || solved) && <path className="guide-dv" d={`M${q[0].x} ${q[0].y}l${guide.dx} ${guide.dy}`} />}
                <Car map={map} p={p[1]} ghost />
                <Car map={map} p={p[0]} />
                <Arrow x={q[1].x} y={q[1].y} {...tip(w2, 62)} kind="v" label="v_2" />
                <Arrow x={q[0].x} y={q[0].y} {...tip(w1, 62)} kind="v" label="v_1" />
                {!s.zero && <AimArrow x={q[0].x} y={q[0].y} deg={s.acc} len={70} kind="a" label="a" name="Kiihtyvyyden suunta" fixed={solved} onAim={(acc, live) => set({ acc }, live)} />}
              </>
            )
          }}
        </RoadView>
        {!solved && (
          <div className="sim-row">
            <Turn label="Kiihtyvyyden suunta" deg={s.acc} onTurn={(acc) => set({ acc, zero: false })} />
            <button type="button" className={`chip chip-btn${s.zero ? ' on' : ''}`} aria-pressed={s.zero} onClick={() => set({ zero: !s.zero, acc: null })}>
              Kiihtyvyys on nolla
            </button>
          </div>
        )}
      </div>
      <div>
        <p className="sim-caption">Nopeudet samasta pisteestä</p>
        <VelocityPicture s={s} set={set} w1={w1} w2={w2} />
        <Slider
          label="Kääntymiskulma"
          unit="°"
          value={s.gap}
          min={6}
          max={60}
          step={2}
          onLive={(gap) => set({ gap }, true)}
          onDone={(gap) => set({ gap })}
        />
        <Readings
          items={[
            { label: 'Aikaväli Δt', value: `${fi(dt, 2)} s` },
            { label: 'Δv', value: s.joined || solved ? `${fi(dv.size, 1)} m/s` : '?' },
            { label: 'Δv / Δt', value: s.joined || solved ? `${fi(dv.size / dt, 1)} m/s²` : '?', tone: 'a' },
          ]}
        />
      </div>
    </div>
  )
}

/** v2 is dragged to where v1 begins; then the change of velocity goes from tip to tip. */
function VelocityPicture({ s, set, w1, w2 }: Pick<SceneProps<Turned>, 's' | 'set'> & { w1: number; w2: number }) {
  const [drag, setDrag] = useState<{ x: number; y: number }>()
  const grab = useRef({ x: 0, y: 0 })
  const d = (way: number) => ({ dx: Math.cos((way * Math.PI) / 180) * LONG, dy: -Math.sin((way * Math.PI) / 180) * LONG })
  const [a, b] = [d(w1), d(w2)]
  return (
    <Stage height={176} label={s.joined ? 'Nopeudet v1 ja v2 alkavat samasta pisteestä. Muutos delta v osoittaa nuolen v1 kärjestä nuolen v2 kärkeen.' : 'Nopeudet v1 ja v2 vielä erillään.'}>
      {(w) => {
        const p = { x: Math.max(26, w / 2 - 90), y: 138 }
        const away = { x: Math.min(100, w - p.x - 128), y: 22 }
        const at = s.joined ? { x: 0, y: 0 } : (drag ?? away)
        const join = () => {
          setDrag(undefined)
          set({ joined: true })
        }
        return (
          <>
            <circle className={`sim-socket${s.joined ? ' on' : ''}`} cx={p.x} cy={p.y} r={s.joined ? 4 : 11} />
            <Arrow x={p.x} y={p.y} {...a} kind="v" label="v_1" at="other" />
            {s.joined && <Arrow x={p.x + a.dx} y={p.y + a.dy} dx={b.dx - a.dx} dy={b.dy - a.dy} kind="dv" label="Δv" thin={s.gap < 14} />}
            <g
              transform={`translate(${p.x + at.x} ${p.y + at.y})`}
              className={s.joined ? undefined : 'sim-drag'}
              role={s.joined ? undefined : 'button'}
              tabIndex={s.joined ? undefined : 0}
              aria-label={s.joined ? undefined : 'Siirrä nuoli v2 nuolen v1 alkuun'}
              onKeyDown={(e) => {
                if (s.joined || (e.key !== 'Enter' && e.key !== ' ')) return
                e.preventDefault()
                join()
              }}
              onPointerDown={(e) => {
                if (s.joined || e.button) return
                e.currentTarget.setPointerCapture(e.pointerId)
                grab.current = { x: e.clientX - at.x, y: e.clientY - at.y }
              }}
              onPointerMove={(e) => {
                if (s.joined || !e.currentTarget.hasPointerCapture(e.pointerId)) return
                setDrag({ x: e.clientX - grab.current.x, y: e.clientY - grab.current.y })
              }}
              onLostPointerCapture={() => {
                if (s.joined) return
                // a tap is enough, and so is getting near
                const moved = drag && Math.hypot(drag.x - away.x, drag.y - away.y) > 6
                if (!moved || Math.hypot(drag.x, drag.y) < 34) join()
              }}
            >
              {!s.joined && <path className="sim-grab" d={`M0 0l${b.dx} ${b.dy}`} />}
              <Arrow x={0} y={0} {...b} kind="v" label="v_2" at="side" />
            </g>
          </>
        )
      }}
    </Stage>
  )
}

const acceleration = step<Turned>({
  text: 'Auton [[vauhti]] pysyy samana, mutta [[nopeus|nopeuden]] suunta muuttuu. Myös suunnan muutos on nopeuden muutos. Siksi autolla on [[kiihtyvyys]]. Se osoittaa samaan suuntaan kuin nopeuden muutos $\\Delta\\bar v$.',
  start: { joined: false, gap: 60, acc: null, zero: false },
  tasks: [
    { text: 'Siirrä nuoli $\\bar v_2$ alkamaan samasta pisteestä kuin $\\bar v_1$. Muutos $\\Delta\\bar v$ tulee näkyviin.', done: (s) => s.joined },
    { text: 'Pienennä kääntymiskulmaa. Silloin myös aikaväli lyhenee. Katso, mihin katkoviiva kääntyy.', done: (s) => s.gap <= 14 },
    { text: 'Vedä autoon kiihtyvyyden nuoli $\\bar a$ oikeaan suuntaan.', done: (s) => s.acc !== null || s.zero },
  ],
  Scene: VelocityScene,
  hint: 'Kun aikaväli on hyvin lyhyt, kiihtyvyys osoittaa samaan suuntaan kuin $\\Delta\\bar v$. Vertaa nuolta keskipisteen paikkaan.',
  check: (s) => {
    if (s.zero) return { ok: false, say: 'Vauhti pysyy samana. Muuttuuko suunta?' }
    if (!s.joined) return { ok: false, say: 'Siirrä ensin nuoli $\\bar v_2$ nuolen $\\bar v_1$ alkuun. Silloin näet, miten nopeus muuttuu.' }
    if (s.acc === null) return { ok: false, say: 'Piirrä vielä kiihtyvyyden nuoli autoon.' }
    const inward = 90 - FIRST - 90
    if (turn(s.acc, inward) <= 10) return { ok: true, say: 'Kiihtyvyys osoittaa kohti kaarteen keskipistettä.' }
    if (turn(s.acc, inward + 90) <= 30) return { ok: false, say: 'Nuoli osoittaa eteenpäin. Silloin auton vauhti kasvaisi. Nyt vauhti pysyy samana.' }
    if (turn(s.acc, inward - 90) <= 30) return { ok: false, say: 'Nuoli osoittaa taaksepäin. Silloin auto jarruttaisi. Nyt vauhti pysyy samana.' }
    if (turn(s.acc, inward) >= 120) return { ok: false, say: 'Nuoli osoittaa ulospäin. Katso nuolta $\\Delta\\bar v$: osoittaako se kaarteen sisään vai ulos?' }
    return { ok: false, say: s.gap > 14 ? 'Suunta on jo lähellä. Pienennä kääntymiskulmaa ja katso katkoviivaa uudelleen.' : 'Suunta on jo lähellä. Mihin pisteeseen katkoviiva osoittaa?' }
  },
  solve: (s) => ({ ...s, joined: true, gap: 6, acc: 360 - FIRST, zero: false }),
  after:
    'Kun aikaväli lyhenee, $\\Delta\\bar v$ kääntyy kohti keskipistettä. Suhde $\\frac{\\Delta v}{\\Delta t}$ lähestyy silloin auton hetkellistä kiihtyvyyttä.\n\nTämä kiihtyvyys on [[normaalikiihtyvyys]] $a_n$. Se muuttaa nopeuden suuntaa, ei vauhtia:\n\n$$a_n=\\frac{v^2}{r}$$',
  limits: { gap: [6, 60], acc: [0, 360] },
})

// ------------------------------------------------------------------ 3 · which force turns the car
const FORCES = {
  paino: { sym: 'G', name: 'paino', way: 'alas', by: 'maa', kind: 'G' },
  tuki: { sym: 'N', name: 'tukivoima', way: 'ylos', by: 'tie', kind: 'N' },
  lepo: { sym: 'F_μ', name: 'lepokitka', way: 'sisaan', by: 'tie', kind: 'mu' },
  liuku: { sym: 'F_μ', name: 'liukukitka', way: '', by: '', kind: 'mu' },
  haku: { sym: 'F', name: 'keskihakuvoima', way: '', by: '', kind: 'wrong' },
  pako: { sym: 'F', name: 'keskipakovoima', way: '', by: '', kind: 'wrong' },
} as const
type Force = keyof typeof FORCES
const WAYS = { ylos: 90, alas: 270, sisaan: 0, ulos: 180 } as const
type Dir = keyof typeof WAYS
const WAY_NAMES: Record<Dir, [string, string]> = { ylos: ['↑', 'ylös'], alas: ['↓', 'alas'], ulos: ['←', 'ulospäin'], sisaan: ['→', 'kohti keskipistettä'] }
type Forces = { way: Partial<Record<Force, Dir | ''>>; by: Partial<Record<Force, string>>; /** the one being drawn */ now: Force | '' }

function ForceScene({ s, set, solved, verdict }: SceneProps<Forces>) {
  const chosen = (Object.keys(FORCES) as Force[]).filter((f) => f in s.way)
  const open = (way: Forces['way']) => (Object.keys(way) as Force[]).find((f) => !way[f]) ?? ''
  const toggle = (f: Force) => {
    const { [f]: _w, ...way } = s.way
    const { [f]: _b, ...by } = s.by
    set(f in s.way ? { way, by, now: open(way) } : { way: { ...s.way, [f]: '' }, now: f })
  }
  /** once an arrow is let go, the next one without a direction is ready to be drawn */
  const turnTo = (f: Force, d: Dir, live?: boolean) => {
    const way = { ...s.way, [f]: d }
    set({ way, ...(live ? {} : { now: open(way) || f }) }, live)
  }
  const track = trackFor(CAR.r)
  const v = ms(45)
  const run = useRun({ end: reach({ ...bend(CAR), v }, track) / v, at: (track.lead + 0.8 * CAR.r) / v })
  const friction = solved || s.way.lepo === 'sisaan'
  return (
    <div className="sim-two wide-side">
      <div>
        <p className="sim-caption">Auto takaa. Kaarteen keskipiste on oikealla.</p>
        <Stage height={250} label={`Auto takaa kuvattuna vaakasuoralla tiellä. ${chosen.length ? `Voimat: ${chosen.map((f) => `${FORCES[f].name}${s.way[f] ? ` ${WAY_NAMES[s.way[f] as Dir][1]}` : ''}`).join(', ')}.` : 'Voimia ei ole vielä piirretty.'}`}>
          {(w) => {
            const [cx, ground] = [w / 2 - 6, 186]
            const spot: Record<Force, [number, number]> = {
              paino: [cx - 8, ground - 52],
              tuki: [cx + 8, ground],
              lepo: [cx, ground + 3],
              liuku: [cx, ground + 3],
              haku: [cx, ground - 66],
              pako: [cx, ground - 40],
            }
            return (
              <>
                <rect className="sim-asphalt" x={-4} y={ground} width={w + 8} height={80} />
                <path className="sim-edge" d={`M0 ${ground}H${w}`} />
                <path className="radius" d={`M${cx + 70} ${ground - 18}H${w - 8}`} />
                <path className="radius" d={`M${w - 14} ${ground - 22}l6 4l-6 4`} />
                <text className="sim-small" x={w - 8} y={ground - 28} textAnchor="end">
                  keskipiste
                </text>
                <CarBehind x={cx} y={ground} />
                {chosen.map((f) => {
                  const [x, y] = spot[f]
                  const d = s.way[f]
                  const F = FORCES[f]
                  // G and N are equally long: they balance
                  const len = f === 'paino' || f === 'tuki' ? 84 : 72
                  if (solved || f !== s.now) {
                    if (!d) return null
                    const a = (WAYS[d] * Math.PI) / 180
                    const [dx, dy] = [Math.cos(a) * len, -Math.sin(a) * len]
                    return (
                      <g key={f} className={solved ? undefined : 'sim-pick'} onClick={() => !solved && set({ now: f })}>
                        {!solved && <path className="sim-grab" d={`M${x} ${y}l${dx} ${dy}`} />}
                        <Arrow x={x} y={y} dx={dx} dy={dy} kind={F.kind} label={F.sym} />
                      </g>
                    )
                  }
                  return (
                    <AimArrow
                      key={f}
                      x={x}
                      y={y}
                      deg={d ? WAYS[d] : null}
                      len={len}
                      snap={90}
                      kind={F.kind}
                      label={F.sym}
                      name={`${F.name}, suunta`}
                      onAim={(deg, live) => turnTo(f, (Object.keys(WAYS) as Dir[]).find((k) => WAYS[k] === deg % 360)!, live)}
                    />
                  )
                })}
              </>
            )
          }}
        </Stage>
        {!solved && (
          <div className="sim-chips" role="group" aria-label="Lisää tai poista voima">
            {(Object.keys(FORCES) as Force[]).map((f) => (
              <button key={f} type="button" className={`chip chip-btn${f in s.way ? ' on' : ''}`} aria-pressed={f in s.way} onClick={() => toggle(f)}>
                {f in s.way ? '' : '+ '}
                {FORCES[f].name}
              </button>
            ))}
          </div>
        )}
      </div>
      <div>
        {!solved && chosen.length > 0 && (
          <ul className="sim-forces">
            {chosen.map((f) => (
              <li key={f} className={`${verdict?.at === f ? 'wrong' : ''}${s.now === f ? ' now' : ''}`} onPointerDown={() => s.now !== f && set({ now: f })}>
                <strong>{FORCES[f].name}</strong>
                <span className="sim-ways" role="group" aria-label={`${FORCES[f].name}: suunta`}>
                  {(Object.keys(WAY_NAMES) as Dir[]).map((d) => (
                    <button key={d} type="button" aria-pressed={s.way[f] === d} aria-label={WAY_NAMES[d][1]} title={WAY_NAMES[d][1]} onClick={() => turnTo(f, d)}>
                      {WAY_NAMES[d][0]}
                    </button>
                  ))}
                </span>
                <label>
                  Aiheuttaja
                  <select value={s.by[f] ?? ''} onChange={(e) => set({ by: { ...s.by, [f]: e.target.value } })}>
                    <option value="">valitse</option>
                    <option value="maa">Maa</option>
                    <option value="tie">tie</option>
                    <option value="auto">auto itse</option>
                    <option value="ei">ei löydy</option>
                  </select>
                </label>
              </li>
            ))}
          </ul>
        )}
        {!solved && !chosen.length && <p className="muted small">Lisää voima kuvan alta. Vedä sitten nuoli oikeaan suuntaan ja kerro, mikä kappale aiheuttaa voiman.</p>}
        {solved && (
          <>
            <p className="sim-caption">Sama ylhäältä</p>
            <RoadView r={CAR.r} full bare height={(w) => Math.max(270, Math.min(320, w * 0.8))} label="Auto kaarteessa ylhäältä. Lepokitka osoittaa koko ajan kohti keskipistettä.">
              {(map) => {
                const p = along(track, v * run.t)
                const { x, y } = map.at(p)
                const inBend = p.turned >= 0 && p.turned <= 90
                const a = ((p.way - 90) * Math.PI) / 180
                return (
                  <>
                    <Car map={map} p={p} />
                    {friction && inBend && <Arrow x={x} y={y} dx={Math.cos(a) * 60} dy={-Math.sin(a) * 60} kind="mu" label="F_μ" />}
                  </>
                )
              }}
            </RoadView>
            <RunBar run={run} />
          </>
        )}
      </div>
    </div>
  )
}

function CarBehind({ x, y }: { x: number; y: number }) {
  return (
    <g className="sim-behind" transform={`translate(${x} ${y})`} aria-hidden>
      <path className="tyre" d="M-52-24h16v24h-16zM36-24h16v24h-16z" />
      <path className="body" d="M-56-34q0-14 10-18l6-24q3-8 14-8h52q11 0 14 8l6 24q10 4 10 18v16q0 5-5 5h-102q-5 0-5-5z" />
      <path className="glass" d="M-34-55l5-17q1.500-5 7-5h44q5.500 0 7 5l5 17z" />
      <path className="lamp" d="M-51-39h13v8h-13zM38-39h13v8h-13z" />
      <rect className="plate" x={-14} y={-33} width={28} height={9} rx={2} />
    </g>
  )
}

const force = step<Forces>({
  text: 'Kiihtyvyyden aiheuttaa aina voima. Voima on kahden kappaleen välinen: jokin toinen kappale vetää tai työntää autoa. Tie on vaakasuora, ja vauhti pysyy samana. Ilmanvastusta ja moottoria ei oteta huomioon.',
  start: { way: {}, by: {}, now: '' },
  tasks: [
    { text: 'Lisää kuvaan voimat, jotka vaikuttavat autoon.', done: (s) => Object.keys(s.way).length >= 2 },
    { text: 'Vedä jokainen nuoli oikeaan suuntaan.', done: (s) => Object.keys(s.way).length >= 2 && Object.values(s.way).every(Boolean) },
    { text: 'Kerro jokaisesta voimasta, mikä kappale aiheuttaa sen.', done: (s) => Object.keys(s.way).length >= 2 && Object.keys(s.way).every((f) => s.by[f as Force]) },
  ],
  Scene: ForceScene,
  hint: 'Kysy: mitkä kappaleet koskettavat autoa? Mikä vetää autoa, vaikka ei kosketa sitä?',
  check: (s) => {
    const has = (f: Force) => f in s.way
    if (!Object.keys(s.way).length) return { ok: false, say: 'Lisää ensin voimat kuvaan.' }
    if (has('pako')) return { ok: false, at: 'pako', say: 'Mikä kappale työntää autoa ulospäin? Sellaista kappaletta ei ole. Älä piirrä keskipakovoimaa voimakuvioon.' }
    if (has('haku')) return { ok: false, at: 'haku', say: 'Mikä kappale aiheuttaa tämän voiman? Kohti keskipistettä vaikuttaa jokin tuttu voima, ei uusi voima. Mikä se on?' }
    if (has('liuku')) return { ok: false, at: 'liuku', say: 'Rengas pyörii eikä liu’u. Renkaan alin kohta on hetken paikallaan tiehen nähden. Kumpi kitka silloin vaikuttaa?' }
    if (!has('paino')) return { ok: false, say: 'Yksi voima puuttuu. Mikä vetää autoa alaspäin?' }
    if (!has('tuki')) return { ok: false, say: 'Paino vetää autoa alas. Mikä voima estää autoa vajoamasta tiehen?' }
    if (!has('lepo')) return { ok: false, say: 'Nyt mikään voima ei osoita sivulle. Mikä kääntää auton?' }
    if (s.way.paino !== 'alas') return { ok: false, at: 'paino', say: 'Mihin suuntaan Maa vetää autoa?' }
    if (s.way.tuki !== 'ylos') return { ok: false, at: 'tuki', say: 'Tukivoima on kohtisuorassa tietä vastaan. Mihin suuntaan tie työntää autoa?' }
    if (s.way.lepo === 'ulos') return { ok: false, at: 'lepo', say: 'Kitka osoittaa nyt ulospäin. Silloin auto kääntyisi toiseen suuntaan. Mihin suuntaan kiihtyvyys osoittaa?' }
    if (s.way.lepo !== 'sisaan') return { ok: false, at: 'lepo', say: 'Kitka on pinnan suuntainen. Mihin suuntaan sen pitää osoittaa, jotta auto kääntyy?' }
    const wrong = (['paino', 'tuki', 'lepo'] as const).find((f) => s.by[f] !== FORCES[f].by)
    if (wrong) return { ok: false, at: wrong, say: s.by[wrong] ? (wrong === 'paino' ? 'Paino on etävoima. Mikä taivaankappale vetää autoa?' : `Mikä kappale koskettaa renkaita ja aiheuttaa voiman ${wrong === 'tuki' ? 'ylöspäin' : 'sivulle'}?`) : `Kerro vielä, mikä kappale aiheuttaa voiman: ${FORCES[wrong].name}.` }
    return { ok: true, say: 'Autoon vaikuttaa kolme voimaa. Vain lepokitka osoittaa kohti keskipistettä.' }
  },
  solve: () => ({ way: { paino: 'alas', tuki: 'ylos', lepo: 'sisaan' }, by: { paino: 'maa', tuki: 'tie', lepo: 'tie' }, now: '' }),
  after:
    '[[paino|Paino]] ja [[tukivoima]] kumoavat toisensa pystysuunnassa. Vaakasuunnassa vaikuttaa vain renkaiden ja tien välinen [[lepokitka]]. Se osoittaa kohti keskipistettä ja kääntää auton:\n\n$$\\Sigma F=F_\\mu=\\frac{mv^2}{r}$$\n\nMerkintä $\\frac{mv^2}{r}$ ei ole uusi voima. Se kertoo, kuinka suuri kokonaisvoima tarvitaan. Älä siis piirrä sitä voimakuvioon.',
})

// ------------------------------------------------------------------ 4 · twice the speed
type Twice = { v: number; guess: string; runs: number[]; square: boolean; f1: string; f2: string; ratio: string }

function TwiceScene({ s, set, solved }: SceneProps<Twice>) {
  const b = bend({ ...CAR, v: s.v })
  const track = trackFor(CAR.r)
  const run = useRun({
    end: reach(b, track) / b.v,
    at: s.runs.includes(s.v) ? Infinity : 0,
    rate: 2,
    onEnd: () => !s.runs.includes(s.v) && set({ runs: [...s.runs, s.v] }),
  })
  const go = useRef(false)
  // a button chooses the speed; the run starts once the speed is there
  useEffect(() => {
    if (!go.current) return
    go.current = false
    run.restart()
  })
  const drive = (v: number) => {
    go.current = true
    set({ v })
  }
  const runs: Drive[] = s.runs.map((v) => ({ ...CAR, v, ok: true }))
  return (
    <div className="sim-two">
      <div>
        <RoadView r={CAR.r} full label={`Auto ajaa kaarteen vauhdilla ${s.v} km/h.`}>
          {(map) => {
            const p = along(track, b.v * run.t)
            const { x, y } = map.at(p)
            const inBend = p.turned >= 0 && p.turned <= 90
            const a = ((p.way - 90) * Math.PI) / 180
            const len = need(b) / 58
            return (
              <>
                <Trail map={map} v={b.v} t={run.t} />
                <Car map={map} p={p} />
                {inBend && <Arrow x={x} y={y} dx={Math.cos(a) * len} dy={-Math.sin(a) * len} kind="mu" label="F_μ" thin={len < 40} />}
              </>
            )
          }}
        </RoadView>
        <div className="sim-row">
          {[30, 60].map((v) => (
            <button key={v} type="button" className={`btn${s.v === v && s.runs.length ? ' on' : ''}`} disabled={!s.guess} onClick={() => drive(v)}>
              <span aria-hidden>{s.runs.includes(v) ? '✓' : '▶'}</span> Aja {v} km/h
            </button>
          ))}
          {!s.guess && <span className="muted small">Ennusta ensin.</span>}
        </div>
        <RunBar run={run} disabled={!s.guess} />
      </div>
      <div>
        <div className="sim-row spread">
          <p className="sim-caption">Tarvittava voima</p>
          <span className="sim-toggle" role="group" aria-label="Vaaka-akseli">
            {([false, true] as const).map((sq) => (
              <button key={String(sq)} type="button" aria-pressed={s.square === sq} onClick={() => set({ square: sq })}>
                {sq ? 'v²' : 'v'}
              </button>
            ))}
          </span>
        </div>
        <BendPlot b={b} runs={runs} limit={false} line={solved} square={s.square} top={8} vmax={72} />
        <Readings items={[{ label: 'Auton vauhti', value: `${fi(s.v)} km/h = ${fi(b.v, 2)} m/s` }]} />
        <Fixed items={[`r = ${fi(CAR.r)} m`, `m = ${fi(CAR.m)} kg`]} />
      </div>
    </div>
  )
}

const F30 = need(bend({ ...CAR, v: 30 })) / 1000
const F60 = need(bend({ ...CAR, v: 60 })) / 1000
const TIMES: Record<string, string> = { 1: 'pysyy samana', 2: 'kaksinkertaistuu', 4: 'nelinkertaistuu', 8: 'kahdeksankertaistuu' }

const twice = step<Twice>({
  text: 'Sama auto ajaa saman kaarteen kaksi kertaa. Ensin vauhti on 30 km/h, sitten 60 km/h. Kaarteen [[säde]], tie ja auton massa pysyvät samoina.',
  start: { v: 30, guess: '', runs: [], square: false, f1: '', f2: '', ratio: '' },
  tasks: [
    { text: 'Ennusta: mitä tarvittavalle voimalle tapahtuu, kun vauhti kaksinkertaistuu?', key: 'guess', options: Object.entries(TIMES), lock: (s) => s.runs.length > 0 },
    { text: 'Aja kaarre vauhdilla 30 km/h ja vauhdilla 60 km/h.', done: (s) => s.runs.length >= 2 },
    { text: 'Lue kuvaajasta voima, kun vauhti on 30 km/h.', key: 'f1', unit: 'kN', when: (s) => s.runs.length >= 2 },
    { text: 'Lue kuvaajasta voima, kun vauhti on 60 km/h.', key: 'f2', unit: 'kN', when: (s) => s.runs.length >= 2 },
    { text: 'Kuinka moninkertainen jälkimmäinen voima on?', key: 'ratio', unit: '-kertainen', when: (s) => s.runs.length >= 2 },
  ],
  Scene: TwiceScene,
  hint: 'Etsi vaaka-akselilta vauhti. Mene suoraan ylös pisteeseen ja siitä vasemmalle pystyakselille.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (s.runs.length < 2) return { ok: false, say: `Aja kaarre vielä vauhdilla ${s.runs.includes(30) ? 60 : 30} km/h.` }
    for (const [key, right, v] of [['f1', F30, 30], ['f2', F60, 60]] as const) {
      const x = num(s[key], 'kN')
      if (Number.isNaN(x)) return { ok: false, at: key, say: `Lue kuvaajasta voima, kun vauhti on ${v} km/h. Kirjoita pelkkä luku.` }
      if (near(x, right, 0.35)) continue
      if (near(x / 1000, right, 0.35)) return { ok: false, at: key, say: 'Akselin yksikkö on kN. Muista: 1 kN = 1000 N.' }
      return { ok: false, at: key, say: `Etsi piste, jossa $v=${v}$ km/h. Millä korkeudella se on pystyakselilla?` }
    }
    const k = num(s.ratio)
    if (Number.isNaN(k)) return { ok: false, at: 'ratio', say: 'Jaa suurempi voima pienemmällä. Kirjoita tulos.' }
    if (!near(k, 4, 0.45)) return { ok: false, at: 'ratio', say: near(k, 2, 0.3) ? `Vauhti kaksinkertaistui. Vertaa nyt voimia: ${tex(num(s.f2, 'kN'), 1).replace('{,}', ',')} kN jaettuna luvulla ${tex(num(s.f1, 'kN'), 1).replace('{,}', ',')} kN.` : 'Laske suhde lukemistasi: suurempi voima jaettuna pienemmällä.' }
    return { ok: true, say: s.guess === '4' ? 'Ennusteesi piti paikkansa: voima nelinkertaistuu.' : `Ennustit, että voima ${TIMES[s.guess]}. Koe näyttää, että se nelinkertaistuu.` }
  },
  solve: (s) => ({ ...s, v: 60, guess: s.guess || '4', runs: [30, 60], f1: '1,7', f2: '6,7', ratio: '4' }),
  after:
    'Tarvittava voima on $F=\\frac{mv^2}{r}$. Vauhti on korotettu toiseen potenssiin. Kun $v$ kaksinkertaistuu, $v^2$ nelinkertaistuu, ja voima kasvaa samassa suhteessa.\n\nVaihda vaaka-akseliksi $v^2$. Pisteet ovat nyt suoralla, joka kulkee origon kautta: $F$ ja $v^2$ ovat suoraan verrannollisia.',
})

// ------------------------------------------------------------------ 5, 6 and the end · the limit
type Lab = { v: number; r: number; mu: number; m: number; runs: Drive[]; inMs: boolean }

/** Speed, radius, road and mass: what is given in `free` can be changed. Letting go of a slider starts a new run. */
function BendLab({ s, set, free, hidden, children }: { s: Lab; set: (patch: Partial<Lab>, live?: boolean) => void; free: (keyof Lab)[]; hidden?: boolean; children?: React.ReactNode }) {
  const b = bend(s)
  const track = trackFor(s.r, drawn(s.r))
  const ok = holds(b)
  const run = useRun({
    end: b.v > 0 ? reach(b, track) / b.v : 1,
    at: 0,
    rate: 2,
    onEnd: () => {
      if (!(b.v > 0)) return
      const now: Drive = { v: s.v, r: s.r, mu: s.mu, m: s.m, ok }
      const same = (x: Drive) => x.v === now.v && x.r === now.r && x.mu === now.mu && x.m === now.m
      set({ runs: [...s.runs.filter((x) => !same(x)), now].slice(-14) })
    },
  })
  const go = useRef(false)
  useEffect(() => {
    if (!go.current) return
    go.current = false
    run.restart()
  })
  /** while dragging: back to the start, the picture follows; once let go, a new run from the same place */
  const live = (patch: Partial<Lab>) => {
    if (run.t > 0 || run.playing) run.seek(0)
    set(patch, true)
  }
  const done = (patch: Partial<Lab>) => {
    go.current = true
    set(patch)
  }
  const slipped = !ok && run.t >= run.end - 1e-6
  const unit = s.inMs ? 'm/s' : 'km/h'
  return (
    <div className="sim-lab">
      <div className="sim-lab-map">
        <RoadView r={s.r} note={slipped && !hidden ? 'Pito ei riitä: auto ei pysy tässä kaarteessa.' : undefined} label={`Auto kaarteessa, jonka säde on ${fi(s.r)} metriä. Vauhti ${fi(s.v)} km/h. ${hidden ? '' : ok ? 'Pito riittää.' : 'Pito ei riitä.'}`}>
          {(map) => {
            const p = along(track, b.v * run.t)
            const { x, y } = map.at(p)
            const inBend = p.turned >= -0.5 && p.turned <= 90
            const a = ((p.way - 90) * Math.PI) / 180
            const k = 92 / Math.max(need(b), grip(b), 1)
            const has = Math.min(need(b), grip(b)) * k
            const want = need(b) * k
            return (
              <>
                <Trail map={map} v={b.v} t={run.t} />
                <Car map={map} p={p} />
                {inBend && !hidden && b.v > 0 && (
                  <>
                    {!ok && <Arrow x={x} y={y - 9} dx={Math.cos(a) * want} dy={-Math.sin(a) * want} kind="mu" need />}
                    <Arrow x={x} y={y} dx={Math.cos(a) * has} dy={-Math.sin(a) * has} kind="mu" label={ok ? 'F_μ' : 'F_μ0'} thin={has < 40} at={ok ? 'tip' : 'side'} />
                  </>
                )}
              </>
            )
          }}
        </RoadView>
        <RunBar run={run} disabled={!(b.v > 0)} />
      </div>
      <div className="sim-lab-set">
        <div className="sim-sliders">
          {free.includes('v') && (
            <div className="sim-withunit">
              <Slider
                label="Vauhti"
                sym="v"
                unit={unit}
                value={s.inMs ? Number(b.v.toFixed(1)) : s.v}
                min={0}
                max={s.inMs ? 38.9 : 140}
                step={s.inMs ? 0.1 : 1}
                digits={s.inMs ? 1 : 0}
                onLive={(x) => live({ v: s.inMs ? kmh(x) : x })}
                onDone={(x) => done({ v: s.inMs ? kmh(x) : x })}
              />
              <button type="button" className="sim-rate" aria-label={`Yksikkö ${unit}. Vaihda.`} onClick={() => set({ inMs: !s.inMs, v: Math.round(s.v) })}>
                {unit}
              </button>
            </div>
          )}
          {free.includes('r') && <Slider label="Kaarteen säde" sym="r" unit="m" value={s.r} min={10} max={150} onLive={(r) => live({ r })} onDone={(r) => done({ r })} />}
          {free.includes('mu') && <Slider label="Lepokitkakerroin" sym="μ₀" value={s.mu} min={0} max={1} step={0.05} digits={2} onLive={(mu) => live({ mu })} onDone={(mu) => done({ mu })} />}
          {free.includes('m') && <Slider label="Massa" sym="m" unit="kg" value={s.m} min={600} max={2400} step={100} onLive={(m) => live({ m })} onDone={(m) => done({ m })} />}
        </div>
        <Fixed
          items={[
            ...(free.includes('v') ? [] : [`v = ${fi(s.v)} km/h`]),
            ...(free.includes('r') ? [] : [`r = ${fi(s.r)} m`]),
            ...(free.includes('mu') ? [] : [`μ₀ = ${fi(s.mu, 2)}`]),
            ...(free.includes('m') ? [] : [`m = ${fi(s.m)} kg`]),
            'g = 9,81 m/s²',
          ]}
        />
      </div>
      <div className="sim-lab-side">
        <ForceBars b={b} hidden={hidden} />
        {!hidden && <BendPlot b={b} runs={s.runs} mark={s.v} height={226} line={s.runs.length > 1} />}
        {children}
      </div>
    </div>
  )
}

const labLimits = { v: [0, 140], r: [10, 150], mu: [0, 1], m: [600, 2400] } as const satisfies Record<string, readonly [number, number]>
const LIMITS = labLimits as unknown as Record<'v' | 'r' | 'mu' | 'm', [number, number]>
const lab = { v: 40, r: 50, mu: 0.6, m: 1200, runs: [] as Drive[], inMs: false }

/** The experiments made with the numbers of this step. */
const mine = (s: Lab) => s.runs.filter((x) => x.r === s.r && x.mu === s.mu && x.m === s.m)
/** The largest whole speed that holds, km/h */
const last = (s: Pick<Lab, 'mu' | 'r'>) => Math.floor(kmh(fastest(s)) + 1e-9)

function LimitScene({ s, set, solved }: SceneProps<Lab>) {
  const tried = [...mine(s)].sort((a, b) => a.v - b.v)
  return (
    <BendLab s={s} set={set} free={['v']}>
      {tried.length > 0 && !solved && (
        <p className="sim-tries small" aria-label="Kokeet">
          {tried.map((x) => (
            <span key={x.v} className={x.ok ? 'ok' : 'bad'}>
              {x.ok ? '✓' : '✕'} {fi(x.v, x.v % 1 ? 1 : 0)}
            </span>
          ))}
        </p>
      )}
    </BendLab>
  )
}

const limit = step<Lab>({
  text: 'Renkaan ja tien välinen lepokitka ei voi kasvaa rajatta. Sen suurin arvo on [[täysi lepokitka]] $F_{\\mu0}=\\mu_0 N$, jossa $\\mu_0$ on [[lepokitkakerroin]]. Vaakasuoralla tiellä $N=mg$. Jos auto tarvitsee suuremman voiman, se ei pysy tässä kaarteessa.',
  start: lab,
  tasks: [
    { text: 'Muuta vauhtia ja aja kaarre uudelleen. Vertaa tarvittavaa voimaa täyteen lepokitkaan.', done: (s) => mine(s).length >= 2 },
    { text: 'Etsi raja: kaksi peräkkäistä kokonaislukua (km/h), joista pienemmällä auto pysyy kaarteessa ja suuremmalla ei. Aja molemmat.', done: (s) => mine(s).some((x) => x.ok && mine(s).some((y) => !y.ok && near(y.v, x.v + 1, 0.01))) },
  ],
  Scene: LimitScene,
  hint: 'Puolita väli: kokeile vauhtia, joka on suurimman onnistuneen ja pienimmän epäonnistuneen puolivälissä. Napit − ja + muuttavat vauhtia yhden kilometrin tunnissa.',
  check: (s) => {
    const all = mine(s)
    const good = Math.max(-1, ...all.filter((x) => x.ok).map((x) => x.v))
    const bad = Math.min(999, ...all.filter((x) => !x.ok).map((x) => x.v))
    if (!all.length) return { ok: false, say: 'Muuta vauhtia ja aja kaarre.' }
    if (bad === 999) return { ok: false, say: 'Auto on pysynyt kaarteessa joka kerta. Lisää vauhtia.' }
    if (good < 0) return { ok: false, say: 'Pito ei ole riittänyt kertaakaan. Vähennä vauhtia.' }
    if (bad - good > 1.01) return { ok: false, say: `Raja on välillä ${fi(good)}–${fi(bad)} km/h. Kokeile vauhtia tältä väliltä.` }
    if (good % 1 || bad % 1) return { ok: false, say: 'Aja vielä kokonaisilla kilometreillä tunnissa.' }
    return { ok: true, say: `Vauhdilla ${fi(good)} km/h pito riittää, mutta vauhdilla ${fi(bad)} km/h ei enää.` }
  },
  solve: (s) => {
    const v = last(s)
    const run = (x: number): Drive => ({ v: x, r: s.r, mu: s.mu, m: s.m, ok: x <= v })
    return { ...s, v: v + 1, runs: [run(v - 11), run(v), run(v + 1), run(v + 9)] }
  },
  vary: (n) => [{ r: 80, mu: 0.5 }, { r: 30, mu: 0.8 }, { r: 120, mu: 0.3 }][(n - 1) % 3],
  after: (s) => {
    const v = fastest(s)
    return `Rajalla tarvittava voima on yhtä suuri kuin täysi lepokitka:\n\n$$\\mu_0 mg=\\frac{mv^2}{r}\\quad\\Rightarrow\\quad v=\\sqrt{\\mu_0 gr}$$\n\n$$v=\\sqrt{${tex(s.mu, 2)}\\cdot9{,}81\\cdot${tex(s.r)}}\\ \\mathrm{\\tfrac{m}{s}}\\approx${tex(v, 1)}\\ \\mathrm{\\tfrac{m}{s}}\\approx${tex(kmh(v), 1)}\\ \\mathrm{\\tfrac{km}{h}}$$\n\nJos vauhti on suurempi, tie ei voi antaa tarvittavaa voimaa. Siksi se on kuvassa katkoviivalla.`
  },
  limits: LIMITS,
})

type Wider = Lab & { from: number; to: number; guess: string; mass: string }

function WiderScene({ s, set, solved }: SceneProps<Wider>) {
  const there = near(s.r, s.to, 0.5)
  const ready = there && s.guess.trim() !== ''
  const free: (keyof Lab)[] = solved ? ['v', 'r', 'm'] : ready ? (s.mass ? ['v', 'm'] : ['v']) : ['r']
  return (
    <BendLab s={s} set={set} free={free} hidden={!solved && !ready}>
      {!solved && !ready && <p className="muted small">{there ? 'Kirjoita ennuste. Voimat ja kuvaaja tulevat sitten näkyviin.' : `Vedä säde arvoon ${fi(s.to)} m. Lukemat ovat vielä piilossa.`}</p>}
    </BendLab>
  )
}

const tested = (s: Wider) => near(s.r, s.to, 0.5) && mine(s).some((x) => x.ok) && mine(s).some((x) => !x.ok)

const wider = step<Wider>({
  text: 'Nyt kaarre on loivempi: säde kasvaa kaksinkertaiseksi. Tie ja auto ovat samat kuin ennen. Äsken raja oli noin 61,8 km/h.',
  start: { ...lab, from: 50, to: 100, guess: '', mass: '' },
  tasks: [
    { text: 'Vedä kaarteen säde kaksinkertaiseksi.', done: (s) => near(s.r, s.to, 0.5) },
    { text: 'Ennusta uusi suurin vauhti.', key: 'guess', unit: 'km/h' },
    { text: 'Testaa ennustetta: aja sen alapuolella ja yläpuolella.', done: tested },
    { text: 'Auton massa kaksinkertaistuu. Mitä suurimmalle vauhdille tapahtuu? Voit kokeilla vastattuasi.', key: 'mass', options: [['up', 'kasvaa'], ['same', 'pysyy samana'], ['down', 'pienenee']] },
  ],
  Scene: WiderScene,
  hint: 'Käytä kaavaa $v=\\sqrt{\\mu_0 gr}$. Säde on neliöjuuren sisällä. Muuta tulos lopuksi yksikköön km/h.',
  check: (s) => {
    const right = kmh(fastest({ mu: s.mu, r: s.to }))
    const old = kmh(fastest({ mu: s.mu, r: s.from }))
    const x = num(s.guess, 'km/h')
    if (!near(s.r, s.to, 0.5)) return { ok: false, say: `Vedä säde ensin arvoon ${fi(s.to)} m.` }
    if (Number.isNaN(x)) return { ok: false, at: 'guess', say: 'Kirjoita ennuste lukuna, esimerkiksi 75.' }
    if (!near(x, right, 0.8)) {
      const say = about(x, right / 3.6, 0.03)
        ? 'Luku on oikein yksikössä m/s. Kerro se vielä luvulla 3,6.'
        : near(x, 2 * old, 2)
          ? 'Kaksinkertaistit vauhdin. Säde on kuitenkin neliöjuuren sisällä: $v=\\sqrt{\\mu_0 gr}$.'
          : near(x, old, 1.5)
            ? 'Tämä on vanha raja. Loivemmassa kaarteessa tarvitaan samalla vauhdilla pienempi voima, joten raja muuttuu.'
            : x < old
              ? 'Nyt raja olisi pienempi kuin ennen. Kumpi kaarre on helpompi ajaa: jyrkkä vai loiva?'
              : 'Suunta on oikea, mutta luku ei vielä täsmää. Sijoita kaavaan $v=\\sqrt{\\mu_0 gr}$.'
      return { ok: false, at: 'guess', say }
    }
    if (!tested(s)) {
      const v = Math.floor(right)
      return { ok: false, say: `Ennuste täsmää laskuun. Testaa se vielä: aja kaarre vauhdilla ${fi(v)} km/h ja vauhdilla ${fi(v + 1)} km/h.` }
    }
    if (!s.mass) return { ok: false, at: 'mass', say: 'Ennuste piti paikkansa. Vastaa vielä kysymykseen massasta.' }
    if (s.mass !== 'same')
      return { ok: false, at: 'mass', say: 'Raskas auto tarvitsee suuremman voiman. Mutta myös täysi lepokitka kasvaa. Muuta massaa ja vertaa palkkeja: massa $m$ on yhtälön $\\mu_0 mg=\\frac{mv^2}{r}$ molemmilla puolilla.' }
    return { ok: true, say: `Uusi raja on noin ${fi(right, 1)} km/h. Massa ei muuta sitä.` }
  },
  solve: (s) => {
    const b = { mu: s.mu, r: s.to }
    const v = last(b)
    const run = (x: number): Drive => ({ v: x, r: s.to, mu: s.mu, m: s.m, ok: x <= v })
    return { ...s, r: s.to, v, guess: fi(kmh(fastest(b)), 1), mass: 'same', runs: [run(v), run(v + 1)] }
  },
  vary: (n) => [{ from: 40, to: 80, r: 40, mu: 0.5 }, { from: 30, to: 60, r: 30, mu: 0.8 }, { from: 60, to: 120, r: 60, mu: 0.3 }][(n - 1) % 3],
  after: (s) => {
    const b = { mu: s.mu, r: s.to }
    return `$$v=\\sqrt{\\mu_0 gr}=\\sqrt{${tex(s.mu, 2)}\\cdot9{,}81\\cdot${tex(s.to)}}\\ \\mathrm{\\tfrac{m}{s}}$$\n\n$$v\\approx${tex(fastest(b), 1)}\\ \\mathrm{\\tfrac{m}{s}}\\approx${tex(kmh(fastest(b)), 1)}\\ \\mathrm{\\tfrac{km}{h}}$$\n\nKun säde kaksinkertaistuu, suurin vauhti kasvaa $\\sqrt2\\approx1{,}4$-kertaiseksi.\n\nMassa supistuu pois:\n\n$$\\mu_0\\cancel{m}g=\\frac{\\cancel{m}v^2}{r}$$\n\nKun massa kasvaa, tarvittava voima ja täysi lepokitka kasvavat samassa suhteessa.`
  },
  limits: LIMITS,
})

const FreeScene = ({ s, set }: SceneProps<Lab>) => <BendLab s={s} set={set} free={['v', 'r', 'mu', 'm']} />

const lesson: Lesson = {
  terms: TERMS['fy5-kaarteessa'],
  steps: { suunta: way, kiihtyvyys: acceleration, kitka: force, vauhti: twice, raja: limit, sade: wider },
  free: {
    text: 'Nyt voit muuttaa kaikkea: vauhtia, sädettä, tien pintaa ja massaa. Kuiva asfaltti on noin 0,8, märkä noin 0,5 ja jää noin 0,1. Kuinka paljon hitaammin jäisellä tiellä pitää ajaa?',
    start: lab,
    Scene: FreeScene,
  },
  remember: [
    'Tasaisessa ympyräliikkeessä vauhti pysyy samana, mutta nopeuden suunta muuttuu. Kiihtyvyys osoittaa kohti keskipistettä.',
    'Vaakasuorassa kaarteessa renkaiden ja tien lepokitka kääntää auton. Keskipakovoimaa ei piirretä.',
    'Kun vauhti kaksinkertaistuu, tarvitaan nelinkertainen voima.',
    'Suurin vauhti on $v=\\sqrt{\\mu_0 gr}$. Se ei riipu massasta.',
  ],
  limits: 'Tie on vaakasuora, ja auto on yksi piste. Ilmanvastusta, moottoria ja jarruja ei ole. Älä käytä tuloksia oikeassa liikenteessä.',
}
export default lesson
