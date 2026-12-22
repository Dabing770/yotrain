import { useMemo } from 'react'
import { about, clamp, fi, near, num, tex } from '../../format'
import { falling, fallPulse, flux, fluxAt, induced, pulse, rails, restsAfter, slopeAt, swinging, type Piece, type Plate } from '../../physics/induction'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, moves, Readings, RunBar, Slider, Toggle } from '../../player/Controls'
import { curve, Plot, Stage } from '../../player/Svg'
import { useMotion } from '../../player/useMotion'
import { useRun } from '../../player/useRun'
import { FallView, LoopView, PushView, RailView, RingView, SwingView } from '../../scenes/induction'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

// ------------------------------------------------------------------ 1 · by hand
type Hand = { x: number; north: boolean; most: number; seen: string[]; guess: string; faster: string; out: string }
const [TURNS, SCALE] = [600, 0.3]
function HandScene({ s, set }: SceneProps<Hand>) {
  // still inside the coil: the meter shows nothing
  const v = useMotion(s.x, { onRest: (x) => x <= 3 && s.guess && !s.seen.includes('still') && set({ seen: [...s.seen, 'still'] }) })
  // the hand moves the magnet nearer: the flux grows
  const u = pulse(TURNS, s.x, v) * (s.north ? 1 : -1)
  const put = (x: number, live?: boolean) => {
    const at = clamp(Math.round(x * 10) / 10, 0, 14)
    const [a, b] = [Math.min(at, s.x), Math.max(at, s.x)]
    const kind = b - a > 0 && a < 6 ? (at < s.x ? 'in' : 'out') : ''
    const size = Math.min(SCALE, Math.abs(u))
    const fresh = s.guess && kind && !s.seen.includes(kind)
    set({ x: at, ...(size > s.most ? { most: size } : {}), ...(fresh ? { seen: [...s.seen, kind] } : {}) }, live && !fresh)
  }
  return (
    <>
      <PushView x={s.x} north={s.north} u={u / SCALE} onMove={put} label={`Magneetti on ${fi(s.x, 1)} senttimetrin päässä kelan keskeltä. Jännitemittari näyttää ${fi(u * 1000)} millivolttia.`} />
      <Slider label="Magneetin etäisyys kelan keskeltä" unit="cm" value={s.x} min={0} max={14} step={0.1} nudge={1} digits={1} onLive={(x) => put(x, true)} onDone={(x) => put(x)} />
      <div className="sim-row spread">
        <Toggle
          label="Edessä oleva napa"
          value={s.north ? 'N' : 'S'}
          options={[
            ['N', 'N edessä'],
            ['S', 'S edessä'],
          ]}
          disabled={!s.guess}
          onPick={(k) => set({ north: k === 'N', x: 14 })}
        />
      </div>
      <Readings items={[{ label: 'Jännite nyt', value: s.guess ? `${fi(u * 1000)} mV` : '?', tone: 'v' }, { label: 'Suurin tähän asti', value: s.guess ? `${fi(s.most * 1000)} mV` : '?' }]} />
      <Fixed items={[`kelassa ${fi(TURNS)} kierrosta`, 'vedä magneettia sormella tai liu’uta säädintä']} />
    </>
  )
}
const hand = step<Hand>({
  text: 'Kelassa ei ole paristoa. Silti siihen voi syntyä jännite. Tämä on sähkömagneettinen [[induktio]]. Tartu magneettiin ja liikuta sitä kelan sisään ja ulos. Kokeile hitaasti ja nopeasti.',
  start: { x: 13, north: true, most: 0, seen: [], guess: '', faster: '', out: '' },
  tasks: [
    {
      text: 'Ennusta: magneetti on paikallaan kelan sisällä. Mitä mittari näyttää?',
      key: 'guess',
      options: [
        ['big', 'suuren jännitteen, koska kenttä on siellä voimakas'],
        ['zero', 'nollan, koska mikään ei muutu'],
      ],
      lock: (s) => s.seen.includes('still'),
    },
    { text: 'Työnnä magneetti kelan sisään. Pidä sitä siellä hetki. Vedä se sitten ulos.', done: (s) => ['in', 'still', 'out'].every((k) => s.seen.includes(k)) },
    {
      text: 'Miten saat suuremman jännitteen?',
      key: 'faster',
      options: [
        ['fast', 'liikuttamalla magneettia nopeammin'],
        ['long', 'pitämällä magneettia sisällä pitempään'],
        ['slow', 'liikuttamalla magneettia hitaammin'],
      ],
    },
    {
      text: 'Miten jännitteen suunta muuttuu, kun vedät magneetin ulos?',
      key: 'out',
      options: [
        ['turn', 'Se kääntyy vastakkaiseksi.'],
        ['same', 'Se ei muutu.'],
      ],
    },
  ],
  Scene: HandScene,
  hint: 'Seuraa neulaa, kun magneetti liikkuu sisään, kun se on paikallaan ja kun se liikkuu ulos. Muuta sitten vain nopeutta.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.seen.includes('in')) return { ok: false, say: 'Vedä magneetti kelan sisään.' }
    if (!s.seen.includes('still')) return { ok: false, say: 'Vie magneetti kelan sisään ja pidä se siellä paikallaan. Mitä neula tekee?' }
    if (!s.seen.includes('out')) return { ok: false, say: 'Vedä magneetti vielä ulos kelasta.' }
    return (
      first(
        wrongChoice(s.faster, 'fast', { at: 'faster', empty: 'Kokeile samaa liikettä kahdella eri nopeudella.', wrong: { long: 'Kun magneetti oli paikallaan, mitä mittari näytti?', slow: 'Kokeile: liikuta magneettia hyvin hitaasti ja sitten nopeasti.' } }),
        wrongChoice(s.out, 'turn', { at: 'out', empty: 'Vertaa neulaa, kun magneetti menee sisään ja kun se tulee ulos.', wrong: { same: 'Katso, mille puolelle nollaa neula kääntyy. Kokeile vielä.' } }),
      ) ?? { ok: true, say: `Jännite syntyy vain, kun magneetti liikkuu. Paikallaan se on nolla.${s.guess === 'zero' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, x: 3, guess: s.guess || 'zero', seen: ['in', 'still', 'out'], faster: 'fast', out: 'turn', most: Math.max(s.most, 0.18) }),
  vary: (n) => [{ north: false }, { x: 11 }, { north: false, x: 10 }][(n - 1) % 3],
  after:
    'Voimakas kenttä ei riitä. Kentän pitää **muuttua** kelan sisällä.\n\n- Nopea liike: suuri jännite.\n- Paikallaan: ei jännitettä.\n- Sisään ja ulos: vastakkaiset suunnat.\n- Toinen napa edellä: vastakkainen suunta.\n\nMagneetin ei tarvitse liikkua. Sama tapahtuu, jos kela liikkuu tai jos viereisen kelan virta muuttuu. Näin toimii **langaton laturi**: laturin kelassa on vaihtovirta, ja puhelimen kelaan syntyy jännite.',
  limits: { x: [0, 14], most: [0, 0.3] },
})

// ------------------------------------------------------------------ 2 · how much goes through
type Loop = { B: number; A: number; plane: number; a: number; guess: string; most: boolean; none: boolean; F: string; there: boolean }
const mWb = (s: Pick<Loop, 'B' | 'A'>, a: number) => flux(s.B, s.A / 1e4, a) * 1000
function LoopScene({ s, set, solved }: SceneProps<Loop>) {
  const goal = 90 - s.plane
  const right = mWb(s, goal)
  const known = solved || about(num(s.F, 'mWb'), right, 0.02)
  const secret = !known && near(s.a, goal, 1.5)
  return (
    <>
      <LoopView a={s.a} label={`Silmukka ylhäältä katsottuna. Kentän ja normaalin välinen kulma on ${fi(s.a)} astetta.`} />
      <Slider label="Silmukan kulma" sym="α" unit="°" value={s.a} min={0} max={90} step={1} nudge={5} disabled={!s.guess || solved} onLive={(a) => set({ a }, true)} onDone={(a) => set({ a, most: s.most || a <= 1, none: s.none || a >= 89, there: s.there || (known && near(a, goal, 0.6)) })} />
      <Readings items={[{ label: 'Magneettivuo', value: secret ? 'laske ensin' : s.guess ? `${fi(mWb(s, s.a), 2)} mWb` : '?', tone: 'v' }]} />
      <Fixed items={[`B = ${fi(s.B, 2)} T`, `silmukan pinta-ala ${fi(s.A)} cm²`, `laske vuo, kun kentän ja silmukan tason välinen kulma on ${fi(s.plane)}°`]} />
    </>
  )
}
const loop = step<Loop>({
  text: '[[magneettivuo|Magneettivuo]] $\\Phi=BA\\cos\\alpha$ kertoo, kuinka paljon kenttää kulkee silmukan läpi. [[normaali|Normaali]] on kohtisuorassa silmukkaa vastaan, ja $\\alpha$ on kentän ja **normaalin** välinen kulma. Katsot silmukkaa ylhäältä, joten se näyttää viivalta.',
  start: { B: 0.5, A: 30, plane: 55, a: 20, guess: '', most: false, none: false, F: '', there: false },
  tasks: [
    {
      text: 'Ennusta: milloin vuo on nolla?',
      key: 'guess',
      options: [
        ['along', 'kun silmukka on kentän suuntainen'],
        ['across', 'kun silmukka on kohtisuorassa kenttää vastaan'],
        ['never', 'ei koskaan'],
      ],
      lock: (s) => s.most && s.none,
    },
    { text: 'Käännä silmukkaa. Etsi suurin ja pienin vuo.', done: (s) => s.most && s.none },
    { text: 'Laske vuo asennossa, joka on kuvan alla. Mieti, mikä kulma α on.', key: 'F', unit: 'mWb' },
    { text: 'Käännä silmukka tähän asentoon ja tarkista.', done: (s) => s.there },
  ],
  Scene: LoopScene,
  hint: 'Tason ja normaalin välillä on 90°. Jos kentän ja tason välinen kulma on 55°, kentän ja normaalin välinen kulma on 90° − 55°. Muunna: 1 cm² = 10⁻⁴ m².',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.most || !s.none) return { ok: false, say: s.most ? 'Etsi vielä asento, jossa yksikään viiva ei kulje silmukan läpi.' : 'Etsi asento, jossa silmukan läpi kulkee mahdollisimman monta viivaa.' }
    const goal = 90 - s.plane
    const F = mWb(s, goal)
    return (
      first(
        wrongNumber(s.F, F, F * 0.02, {
          at: 'F',
          unit: 'mWb',
          empty: 'Laske Φ = BA cos α.',
          far: `Kulma α on ${fi(goal)}°. Laske ${fi(s.B, 2)} T · ${fi(s.A / 1e4, 4)} m² · cos ${fi(goal)}°. Muunna milliwebereiksi.`,
          usual: [
            [mWb(s, s.plane), 'Käytit tason kulmaa. Kaavassa α on kentän ja normaalin välinen kulma.', F * 0.02],
            [mWb(s, 0), 'Tämä on suurin mahdollinen vuo. Ota kulma mukaan.', F * 0.02],
            [F / 1000, 'Tämä on webereinä. Muunna milliwebereiksi.', F / 30000],
          ],
        }),
        !s.there && { ok: false, say: `Laskit oikein. Käännä nyt silmukka: α = ${fi(goal)}°.` },
      ) ?? { ok: true, say: `Vuo on ${fi(F, 2)} mWb. Se on suurin, kun silmukka on kohtisuorassa kenttää vastaan, ja nolla, kun se on kentän suuntainen.${s.guess === 'along' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'along', most: true, none: true, F: fi(mWb(s, 90 - s.plane), 3), a: 90 - s.plane, there: true }),
  vary: (n) => [{ B: 0.6, A: 45, plane: 35 }, { B: 0.35, A: 60, plane: 50 }, { B: 0.8, A: 20, plane: 65 }][(n - 1) % 3],
  after: (s) =>
    `$$\\alpha=90^\\circ-${tex(s.plane)}^\\circ=${tex(90 - s.plane)}^\\circ$$\n\n$$\\Phi=BA\\cos\\alpha=${tex(s.B, 2)}\\ \\mathrm T\\cdot${tex(s.A / 1e4, 4)}\\ \\mathrm{m^2}\\cdot\\cos${tex(90 - s.plane)}^\\circ\\approx${tex(mWb(s, 90 - s.plane), 2)}\\ \\mathrm{mWb}$$\n\nYksikkö on **weber**: $1\\ \\mathrm{Wb}=1\\ \\mathrm{T\\cdot m^2}$.\n\nLue tehtävästä aina tarkasti: onko kulma annettu normaaliin vai silmukan tasoon?`,
  limits: { B: [0.2, 1], A: [10, 80], plane: [25, 70], a: [0, 90] },
})

// ------------------------------------------------------------------ 3 · from the flux to the voltage
type Graph = { N: number; top: number; up: number; stay: number; down: number; zero: string; e1: string; e2: string; ran: boolean }
const pieces = (s: Pick<Graph, 'top' | 'up' | 'stay' | 'down'>): Piece[] => [
  [0, 0],
  [s.up, s.top],
  [s.up + s.stay, s.top],
  [s.up + s.stay + s.down, 0],
]
const [rise, fall] = [(s: Pick<Graph, 'N' | 'top' | 'up'>) => induced(s.N, s.top / 1000, s.up), (s: Pick<Graph, 'N' | 'top' | 'down'>) => induced(s.N, s.top / 1000, s.down)]
function GraphScene({ s, set, solved }: SceneProps<Graph>) {
  const list = pieces(s)
  const end = list[3][0]
  const known = solved || (about(num(s.e1, 'V'), rise(s), 0.02) && about(num(s.e2, 'V'), fall(s), 0.02))
  const run = useRun({ end, rate: end / 5, onEnd: () => set({ ran: true }) })
  const to = s.ran ? end : run.t
  const high = fall(s) * 1.25
  const X0 = { max: end * 1.04, sym: 't', unit: 's', digits: 1, ticks: [0, s.up, s.up + s.stay, end] }
  // the voltage jumps at every corner
  const path = (X: (v: number) => number, Y: (v: number) => number) => {
    let d = ''
    for (let i = 1; i < list.length; i++) {
      const [a, b] = [list[i - 1][0], Math.min(list[i][0], to)]
      if (b <= a) break
      const u = (-s.N * slopeAt(list, (a + list[i][0]) / 2)) / 1000
      d += `${d ? 'L' : 'M'}${X(a)} ${Y(u)}L${X(b)} ${Y(u)}`
    }
    return d
  }
  return (
    <>
      <Stage height={220} label={`Kuvaaja: magneettivuo ajan funktiona. Osa A: vuo kasvaa ${fi(s.up, 2)} sekunnissa ${fi(s.top, 1)} milliweberiin. Osa B: vuo ei muutu. Osa C: vuo pienenee nollaan ${fi(s.down, 2)} sekunnissa.`}>
        {(w, h) => (
          <Plot w={w} h={h} x={X0} y={{ max: Math.ceil(s.top * 1.25), sym: 'Φ', unit: 'mWb' }}>
            {(X, Y) => (
              <>
                {[s.up, s.up + s.stay].map((t) => (
                  <path key={t} className="line dashed" d={`M${X(t)} ${Y(0)}V${Y(s.top * 1.2)}`} />
                ))}
                <path className="line fit" d={`M${list.map(([t, f]) => `${X(t)} ${Y(f)}`).join('L')}`} />
                {['A', 'B', 'C'].map((k, i) => (
                  <text key={k} className="sim-small strong" x={X((list[i][0] + list[i + 1][0]) / 2)} y={Y(s.top * 1.09)} textAnchor="middle">
                    {k}
                  </text>
                ))}
                {run.t > 0 && <circle className="dot read" cx={X(run.t)} cy={Y(fluxAt(list, run.t))} r={6} />}
              </>
            )}
          </Plot>
        )}
      </Stage>
      <RunBar run={{ ...run, rate: (run.rate * 5) / end, setRate: (r) => run.setRate((r * end) / 5) }} digits={2} step={0.05} disabled={!known} />
      <Stage height={210} label={`Kuvaaja: kelan jännite ajan funktiona.${s.ran ? ` A: ${fi(-rise(s), 1)} volttia, B: nolla, C: ${fi(fall(s), 1)} volttia.` : ' Se piirtyy, kun ajat kokeen.'}`}>
        {(w, h) => (
          <Plot w={w} h={h} x={X0} y={{ min: -high, max: high, sym: 'e', unit: 'V', ticks: known ? [-Math.round(rise(s)), 0, Math.round(fall(s))] : [0] }}>
            {(X, Y) => to > 0 && <path className="line other" d={path(X, Y)} />}
          </Plot>
        )}
      </Stage>
      <Fixed items={[`kelassa ${fi(s.N)} kierrosta`, 'kuvaaja näyttää vuon yhden kierroksen läpi']} />
    </>
  )
}
const graph = step<Graph>({
  text: 'Kuvaajassa on magneettivuo kelan **yhden** kierroksen läpi. Faradayn [[induktiolaki]] sanoo: $e=-N\\frac{\\Delta\\Phi}{\\Delta t}$. Laske jännitteet ensin. Alempi kuvaaja piirtyy sitten, kun ajat kokeen.',
  start: { N: 250, top: 4, up: 0.5, stay: 1, down: 0.2, zero: '', e1: '', e2: '', ran: false },
  tasks: [
    {
      text: 'Millä osalla jännite on nolla?',
      key: 'zero',
      options: [
        ['A', 'A'],
        ['B', 'B'],
        ['C', 'C'],
      ],
    },
    { text: 'Laske jännitteen suuruus osalla A.', key: 'e1', unit: 'V' },
    { text: 'Laske jännitteen suuruus osalla C.', key: 'e2', unit: 'V' },
    { text: 'Aja koe loppuun ja vertaa kuvaajia.', done: (s) => s.ran },
  ],
  Scene: GraphScene,
  hint: 'Lue kuvaajasta vuon muutos ja aika. 1 mWb = 10⁻³ Wb. Kerro lopuksi kierrosten määrällä.',
  check: (s) => {
    const [a, c] = [rise(s), fall(s)]
    const usual = (e: number): [number, string, number?][] => [
      [e / s.N, 'Unohdit kierrosten määrän.', e / s.N / 20],
      [e * 1000, 'Muunna milliweberit webereiksi.', e * 40],
    ]
    return (
      first(
        wrongChoice(s.zero, 'B', { at: 'zero', empty: 'Milloin vuo ei muutu?', wrong: { A: 'Osalla A vuo kasvaa. Milloin se ei muutu?', C: 'Osalla C vuo pienenee. Milloin se ei muutu?' } }),
        wrongNumber(s.e1, a, a * 0.02, { at: 'e1', unit: 'V', empty: `Vuo kasvaa ${fi(s.top, 1)} mWb. Kuinka kauan se kestää?`, far: `Laske ${fi(s.N)} · ${fi(s.top / 1000, 4)} Wb : ${fi(s.up, 2)} s.`, usual: usual(a) }),
        wrongNumber(s.e2, c, c * 0.02, { at: 'e2', unit: 'V', empty: 'Kuinka kauan osa C kestää?', far: `Osa C kestää ${fi(s.down, 2)} s. Laske ${fi(s.N)} · ${fi(s.top / 1000, 4)} Wb : ${fi(s.down, 2)} s.`, usual: [...usual(c), [induced(s.N, s.top / 1000, s.up + s.stay + s.down), 'Käytit koko ajan. Kysytään vain osan C kestoa.', c * 0.02]] }),
        !s.ran && { ok: false, say: 'Laskit oikein. Aja nyt koe ja katso, miten jännite muuttuu.' },
      ) ?? { ok: true, say: `Osalla A jännite on ${fi(a, 1)} V ja osalla C ${fi(c, 1)} V, mutta suunnat ovat vastakkaiset. Jyrkkä kuvaaja antaa suuren jännitteen.` }
    )
  },
  solve: (s) => ({ ...s, zero: 'B', e1: fi(rise(s), 2), e2: fi(fall(s), 2), ran: true }),
  vary: (n) => [{ N: 400, top: 3, up: 0.6, stay: 0.8, down: 0.3 }, { N: 150, top: 8, up: 0.8, stay: 0.6, down: 0.25 }, { N: 500, top: 2, up: 0.4, stay: 0.8, down: 0.1 }][(n - 1) % 3],
  after: (s) =>
    `$$|e_A|=N\\frac{\\Delta\\Phi}{\\Delta t}=${tex(s.N)}\\cdot\\frac{${tex(s.top, 1)}\\cdot10^{-3}\\ \\mathrm{Wb}}{${tex(s.up, 2)}\\ \\mathrm s}=${tex(rise(s), 1)}\\ \\mathrm V$$\n\n$$|e_C|=${tex(s.N)}\\cdot\\frac{${tex(s.top, 1)}\\cdot10^{-3}\\ \\mathrm{Wb}}{${tex(s.down, 2)}\\ \\mathrm s}=${tex(fall(s), 1)}\\ \\mathrm V$$\n\nJännite on vuon kuvaajan **kulmakerroin** kertaa kierrosten määrä. Miinusmerkki kertoo suunnasta: kun vuo kasvaa, jännite on negatiivinen, ja kun vuo pienenee, se on positiivinen.`,
  limits: { N: [100, 600], top: [1, 10], up: [0.2, 1.5], stay: [0.3, 2], down: [0.05, 1] },
})

// ------------------------------------------------------------------ 4 · against the change
type Lenz = { ring: string; north: boolean; move: string; guess: string; seen: string[]; dir: string; away: string }
/** as seen from the magnet: 1 anticlockwise */
const turnOf = (north: boolean, move: string) => (north === (move === 'in') ? 1 : -1)
function LenzScene({ s, set, solved }: SceneProps<Lenz>) {
  const move = s.move === 'out' ? 'out' : 'in'
  const run = useRun({ end: 1, rate: 0.55, onEnd: () => set({ seen: [...new Set([...s.seen, move])] }) })
  const x = move === 'in' ? 1 - run.t : run.t
  const moving = run.t > 0 && run.t < 1
  // it swings out and hangs there while the magnet is near
  const swing = run.t === 0 ? 0 : (move === 'in' ? 1 : -1) * Math.sin(Math.min(1, run.t) * Math.PI) * 0.95
  const told = solved || (!!s.dir && s.seen.includes('in'))
  return (
    <>
      <RingView x={x} north={s.north} swing={swing} turn={told ? (moving || solved ? turnOf(s.north, move) : 0) : undefined} label={`Magneetti ${move === 'in' ? 'lähestyy rengasta' : 'poistuu renkaan luota'}, ${s.north ? 'N' : 'S'}-napa renkaan puolella. ${moving ? (move === 'in' ? 'Rengas liikkuu poispäin.' : 'Rengas seuraa magneettia.') : ''}`} />
      <RunBar run={{ ...run, rate: run.rate / 0.55, setRate: (r) => run.setRate(r * 0.55) }} digits={1} step={0.02} disabled={!s.guess} />
      <div className="sim-row spread">
        <Toggle
          label="Magneetin liike"
          value={move}
          options={[
            ['in', 'kohti rengasta'],
            ['out', 'pois renkaasta'],
          ]}
          disabled={!s.seen.includes('in') || solved}
          onPick={(v) => {
            run.seek(0)
            set({ move: v })
          }}
        />
      </div>
      <Fixed items={[`kevyt ${s.ring} riippuu langoista`, 'oikealla: sama rengas magneetin puolelta']} />
    </>
  )
}
const lenz = step<Lenz>({
  text: 'Rengas on metallia, joka ei ole ferromagneettista. Paikallaan oleva magneetti ei siis vedä sitä. Mutta liikkuva magneetti synnyttää renkaaseen virran, ja virta tekee oman kentän. [[Lenzin laki]]: induktiovirta **vastustaa muutosta**, joka sen synnyttää.',
  start: { ring: 'kuparirengas', north: true, move: 'in', guess: '', seen: [], dir: '', away: '' },
  tasks: [
    {
      text: 'Ennusta: magneetti lähestyy rengasta. Mitä rengas tekee?',
      key: 'guess',
      options: [
        ['push', 'Se liikkuu poispäin magneetista.'],
        ['pull', 'Se liikkuu kohti magneettia.'],
        ['none', 'Se pysyy paikallaan.'],
      ],
      lock: (s) => s.seen.length > 0,
    },
    { text: 'Aja koe loppuun.', done: (s) => s.seen.includes('in') },
    {
      text: 'Mihin suuntaan virta kulkee renkaassa, kun katsot magneetin puolelta?',
      key: 'dir',
      options: [
        ['anti', 'vastapäivään'],
        ['clock', 'myötäpäivään'],
      ],
    },
    { text: 'Valitse ”pois renkaasta” ja aja koe loppuun.', done: (s) => s.seen.includes('out') },
    {
      text: 'Mitä rengas tekee, kun magneetti poistuu? Miksi?',
      key: 'away',
      options: [
        ['follow', 'Se seuraa magneettia: virta vastustaa vuon pienenemistä.'],
        ['flee', 'Se menee poispäin: virta on aina samansuuntainen.'],
        ['still', 'Se ei liiku: vuo pienenee.'],
      ],
    },
  ],
  Scene: LenzScene,
  hint: 'Lähestyvä magneetti: renkaan lähin puoli tulee samaksi navaksi kuin magneetin etupää, jotta ne hylkivät. Oikea käsi: peukalo osoittaa renkaan N-puolen suuntaan, sormet näyttävät virran.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.seen.includes('in')) return { ok: false, say: 'Aja koe loppuun: magneetti kohti rengasta.' }
    const dir = turnOf(s.north, 'in') > 0 ? 'anti' : 'clock'
    return (
      first(
        wrongChoice(s.dir, dir, {
          at: 'dir',
          empty: 'Mikä napa renkaan pitää olla magneetin puolella, jotta se hylkii?',
          wrong: { [dir === 'anti' ? 'clock' : 'anti']: `Renkaan lähimmän puolen pitää olla ${s.north ? 'N' : 'S'}, jotta se hylkii. ${s.north ? 'Peukalo osoittaa silloin sinua kohti.' : 'Peukalo osoittaa silloin sinusta poispäin.'} Mihin suuntaan oikean käden sormet kiertävät?` },
        }),
        !s.seen.includes('out') && { ok: false, say: 'Valitse nyt ”pois renkaasta” ja aja koe loppuun.' },
        wrongChoice(s.away, 'follow', { at: 'away', empty: 'Vuo pienenee nyt. Virta yrittää estää sen.', wrong: { flee: 'Katso koe uudelleen. Virran suunta riippuu siitä, kasvaako vuo vai pieneneekö se.', still: 'Pienenevä vuo on myös muutos. Katso koe uudelleen.' } }),
      ) ?? { ok: true, say: `Kun magneetti lähestyy, rengas hylkii sitä. Kun magneetti poistuu, rengas vetää sitä. Virta vastustaa aina muutosta.${s.guess === 'push' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, move: 'in', guess: s.guess || 'push', seen: ['in', 'out'], dir: turnOf(s.north, 'in') > 0 ? 'anti' : 'clock', away: 'follow' }),
  vary: (n) => [{ ring: 'alumiinirengas', north: false }, { ring: 'hopearengas' }, { ring: 'hopearengas', north: false }][(n - 1) % 3],
  after: (s) =>
    `Päättele aina samassa järjestyksessä:\n\n1. Mihin suuntaan vuo kulkee renkaan läpi?\n2. Kasvaako vuo vai pieneneekö se?\n3. Virta tekee kentän, joka vastustaa tätä **muutosta**.\n4. Oikean käden sääntö antaa virran suunnan.\n\nTässä ${s.north ? 'N' : 'S'}-napa lähestyi. Renkaan lähin puoli oli silloin ${s.north ? 'N' : 'S'}, ja virta kulki ${s.north ? 'vastapäivään' : 'myötäpäivään'}.\n\nMiksi näin? Jos rengas vetäisi lähestyvää magneettia, magneetti kiihtyisi ja virta kasvaisi itsestään. Energiaa syntyisi tyhjästä. Lenzin laki seuraa energian säilymisestä.`,
})

// ------------------------------------------------------------------ 5 · who pays for the electricity
type Rail = { B: number; l: number; v: number; R: number; e: string; I: string; way: string; F: string; ran: boolean }
const of = (s: Pick<Rail, 'B' | 'l' | 'v' | 'R'>) => rails(s.B, s.l, s.v, s.R)
function RailScene({ s, set, solved }: SceneProps<Rail>) {
  const p = of(s)
  const known = solved || (about(num(s.e, 'V'), p.e, 0.03) && about(num(s.I, 'A'), p.I, 0.03) && !!s.way && about(num(s.F, 'mN'), p.F * 1000, 0.03))
  const run = useRun({ end: 1, rate: 0.3, onEnd: () => set({ ran: true }) })
  const on = run.t > 0 && run.t < 1
  const bar = (label: string, W: number, kind: string) => (
    <div className={`sim-share ${kind}`}>
      <span>{label}</span>
      <span className="track">
        <i style={{ width: on || s.ran ? '70%' : '0%' }} />
      </span>
      <b>{on || s.ran ? `${fi(W * 1000)} mW` : '?'}</b>
    </div>
  )
  return (
    <>
      <RailView s={run.t} v={on || run.t === 0 ? 0.6 : 0} brake={known ? 0.6 : undefined} I={on ? 0.6 : 0} l={`${fi(s.l, 2)} m`} R={`${fi(s.R, 2)} Ω`} label={`Sauva liikkuu kiskoilla oikealle nopeudella ${fi(s.v, 1)} metriä sekunnissa. Kenttä osoittaa kuvan sisään.`} />
      <RunBar run={{ ...run, rate: run.rate / 0.3, setRate: (r) => run.setRate(r * 0.3) }} digits={2} scale={0.6 / s.v} step={0.02} disabled={!known} />
      <div className="sim-shares">
        {bar('Sinun teho Fv', p.F * s.v, 'k')}
        {bar('Lämpö RI²', p.P, 'f')}
      </div>
      <Fixed items={[`B = ${fi(s.B, 2)} T`, `v = ${fi(s.v, 1)} m/s`, `kiskojen väli ${fi(s.l, 2)} m`, `R = ${fi(s.R, 2)} Ω`, 'kitkaa ei oteta huomioon']} />
    </>
  )
}
const rail = step<Rail>({
  text: 'Vedät metallisauvaa kiskoilla. Silmukan pinta-ala kasvaa, joten vuo kasvaa. Sauvan päiden välille syntyy jännite $e=Blv$, ja piirissä kulkee virta. Kuka antaa energian?',
  start: { B: 0.6, l: 0.3, v: 2.5, R: 0.9, e: '', I: '', way: '', F: '', ran: false },
  tasks: [
    { text: 'Laske jännite.', key: 'e', unit: 'V' },
    { text: 'Laske virta.', key: 'I', unit: 'A' },
    {
      text: 'Virta kulkee nyt sauvassa, joten magneettikenttä vaikuttaa siihen. Mihin suuntaan voima osoittaa?',
      key: 'way',
      options: [
        ['with', 'liikkeen suuntaan'],
        ['against', 'liikettä vastaan'],
        ['along', 'sauvan suuntaan'],
      ],
    },
    { text: 'Laske voima, jolla sinun pitää vetää, jotta nopeus ei muutu.', key: 'F', unit: 'mN' },
    { text: 'Aja koe loppuun ja vertaa tehoja.', done: (s) => s.ran },
  ],
  Scene: RailScene,
  hint: 'Virta: I = e/R. Magneettinen voima: F = BIl. Tasaisella nopeudella vetävä voima on yhtä suuri kuin jarruttava voima.',
  check: (s) => {
    const p = of(s)
    const F = p.F * 1000
    return (
      first(
        wrongNumber(s.e, p.e, p.e * 0.03, { at: 'e', unit: 'V', empty: 'Laske e = Blv.', far: `Laske ${fi(s.B, 2)} T · ${fi(s.l, 2)} m · ${fi(s.v, 1)} m/s.` }),
        wrongNumber(s.I, p.I, p.I * 0.03, { at: 'I', unit: 'A', empty: 'Laske Ohmin lailla I = e/R.', far: `Jaa jännite ${fi(p.e, 2)} V resistanssilla ${fi(s.R, 2)} Ω.`, usual: [[p.e * s.R, 'Jaa resistanssilla, älä kerro.', p.I * 0.02]] }),
        wrongChoice(s.way, 'against', { at: 'way', empty: 'Mitä Lenzin laki sanoo?', wrong: { with: 'Silloin sauva kiihtyisi itsestään ja saisit energiaa ilmaiseksi. Mitä Lenzin laki sanoo?', along: 'Voima on kohtisuorassa virtaa vastaan, ja virta kulkee sauvan suuntaan.' } }),
        wrongNumber(s.F, F, F * 0.03, {
          at: 'F',
          unit: 'mN',
          empty: 'Laske F = BIl ja muunna millinewtoneiksi.',
          far: `Laske ${fi(s.B, 2)} T · ${fi(p.I, 2)} A · ${fi(s.l, 2)} m.`,
          usual: [[F / 1000, 'Tämä on newtoneina. Muunna millinewtoneiksi.', F / 30000]],
        }),
        !s.ran && { ok: false, say: 'Laskit oikein. Aja nyt koe loppuun ja vertaa palkkeja.' },
      ) ?? { ok: true, say: `Sinä teet työtä teholla ${fi(p.F * s.v * 1000)} mW, ja vastus lämpenee yhtä suurella teholla. Energia säilyy.` }
    )
  },
  solve: (s) => {
    const p = of(s)
    return { ...s, e: fi(p.e, 3), I: fi(p.I, 3), way: 'against', F: fi(p.F * 1000, 1), ran: true }
  },
  vary: (n) => [{ B: 0.8, l: 0.25, v: 2, R: 0.5 }, { B: 0.45, l: 0.4, v: 3.5, R: 0.7 }, { B: 0.7, l: 0.35, v: 4, R: 1.4 }][(n - 1) % 3],
  after: (s) => {
    const p = of(s)
    return `$$e=Blv=${tex(s.B, 2)}\\cdot${tex(s.l, 2)}\\cdot${tex(s.v, 1)}\\ \\mathrm V\\approx${tex(p.e, 2)}\\ \\mathrm V$$\n\n$$I=\\frac eR\\approx${tex(p.I, 2)}\\ \\mathrm A,\\qquad F=BIl\\approx${tex(p.F * 1000)}\\ \\mathrm{mN}$$\n\n- Sinun tehosi: $Fv\\approx${tex(p.F * s.v * 1000)}\\ \\mathrm{mW}$\n- Vastuksen lämpöteho: $RI^2\\approx${tex(p.P * 1000)}\\ \\mathrm{mW}$\n\nNe ovat yhtä suuret. **Liike muuttuu sähköksi, mutta ei ilmaiseksi.** Siksi generaattoria on raskaampi pyörittää, kun siitä otetaan paljon virtaa.`
  },
  limits: { B: [0.2, 1], l: [0.1, 0.6], v: [1, 6], R: [0.3, 2] },
})

// ------------------------------------------------------------------ 6 · currents in a plate
type Eddy = { a0: number; plate: string; seen: string[]; guess: string; why: string; heat: string }
const PLATES: [Plate, string][] = [
  ['solid', 'ehjä kupari'],
  ['slots', 'kupari, jossa on rakoja'],
  ['plastic', 'muovi'],
]
const SHORT: { [k: string]: string } = { solid: 'ehjä', slots: 'raot', plastic: 'muovi' }
const [SWINGS, FRAMES] = [12, 600]
const restOf = (plate: Plate, a0: number) => restsAfter(swinging(plate, SWINGS, FRAMES, a0), SWINGS)
function EddyScene({ s, set }: SceneProps<Eddy>) {
  const plate = (PLATES.some(([k]) => k === s.plate) ? s.plate : 'solid') as Plate
  const path = useMemo(() => swinging(plate, SWINGS, FRAMES, s.a0), [plate, s.a0])
  const rests = useMemo(() => Object.fromEntries(PLATES.map(([k]) => [k, restOf(k, s.a0)])), [s.a0])
  const run = useRun({ end: SWINGS, rate: 1, onEnd: () => set({ seen: [...new Set([...s.seen, plate])] }) })
  const i = Math.min(FRAMES, Math.round((run.t / SWINGS) * FRAMES))
  const a = path[i]
  const w = i > 0 ? (path[i] - path[i - 1]) * (FRAMES / SWINGS) : 0
  // a plate in the edge of the field: the change is the greatest there
  const flow = plate === 'plastic' ? 0 : (w / 130) * (Math.exp(-(((a - 11) / 9) ** 2)) - Math.exp(-(((a + 11) / 9) ** 2)))
  return (
    <>
      <SwingView a={a} plate={plate} flow={flow} label={`Levy heiluu magneetin napojen välissä. Levy: ${PLATES.find(([k]) => k === plate)![1]}. Kulma on ${fi(a)} astetta.`} />
      <RunBar run={run} digits={1} disabled={!s.guess} />
      <div className="sim-row spread">
        <Toggle
          label="Levy"
          value={plate}
          options={PLATES.map(([k]) => [k, SHORT[k]] as [Plate, string])}
          disabled={!s.guess}
          onPick={(v) => {
            run.seek(0)
            set({ plate: v })
          }}
        />
      </div>
      <Readings items={PLATES.map(([k]) => ({ label: SHORT[k], value: !s.seen.includes(k) ? '–' : rests[k] > SWINGS - 0.8 ? 'heiluu yhä' : `pysähtyi: ${fi(rests[k], 1)} s` }))} />
      <Fixed items={[`alkukulma ${fi(s.a0)}°`]} />
    </>
  )
}
const eddy = step<Eddy>({
  text: 'Levy heiluu magneetin napojen välissä. Kun se tulee kenttään tai lähtee siitä, vuo muuttuu. Metalliin syntyy kiertäviä virtoja: ne ovat [[pyörrevirta|pyörrevirtoja]]. Yhdessä kuparilevyssä on rakoja.',
  start: { a0: 40, plate: 'plastic', seen: [], guess: '', why: '', heat: '' },
  tasks: [
    {
      text: 'Ennusta: mikä levy pysähtyy nopeimmin?',
      key: 'guess',
      options: PLATES.map(([k, name]) => [k, name] as [string, string]),
      lock: (s) => s.seen.length > 1,
    },
    { text: 'Aja koe loppuun kaikilla kolmella levyllä.', done: (s) => s.seen.length > 2 },
    {
      text: 'Miksi raot vähentävät jarrutusta?',
      key: 'why',
      options: [
        ['less', 'Levyssä on paljon vähemmän kuparia.'],
        ['cut', 'Raot katkaisevat suuret virtasilmukat.'],
        ['air', 'Ilma kulkee rakojen läpi.'],
      ],
    },
    {
      text: 'Mihin liike-energia muuttui?',
      key: 'heat',
      options: [
        ['magnet', 'magneetin energiaksi'],
        ['heat', 'levyn lämmöksi'],
        ['gone', 'Se katosi.'],
      ],
    },
  ],
  Scene: EddyScene,
  hint: 'Virta tarvitsee suljetun reitin. Katso, millaisia silmukoita levyihin piirtyy.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    const left = PLATES.find(([k]) => !s.seen.includes(k))
    if (left) return { ok: false, say: `Valitse vielä levy ”${SHORT[left[0]]}” ja aja koe loppuun.` }
    return (
      first(
        wrongChoice(s.why, 'cut', { at: 'why', empty: 'Vertaa virtasilmukoita ehjässä levyssä ja levyssä, jossa on rakoja.', wrong: { less: 'Raot ovat kapeita, joten kuparia on melkein yhtä paljon. Vertaa virtasilmukoita.', air: 'Muovilevyssä ei ole rakoja, ja se heiluu kauimmin. Ilma ei siis ole tärkeä.' } }),
        wrongChoice(s.heat, 'heat', { at: 'heat', empty: 'Mitä virta tekee johtimessa, jolla on resistanssi?', wrong: { magnet: 'Magneetti ei muutu. Mitä virta tekee kuparissa, jolla on resistanssi?', gone: 'Energia säilyy aina. Mitä virta tekee kuparissa?' } }),
      ) ?? { ok: true, say: `Ehjä kuparilevy pysähtyi ${fi(restOf('solid', s.a0), 1)} sekunnissa. Pyörrevirrat vastustavat liikettä ja lämmittävät levyä.${s.guess === 'solid' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, plate: 'solid', guess: s.guess || 'solid', seen: ['solid', 'slots', 'plastic'], why: 'cut', heat: 'heat' }),
  vary: (n) => [{ a0: 45, plate: 'slots' }, { a0: 35, plate: 'solid' }, { a0: 30, plate: 'slots' }][(n - 1) % 3],
  limits: { a0: [20, 50] },
  after:
    'Kupari ei ole ferromagneettista. Magneetti ei siis vedä levyä. Jarrutus tulee vain virroista, ja virrat syntyvät vain liikkeestä.\n\n- **Jarru:** pyörrevirrat jarruttavat vuoristorataa ja junaa ilman kosketusta. Jarru ei kulu.\n- **Induktioliesi:** muuttuva kenttä tekee pyörrevirtoja kattilan pohjaan, ja pohja kuumenee.\n- **Haitta:** muuntajan rautasydän lämpenisi. Siksi se tehdään ohuista levyistä, joiden välissä on eriste. Ne toimivat kuin raot.\n\nMagneetti putoaa kupariputkessa hyvin hitaasti samasta syystä.',
})

// ------------------------------------------------------------------ everything free
type Free = { h: number; N: number; north: boolean }
function FreeScene({ s, set }: SceneProps<Free>) {
  const end = 0.32
  const run = useRun({ end, rate: end / 6 })
  const sign = s.north ? 1 : -1
  const u = (t: number) => sign * fallPulse(s.N, s.h, t) * 1000
  const most = 2400
  return (
    <>
      <FallView y={falling(s.h, run.t)} north={s.north} label={`Magneetti putoaa kelan läpi. Se on ${fi(falling(s.h, run.t), 1)} senttimetriä kelan keskikohdan yläpuolella.`} />
      <RunBar run={{ ...run, rate: (run.rate * 6) / end, setRate: (r) => run.setRate((r * end) / 6) }} scale={1000} digits={0} unit="ms" speak="millisekuntia" step={0.005} />
      <Stage height={230} label="Kuvaaja: kelan jännite ajan funktiona.">
        {(w, h) => (
          <Plot w={w} h={h} x={{ max: end * 1000, sym: 't', unit: 'ms' }} y={{ min: -most, max: most, sym: 'e', unit: 'mV' }}>
            {(X, Y) => (
              <>
                {run.t > 0 && <path className="line fit" d={curve((t) => clamp(u(t / 1000), -most, most), 0, run.t * 1000, X, Y, 240)} />}
                <circle className="dot read" cx={X(run.t * 1000)} cy={Y(clamp(u(run.t), -most, most))} r={6} />
              </>
            )}
          </Plot>
        )}
      </Stage>
      <div className="sim-row spread">
        <Toggle
          label="Alempi napa"
          value={s.north ? 'N' : 'S'}
          options={[
            ['N', 'N alaspäin'],
            ['S', 'S alaspäin'],
          ]}
          onPick={(k) => set({ north: k === 'N' })}
        />
      </div>
      <div className="sim-sliders">
        <Slider label="Pudotuskorkeus" sym="h" unit="cm" value={s.h} min={10} max={30} {...moves(set, 'h')} />
        <Slider label="Kierroksia" sym="N" value={s.N} min={100} max={600} step={50} {...moves(set, 'N')} />
      </div>
    </>
  )
}

export default {
  terms: TERMS['fy7-induktio'],
  steps: { tyonto: hand, vuo: loop, kuvaaja: graph, lenz, sauva: rail, pyorre: eddy },
  free: {
    text: 'Pudota magneetti kelan läpi. Kuvaajassa on kaksi piikkiä. Miksi ne osoittavat eri suuntiin? Miksi toinen piikki on korkeampi ja kapeampi?',
    start: { h: 18, N: 300, north: true },
    Scene: FreeScene,
  },
  remember: [
    'Jännite syntyy vain, kun magneettivuo **muuttuu**.',
    '$\\Phi=BA\\cos\\alpha$. Kulma mitataan normaalista.',
    '$e=-N\\frac{\\Delta\\Phi}{\\Delta t}$: vuon kuvaajan kulmakerroin kertaa kierrosten määrä.',
    'Lenzin laki: induktiovirta vastustaa muutosta.',
    'Liikkuva sauva: $e=Blv$. Energia tulee siltä, joka vetää.',
    'Pyörrevirrat jarruttavat ja lämmittävät metallia.',
  ],
  limits: 'Magneetin kenttä kelassa on yksinkertaistettu. Kelan oma kenttä ei jarruta kättä vaiheessa 1 eikä putoavaa magneettia. Heilurissa jarrutus on vain malli: oikea aika riippuu levystä ja magneetista.',
} satisfies Lesson
