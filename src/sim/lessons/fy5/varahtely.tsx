import { useMemo } from 'react'
import { about, fi, num, tex } from '../../format'
import { driven, energyOf, fastest, massFor, pendulumTime, pushed, springTime, swingAt } from '../../physics/vibration'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, moves, Readings, RunBar, Slider, Toggle } from '../../player/Controls'
import { useRun } from '../../player/useRun'
import { curve } from '../../player/Svg'
import { MeasurePlot, Record } from '../../scenes/bench'
import { EnergyBars } from '../../scenes/energy'
import { PlaySwing, SpringCart, SpringGraph, SpringPair } from '../../scenes/vibration'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

const G = 9.81

// ------------------------------------------------------------------ 1 · what the graph says
type Graph = { A: number; T: number; t1: number; t2: number; moved: boolean; amp: string; time: string; f: string }
const LONG = 4
const gap = (s: Pick<Graph, 't1' | 't2'>) => Math.abs(s.t2 - s.t1)
const one = (s: Pick<Graph, 't1' | 't2' | 'T'>) => about(gap(s), s.T, 0.035)
function GraphScene({ s, set, solved }: SceneProps<Graph>) {
  const run = useRun({ end: LONG })
  const x = (t: number) => swingAt(s.A, s.T, 0, t).x
  const most = Math.ceil((s.A + 1.5) / 2) * 2
  const mark = (i: 0 | 1, t: number, live?: boolean) => set({ [i ? 't2' : 't1']: Math.round(t * 50) / 50, moved: true } as Partial<Graph>, live)
  return (
    <>
      <SpringGraph x={x} now={run.t} end={LONG} most={most} m={0.4} whole marks={[s.t1, s.t2]} onMark={solved ? undefined : (i, t, live) => mark(i, t, live)} height={290} label={`Punnus värähtelee jousessa. Kuvaaja näyttää paikan ajan funktiona. Merkit ovat hetkillä ${fi(s.t1, 2)} ja ${fi(s.t2, 2)} sekuntia.`} />
      <RunBar run={run} digits={2} step={0.05} />
      <div className="sim-sliders">
        <Slider label="Merkki 1" sym={<>t<sub>1</sub></>} unit="s" value={s.t1} min={0} max={LONG} step={0.02} digits={2} disabled={solved} onLive={(t) => mark(0, t, true)} onDone={(t) => mark(0, t)} />
        <Slider label="Merkki 2" sym={<>t<sub>2</sub></>} unit="s" value={s.t2} min={0} max={LONG} step={0.02} digits={2} disabled={solved} onLive={(t) => mark(1, t, true)} onDone={(t) => mark(1, t)} />
      </div>
      <Readings items={[{ label: 'Aika merkkien välillä', value: `${fi(gap(s), 2)} s` }]} />
    </>
  )
}
const graph = step<Graph>({
  text: 'Punnus [[värähtely|värähtelee]] jousessa edestakaisin. [[amplitudi|Amplitudi]] $A$ on suurin etäisyys keskikohdasta. [[jaksonaika|Jaksonaika]] $T$ on yhden kokonaisen edestakaisen liikkeen aika.',
  start: { A: 6, T: 1.6, t1: 0.4, t2: 1.2, moved: false, amp: '', time: '', f: '' },
  tasks: [
    { text: 'Siirrä merkkejä niin, että niiden välissä on tasan yksi jakso.', done: (s) => one(s) },
    { text: 'Lue amplitudi.', key: 'amp', unit: 'cm' },
    { text: 'Kuinka pitkä jaksonaika on?', key: 'time', unit: 's' },
    { text: 'Laske [[taajuus]] $f=\\frac1T$.', key: 'f', unit: 'Hz' },
  ],
  Scene: GraphScene,
  hint: 'Yhden jakson jälkeen punnus on samassa paikassa ja liikkuu samaan suuntaan. Mittaa esimerkiksi huipusta seuraavaan huippuun.',
  check: (s) => {
    if (!one(s)) {
      const n = gap(s) / s.T
      return {
        ok: false,
        say: about(n, 0.5, 0.06) || about(n, 1.5, 0.04) ? 'Katso merkkejä: punnus liikkuu niissä vastakkaisiin suuntiin. Etsi kohdat, joissa myös suunta on sama.' : about(n, 2, 0.03) ? 'Merkkien välissä on kaksi jaksoa. Siirrä toista merkkiä.' : 'Aseta merkit kahteen samanlaiseen kohtaan, esimerkiksi kahteen peräkkäiseen huippuun.',
      }
    }
    const f = 1 / s.T
    return (
      first(
        wrongNumber(s.amp, s.A, 0.3, {
          at: 'amp',
          unit: 'cm',
          empty: 'Kuinka kauas punnus menee keskikohdasta?',
          far: 'Lue kuvaajan huipun korkeus keskiviivasta.',
          usual: [
            [2 * s.A, 'Mittasit alimmasta kohdasta ylimpään. Amplitudi mitataan keskeltä.', 0.5],
            [s.A / 100, 'Tämä on metreinä. Vastaa senttimetreinä.', 0.004],
          ],
        }),
        wrongNumber(s.time, s.T, s.T * 0.04, {
          at: 'time',
          unit: 's',
          empty: 'Lue aika merkkien välillä.',
          far: 'Merkkien väli on yksi jakso. Kuinka monta sekuntia se on?',
          usual: [
            [s.T / 2, 'Tämä on vain puolet jaksosta. Punnuksen pitää palata takaisin.', 0.04],
            [1 / s.T, 'Tämä on taajuus. Kysymys on ajasta.', 0.02],
          ],
        }),
        wrongNumber(s.f, f, f * 0.04, {
          at: 'f',
          unit: 'Hz',
          empty: 'Kuinka monta jaksoa mahtuu yhteen sekuntiin?',
          far: `Yksi jakso kestää ${fi(s.T, 2)} s. Laske 1 : ${fi(s.T, 2)}.`,
          usual: [
            [s.T, 'Tämä on jaksonaika. Taajuus on 1/T.', 0.03],
            [2 / s.T, 'Laskitko puolikkaan jakson ajalla?', 0.03],
          ],
        }),
      ) ?? { ok: true, say: `Amplitudi on ${fi(s.A, 1)} cm, jaksonaika ${fi(s.T, 2)} s ja taajuus ${fi(f, 2)} Hz.` }
    )
  },
  solve: (s) => ({ ...s, t1: s.T, t2: 2 * s.T, moved: true, amp: fi(s.A, 1), time: fi(s.T, 2), f: fi(1 / s.T, 3) }),
  vary: (n) => [{ A: 5, T: 1.2, t1: 0.3, t2: 0.9 }, { A: 8, T: 1.8, t1: 0.44, t2: 1.34 }, { A: 7, T: 1.44, t1: 0.36, t2: 1.08 }][(n - 1) % 3],
  after: (s) =>
    `$$f=\\frac1T=\\frac1{${tex(s.T, 2)}\\ \\mathrm s}\\approx${tex(1 / s.T, 2)}\\ \\mathrm{Hz}$$\n\nTaajuus kertoo, kuinka monta kertaa punnus värähtelee sekunnissa. Yksikkö on hertsi: $1\\ \\mathrm{Hz}=\\frac1{\\mathrm s}$.\n\nYksi jakso on edestakaisin: sama paikka **ja** sama suunta.`,
  limits: { A: [3, 12], T: [0.8, 2], t1: [0, LONG], t2: [0, LONG] },
})

// ------------------------------------------------------------------ 2 · the force points back
type Pull = { k: number; x: number; list: { x: number; F: number }[]; guess: string; way: string; stiff: string }
const REACH = 8
const both = (l: { x: number }[]) => l.length >= 4 && l[0].x <= -3 && l[l.length - 1].x >= 3
function PullScene({ s, set, solved }: SceneProps<Pull>) {
  const F = -s.k * (s.x / 100)
  const most = Math.ceil((s.k * REACH) / 100 + 0.2)
  return (
    <>
      <SpringCart x={s.x / 100} most={REACH / 100} F={s.guess || solved ? F : undefined} scale={[62 / most, 0]} onDrag={(!s.guess && !solved) || solved ? undefined : (x, live) => set({ x: Math.round(x * 200) / 2 }, live)} label={`Vaunu on ${fi(s.x, 1)} senttimetrin kohdalla. Jousen voima on ${fi(F, 1)} newtonia.`} />
      <Slider label="Vaunun poikkeama" sym="x" unit="cm" value={s.x} min={-REACH} max={REACH} step={0.5} digits={1} disabled={!s.guess || solved} {...moves(set, 'x')} />
      <Readings items={[{ label: 'Jousen voima', value: s.guess || solved ? `${fi(F, 2)} N` : '? N' }]} />
      <MeasurePlot
        x={{ min: -REACH, max: REACH, sym: 'x', unit: 'cm' }}
        y={{ min: -most, max: most, sym: 'F', unit: 'N' }}
        points={s.list.map((p) => [p.x, p.F])}
        height={240}
        label={`Kuvaaja: voima poikkeaman funktiona, ${s.list.length} mittausta.`}
      >
        {(X, Y) => (
          <>
            <path className="line zero" d={`M${X(-REACH)} ${Y(0)}H${X(REACH)}M${X(0)} ${Y(-most)}V${Y(most)}`} />
            {both(s.list) && <path className="line fit" d={`M${X(-REACH)} ${Y((s.k * REACH) / 100)}L${X(REACH)} ${Y((-s.k * REACH) / 100)}`} />}
          </>
        )}
      </MeasurePlot>
      <Record list={s.list} now={{ x: s.x, F }} by="x" signed set={(list) => set({ list })} disabled={!s.guess || solved} />
      <Fixed items={['suunta oikealle on positiivinen']} />
    </>
  )
}
const pull = step<Pull>({
  text: 'Vaunu on jousen päässä. Keskellä jousi ei vedä eikä työnnä: se on [[tasapainoasema]]. Siirrä vaunua molempiin suuntiin ja mittaa jousen voima.',
  start: { k: 60, x: 0, list: [], guess: '', way: '', stiff: '' },
  tasks: [
    {
      text: 'Ennusta: missä voima on suurin?',
      key: 'guess',
      options: [
        ['middle', 'tasapainoasemassa'],
        ['ends', 'liikkeen päissä'],
        ['same', 'Voima on kaikkialla sama.'],
      ],
      lock: (s) => s.list.length > 2,
    },
    { text: 'Tallenna ainakin neljä mittausta. Mittaa tasapainoaseman molemmilta puolilta.', done: (s) => both(s.list) },
    {
      text: 'Mihin voima osoittaa?',
      key: 'way',
      options: [
        ['right', 'aina oikealle'],
        ['along', 'samaan suuntaan kuin poikkeama'],
        ['back', 'aina kohti tasapainoasemaa'],
      ],
    },
    { text: 'Laske jousivakio $k$. Jaa voiman suuruus poikkeaman suuruudella.', key: 'stiff', unit: 'N/m' },
  ],
  Scene: PullScene,
  hint: 'Valitse yksi mittaus kaukana keskeltä. Muunna senttimetrit metreiksi ennen jakolaskua.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!both(s.list)) return { ok: false, say: s.list.length < 4 ? 'Tallenna ainakin neljä mittausta.' : 'Mittaa molemmilta puolilta, ainakin 3 cm:n päästä.' }
    return (
      first(
        wrongChoice(s.way, 'back', { at: 'way', empty: 'Katso nuolta, kun vaunu on vasemmalla ja kun se on oikealla.', wrong: { right: 'Katso nuolta, kun vaunu on oikealla puolella.', along: 'Vaunu on oikealla. Kumpaan suuntaan jousi vetää sitä?' } }),
        wrongNumber(s.stiff, s.k, s.k * 0.03, {
          at: 'stiff',
          unit: 'N/m',
          empty: 'Laske k = F/x yhdestä mittauksesta.',
          far: 'Valitse yksi mittaus. Muunna poikkeama metreiksi ja jaa voima sillä.',
          usual: [
            [s.k / 100, 'Poikkeama on senttimetreinä. Muunna se metreiksi.', s.k * 0.0004],
            [1 / s.k, 'Jaoit väärin päin. Jaa voima poikkeamalla.', 0.001],
            [-s.k, 'Jousivakio on positiivinen. Miinusmerkki kertoo vain suunnan.', s.k * 0.03],
          ],
        }),
      ) ?? { ok: true, say: `Jousivakio on ${fi(s.k)} N/m. Voima kasvaa poikkeaman mukana ja osoittaa aina takaisin.${s.guess === 'ends' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'ends', list: [-8, -4, 4, 8].map((x) => ({ x, F: (-s.k * x) / 100 })), x: 8, way: 'back', stiff: fi(s.k) }),
  vary: (n) => [{ k: 45 }, { k: 75 }, { k: 30 }][(n - 1) % 3],
  after: (s) =>
    `Tällainen voima on [[harmoninen voima]]:\n\n$$F=-kx$$\n\n$$k=\\frac{${tex((s.k * 8) / 100, 1)}\\ \\mathrm N}{0{,}080\\ \\mathrm m}=${tex(s.k)}\\ \\mathrm{\\frac Nm}$$\n\nMiinusmerkki tarkoittaa, että voima ja poikkeama ovat eri suuntiin. Siksi vaunu palaa aina keskelle. Keskellä voima on nolla, mutta vaunulla on vauhtia, joten se jatkaa toiselle puolelle.\n\nKiihtyvyys $a=\\frac Fm$ on suurin päissä ja nolla keskellä.`,
  limits: { k: [20, 100], x: [-REACH, REACH] },
})

// ------------------------------------------------------------------ 3 · what makes it slower
type Pair = { m0: number; k0: number; A0: number; m: number; k: number; A: number; tests: { what: string; T: number; value: number }[]; goal: number; guess: string; four: string; mass: string }
const NAME: { [k: string]: string } = { A: 'amplitudi', m: 'massa', k: 'jousivakio' }
const UNIT: { [k: string]: string } = { A: 'cm', m: 'kg', k: 'N/m' }
const changed = (s: Pair) => [...(s.A !== s.A0 ? ['A'] : []), ...(Math.abs(s.m - s.m0) > 0.01 ? ['m'] : []), ...(s.k !== s.k0 ? ['k'] : [])]
const tried = (s: Pair) => ['A', 'm', 'k'].every((q) => s.tests.some((t) => t.what === q))
function PairScene({ s, set, solved }: SceneProps<Pair>) {
  const [T0, T] = [springTime(s.m0, s.k0), springTime(s.m, s.k)]
  const now = changed(s)
  const run = useRun({
    end: 5 * T,
    onEnd: () => {
      if (now.length !== 1) return
      const what = now[0]
      set({ tests: [...s.tests.filter((t) => t.what !== what), { what, T, value: s[what as 'A' | 'm' | 'k'] }] })
    },
  })
  const over = run.t >= run.end
  const free = !!s.guess && !solved
  const by = (patch: Partial<Pair>, live?: boolean) => {
    run.seek(0)
    set(patch, live)
  }
  const at = (A: number, period: number) => swingAt(A, period, 0, run.t).x
  return (
    <>
      <SpringPair
        list={[
          { name: 'vertailu', x: at(s.A0, T0), m: s.m0, k: s.k0, A: s.A0 },
          { name: 'oma koe', x: at(s.A, T), m: s.m, k: s.k, A: s.A },
        ]}
        most={9}
        label={`Kaksi punnusta jousissa. Vertailupunnuksen jaksonaika on ${fi(T0, 2)} sekuntia.`}
      />
      <RunBar run={run} digits={2} step={0.05} disabled={!s.guess && !solved} />
      <Readings
        items={[
          { label: 'Vertailu', value: `T = ${fi(T0, 2)} s` },
          { label: 'Oma koe: 5 heilahdusta', value: over || solved ? `${fi(5 * T, 2)} s` : '? s' },
          { label: 'Oma koe', value: over || solved ? `T = ${fi(T, 2)} s` : '? s', tone: 'v' },
        ]}
      />
      {now.length > 1 && !solved ? (
        <p className="sim-note warn">Nyt monta asiaa on eri kuin vertailussa. Muuta vain yhtä.</p>
      ) : (
        <p className="sim-note">{s.tests.length ? 'Kokeet, joissa vain yksi asia muuttui:' : 'Kokeet, joissa vain yksi asia muuttui, tulevat tähän.'}</p>
      )}
      {s.tests.length > 0 && <Readings items={s.tests.map((t) => ({ label: `${NAME[t.what]} ${fi(t.value, t.what === 'm' ? 1 : 0)} ${UNIT[t.what]}`, value: `T = ${fi(t.T, 2)} s` }))} />}
      <div className="sim-sliders">
        <Slider label="Massa" sym="m" unit="kg" value={s.m} min={0.2} max={3} step={0.1} digits={1} disabled={!free} onLive={(m) => by({ m }, true)} onDone={(m) => by({ m })} />
        <Slider label="Jousivakio" sym="k" unit="N/m" value={s.k} min={5} max={80} step={5} disabled={!free} onLive={(k) => by({ k }, true)} onDone={(k) => by({ k })} />
        <Slider label="Amplitudi" sym="A" unit="cm" value={s.A} min={2} max={8} step={1} disabled={!free} onLive={(A) => by({ A }, true)} onDone={(A) => by({ A })} />
      </div>
      <Fixed items={[`vertailu: ${fi(s.m0, 1)} kg, ${fi(s.k0)} N/m, ${fi(s.A0)} cm`, `laske massa, kun T = ${fi(s.goal, 1)} s ja k = ${fi(s.k0)} N/m`]} />
    </>
  )
}
const pair = step<Pair>({
  text: 'Kolme asiaa voi vaikuttaa jaksonaikaan: massa, jousivakio ja amplitudi. Tutki niitä. Muuta kerralla vain **yhtä** asiaa ja vertaa.',
  start: { m0: 0.8, k0: 20, A0: 4, m: 0.8, k: 20, A: 4, tests: [], goal: 1.8, guess: '', four: '', mass: '' },
  tasks: [
    {
      text: 'Ennusta: amplitudi kaksinkertaistuu. Mitä jaksonajalle tapahtuu?',
      key: 'guess',
      options: [
        ['long', 'Se pitenee.'],
        ['same', 'Se pysyy samana.'],
        ['short', 'Se lyhenee.'],
      ],
      lock: (s) => s.tests.some((t) => t.what === 'A'),
    },
    { text: 'Tee kolme koetta. Muuta yhdessä vain amplitudia, toisessa vain massaa ja kolmannessa vain jousivakiota. Aja jokainen koe loppuun.', done: tried },
    {
      text: 'Jousivakio nelinkertaistuu. Miten jaksonaika muuttuu?',
      key: 'four',
      options: [
        ['quarter', 'neljäsosaan'],
        ['half', 'puoleen'],
        ['double', 'kaksinkertaiseksi'],
      ],
    },
    { text: 'Kaava on $T=2\\pi\\sqrt{\\frac mk}$. Laske massa, jolla jaksonaika on kuvan alla annettu.', key: 'mass', unit: 'kg' },
  ],
  Scene: PairScene,
  hint: 'Palauta muut arvot aina vertailun arvoihin. Massa: korota kaavan molemmat puolet toiseen potenssiin ja ratkaise m.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!tried(s)) {
      const left = ['A', 'm', 'k'].filter((q) => !s.tests.some((t) => t.what === q)).map((q) => NAME[q])
      return { ok: false, say: `Kokeilematta: ${left.join(', ')}. Pidä muut arvot samoina kuin vertailussa ja aja koe loppuun.` }
    }
    const m = massFor(s.goal, s.k0)
    return (
      first(
        wrongChoice(s.four, 'half', { at: 'four', empty: 'Kokeile: kasvata jousivakio nelinkertaiseksi ja vertaa jaksonaikoja.', wrong: { quarter: 'Kaavassa on neliöjuuri. Mikä on luvun neljä neliöjuuri?', double: 'Onko jäykkä jousi hitaampi vai nopeampi?' } }),
        wrongNumber(s.mass, m, m * 0.03, {
          at: 'mass',
          unit: 'kg',
          empty: 'Ratkaise m: jaa T luvulla 2π, korota toiseen ja kerro jousivakiolla.',
          far: `Laske (${fi(s.goal, 1)} s : 2π)² · ${fi(s.k0)} N/m.`,
          usual: [
            [(s.goal / (2 * Math.PI)) * s.k0, 'Unohditko korottaa toiseen potenssiin?', 0.1],
            [s.goal ** 2 * s.k0, 'Unohditko luvun 2π?', 1],
            [(s.goal ** 2 * s.k0) / (2 * Math.PI), 'Myös luku 2π korotetaan toiseen potenssiin.', 0.2],
          ],
        }),
      ) ?? { ok: true, say: `Massa on ${fi(m, 2)} kg. Suuri massa hidastaa ja jäykkä jousi nopeuttaa. Amplitudi ei vaikuta.${s.guess === 'same' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({
    ...s,
    guess: s.guess || 'same',
    tests: [
      { what: 'A', T: springTime(s.m0, s.k0), value: 8 },
      { what: 'm', T: springTime(2 * s.m0, s.k0), value: 2 * s.m0 },
      { what: 'k', T: springTime(s.m0, 4 * s.k0), value: 4 * s.k0 },
    ],
    m: Math.round(massFor(s.goal, s.k0) * 10) / 10,
    k: s.k0,
    A: s.A0,
    four: 'half',
    mass: fi(massFor(s.goal, s.k0), 2),
  }),
  vary: (n) => [{ m0: 0.6, k0: 15, m: 0.6, k: 15, goal: 2 }, { m0: 1, k0: 20, m: 1, k: 20, goal: 1.6 }, { m0: 0.7, k0: 10, m: 0.7, k: 10, goal: 2.4 }][(n - 1) % 3],
  after: (s) =>
    `$$T=2\\pi\\sqrt{\\frac mk}\\quad\\Rightarrow\\quad m=k\\left(\\frac T{2\\pi}\\right)^2$$\n\n$$m=${tex(s.k0)}\\ \\mathrm{\\tfrac Nm}\\cdot\\left(\\frac{${tex(s.goal, 1)}\\ \\mathrm s}{2\\pi}\\right)^2\\approx${tex(massFor(s.goal, s.k0), 2)}\\ \\mathrm{kg}$$\n\nSuurella amplitudilla matka on pidempi, mutta myös voima ja nopeus ovat suurempia. Siksi aika ei muutu.\n\n[[heiluri|Heilurille]] $T=2\\pi\\sqrt{\\frac lg}$, kun heilahdus on pieni. Vain langan pituus ja $g$ vaikuttavat.`,
  limits: { m0: [0.3, 2], k0: [5, 40], A0: [2, 8], m: [0.2, 3], k: [5, 80], A: [2, 8], goal: [1, 3] },
})

// ------------------------------------------------------------------ 4 · energy to and fro
type Power = { m: number; k: number; A: number; ran: boolean; guess: string; E: string; v: string }
const SLOW = 0.12
function PowerScene({ s, set, solved }: SceneProps<Power>) {
  const T = springTime(s.m, s.k)
  const run = useRun({ end: 2 * T, rate: SLOW, onEnd: () => set({ ran: true }) })
  const { x, v } = swingAt(s.A / 100, T, 0, run.t)
  const E = energyOf(s.k, s.A / 100)
  const known = solved || about(num(s.E, 'J'), E, 0.03)
  const e = energyOf(s.k, x)
  return (
    <>
      <SpringCart x={x} most={s.A / 100} F={-s.k * x} v={v} scale={[58 / ((s.k * s.A) / 100), 62 / fastest(s.m, s.k, s.A / 100)]} height={182} label={`Vaunu värähtelee. Se on ${fi(x * 100, 1)} senttimetrin kohdalla.`} />
      <RunBar run={{ ...run, rate: run.rate / SLOW, setRate: (r) => run.setRate(r * SLOW) }} scale={1000} step={0.01} digits={0} unit="ms" speak="millisekuntia" disabled={!s.guess && !solved} />
      <EnergyBars
        list={[
          { kind: 'p', value: e, hidden: !known },
          { kind: 'k', value: Math.max(0, E - e), hidden: !known },
        ]}
        max={E * 1.08}
        digits={3}
        height={220}
        label="Energiat nyt:"
      />
      <Fixed items={[`vaunu ${fi(s.m * 1000)} g`, `jousivakio ${fi(s.k)} N/m`, `amplitudi ${fi(s.A, 1)} cm`, 'kitka on hyvin pieni']} />
    </>
  )
}
const power = step<Power>({
  text: 'Vaunu päästetään irti, kun jousi on venytetty. Vihreä palkki on jousen potentiaalienergia ja sininen vaunun liike-energia. Katso, miten energia vaihtaa muotoa.',
  start: { m: 0.25, k: 90, A: 8, ran: false, guess: '', E: '', v: '' },
  tasks: [
    {
      text: 'Ennusta: missä vaunu on nopein?',
      key: 'guess',
      options: [
        ['ends', 'liikkeen päissä'],
        ['middle', 'tasapainoasemassa'],
        ['same', 'Nopeus on koko ajan sama.'],
      ],
      lock: (s) => s.ran,
    },
    { text: 'Aja kaksi jaksoa. Katso nuolia ja palkkeja päissä ja keskellä.', done: (s) => s.ran },
    { text: 'Päissä kaikki energia on jousessa: $E=\\frac12kA^2$. Laske se.', key: 'E', unit: 'J' },
    { text: 'Keskellä kaikki on liike-energiaa: $E=\\frac12mv^2$. Laske suurin nopeus.', key: 'v', unit: 'm/s' },
  ],
  Scene: PowerScene,
  hint: 'Muunna amplitudi metreiksi ja massa kilogrammoiksi. Nopeus: v = √(2E/m).',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.ran) return { ok: false, say: 'Aja koe ensin loppuun.' }
    const A = s.A / 100
    const E = energyOf(s.k, A)
    const v = fastest(s.m, s.k, A)
    return (
      first(
        wrongNumber(s.E, E, E * 0.02, {
          at: 'E',
          unit: 'J',
          empty: 'Laske ½kA². Amplitudi on metreinä.',
          far: `Laske ½ · ${fi(s.k)} N/m · (${fi(A, 3)} m)².`,
          usual: [
            [2 * E, 'Unohditko luvun ½?', E * 0.03],
            [E * 1e4, 'Muunna amplitudi metreiksi.', E * 200],
            [(s.k * A) / 2, 'Amplitudi korotetaan toiseen potenssiin.', 0.05],
            [E * 1000, 'Tämä on millijouleina. Vastaa jouleina.', E * 20],
          ],
        }),
        wrongNumber(s.v, v, v * 0.025, {
          at: 'v',
          unit: 'm/s',
          empty: 'Ratkaise nopeus: ½mv² = E.',
          far: `Laske √(2 · ${fi(E, 3)} J : ${fi(s.m, 2)} kg).`,
          usual: [
            [v * v, 'Unohditko neliöjuuren?', 0.05],
            [v / Math.SQRT2, 'Unohditko luvun ½ kaavasta ½mv²?', 0.02],
            [v / Math.sqrt(1000), 'Muunna massa kilogrammoiksi.', 0.002],
          ],
        }),
      ) ?? { ok: true, say: `Energia on ${fi(E, 3)} J koko ajan. Keskellä nopeus on suurin, ${fi(v, 2)} m/s.${s.guess === 'middle' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'middle', ran: true, E: fi(energyOf(s.k, s.A / 100), 3), v: fi(fastest(s.m, s.k, s.A / 100), 2) }),
  vary: (n) => [{ m: 0.3, k: 70, A: 7 }, { m: 0.4, k: 120, A: 5 }, { m: 0.15, k: 60, A: 9 }][(n - 1) % 3],
  after: (s) =>
    `$$\\tfrac12kA^2=\\tfrac12mv_{\\max}^2$$\n\n$$v_{\\max}=\\sqrt{\\frac{2\\cdot${tex(energyOf(s.k, s.A / 100), 3)}\\ \\mathrm J}{${tex(s.m, 2)}\\ \\mathrm{kg}}}\\approx${tex(fastest(s.m, s.k, s.A / 100), 2)}\\ \\mathrm{\\frac ms}$$\n\n- **Päissä:** nopeus on nolla. Voima ja kiihtyvyys ovat suurimmat.\n- **Tasapainoasemassa:** nopeus on suurin. Voima ja kiihtyvyys ovat nolla.\n\nOikeassa elämässä kitka vie energiaa ja amplitudi pienenee. Silloin värähtely **vaimenee**.`,
  limits: { m: [0.1, 1], k: [40, 200], A: [3, 10] },
})

// ------------------------------------------------------------------ 5 · the right rhythm
type Rhythm = { l: number; f: number; list: { f: number; A: number }[]; guess: string; f0: string; adult: string }
const [FADE, HARD, WAIT] = [0.1, 15.8, 40]
const own = (l: number) => 1 / pendulumTime(l, G)
const swings = (l: number, f: number) => driven(own(l), f, FADE, HARD)
const peak = (s: Rhythm) => s.list.length >= 4 && s.list.some((p) => Math.abs(p.f - own(s.l)) < 0.012) && s.list[0].f < own(s.l) - 0.02 && s.list[s.list.length - 1].f > own(s.l) + 0.02
function RhythmScene({ s, set, solved }: SceneProps<Rhythm>) {
  const list = useMemo(() => pushed(own(s.l), s.f, FADE, HARD, WAIT, 800), [s.l, s.f])
  const run = useRun({ end: WAIT, rate: 5, onEnd: () => set({ list: [...s.list.filter((p) => Math.abs(p.f - s.f) > 0.004), { f: s.f, A: swings(s.l, s.f) }].sort((a, b) => a.f - b.f).slice(-12) }) })
  const i = Math.min(list.length - 1, Math.round((run.t / WAIT) * 800))
  const best = list.slice(Math.max(0, i - 80), i + 1).reduce((m, x) => Math.max(m, Math.abs(x)), 0)
  const free = !!s.guess && !solved
  return (
    <>
      <PlaySwing deg={list[i]} l={s.l} push={run.t > 0 && run.t < WAIT ? Math.sin(2 * Math.PI * s.f * run.t) : 0} best={best} label={`Lapsi istuu keinussa. Ketjun pituus on ${fi(s.l, 1)} metriä. Keinu heilahtaa ${fi(best)} astetta.`} />
      <RunBar run={{ ...run, rate: run.rate / 5, setRate: (r) => run.setRate(r * 5) }} digits={0} step={1} disabled={!s.guess && !solved} />
      <Slider
        label="Työnnön taajuus"
        sym="f"
        unit="Hz"
        value={s.f}
        min={0.15}
        max={0.55}
        step={0.01}
        digits={2}
        disabled={!free}
        onLive={(f) => {
          run.seek(0)
          set({ f }, true)
        }}
        onDone={(f) => {
          run.seek(0)
          set({ f })
        }}
      />
      <MeasurePlot x={{ min: 0.15, max: 0.55, sym: 'f', unit: 'Hz', digits: 2 }} y={{ max: 45, sym: 'A', unit: '°' }} points={s.list.map((p) => [p.f, p.A])} height={210} label={`Kuvaaja: heilahduksen koko työnnön taajuuden funktiona, ${s.list.length} mittausta.`}>
        {(X, Y) => (solved || peak(s)) && <path className="line fit" d={curve((f) => Math.min(45, swings(s.l, f)), 0.15, 0.55, X, Y, 160)} />}
      </MeasurePlot>
      <Fixed items={[`ketjun pituus ${fi(s.l, 1)} m`, 'työntö on aina yhtä voimakas', 'mittaus kestää 40 s']} />
    </>
  )
}
const rhythm = step<Rhythm>({
  text: 'Keinu on heiluri. Sillä on oma tahti, [[ominaistaajuus]]. Työnnä keinua eri taajuuksilla ja mittaa, kuinka korkealle se heilahtaa.',
  start: { l: 2.5, f: 0.2, list: [], guess: '', f0: '', adult: '' },
  tasks: [
    {
      text: 'Ennusta: milloin keinu heilahtaa korkeimmalle?',
      key: 'guess',
      options: [
        ['slow', 'kun työnnän hitaammin kuin keinu heiluu'],
        ['own', 'kun työnnän keinun omassa tahdissa'],
        ['fast', 'kun työnnän mahdollisimman nopeasti'],
      ],
      lock: peak,
    },
    { text: 'Laske keinun ominaistaajuus: $T=2\\pi\\sqrt{\\frac lg}$ ja $f=\\frac1T$.', key: 'f0', unit: 'Hz' },
    { text: 'Mittaa ainakin neljällä taajuudella. Yhden pitää olla ominaistaajuuden kohdalla ja muiden sen molemmin puolin.', done: peak },
    {
      text: 'Keinuun istuu aikuinen lapsen tilalle. Miten ominaistaajuus muuttuu?',
      key: 'adult',
      options: [
        ['less', 'Se pienenee selvästi.'],
        ['same', 'Se pysyy melkein samana.'],
        ['more', 'Se kasvaa selvästi.'],
      ],
    },
  ],
  Scene: RhythmScene,
  hint: 'Laske ensin jaksonaika sekunteina ja sitten sen käänteisluku. Mittaa tarkasti tämän taajuuden läheltä.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    const f0 = own(s.l)
    return (
      first(
        wrongNumber(s.f0, f0, f0 * 0.025, {
          at: 'f0',
          unit: 'Hz',
          empty: 'Laske ensin keinun jaksonaika.',
          far: `Laske T = 2π√(${fi(s.l, 1)} m : 9,81 m/s²) ja sitten 1/T.`,
          usual: [
            [1 / f0, 'Tämä on jaksonaika. Taajuus on 1/T.', 0.08],
            [f0 * 2 * Math.PI, 'Unohditko luvun 2π?', 0.05],
            [1 / (2 * Math.PI * Math.sqrt(G / s.l)), 'Pituus ja g vaihtoivat paikkaa. Kaavassa on l/g.', 0.003],
          ],
        }),
        !peak(s) && { ok: false, say: s.list.length < 4 ? `Mittaa ainakin neljä taajuutta. Aja jokainen mittaus loppuun. Kokeile myös ${fi(f0, 2)} Hz.` : `Mittaa myös taajuudella ${fi(f0, 2)} Hz ja sen molemmin puolin.` },
        wrongChoice(s.adult, 'same', { at: 'adult', empty: 'Mitkä asiat ovat heilurin jaksonajan kaavassa?', wrong: { less: 'Etsi massa kaavasta T = 2π√(l/g). Onko se siellä?', more: 'Etsi massa kaavasta T = 2π√(l/g). Onko se siellä?' } }),
      ) ?? { ok: true, say: `Keinu heilahtaa korkeimmalle, kun taajuus on ${fi(f0, 2)} Hz, sen oma tahti. Tämä on resonanssi.${s.guess === 'own' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => {
    const f0 = Math.round(own(s.l) * 100) / 100
    return { ...s, guess: s.guess || 'own', f0: fi(own(s.l), 3), list: [f0 - 0.1, f0 - 0.04, f0, f0 + 0.05, f0 + 0.12].map((f) => ({ f: Number(f.toFixed(2)), A: swings(s.l, f) })), f: f0, adult: 'same' }
  },
  vary: (n) => [{ l: 2, f: 0.2 }, { l: 3, f: 0.2 }, { l: 1.8, f: 0.25 }][(n - 1) % 3],
  after: (s) =>
    `$$T=2\\pi\\sqrt{\\frac{${tex(s.l, 1)}\\ \\mathrm m}{9{,}81\\ \\mathrm{m/s^2}}}\\approx${tex(1 / own(s.l), 2)}\\ \\mathrm s$$\n\n$$f_0=\\frac1T\\approx${tex(own(s.l), 2)}\\ \\mathrm{Hz}$$\n\nKun työnnön taajuus on sama kuin ominaistaajuus, jokainen työntö lisää energiaa. Pienikin voima antaa suuren amplitudin. Tämä on [[resonanssi]].\n\nVäärässä tahdissa osa työnnöistä jarruttaa keinua.\n\nInsinööri tarkistaa, että sillan ominaistaajuus ei ole sama kuin kävelyn tai tuulen tahti.`,
  limits: { l: [1.5, 3.2], f: [0.15, 0.55] },
})

// ------------------------------------------------------------------ everything free
type Free = { kind: string; place: string; m: number; k: number; l: number; b: number }
const FALL: { [k: string]: number } = { earth: 9.81, moon: 1.62, mars: 3.71 }
function FreeScene({ s, set }: SceneProps<Free>) {
  const spring = s.kind === 'spring'
  const T = spring ? springTime(s.m, s.k) : pendulumTime(s.l, FALL[s.place] ?? G)
  const run = useRun({ end: 8 })
  const x = (t: number) => swingAt(8, T, s.b, t).x
  return (
    <>
      <SpringGraph x={x} now={run.t} end={8} most={10} m={spring ? s.m : 0.5} whole pendulum={spring ? undefined : s.l} height={280} label={`${spring ? 'Punnus jousessa' : 'Heiluri'}. Jaksonaika on ${fi(T, 2)} sekuntia.`} />
      <RunBar run={run} digits={1} step={0.1} />
      <div className="sim-row spread">
        <Toggle
          label="Laite"
          value={s.kind}
          options={[
            ['spring', 'jousi'],
            ['pendulum', 'heiluri'],
          ]}
          onPick={(kind) => set({ kind })}
        />
        <Toggle
          label="Paikka"
          value={s.place}
          options={[
            ['earth', 'Maa'],
            ['mars', 'Mars'],
            ['moon', 'Kuu'],
          ]}
          onPick={(place) => set({ place })}
        />
      </div>
      <Readings items={[{ label: 'Jaksonaika', value: `${fi(T, 2)} s`, tone: 'v' }, { label: 'Taajuus', value: `${fi(1 / T, 2)} Hz` }]} />
      <div className="sim-sliders">
        {spring ? (
          <>
            <Slider label="Massa" sym="m" unit="kg" value={s.m} min={0.1} max={3} step={0.1} digits={1} {...moves(set, 'm')} />
            <Slider label="Jousivakio" sym="k" unit="N/m" value={s.k} min={5} max={100} step={5} {...moves(set, 'k')} />
          </>
        ) : (
          <Slider label="Langan pituus" sym="l" unit="m" value={s.l} min={0.2} max={2} step={0.05} digits={2} {...moves(set, 'l')} />
        )}
        <Slider label="Vaimennus" unit="1/s" value={s.b} min={0} max={1} step={0.05} digits={2} {...moves(set, 'b')} />
      </div>
    </>
  )
}

export default {
  terms: TERMS['fy5-varahtely'],
  steps: { kuvaaja: graph, voima: pull, jakso: pair, energia: power, resonanssi: rhythm },
  free: {
    text: 'Vie jousi ja heiluri Kuuhun. Kumman jaksonaika muuttuu? Selitä tulos kaavojen avulla. Kokeile myös vaimennusta.',
    start: { kind: 'spring', place: 'earth', m: 0.5, k: 20, l: 1, b: 0 },
    Scene: FreeScene,
  },
  remember: [
    'Jaksonaika $T$ on yhden edestakaisen liikkeen aika. Taajuus on $f=\\frac1T$.',
    'Harmoninen voima $F=-kx$ osoittaa aina kohti tasapainoasemaa.',
    'Jousi: $T=2\\pi\\sqrt{\\frac mk}$. Heiluri: $T=2\\pi\\sqrt{\\frac lg}$. Amplitudi ei vaikuta.',
    'Päissä voima on suurin ja nopeus nolla. Keskellä nopeus on suurin ja voima nolla.',
    'Energia vaihtaa muotoa: $\\frac12kA^2=\\frac12mv_{\\max}^2$.',
    'Resonanssi: pieni voima oikeassa tahdissa antaa suuren amplitudin.',
  ],
  limits: 'Jousen oma massa on nolla. Kitkaa on vain, jos vaimennus on päällä. Heilurin ja keinun kaavat ovat tarkkoja vain, kun heilahdus on pieni.',
} satisfies Lesson
