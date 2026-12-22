import { about, brief, fi, near, num, tex } from '../../format'
import { G } from '../../physics/swing'
import { against, areaTo, forceAt, MOON, pedal, pushUp, weightOn, workOf, workUp, type Course } from '../../physics/work'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, moves, Readings, RunBar, Slider, Toggle } from '../../player/Controls'
import { Arrow } from '../../player/Svg'
import { useRun } from '../../player/useRun'
import { MeasurePlot, Record } from '../../scenes/bench'
import { Angle, HOOK, SledView } from '../../scenes/pull'
import { Cyclist, ForcePlot, Glide, SlopeView, SpringScale, WorkBar } from '../../scenes/work'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

// ------------------------------------------------------------------ 1 · what a spring scale shows
type Hung = { m: number; F: number }
type Spring = { m: number; moon: boolean; went: boolean; list: Hung[]; w: string; what: string }
function SpringScene({ s, set, solved }: SceneProps<Spring>) {
  const F = weightOn(s.m, s.moon ? MOON : G)
  return (
    <>
      <div className="sim-two even">
        <SpringScale m={s.m} F={F} max={50} moon={s.moon} />
        <MeasurePlot x={{ max: 5.5, sym: 'm', unit: 'kg', ticks: [0, 1, 2, 3, 4, 5] }} y={{ max: 55, sym: 'G', unit: 'N', ticks: [0, 10, 20, 30, 40, 50] }} points={s.list.map((p) => [p.m, p.F])} cursor={[s.m, F]} height={280} label={`Kuvaaja: paino massan funktiona. Mittauksia on ${s.list.length}.`} />
      </div>
      <div className="sim-row spread">
        <Toggle label="Paikka" value={s.moon ? 'moon' : 'earth'} options={[['earth', 'Maassa'], ['moon', 'Kuussa']]} onPick={(p) => set({ moon: p === 'moon', went: s.went || p === 'moon' })} />
      </div>
      <Slider label="Punnuksen massa" sym="m" unit="kg" value={s.m} min={0} max={5} step={0.5} digits={1} {...moves(set, 'm')} />
      {!s.moon && <Record list={s.list} now={{ m: s.m, F }} by="m" set={(list) => set({ list })} disabled={solved} />}
    </>
  )
}
const spring = step<Spring>({
  text: 'Jousivaaka mittaa [[voima|voimaa]]. Kun koukkuun ripustetaan punnus, Maa vetää sitä alaspäin. Tämä voima on [[paino]], ja sen tunnus on $\\bar G$.',
  start: { m: 1, moon: false, went: false, list: [], w: '', what: '' },
  tasks: [
    { text: 'Ripusta vaakaan ainakin kolme eri massaa ja tallenna lukemat.', done: (s) => s.list.length >= 3 },
    { text: 'Reppu on liian raskas tälle vaa’alle: sen massa on 7,5 kg. Laske sen paino.', key: 'w', unit: 'N' },
    { text: 'Vie vaaka Kuuhun ja katso, mitä se näyttää.', done: (s) => s.went },
    {
      text: 'Mikä muuttuu, kun reppu viedään Kuuhun?',
      key: 'what',
      options: [
        ['m', 'repun massa'],
        ['G', 'repun paino'],
        ['both', 'sekä massa että paino'],
      ],
    },
  ],
  Scene: SpringScene,
  hint: 'Paino on massa kertaa putoamiskiihtyvyys. Maassa se on 9,81 m/s² ja Kuussa 1,62 m/s².',
  check: (s) => {
    if (s.list.length < 3) return { ok: false, say: `${s.list.length ? `Mittauksia on ${s.list.length}.` : 'Mittauksia ei ole vielä.'} Vaihda massaa ja tallenna lukema.` }
    const w = weightOn(7.5)
    return (
      first(
        wrongNumber(s.w, w, w * 0.02, {
          at: 'w',
          unit: 'N',
          empty: 'Lue kuvaajasta, kuinka suuri on yhden kilogramman paino. Entä 7,5 kilogramman?',
          far: 'Kerro massa luvulla 9,81 m/s².',
          usual: [[7.5, 'Tämä on massa kilogrammoina. Paino on voima, ja sen yksikkö on newton.', 0.1], [7.5 / G, 'Jaoit. Paino on massa **kertaa** g.', 0.02], [weightOn(7.5, MOON), 'Tämä on repun paino Kuussa. Kuinka suuri se on Maassa?', 0.2]],
        }),
        !s.went && { ok: false, say: 'Paino on oikein. Vie nyt vaaka Kuuhun ja katso, mitä lukema tekee.' },
        wrongChoice(s.what, 'G', { at: 'what', empty: 'Onko punnuksessa Kuussa vähemmän ainetta? Mitä vaaka näyttää?', wrong: { m: 'Massa kertoo, kuinka paljon ainetta repussa on. Katoaako ainetta matkalla?', both: 'Vaa’an lukema muuttuu. Mutta muuttuuko aineen määrä repussa?' } }),
      ) ?? { ok: true, say: `Repun paino on Maassa ${fi(w, 1)} N ja Kuussa vain ${fi(weightOn(7.5, MOON), 1)} N. Massa on molemmissa 7,5 kg.` }
    )
  },
  solve: (s) => ({ ...s, m: 4, moon: true, went: true, list: [1, 2, 3, 4].map((m) => ({ m, F: weightOn(m) })), w: '73,6', what: 'G' }),
  after: '$$G=mg=7{,}5\\ \\mathrm{kg}\\cdot9{,}81\\ \\frac{\\mathrm m}{\\mathrm{s^2}}\\approx73{,}6\\ \\mathrm N$$\n\nPaino on voima, ja sillä on suunta: alaspäin. Massan yksikkö on kilogramma, painon yksikkö newton.\n\nKuvaaja on suora origon kautta. Sen kulmakerroin on $g$: Maassa 9,81 N kilogrammaa kohti.',
  limits: { m: [0, 5] },
})

// ------------------------------------------------------------------ 2 · which way does the force have to point?
type Aim = { F: number; s: number; deg: number; seen: string[]; bag: string; brake: string }
const kindOf = (deg: number) => {
  const c = Math.cos((deg * Math.PI) / 180)
  return Math.abs(c) < 0.01 ? 'zero' : c < 0 ? 'minus' : deg % 360 === 0 ? 'most' : 'some'
}
function AimScene({ s, set, solved }: SceneProps<Aim>) {
  const run = useRun({ end: 3, at: 0 })
  const angle = Math.min(s.deg, 360 - s.deg)
  return (
    <>
      <Glide u={run.t / 3} s={s.s} deg={s.deg} F={s.F} onAim={solved ? undefined : (deg, live) => set(live ? { deg } : { deg, seen: [...new Set([...s.seen, kindOf(deg)])] }, live)} />
      <RunBar run={run} step={0.5} scale={1} />
      <WorkBar W={workOf(s.F, s.s, s.deg) * (run.t > 0 ? run.t / 3 : 1)} max={s.F * s.s} label={run.t > 0 && run.t < 3 ? 'Voiman tekemä työ tähän asti' : 'Voiman tekemä työ koko matkalla'} />
      <Readings items={[{ label: 'Voiman ja liikkeen välinen kulma', value: `${fi(angle)}°` }]} />
    </>
  )
}
const aim = step<Aim>({
  text: 'Laatikko liukuu jäällä oikealle. Siihen vaikuttaa 40 newtonin voima. [[työ|Työ]] kertoo, kuinka paljon energiaa voima siirtää laatikkoon. Käännä voimaa ja katso, miten työ muuttuu.',
  start: { F: 40, s: 5, deg: 45, seen: [], bag: '', brake: '' },
  tasks: [
    { text: 'Etsi suunta, jossa voiman tekemä työ on suurin.', done: (s) => s.seen.includes('most') },
    { text: 'Etsi suunta, jossa työ on nolla.', done: (s) => s.seen.includes('zero') },
    { text: 'Etsi suunta, jossa työ on negatiivinen.', done: (s) => s.seen.includes('minus') },
    {
      text: 'Kannat laukkua vaakasuoralla lattialla. Millaista työtä kannattava voima tekee?',
      key: 'bag',
      options: [
        ['plus', 'positiivista'],
        ['zero', 'ei työtä'],
        ['minus', 'negatiivista'],
      ],
    },
    {
      text: 'Kitka jarruttaa kelkkaa. Millaista työtä kitka tekee?',
      key: 'brake',
      options: [
        ['plus', 'positiivista'],
        ['zero', 'ei työtä'],
        ['minus', 'negatiivista'],
      ],
    },
  ],
  Scene: AimScene,
  hint: 'Vertaa voiman suuntaa liikkeen suuntaan. Auttaako voima liikettä, jarruttaako se vai onko se kohtisuorassa?',
  check: (s) => {
    const left = { most: 'Käännä voima niin, että se auttaa liikettä mahdollisimman paljon.', zero: 'Etsi vielä suunta, jossa voima ei auta eikä jarruta.', minus: 'Etsi vielä suunta, jossa voima jarruttaa.' }
    for (const k of ['most', 'zero', 'minus'] as const) if (!s.seen.includes(k)) return { ok: false, say: left[k] }
    return (
      first(
        wrongChoice(s.bag, 'zero', { at: 'bag', empty: 'Mihin suuntaan käsi vetää laukkua? Mihin suuntaan laukku liikkuu?', wrong: { plus: 'Käsi vetää ylöspäin. Liikkuuko laukku ylöspäin?', minus: 'Jarruttaako ylöspäin vetävä käsi laukun liikettä?' } }),
        wrongChoice(s.brake, 'minus', { at: 'brake', empty: 'Mihin suuntaan kitka vaikuttaa, kun kelkka liukuu oikealle?', wrong: { plus: 'Lisääkö vai vähentääkö kitka kelkan energiaa?', zero: 'Kitka on liikettä vastaan. Onko kulma silloin 90 astetta?' } }),
      ) ?? { ok: true, say: 'Voima samaan suuntaan: positiivinen työ. Kohtisuora voima: ei työtä. Voima liikettä vastaan: negatiivinen työ.' }
    )
  },
  solve: (s) => ({ ...s, deg: 0, seen: ['most', 'zero', 'minus'], bag: 'zero', brake: 'minus' }),
  after:
    'Vain liikkeen suuntainen voima tekee työtä:\n\n- Kulma 0°: voima auttaa liikettä, ja kappale saa energiaa.\n- Kulma 90°: voima on [[kohtisuora]] liikettä vastaan. Työ on nolla.\n- Kulma 180°: voima jarruttaa, ja kappale menettää energiaa.\n\nJos kappale ei liiku lainkaan, työ on nolla, vaikka voima olisi suuri. Kun pitelet painoa paikallaan, lihaksesi väsyvät, mutta et tee painoon työtä.',
  limits: { deg: [0, 360] },
})

// ------------------------------------------------------------------ 3 · a rope at an angle
type Rope = { F: number; deg: number; s: number; ran: boolean; part: string; W: string; flat: string }
const partOf = (s: Rope) => workOf(s.F, 1, s.deg)
const RAD = 180 / Math.PI
function RopeScene({ s, set, solved }: SceneProps<Rope>) {
  const run = useRun({ end: 5, at: s.ran ? 5 : 0, onEnd: () => set({ ran: true }) })
  const u = run.t / 5
  const open = solved || about(num(s.part, 'N'), partOf(s), 0.02)
  return (
    <>
      <SledView deg={s.deg} x={0.24 + 0.3 * u} height={250} label={`Pulkkaa vedetään köydellä, joka on ${fi(s.deg)} asteen kulmassa. Pulkka on liikkunut ${fi(u * s.s, 1)} metriä.`}>
        {(at, k) => {
          const [x, y] = at(...HOOK)
          const a = s.deg / RAD
          const len = 92 * k
          return (
            <>
              <Angle x={x} y={y} deg={s.deg} />
              {open && <Arrow x={x} y={y} dx={Math.cos(a) * len} dy={0} kind="pull" thin />}
              <Arrow x={x} y={y} dx={Math.cos(a) * len} dy={-Math.sin(a) * len} kind="pull" label="F" at="side" />
            </>
          )
        }}
      </SledView>
      <RunBar run={run} step={0.5} />
      <Readings
        items={[
          { label: 'Kuljettu matka', value: `${fi(u * s.s, 1)} m` },
          { label: 'Vetovoiman työ', value: solved ? `${fi(workOf(s.F, u * s.s, s.deg))} J` : '? J' },
        ]}
      />
      <Fixed items={[`vetovoima ${fi(s.F)} N`, `kulma ${fi(s.deg)}°`, `matka ${fi(s.s)} m`]} />
    </>
  )
}
const rope = step<Rope>({
  text: 'Vedät pulkkaa köydellä, joka on vinossa. Voimasta vain liikkeen suuntainen osa tekee työtä. Kuinka suuri työ on?',
  start: { F: 60, deg: 25, s: 20, ran: false, part: '', W: '', flat: '' },
  tasks: [
    { text: 'Vedä pulkkaa koko matka.', done: (s) => s.ran },
    { text: 'Kuinka suuri on vetovoiman liikkeen suuntainen osa?', key: 'part', unit: 'N' },
    { text: 'Laske vetovoiman tekemä työ koko matkalla.', key: 'W', unit: 'J' },
    {
      text: 'Köysi käännetään vaakasuoraan, ja voima on yhtä suuri. Miten työ muuttuu?',
      key: 'flat',
      options: [
        ['more', 'Se kasvaa.'],
        ['same', 'Se pysyy samana.'],
        ['less', 'Se pienenee.'],
      ],
    },
  ],
  Scene: RopeScene,
  hint: 'Liikkeen suuntainen osa on kulman viereinen sivu, joten tarvitset kosinia.',
  check: (s) => {
    if (!s.ran) return { ok: false, say: 'Vedä pulkka ensin koko matka.' }
    const [part, W] = [partOf(s), workOf(s.F, s.s, s.deg)]
    const radians = Math.cos(s.deg)
    return (
      first(
        wrongNumber(s.part, part, part * 0.012, {
          at: 'part',
          unit: 'N',
          empty: 'Piirrä suorakulmainen kolmio. Vetovoima on hypotenuusa. Mikä sivu on liikkeen suuntaan?',
          far: `Laske ${fi(s.F)} N · cos ${fi(s.deg)}°.`,
          usual: [
            [s.F * Math.sin(s.deg / RAD), 'Laskit pystysuoran osan. Liikkeen suuntainen osa on kulman viereinen sivu.', 0.6],
            [s.F * radians, 'Laskimesi on luultavasti radiaaneilla. Vaihda se asteille.', 0.3],
            [s.F, 'Köysi on vinossa. Vaikuttaako koko voima liikkeen suuntaan?', 0.3],
          ],
        }),
        wrongNumber(s.W, W, W * 0.015, {
          at: 'W',
          unit: 'J',
          empty: 'Kerro liikkeen suuntainen osa matkalla.',
          far: `Työ on liikkeen suuntainen voima ${fi(part, 1)} N kertaa matka ${fi(s.s)} m.`,
          usual: [
            [s.F * s.s, 'Kerroit koko voiman matkalla. Vain liikkeen suuntainen osa tekee työtä.', 10],
            [s.F * s.s * Math.sin(s.deg / RAD), 'Käytit siniä. Liikkeen suuntainen osa saadaan kosinilla.', 6],
            [W / 1000, 'Tämä on työ kilojouleina. Kirjoita se jouleina.', 0.02],
          ],
        }),
        wrongChoice(s.flat, 'more', { at: 'flat', empty: 'Kuinka suuri osa voimasta on liikkeen suuntaan, kun kulma on 0°?', wrong: { same: 'Voima on yhtä suuri, mutta sen suunta muuttuu. Kuinka suuri on cos 0°?', less: 'Kun kulma pienenee, kosini kasvaa. Mitä liikkeen suuntaiselle osalle tapahtuu?' } }),
      ) ?? { ok: true, say: `Vinolla köydellä työ on noin ${fi(W)} J. Vaakasuoralla köydellä se olisi ${fi(s.F * s.s)} J.` }
    )
  },
  solve: (s) => ({ ...s, ran: true, part: fi(partOf(s), 1), W: fi(workOf(s.F, s.s, s.deg)), flat: 'more' }),
  vary: (n) => [{ F: 80, deg: 35, s: 12 }, { F: 45, deg: 20, s: 30 }, { F: 70, deg: 40, s: 25 }][(n - 1) % 3],
  after: (s) =>
    `$$W=Fs\\cos\\alpha$$\n\n$$W=${tex(s.F)}\\ \\mathrm N\\cdot${tex(s.s)}\\ \\mathrm m\\cdot\\cos${tex(s.deg)}^\\circ\\approx${tex(workOf(s.F, s.s, s.deg))}\\ \\mathrm J$$\n\nTyön yksikkö on joule: $1\\ \\mathrm J=1\\ \\mathrm N\\cdot\\mathrm m$.\n\nKöyden pystysuora osa ei tee työtä, koska pulkka ei liiku ylöspäin. Se kuitenkin keventää pulkkaa, joten kitka pienenee.\n\nVaro virhettä: tarkista, että laskin käyttää asteita.`,
  limits: { F: [5, 200], deg: [0, 80], s: [1, 200] },
})

// ------------------------------------------------------------------ 4 · the area under the line
type Area = { c: Course; s: number; one: string; all: string }
const flat = (s: Area) => s.c[1][0]
const far = (s: Area) => s.c[s.c.length - 1][0]
function AreaScene({ s, set, solved }: SceneProps<Area>) {
  const [a, b] = [areaTo(s.c, flat(s)), areaTo(s.c, far(s))]
  const right = [about(num(s.one, 'J'), a, 0.02), about(num(s.all, 'J'), b, 0.02)]
  const W = areaTo(s.c, s.s)
  const show = solved || (right[0] && right[1]) || (right[0] && s.s <= flat(s))
  return (
    <>
      <ForcePlot course={s.c} s={s.s} x={{ max: Math.ceil(far(s)) + 0.5, sym: 's', unit: 'm', ticks: Array.from({ length: Math.ceil(far(s)) + 1 }, (_, i) => i) }} y={{ max: 60, sym: 'F', unit: 'N', ticks: [0, 10, 20, 30, 40, 50, 60] }} label={`Kuvaaja: voima matkan funktiona. Voima on ensin ${fi(s.c[0][1])} newtonia. ${brief(flat(s))} metrin jälkeen se pienenee tasaisesti nollaan, kun matka on ${brief(far(s))} metriä.`} />
      <Slider label="Kärry on kulkenut" sym="s" unit="m" value={s.s} min={0} max={far(s)} step={0.5} digits={1} {...moves(set, 's')} />
      <Readings
        items={[
          { label: 'Voima nyt', value: `${fi(forceAt(s.c, s.s))} N` },
          { label: 'Väritetty pinta-ala', value: show ? `${fi(W)} J` : '? J' },
        ]}
      />
    </>
  )
}
const area = step<Area>({
  text: 'Työnnät kärryä. Aluksi voima on vakio, sitten se pienenee tasaisesti nollaan. Kaava $W=Fs$ ei enää riitä, koska voima muuttuu. Työ löytyy kuvaajasta.',
  start: { c: [[0, 40], [3, 40], [7, 0]], s: 0, one: '', all: '' },
  tasks: [
    { text: 'Siirrä kärryä ja katso, miten pinta-ala kasvaa.', done: (s) => s.s >= far(s) - 0.01 || about(num(s.all, 'J'), areaTo(s.c, far(s)), 0.02) },
    { text: 'Kuinka suuri työ on matkalla, jolla voima on vakio?', key: 'one', unit: 'J' },
    { text: 'Kuinka suuri työ on koko matkalla?', key: 'all', unit: 'J' },
  ],
  Scene: AreaScene,
  hint: 'Jaa alue suorakulmioon ja kolmioon. Kolmion pinta-ala on kanta kertaa korkeus jaettuna kahdella.',
  check: (s) => {
    const [a, b] = [areaTo(s.c, flat(s)), areaTo(s.c, far(s))]
    const F = s.c[0][1]
    return (
      first(
        s.s === 0 && !s.one.trim() && { ok: false, say: 'Siirrä kärryä liukusäätimellä ja katso, mikä alue kuvaajassa värittyy.' },
        wrongNumber(s.one, a, a * 0.015, {
          at: 'one',
          unit: 'J',
          empty: `Voima on vakio, ${fi(F)} N, kun matka on 0–${brief(flat(s))} m. Mikä kuvio kuvaajan alla on?`,
          far: 'Tämä alue on suorakulmio. Laske sen pinta-ala: korkeus on voima, leveys on matka.',
          usual: [[F, 'Tämä on voima. Kerro se matkalla.', 0.5]],
        }),
        wrongNumber(s.all, b, b * 0.015, {
          at: 'all',
          unit: 'J',
          empty: 'Suorakulmion jälkeen kuvaajan alla on kolmio. Laske sekin ja summaa alueet.',
          far: `Suorakulmio on ${fi(a)} J. Laske kolmio: kanta ${brief(far(s) - flat(s))} m ja korkeus ${fi(F)} N.`,
          usual: [
            [F * far(s), 'Voima ei ole koko ajan yhtä suuri. Mikä kuvio on kuvaajan loppuosan alla?', 1],
            [b - a, 'Tämä on vain kolmio. Lisää siihen suorakulmio.', 1],
            [a, 'Tämä on vain suorakulmio. Lisää siihen kolmio.', 1],
            [(F * far(s)) / 2, 'Laskit koko alueen kolmiona. Alkuosa on suorakulmio.', 1],
          ],
        }),
      ) ?? { ok: true, say: `Suorakulmio ${fi(a)} J ja kolmio ${fi(b - a)} J ovat yhteensä ${fi(b)} J.` }
    )
  },
  solve: (s) => ({ ...s, s: far(s), one: fi(areaTo(s.c, flat(s))), all: fi(areaTo(s.c, far(s))) }),
  vary: (n) => [{ c: [[0, 50], [2, 50], [8, 0]] as Course }, { c: [[0, 30], [4, 30], [6, 0]] as Course }, { c: [[0, 55], [2, 55], [4, 0]] as Course }][(n - 1) % 3],
  after: (s) => {
    const [a, b, F] = [areaTo(s.c, flat(s)), areaTo(s.c, far(s)), s.c[0][1]]
    return `Työ on voima–matka-kuvaajan [[fysikaalinen pinta-ala]]:\n\n$$W_1=${tex(F)}\\ \\mathrm N\\cdot${brief(flat(s))}\\ \\mathrm m=${tex(a)}\\ \\mathrm J$$\n\n$$W_2=\\frac{${brief(far(s) - flat(s))}\\ \\mathrm m\\cdot${tex(F)}\\ \\mathrm N}{2}=${tex(b - a)}\\ \\mathrm J$$\n\n$$W=W_1+W_2=${tex(b)}\\ \\mathrm J$$\n\nPinta-alan yksikkö tulee akseleista: $\\mathrm N\\cdot\\mathrm m=\\mathrm J$.\n\nSama toimii jousella. Kun jousta venytetään, voima kasvaa nollasta tasaisesti, ja työ on kolmion pinta-ala.`
  },
  limits: { s: [0, 12] },
})

// ------------------------------------------------------------------ 5 · does a ramp save work?
type Push = { L: number; F: number; W: number }
type Ramp = { m: number; h: number; L: number; R: number; list: Push[]; guess: string; free: string; rough: string }
const load = (s: Ramp) => ({ m: s.m, h: s.h, L: s.L, R: 0 })
const lift = (s: Ramp) => s.m * G * s.h
const LONG = 4
const twice = (list: Push[]) => list.some((p) => list.some((q) => near(q.L, 2 * p.L, 0.01)))
function RampScene({ s, set, solved }: SceneProps<Ramp>) {
  const run = useRun({ end: 3 })
  const F = pushUp(load(s))
  const done = solved || about(num(s.free, 'J'), lift(s), 0.02)
  return (
    <>
      <SlopeView L={s.L} h={s.h} u={run.t / 3} m={s.m} F={F} />
      <RunBar run={run} step={0.5} />
      <Slider label="Luiskan pituus" sym="L" unit="m" value={s.L} min={1.5} max={6} step={0.5} digits={1} disabled={solved || !s.guess} {...moves(set, 'L')} />
      <Readings
        items={[
          { label: 'Työntövoima ilman kitkaa', value: `${fi(F)} N` },
          { label: 'Työ', value: done ? `${fi(workUp(load(s)))} J` : '? J' },
        ]}
      />
      <Fixed items={[`massa ${fi(s.m)} kg`, `korkeus ${fi(s.h, 1)} m`]} />
      <Record list={s.list} now={{ L: s.L, F, W: workUp(load(s)) }} by="L" set={(list) => set({ list })} disabled={solved || !s.guess} />
      {s.list.length > 0 && (
        <p className="sim-list-of" aria-label="Tallennetut mittaukset">
          {s.list.map((p) => (
            <span key={p.L}>
              {fi(p.L, 1)} m: {fi(p.F)} N
            </span>
          ))}
        </p>
      )}
    </>
  )
}
const ramp = step<Ramp>({
  text: 'Laatikko pitää saada lavalle. Voit työntää sen ylös [[luiska|luiskaa]] pitkin. Säästätkö silloin voimaa? Entä työtä?',
  start: { m: 60, h: 1.2, L: 2, R: 50, list: [], guess: '', free: '', rough: '' },
  tasks: [
    {
      text: 'Ennusta: luiska on kaksi kertaa pidempi, eikä kitkaa ole. Kuinka suuri voima tarvitaan?',
      key: 'guess',
      options: [
        ['same', 'yhtä suuri'],
        ['half', 'puolet'],
        ['double', 'kaksinkertainen'],
      ],
      lock: (s) => s.list.length > 0,
    },
    { text: 'Testaa: tallenna voima, kun luiskan pituus on 2,0 m ja 4,0 m.', done: (s) => twice(s.list) },
    { text: 'Kuinka suuri työ on, kun kitkaa ei ole?', key: 'free', unit: 'J' },
    { text: 'Nyt luiskassa on kitkaa 50 N, ja sen pituus on 4,0 m. Kuinka suuren työn teet?', key: 'rough', unit: 'J' },
  ],
  Scene: RampScene,
  hint: 'Työ on voima kertaa matka. Laske se molemmilla luiskoilla ja vertaa. Kitkaa vastaan tehdään lisää työtä.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!twice(s.list)) return { ok: false, say: s.list.length ? 'Tallenna vielä voima kaksi kertaa pidemmällä luiskalla.' : 'Tallenna voima, kun luiskan pituus on 2,0 m.' }
    const [free, rough] = [lift(s), lift(s) + s.R * LONG]
    return (
      first(
        wrongNumber(s.free, free, free * 0.015, {
          at: 'free',
          unit: 'J',
          empty: 'Kerro työntövoima luiskan pituudella. Tee se molemmille luiskoille.',
          far: `Kerro voima ja luiskan pituus. Voit myös laskea mgh: massa ${fi(s.m)} kg, korkeus ${fi(s.h, 1)} m.`,
          usual: [[s.m * s.h, 'Kaavassa on myös g = 9,81 m/s².', 1], [s.m * G * LONG, 'Kerroit painon luiskan pituudella. Paino vaikuttaa alaspäin, ei luiskan suuntaan.', 20], [s.m * G * 2, 'Kerroit painon luiskan pituudella. Paino vaikuttaa alaspäin, ei luiskan suuntaan.', 20]],
        }),
        wrongNumber(s.rough, rough, rough * 0.012, {
          at: 'rough',
          unit: 'J',
          empty: `Ilman kitkaa työ on ${fi(free)} J. Kuinka paljon lisää tarvitaan, kun kitka 50 N vaikuttaa 4,0 metrin matkalla?`,
          far: 'Lisää työhön kitkan osuus: 50 N kertaa 4,0 m.',
          usual: [
            [free, 'Tämä on työ ilman kitkaa. Kuinka paljon lisää kitka vaatii?', 5],
            [free + s.R, 'Lisäsit voiman työhön. Kerro kitka ensin matkalla.', 4],
            [s.R * LONG, 'Tämä on vain kitkan osuus. Lisää siihen nosto.', 4],
            [free - s.R * LONG, 'Auttaako kitka sinua, kun työnnät ylöspäin?', 5],
          ],
        }),
      ) ?? { ok: true, say: `Pitkä luiska puolittaa voiman, mutta työ on sama ${fi(free)} J. Kitkan kanssa työ kasvaa: ${fi(rough)} J.${s.guess === 'half' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, L: 4, list: [2, 4].map((L) => ({ L, F: pushUp({ ...load(s), L }), W: lift(s) })), guess: s.guess || 'half', free: fi(lift(s)), rough: fi(lift(s) + s.R * LONG) }),
  after: (s) =>
    `Ilman kitkaa työ on sama jokaisella luiskalla:\n\n$$W=mgh=${tex(s.m)}\\ \\mathrm{kg}\\cdot9{,}81\\ \\frac{\\mathrm m}{\\mathrm{s^2}}\\cdot${tex(s.h, 1)}\\ \\mathrm m\\approx${tex(lift(s))}\\ \\mathrm J$$\n\nLuiska jakaa työn pidemmälle matkalle, joten voima on pienempi. Mitään ei kuitenkaan saada ilmaiseksi.\n\nKitkan kanssa työtä on enemmän:\n\n$$W=${tex(lift(s))}\\ \\mathrm J+${tex(s.R)}\\ \\mathrm N\\cdot4{,}0\\ \\mathrm m\\approx${tex(lift(s) + s.R * LONG)}\\ \\mathrm J$$\n\nLisätyö muuttuu lämmöksi. Luiskasta on silti hyötyä: pieni voima riittää.`,
  limits: { L: [1.5, 6], m: [10, 200], h: [0.5, 1.4], R: [0, 200] },
})

// ------------------------------------------------------------------ 6 · power = force · speed
type Bike = { kmh: number; R: string; P: string; guess: string; tried: boolean }
const AT = 27
function BikeScene({ s, set, solved }: SceneProps<Bike>) {
  const v = s.kmh / 3.6
  const open = solved || about(num(s.P, 'W'), pedal(AT / 3.6), 0.025)
  return (
    <>
      <Cyclist v={v} R={against(v)} />
      <Slider label="Nopeus" sym="v" unit="km/h" value={s.kmh} min={9} max={45} step={1} nudge={3} disabled={solved} onLive={(kmh) => set({ kmh }, true)} onDone={(kmh) => set({ kmh, tried: s.tried || (open && kmh >= 36) })} />
      <Readings
        items={[
          { label: 'Vastusvoimat', value: `${fi(against(v), 1)} N`, tone: 'i' },
          { label: 'Pyöräilijän teho', value: open ? `${fi(pedal(v))} W` : '? W' },
        ]}
      />
    </>
  )
}
const bike = step<Bike>({
  text: 'Pyöräilijä ajaa tasaista nopeutta. Silloin eteenpäin vievä voima on yhtä suuri kuin vastusvoimat. Teho on työ sekunnissa: $P=\\frac Wt=\\frac{Fs}t=Fv$.',
  start: { kmh: 15, R: '', P: '', guess: '', tried: false },
  tasks: [
    { text: 'Aja nopeudella 27 km/h. Kuinka suuret vastusvoimat ovat?', key: 'R', unit: 'N' },
    { text: 'Laske pyöräilijän teho tällä nopeudella.', key: 'P', unit: 'W' },
    { text: 'Aja nyt vähintään 36 km/h ja vertaa tehoa.', done: (s) => s.tried },
    {
      text: 'Miksi teho kasvaa niin paljon, kun nopeus kasvaa?',
      key: 'guess',
      options: [
        ['v', 'Koska vain nopeus kasvaa.'],
        ['both', 'Koska sekä nopeus että ilmanvastus kasvavat.'],
        ['m', 'Koska pyöräilijän massa kasvaa.'],
      ],
    },
  ],
  Scene: BikeScene,
  hint: 'Muunna nopeus ensin yksikköön m/s: jaa luvulla 3,6. Kerro sitten voimalla.',
  check: (s) => {
    const v = AT / 3.6
    const [R, P] = [against(v), pedal(v)]
    return (
      first(
        wrongNumber(s.R, R, 0.3, { at: 'R', unit: 'N', empty: 'Säädä nopeudeksi 27 km/h ja lue vastusvoimat.', far: 'Säädä nopeudeksi tasan 27 km/h ja lue vastusvoimat uudelleen.' }),
        wrongNumber(s.P, P, P * 0.025, {
          at: 'P',
          unit: 'W',
          empty: 'Voima on yhtä suuri kuin vastusvoimat. Kerro se nopeudella, jonka yksikkö on m/s.',
          far: `Voima on ${fi(R, 1)} N. Nopeus 27 km/h on yksikössä m/s 27 : 3,6.`,
          usual: [
            [R * AT, 'Nopeus on yksikössä km/h. Muunna se ensin yksikköön m/s.', 8],
            [R * AT * 3.6, 'Kerroit luvulla 3,6. Kun muunnat km/h → m/s, jaa.', 20],
            [R / v, 'Jaoit voiman nopeudella. Teho on voima **kertaa** nopeus.', 0.1],
          ],
        }),
        !s.tried && { ok: false, say: 'Teho on oikein. Aja nyt vähintään 36 km/h ja katso, kuinka paljon tehoa tarvitaan.' },
        wrongChoice(s.guess, 'both', { at: 'guess', empty: 'Vertaa kahta lukua nopeuksilla 27 km/h ja 36 km/h: vastusvoimat ja teho.', wrong: { v: 'Katso myös vastusvoimia. Pysyvätkö ne samoina?', m: 'Muuttuuko pyöräilijä raskaammaksi, kun hän ajaa nopeammin?' } }),
      ) ?? { ok: true, say: `Nopeudella 27 km/h teho on ${fi(P)} W ja nopeudella 36 km/h jo ${fi(pedal(10))} W. Molemmat tekijät kasvavat: voima ja nopeus.` }
    )
  },
  solve: (s) => ({ ...s, kmh: 36, R: fi(against(AT / 3.6), 1), P: fi(pedal(AT / 3.6)), guess: 'both', tried: true }),
  after: () => {
    const v = AT / 3.6
    return `$$v=\\frac{27}{3{,}6}\\ \\frac{\\mathrm m}{\\mathrm s}=7{,}5\\ \\frac{\\mathrm m}{\\mathrm s}$$\n\n$$P=Fv=${tex(against(v), 1)}\\ \\mathrm N\\cdot7{,}5\\ \\frac{\\mathrm m}{\\mathrm s}\\approx${tex(pedal(v))}\\ \\mathrm W$$\n\nKaava $P=Fv$ pätee, kun voima ja nopeus ovat samaan suuntaan.\n\nVoima ei ole nolla, vaikka nopeus on vakio: ilman polkemista vastusvoimat pysäyttäisivät pyörän.`
  },
  limits: { kmh: [9, 45] },
})

// ------------------------------------------------------------------ everything free
type Free = { F: number; deg: number; s: number }
function FreeScene({ s, set }: SceneProps<Free>) {
  const run = useRun({ end: 3 })
  const W = workOf(s.F, s.s, s.deg)
  return (
    <>
      <Glide u={run.t / 3} s={s.s} deg={s.deg} F={s.F} onAim={(deg, live) => set({ deg }, live)} />
      <RunBar run={run} step={0.5} />
      <WorkBar W={W} max={2000} label="Voiman tekemä työ koko matkalla" />
      <ForcePlot course={[[0, workOf(s.F, 1, s.deg)], [s.s, workOf(s.F, 1, s.deg)]]} s={(run.t / 3) * s.s} x={{ max: 10, sym: 's', unit: 'm', ticks: [0, 2, 4, 6, 8, 10] }} y={{ min: -200, max: 200, sym: 'F', unit: 'N', ticks: [-200, -100, 0, 100, 200] }} height={220} label={`Kuvaaja: voiman liikkeen suuntainen osa matkan funktiona, ${fi(workOf(s.F, 1, s.deg))} newtonia.`} />
      <div className="sim-sliders">
        <Slider label="Voima" sym="F" unit="N" value={s.F} min={10} max={200} step={5} nudge={10} {...moves(set, 'F')} />
        <Slider label="Matka" sym="s" unit="m" value={s.s} min={1} max={10} step={0.5} nudge={1} digits={1} {...moves(set, 's')} />
        <Slider label="Kulma" unit="°" value={Math.min(s.deg, 360 - s.deg)} min={0} max={180} step={5} nudge={15} {...moves(set, 'deg')} />
      </div>
    </>
  )
}

export default {
  terms: TERMS['fy3-tyo'],
  steps: { jousi: spring, suunta: aim, koysi: rope, ala: area, luiska: ramp, pyora: bike },
  free: {
    text: 'Muuta voimaa, matkaa ja kulmaa. Kokeile: millä kulmalla työ on tasan puolet suurimmasta? Milloin pinta-ala on akselin alapuolella?',
    start: { F: 100, deg: 30, s: 6 },
    Scene: FreeScene,
  },
  remember: [
    'Paino on voima: $G=mg$. Massa on sama kaikkialla, paino ei.',
    'Työ: $W=Fs\\cos\\alpha$. Vain liikkeen suuntainen voima tekee työtä.',
    'Kohtisuora voima ei tee työtä. Liikettä jarruttava voima tekee negatiivista työtä.',
    'Työ on voima–matka-kuvaajan pinta-ala.',
    'Teho: $P=\\frac Wt$. Kun voima ja nopeus ovat samaan suuntaan, $P=Fv$.',
  ],
  limits: 'Laatikko liukuu jäällä koko matkan samalla tavalla, vaikka voima kääntyy: malli näyttää vain yhden voiman työn. Pyöräilijän vastusvoimat on laskettu yksinkertaisella kaavalla, ilman tuulta ja mäkiä.',
} satisfies Lesson
