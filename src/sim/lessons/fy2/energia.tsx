import { useMemo } from 'react'
import { about, fi, num, tex } from '../../format'
import { bounceAt, kinetic, potential, top, topTime } from '../../physics/energy'
import { hills, momentAt, ride, whenAt, type Track } from '../../physics/track'
import { G } from '../../physics/swing'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, moves, Readings, RunBar, Slider, Toggle } from '../../player/Controls'
import { useRun } from '../../player/useRun'
import { MeasurePlot, Record } from '../../scenes/bench'
import { BallDrop, EnergyBars, EnergyChain, EnergyFlow, Hoist, Plant, TrackView, type Kind } from '../../scenes/energy'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

// ------------------------------------------------------------------ 1 · from the lake to the lamp
type Chain = { open: boolean; up: string; down: string; lamp: string }
function ChainScene({ s, set, solved }: SceneProps<Chain>) {
  const known: (Kind | undefined)[] = [s.up === 'p' ? 'p' : undefined, s.down === 'k' ? 'k' : undefined, solved ? 'e' : undefined, s.lamp === 'both' ? 'l' : undefined]
  return (
    <>
      <Plant
        open={s.open}
        tags={known}
        label={`Vesivoimala: järvi, putki, turbiini, generaattori ja lamppu. Luukku on ${s.open ? 'auki: vesi virtaa, turbiini pyörii ja lamppu palaa' : 'kiinni: mikään ei liiku, ja lamppu on sammunut'}.`}
      />
      <div className="sim-row center">
        <button type="button" className="btn" onClick={() => set({ open: !s.open })}>
          {s.open ? 'Sulje luukku' : 'Avaa luukku'}
        </button>
      </div>
      <EnergyChain
        list={[
          { at: 'järvi', kind: known[0] },
          { at: 'putken alapää', kind: known[1] },
          { at: 'johto', kind: known[2] },
          { at: 'lamppu', kind: known[3], name: 'valo ja lämpö' },
        ]}
      />
    </>
  )
}
const chain = step<Chain>({
  text: 'Järven vesi on korkealla. Kun luukku avataan, vesi virtaa putkea pitkin alas. Vesi pyörittää turbiinia, ja generaattori tekee sähköä. [[energia|Energia]] muuttaa matkalla muotoaan.',
  start: { open: false, up: '', down: '', lamp: '' },
  tasks: [
    { text: 'Avaa luukku ja seuraa energian matkaa.', done: (s) => s.open },
    {
      text: 'Mitä energiaa järven vedellä on?',
      key: 'up',
      options: [
        ['k', 'liike-energiaa'],
        ['p', 'potentiaalienergiaa'],
        ['c', 'kemiallista energiaa'],
      ],
    },
    {
      text: 'Mitä energiaa vedellä on putken alapäässä?',
      key: 'down',
      options: [
        ['p', 'potentiaalienergiaa'],
        ['e', 'sähköenergiaa'],
        ['k', 'liike-energiaa'],
      ],
    },
    {
      text: 'Mitä lamppu antaa?',
      key: 'lamp',
      options: [
        ['light', 'vain valoa'],
        ['both', 'valoa ja lämpöä'],
        ['el', 'sähköä'],
      ],
    },
  ],
  Scene: ChainScene,
  hint: 'Kysy joka kohdassa kaksi asiaa: Onko kappale korkealla? Liikkuuko se?',
  check: (s) => {
    if (!s.open) return { ok: false, say: 'Luukku on kiinni, joten mitään ei tapahdu. Avaa se ensin.' }
    return (
      first(
        wrongChoice(s.up, 'p', { at: 'up', empty: 'Katso järveä. Mitä erityistä veden paikassa on?', wrong: { k: 'Järven vesi on melkein paikallaan. Mitä erityistä sen paikassa on?', c: 'Kemiallista energiaa on aineissa, jotka palavat tai reagoivat. Palaako vesi?' } }),
        wrongChoice(s.down, 'k', { at: 'down', empty: 'Katso putken alapäätä. Mitä vesi tekee siellä?', wrong: { p: 'Onko vesi enää korkealla? Mitä se tekee juuri ennen turbiinia?', e: 'Sähköä syntyy vasta generaattorissa. Mitä vesi tekee ennen sitä?' } }),
        wrongChoice(s.lamp, 'both', { at: 'lamp', empty: 'Mitä lampusta tulee ulos, kun se palaa?', wrong: { light: 'Lamppu on palanut tunnin. Miltä se tuntuu kädessä?', el: 'Sähkö tulee lamppuun johtoa pitkin. Mitä lampusta tulee ulos?' } }),
      ) ?? { ok: true, say: 'Potentiaalienergia → liike-energia → sähköenergia → valo ja lämpö.' }
    )
  },
  solve: (s) => ({ ...s, open: true, up: 'p', down: 'k', lamp: 'both' }),
  after:
    'Tällainen ketju on [[energiaketju]]. Energiaa ei synny missään kohdassa lisää. Se vain muuttuu lajista toiseen ja siirtyy paikasta toiseen. Tämä on [[energian säilymislaki]].\n\nVesi on saanut energiansa Auringosta: Aurinko haihduttaa vettä, ja sade tuo veden takaisin vuorille.',
})

// ------------------------------------------------------------------ 2 · how much energy does lifting give?
type Lift = { m: number; h: number; seen: number[]; guess: string; m2: number; h2: number; e: string }
const TIMES: [string, string][] = [
  ['same', 'Se pysyy samana.'],
  ['two', 'Se kaksinkertaistuu.'],
  ['four', 'Se nelinkertaistuu.'],
]
const doubled = (seen: number[]) => seen.some((x) => x > 0 && seen.some((y) => about(y, 2 * x, 0.001)))
function LiftScene({ s, set, solved }: SceneProps<Lift>) {
  const E = potential(s.m, s.h)
  const last = s.seen[s.seen.length - 2]
  return (
    <>
      <div className="sim-two even">
        <Hoist h={s.h} top={5} m={s.m} other={last} />
        <EnergyBars list={[{ kind: 'p', value: E }]} max={1100} height={300} label="Säkin energia:" />
      </div>
      <Slider label="Korkeus lattiasta" sym="h" unit="m" value={s.h} min={0} max={5} step={0.5} digits={1} disabled={solved || !s.guess} onLive={(h) => set({ h }, true)} onDone={(h) => set({ h, seen: [...s.seen.filter((x) => x !== h), h].slice(-6) })} />
      {!s.guess && <p className="muted small">Ennusta ensin. Sitten voit nostaa säkkiä.</p>}
    </>
  )
}
const lift = step<Lift>({
  text: 'Nosturi nostaa säkin. Mitä korkeammalla säkki on, sitä enemmän sillä on [[potentiaalienergia|potentiaalienergiaa]]. Korkeus mitataan [[nollataso|nollatasosta]]. Tässä se on lattia.',
  start: { m: 20, h: 0, seen: [], guess: '', m2: 35, h2: 3, e: '' },
  tasks: [
    { text: 'Ennusta: säkki nostetaan kaksi kertaa korkeammalle. Mitä potentiaalienergialle tapahtuu?', key: 'guess', options: TIMES, lock: (s) => s.seen.length > 1 },
    { text: 'Testaa: lue energia jollakin korkeudella ja sitten kaksi kertaa korkeammalla.', done: (s) => doubled(s.seen) },
    { text: 'Toisen säkin massa on 35 kg, ja se nostetaan 3,0 metrin korkeudelle. Laske sen potentiaalienergia.', key: 'e', unit: 'J' },
  ],
  Scene: LiftScene,
  hint: 'Potentiaalienergia on massa kertaa g kertaa korkeus. Käytä arvoa g = 9,81 m/s².',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!doubled(s.seen)) return { ok: false, say: s.seen.length ? 'Lue energia vielä kaksi kertaa korkeammalla. Vertaa sitten lukuja.' : 'Nosta säkki esimerkiksi 2,0 metrin korkeudelle ja lue energia.' }
    const right = potential(s.m2, s.h2)
    return (
      wrongNumber(s.e, right, right * 0.02, {
        at: 'e',
        unit: 'J',
        empty: 'Laske nyt 35 kilogramman säkin energia.',
        far: 'Kerro kolme lukua: massa 35 kg, g = 9,81 m/s² ja korkeus 3,0 m.',
        usual: [
          [s.m2 * s.h2, 'Kerroit vain massan ja korkeuden. Mikä puuttuu kaavasta?', 1],
          [s.m2 * G, 'Tämä on säkin paino newtoneina. Kerro se vielä korkeudella.', 3],
          [potential(s.m, s.h2), 'Laskit 20 kilogramman säkin energian. Toisen säkin massa on 35 kg.', 5],
          [right / 1000, 'Tämä on energia kilojouleina. Kirjoita se jouleina.', 0.03],
        ],
      }) ?? { ok: true, say: `Kaksinkertainen korkeus antaa kaksinkertaisen energian.${s.guess === 'two' ? ' Ennusteesi piti paikkansa.' : ''} Toisen säkin energia on noin ${fi(right, -0)} J.` }
    )
  },
  solve: (s) => ({ ...s, h: 4, seen: [2, 4], guess: s.guess || 'two', e: fi(potential(s.m2, s.h2)) }),
  after: (s) =>
    `Potentiaalienergia lasketaan näin:\n\n$$E_p=mgh$$\n\n$$E_p=${tex(s.m2)}\\ \\mathrm{kg}\\cdot9{,}81\\ \\frac{\\mathrm m}{\\mathrm{s^2}}\\cdot${tex(s.h2, 1)}\\ \\mathrm m\\approx${tex(potential(s.m2, s.h2))}\\ \\mathrm J$$\n\nEnergia tulee nosturista: se tekee työtä, ja säkki saa potentiaalienergiaa.\n\nNollatason voi valita itse. Jos nollataso on lattia, pöydällä olevalla kirjalla on energiaa. Jos nollataso on pöytä, kirjan energia on nolla. Energian **muutos** on silti sama.`,
  limits: { m: [1, 100], h: [0, 5], m2: [1, 100], h2: [0.1, 10] },
})

// ------------------------------------------------------------------ 3 · twice the speed
type Dot = { v: number; E: number }
type Fast = { v: number; list: Dot[]; guess: string; e: string }
const CAR = 1200
const kJ = (m: number, v: number) => kinetic(m, v) / 1000
function FastScene({ s, set, solved }: SceneProps<Fast>) {
  const E = kJ(CAR, s.v)
  return (
    <>
      <MeasurePlot
        x={{ max: 32, sym: 'v', unit: 'm/s', ticks: [0, 5, 10, 15, 20, 25, 30] }}
        y={{ max: 600, sym: 'E_k', unit: 'kJ', ticks: [0, 100, 200, 300, 400, 500, 600] }}
        points={s.list.map((p) => [p.v, p.E])}
        cursor={[s.v, E]}
        height={300}
        label={`Kuvaaja: auton liike-energia nopeuden funktiona. Mittauksia on ${s.list.length}. Nopeudella ${fi(s.v)} metriä sekunnissa energia on ${fi(E)} kilojoulea.`}
      />
      <Slider label="Auton nopeus" sym="v" unit="m/s" value={s.v} min={0} max={30} step={1} nudge={5} disabled={solved || !s.guess} {...moves(set, 'v')} />
      <Readings items={[{ label: 'Liike-energia', value: s.guess ? `${fi(E)} kJ` : '? kJ', tone: 'v' }]} />
      <Fixed items={[`auton massa ${fi(CAR)} kg`]} />
      <Record list={s.list} now={{ v: s.v, E }} by="v" set={(list) => set({ list })} disabled={solved || !s.guess} />
    </>
  )
}
const fast = step<Fast>({
  text: 'Liikkuvalla autolla on [[liike-energia|liike-energiaa]]. Se riippuu massasta ja nopeudesta. Miten energia kasvaa, kun nopeus kasvaa?',
  start: { v: 5, list: [], guess: '', e: '' },
  tasks: [
    { text: 'Ennusta: auton nopeus kaksinkertaistuu. Mitä liike-energialle tapahtuu?', key: 'guess', options: TIMES, lock: (s) => s.list.length > 0 },
    { text: 'Tallenna energia nopeudella 10 m/s ja nopeudella 20 m/s. Vertaa.', done: (s) => doubled(s.list.map((p) => p.v)) },
    { text: 'Toisen auton massa on 1 400 kg ja nopeus 25 m/s. Laske sen liike-energia.', key: 'e', unit: 'kJ' },
  ],
  Scene: FastScene,
  hint: 'Korota nopeus ensin toiseen potenssiin. Kerro sitten massalla ja jaa kahdella.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!doubled(s.list.map((p) => p.v))) return { ok: false, say: s.list.length ? 'Tallenna vielä mittaus kaksi kertaa suuremmalla nopeudella.' : 'Aseta nopeudeksi 10 m/s ja tallenna mittaus.' }
    const right = kJ(1400, 25)
    return (
      wrongNumber(s.e, right, right * 0.02, {
        at: 'e',
        unit: 'kJ',
        empty: 'Laske nyt toisen auton liike-energia.',
        far: 'Laske näin: massa 1 400 kg kertaa nopeus toiseen potenssiin, jaettuna kahdella. Muuta tulos kilojouleiksi.',
        usual: [
          [right * 2, 'Kaavan alussa on puolikas. Jaoitko kahdella?', 10],
          [(1400 * 25) / 2000, 'Onko nopeus kaavassa toisessa potenssissa?', 0.5],
          [right * 1000, 'Tämä on energia jouleina. Kuinka monta kilojoulea se on?', 9000],
          [kJ(CAR, 25), 'Laskit ensimmäisen auton energian. Toisen auton massa on 1 400 kg.', 5],
          [((1400 * 25) ** 2 / 2) / 1000, 'Korota toiseen potenssiin vain nopeus, ei massaa.', 1e4],
        ],
      }) ?? { ok: true, say: `Kaksinkertainen nopeus, nelinkertainen energia.${s.guess === 'four' ? ' Ennusteesi piti paikkansa.' : ''} Toisen auton energia on noin ${fi(right, 0)} kJ.` }
    )
  },
  solve: (s) => ({ ...s, v: 20, list: [5, 10, 15, 20, 30].map((v) => ({ v, E: kJ(CAR, v) })), guess: s.guess || 'four', e: '437,5' }),
  after:
    'Liike-energia lasketaan näin:\n\n$$E_k=\\tfrac12mv^2$$\n\n$$E_k=\\tfrac12\\cdot1\\,400\\ \\mathrm{kg}\\cdot\\left(25\\ \\frac{\\mathrm m}{\\mathrm s}\\right)^2\\approx440\\ \\mathrm{kJ}$$\n\nNopeus on toisessa potenssissa. Kun nopeus kaksinkertaistuu, energia kasvaa $2^2=4$-kertaiseksi. Siksi myös jarrutusmatka kasvaa paljon.\n\nVaro virhettä: jos nopeus on yksikössä km/h, muunna se ensin yksikköön m/s.',
  limits: { v: [0, 30] },
})

// ------------------------------------------------------------------ 4 · height turns into speed and back
type Coaster = { hA: number; hC: number; m: number; ran: boolean; guess: string; v: string; heavy: string; tried: number[] }
const [XA, XB, XC, XD] = [4, 24, 40, 56]
const coaster = (s: { hA: number; hC: number }): Track => ({ h: hills([[XA, s.hA], [XB, 0], [XC, s.hC], [XD, 1]]), from: 0, to: XD })
const atB = (s: { hA: number }) => Math.sqrt(2 * G * s.hA)
const known = (s: Coaster) => about(num(s.v, 'm/s'), atB(s), 0.025)

function Ride({ s, set, solved, free }: { s: { hA: number; hC: number; m: number }; set: (patch: { ran?: boolean; tried?: number[] }) => void; solved?: boolean; free?: boolean }) {
  const track = useMemo(() => coaster(s), [s.hA, s.hC]) // eslint-disable-line react-hooks/exhaustive-deps
  const list = useMemo(() => ride(track, XA, 0, 14), [track])
  const run = useRun({ end: list[list.length - 1].t, onEnd: () => set({ ran: true }) })
  const now = momentAt(list, run.t)
  const h = track.h(now.x)
  const over = whenAt(list, XC)
  return (
    <>
      <TrackView
        track={track}
        list={list}
        t={run.t}
        tall={20}
        heights={[0, s.hC, s.hA]}
        marks={[{ x: XA, name: 'A', side: true }, { x: XB, name: 'B' }, { x: XC, name: 'C' }]}
        big={s.m > 600}
        arrow
        note={run.t >= run.end && !over ? 'Vaunu ei päässyt mäen C yli.' : undefined}
        label={`Vuoristorata. Vaunu on ${fi(h, 1)} metrin korkeudella.`}
      />
      <RunBar run={run} step={0.2} />
      <div className="sim-two even">
        <EnergyBars
          list={[
            { kind: 'p', value: (s.m * G * h) / 1000 },
            { kind: 'k', value: (s.m * now.v * now.v) / 2000 },
          ]}
          pile
          max={(1000 * G * (free ? 18 : s.hA)) / 1000}
          unit="kJ"
          label="Vaunun energia:"
        />
        <Readings
          items={[
            { label: 'Korkeus', value: `${fi(h, 1)} m` },
            { label: 'Nopeus', value: solved || free ? `${fi(Math.abs(now.v), 1)} m/s` : '? m/s', tone: 'v' },
          ]}
        />
      </div>
    </>
  )
}
function CoasterScene({ s, set, solved }: SceneProps<Coaster>) {
  return (
    <>
      <div className="sim-row">
        <span className="small">Vaunun massa:</span>
        <Toggle label="Vaunun massa" value={String(s.m)} options={[['500', '500 kg'], ['1000', '1 000 kg']]} onPick={(m) => set({ m: Number(m), ran: false })} />
      </div>
      <Ride key={`${s.hA} ${s.m}`} s={s} set={() => set({ ran: true, tried: [...s.tried.filter((x) => x !== s.m), s.m] })} solved={solved || known(s)} />
    </>
  )
}
const rail = step<Coaster>({
  text: 'Vaunu lähtee levosta mäen päältä. Kitkaa ei ole. Pylväät näyttävät vaunun potentiaalienergian ja liike-energian. Niiden summa on [[mekaaninen energia]].',
  start: { hA: 12, hC: 7, m: 500, ran: false, guess: '', v: '', heavy: '', tried: [] },
  tasks: [
    { text: 'Ennusta: missä vaunu kulkee nopeimmin?', key: 'guess', options: [['A', 'pisteessä A'], ['B', 'pisteessä B'], ['C', 'pisteessä C']], lock: (s) => s.tried.length > 0 },
    { text: 'Aja vaunu radan läpi ja katso pylväitä.', done: (s) => s.tried.length > 0 },
    { text: 'Laske vaunun nopeus pisteessä B.', key: 'v', unit: 'm/s' },
    { text: 'Aja vielä raskaammalla vaunulla. Mitä nopeudelle pisteessä B tapahtuu?', key: 'heavy', options: [['more', 'Se kasvaa.'], ['same', 'Se pysyy samana.'], ['less', 'Se pienenee.']] },
  ],
  Scene: CoasterScene,
  hint: 'Ylhäällä vaunulla on vain potentiaalienergiaa ja pisteessä B vain liike-energiaa. Määrät ovat yhtä suuret: mgh = ½mv².',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.tried.length) return { ok: false, say: 'Aja vaunu radan loppuun asti ja katso, miten pylväät muuttuvat.' }
    const v = atB(s)
    return (
      first(
        wrongNumber(s.v, v, v * 0.025, {
          at: 'v',
          unit: 'm/s',
          empty: `Kuinka paljon potentiaalienergiaa muuttuu liike-energiaksi, kun vaunu laskee ${fi(s.hA)} metriä?`,
          far: `Kirjoita mgh = ½mv² ja ratkaise v. Korkeus on ${fi(s.hA)} m. Massa supistuu pois.`,
          usual: [
            [2 * G * s.hA, 'Tämä on v². Ota vielä neliöjuuri.', 3],
            [Math.sqrt(G * s.hA), 'Mihin puolikas katosi? Kun mgh = ½mv², niin v² = 2gh.', 0.25],
            [atB({ hA: s.hA - s.hC }), 'Laskit nopeuden pisteessä C. Kysymys on pisteestä B.', 0.2],
          ],
        }),
        wrongChoice(s.heavy, 'same', {
          at: 'heavy',
          empty: 'Vaihda vaunun massa, aja uudelleen ja vertaa nopeutta pisteessä B.',
          wrong: { more: 'Raskaalla vaunulla on enemmän energiaa, mutta myös enemmän massaa liikutettavana. Aja se ja lue nopeus pisteessä B.', less: 'Aja raskas vaunu ja pysäytä se pisteeseen B. Mikä sen nopeus on?' },
        }),
        s.tried.length < 2 && { ok: false, say: 'Vastaus on hyvä. Aja rata vielä toisella massalla ja tarkista.' },
      ) ?? { ok: true, say: `Nopeus pisteessä B on noin ${fi(v, 1)} m/s, eikä se riipu massasta.${s.guess === 'B' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, m: 1000, ran: true, tried: [500, 1000], guess: s.guess || 'B', v: fi(atB(s), 1), heavy: 'same' }),
  vary: (n) => [{ hA: 9, hC: 5 }, { hA: 15, hC: 8 }, { hA: 11, hC: 9 }][(n - 1) % 3],
  after: (s) =>
    `Kun vaunu laskee, potentiaalienergia pienenee ja liike-energia kasvaa yhtä paljon. Summa pysyy samana:\n\n$$mgh=\\tfrac12mv^2\\quad\\Rightarrow\\quad v=\\sqrt{2gh}$$\n\n$$v=\\sqrt{2\\cdot9{,}81\\ \\frac{\\mathrm m}{\\mathrm{s^2}}\\cdot${tex(s.hA)}\\ \\mathrm m}\\approx${tex(atB(s), 1)}\\ \\frac{\\mathrm m}{\\mathrm s}$$\n\nMassa supistui pois. Siksi kevyt ja raskas vaunu kulkevat yhtä nopeasti.\n\nMäellä C osa energiasta on taas potentiaalienergiaa, joten vaunu hidastuu. Mäki C ei voi olla korkeampi kuin mäki A.`,
  limits: { hA: [4, 18], hC: [1, 17], m: [500, 1000] },
})

// ------------------------------------------------------------------ 5 · a ball that bounces lower and lower
type Ball = { H: number; keep: number; up: string; share: string; where: string; next: string }
const one = (s: Ball) => top(s, 1)
function BallScene({ s, solved }: SceneProps<Ball>) {
  const twice = solved || (!!s.next.trim() && !!s.up.trim())
  return <Bouncing key={`${s.H} ${s.keep} ${twice}`} s={s} tops={twice ? 2 : 1} />
}
function Bouncing({ s, tops, m }: { s: { H: number; keep: number }; tops: number; m?: number }) {
  const run = useRun({ end: topTime(s, tops), rate: 0.5 })
  const now = bounceAt(s, run.t)
  const seen = Array.from({ length: tops + 1 }, (_, n) => n).filter((n) => run.t >= (n ? topTime(s, n) : 0) - 1e-6)
  const E = (x: number) => (m ?? 0) * G * x
  return (
    <>
      <BallDrop h={now.h} tall={2} tops={seen.map((n) => top(s, n))} label={`Pallo pudotettiin ${fi(s.H, 1)} metrin korkeudelta. Se on nyt ${fi(now.h, 2)} metrin korkeudella${now.n ? ` ja on osunut lattiaan ${now.n} kertaa` : ''}.`} />
      <RunBar run={run} step={0.05} digits={2} />
      {m !== undefined && (
        <EnergyBars
          list={[
            { kind: 'p', value: E(now.h) },
            { kind: 'k', value: (m * now.v * now.v) / 2 },
            { kind: 'q', value: E(s.H) - E(top(s, now.n)) },
          ]}
          pile
          max={Math.max(1, E(s.H))}
          digits={1}
          label="Pallon energia:"
        />
      )}
      {m === undefined && seen.length <= 1 && <p className="muted small">Pudota pallo. Kuva pysähtyy, kun pallo on pompun jälkeen korkeimmalla.</p>}
    </>
  )
}
const ball = step<Ball>({
  text: 'Pudotat pallon lattialle. Se pomppaa, mutta ei nouse enää yhtä korkealle. Mihin osa energiasta meni?',
  start: { H: 1.6, keep: 0.75, up: '', share: '', where: '', next: '' },
  tasks: [
    { text: 'Pudota pallo. Kuinka korkealle se nousee ensimmäisen pompun jälkeen?', key: 'up', unit: 'm' },
    { text: 'Kuinka monta prosenttia energiasta jäi pallolle?', key: 'share', unit: '%' },
    {
      text: 'Mihin loput energiasta menivät?',
      key: 'where',
      options: [
        ['gone', 'Energia katosi.'],
        ['heat', 'Pallo ja lattia lämpenivät vähän.'],
        ['floor', 'Lattia sai potentiaalienergiaa.'],
      ],
    },
    { text: 'Laske, kuinka korkealle pallo nousee toisen pompun jälkeen, jos sama osuus energiasta jää.', key: 'next', unit: 'm' },
  ],
  Scene: BallScene,
  hint: 'Korkeimmassa kohdassa pallolla on vain potentiaalienergiaa. Se on suoraan verrannollinen korkeuteen, joten voit verrata korkeuksia.',
  check: (s) => {
    const up = one(s)
    const next = top(s, 2)
    return (
      first(
        wrongNumber(s.up, up, 0.02, { at: 'up', unit: 'm', empty: 'Pudota pallo ja lue asteikolta pallon alareunan korkeus.', far: 'Katso, missä pallon alareuna on, kun pallo on pompun jälkeen korkeimmalla.', usual: [[s.H, 'Tältä korkeudelta pallo pudotettiin. Kuinka korkealle se nousee pompun jälkeen?', 0.03], [s.H - up, 'Tämä on korkeuksien ero. Lue asteikolta, kuinka korkealle pallo nousi.', 0.03]] }),
        wrongNumber(s.share, s.keep * 100, 1.5, {
          at: 'share',
          unit: '%',
          empty: `Pallo nousi ${fi(up, 2)} metriin, ja se pudotettiin ${fi(s.H, 1)} metristä. Kuinka suuri osa korkeudesta jäi?`,
          far: 'Jaa uusi korkeus alkuperäisellä korkeudella. Kerro sitten luvulla 100.',
          usual: [[100 - s.keep * 100, 'Tämä osuus menetettiin. Kuinka paljon jäi?', 1.5], [s.keep, 'Muuta luku prosenteiksi.', 0.02], [100 / s.keep, 'Jaoit väärin päin. Pallolle ei voi jäädä yli 100 prosenttia.', 2]],
        }),
        wrongChoice(s.where, 'heat', { at: 'where', empty: 'Energia ei voi kadota. Mitä pallolle ja lattialle tapahtuu törmäyksessä?', wrong: { gone: 'Energian säilymislain mukaan energia ei voi kadota. Mihin lajiin se voi muuttua?', floor: 'Nousiko lattia ylöspäin? Mitä muuta törmäyksessä tapahtuu?' } }),
        wrongNumber(s.next, next, 0.02, {
          at: 'next',
          unit: 'm',
          empty: `Joka pompussa jää ${fi(s.keep * 100)} % energiasta. Nyt pallo lähtee ${fi(up, 2)} metristä.`,
          far: `Laske ${fi(s.keep * 100)} % korkeudesta ${fi(up, 2)} m.`,
          usual: [[up - (s.H - up), 'Vähensit saman määrän metrejä. Joka pompussa jää sama **osuus**, ei sama määrä.', 0.02], [up, 'Tämä on ensimmäisen pompun korkeus. Toisessa pompussa menetetään taas energiaa.', 0.02]],
        }),
      ) ?? { ok: true, say: `Ensimmäinen pomppu ${fi(up, 2)} m, toinen ${fi(next, 2)} m. Joka kerta osa energiasta muuttuu lämmöksi.` }
    )
  },
  solve: (s) => ({ ...s, up: fi(one(s), 2), share: fi(s.keep * 100), where: 'heat', next: fi(top(s, 2), 2) }),
  vary: (n) => [{ H: 2, keep: 0.6 }, { H: 1.5, keep: 0.8 }, { H: 1.8, keep: 0.5 }][(n - 1) % 3],
  after: (s) =>
    `Korkeimmassa kohdassa energia on $E_p=mgh$. Massa ja $g$ ovat samat ennen ja jälkeen, joten riittää verrata korkeuksia:\n\n$$\\frac{h_1}{h_0}=\\frac{${tex(one(s), 2)}\\ \\mathrm m}{${tex(s.H, 1)}\\ \\mathrm m}=${tex(s.keep, 2)}=${tex(s.keep * 100)}\\ \\%$$\n\nLoput ${fi(100 - s.keep * 100)} % muuttuivat lämmöksi ja ääneksi. Tätä sanotaan mekaanisen energian [[häviö|häviöksi]]. Energia ei kadonnut, mutta sitä on vaikea käyttää uudelleen. Sanotaan, että energia **huononee**.`,
  limits: { H: [0.5, 2], keep: [0.2, 0.95] },
})

// ------------------------------------------------------------------ 6 · the whole way with numbers
type Way = { m: number; h: number; e: string; seen: number; lamp: string; all: string; less: string }
/** what is left after the pipe and the turbine, the generator, the lamp */
const KEEPS = [0.85, 0.94, 0.35]
export function way(s: { m: number; h: number }) {
  const from = Number((potential(s.m, s.h) / 1000).toFixed(1))
  const [a, b, c] = KEEPS.reduce<number[]>((list, k) => [...list, Number(((list[list.length - 1] ?? from) * k).toFixed(1))], [])
  return { from, turbine: a, generator: b, lamp: c }
}
const PLACES = ['turbiini', 'generaattori', 'lamppu']
function WayScene({ s, set, solved }: SceneProps<Way>) {
  const w = way(s)
  const right = solved || about(num(s.e, 'kJ'), w.from, 0.02)
  return (
    <>
      <EnergyFlow
        from={{ name: 'vesi', kind: 'p', value: w.from, ask: !right }}
        steps={[
          { name: 'turbiini', kind: 'k', out: w.turbine },
          { name: 'generaattori', kind: 'e', out: w.generator },
          { name: 'lamppu', kind: 'l', out: w.lamp, ask: !solved && !about(num(s.lamp, 'kJ'), w.generator - w.lamp, 0.02) },
        ]}
        shown={right ? s.seen : 0}
        label={`Energian matka: ${right ? `vesi ${fi(w.from, 1)} kilojoulea` : 'veden energiaa ei ole vielä laskettu'}${s.seen > 0 && right ? `, turbiinin jälkeen ${fi(w.turbine, 1)}` : ''}${s.seen > 1 && right ? `, generaattorin jälkeen ${fi(w.generator, 1)}` : ''}${s.seen > 2 && right ? `, valoa ${fi(w.lamp, 1)}` : ''}.`}
      />
      <Fixed items={[`vettä ${fi(s.m)} kg`, `pudotus ${fi(s.h)} m`]} />
      <div className="sim-row">
        <button type="button" className="btn small" disabled={!right || s.seen >= 3} onClick={() => set({ seen: s.seen + 1 })}>
          {s.seen < 3 ? `Mittaa: ${PLACES[s.seen]}` : 'Kaikki on mitattu'}
        </button>
        {!right && <span className="muted small">Laske ensin veden energia.</span>}
      </div>
    </>
  )
}
const whole = step<Way>({
  text: 'Takaisin voimalaan. Nyt lasketaan, kuinka paljon energiaa kulkee mukana ja kuinka paljon muuttuu matkalla lämmöksi. Kuvassa nauhan leveys kertoo energian määrän.',
  start: { m: 50, h: 20, e: '', seen: 0, lamp: '', all: '', less: '' },
  tasks: [
    { text: 'Vesi putoaa järvestä turbiiniin. Kuinka paljon potentiaalienergiaa vedellä on ylhäällä?', key: 'e', unit: 'kJ' },
    { text: 'Mittaa energia turbiinin, generaattorin ja lampun jälkeen.', done: (s) => s.seen >= 3 },
    { text: 'Kuinka paljon energiaa muuttuu lampussa lämmöksi?', key: 'lamp', unit: 'kJ' },
    { text: 'Kuinka paljon lämpöä syntyy koko matkalla?', key: 'all', unit: 'kJ' },
    {
      text: 'Onko energiaa lopussa vähemmän kuin alussa?',
      key: 'less',
      options: [
        ['yes', 'Kyllä, osa siitä katosi matkalla.'],
        ['no', 'Ei. Valo ja lämpö ovat yhteensä yhtä paljon kuin alussa.'],
      ],
    },
  ],
  Scene: WayScene,
  hint: 'Laske ensin mgh. Joka koneessa pätee: energia sisään on sama kuin hyöty ja lämpö yhteensä.',
  check: (s) => {
    const w = way(s)
    const lamp = w.generator - w.lamp
    const all = w.from - w.lamp
    return (
      first(
        wrongNumber(s.e, w.from, Math.max(0.06, w.from * 0.015), {
          at: 'e',
          unit: 'kJ',
          empty: `Vettä on ${fi(s.m)} kg, ja se putoaa ${fi(s.h)} m. Laske mgh.`,
          far: 'Kerro massa, g = 9,81 m/s² ja korkeus. Muuta tulos kilojouleiksi.',
          usual: [[w.from * 1000, 'Tämä on energia jouleina. Kuinka monta kilojoulea se on?', 200], [(s.m * s.h) / 1000, 'Kaavassa on myös g = 9,81 m/s².', 0.02]],
        }),
        s.seen < 3 && { ok: false, say: `Veden energia on oikein. Mittaa seuraavaksi: ${PLACES[s.seen]}.` },
        wrongNumber(s.lamp, lamp, 0.06, {
          at: 'lamp',
          unit: 'kJ',
          empty: `Lamppuun tulee ${fi(w.generator, 1)} kJ sähköä. Valoa lähtee ${fi(w.lamp, 1)} kJ.`,
          far: 'Vähennä lampun ottamasta energiasta valon energia.',
          usual: [[w.lamp, 'Tämä on valon energia. Kuinka paljon muuttuu lämmöksi?', 0.06], [w.generator, 'Tämän lamppu ottaa. Osa siitä muuttuu valoksi.', 0.06], [all, 'Tämä on koko matkan lämpö. Kuinka paljon syntyy lampussa?', 0.06]],
        }),
        wrongNumber(s.all, all, 0.11, {
          at: 'all',
          unit: 'kJ',
          empty: 'Laske kaikki kolme lämpöä yhteen. Voit myös verrata alkua ja valoa.',
          far: `Turbiinissa, generaattorissa ja lampussa syntyy lämpöä. Laske ne yhteen.`,
          usual: [[w.from - w.generator, 'Lampun lämpö puuttuu vielä.', 0.06], [lamp, 'Tämä on vain lampun lämpö.', 0.06]],
        }),
        wrongChoice(s.less, 'no', { at: 'less', empty: 'Laske yhteen valo ja kaikki lämpö. Vertaa summaa alkuun.', wrong: { yes: `Laske valo ja lämpö yhteen: ${fi(w.lamp, 1)} kJ + ${fi(all, 1)} kJ. Kuinka paljon energiaa oli alussa?` } }),
      ) ?? { ok: true, say: `${fi(w.from, 1)} kJ = ${fi(w.lamp, 1)} kJ valoa + ${fi(all, 1)} kJ lämpöä. Mitään ei kadonnut.` }
    )
  },
  solve: (s) => {
    const w = way(s)
    return { ...s, e: fi(w.from, 1), seen: 3, lamp: fi(w.generator - w.lamp, 1), all: fi(w.from - w.lamp, 1), less: 'no' }
  },
  vary: (n) => [{ m: 40, h: 30 }, { m: 80, h: 25 }, { m: 60, h: 15 }][(n - 1) % 3],
  after: (s) => {
    const w = way(s)
    return `Alussa:\n\n$$E_p=mgh=${tex(s.m)}\\ \\mathrm{kg}\\cdot9{,}81\\ \\frac{\\mathrm m}{\\mathrm{s^2}}\\cdot${tex(s.h)}\\ \\mathrm m\\approx${tex(w.from, 1)}\\ \\mathrm{kJ}$$\n\nLopussa:\n\n$$${tex(w.lamp, 1)}\\ \\mathrm{kJ}+${tex(w.from - w.lamp, 1)}\\ \\mathrm{kJ}=${tex(w.from, 1)}\\ \\mathrm{kJ}$$\n\nEnergiaa on yhtä paljon kuin alussa. Vain ${fi((w.lamp / w.from) * 100)} % siitä on valoa, jota halusimme. Älä siis kirjoita, että energia ”katoaa” tai ”kuluu loppuun”. Kirjoita, mihin lajiin se muuttuu.`
  },
  limits: { m: [1, 500], h: [1, 100], seen: [0, 3] },
})

// ------------------------------------------------------------------ everything free
type Free = { hA: number; hC: number; m: number }
function FreeScene({ s, set }: SceneProps<Free>) {
  return (
    <>
      <Ride key={`${s.hA} ${s.hC} ${s.m}`} s={s} set={() => undefined} free />
      <div className="sim-sliders">
        <Slider label="Mäen A korkeus" unit="m" value={s.hA} min={4} max={18} onDone={(hA) => set({ hA })} />
        <Slider label="Mäen C korkeus" unit="m" value={s.hC} min={1} max={18} onDone={(hC) => set({ hC })} />
        <Slider label="Vaunun massa" sym="m" unit="kg" value={s.m} min={200} max={1000} step={50} nudge={100} onDone={(m) => set({ m })} />
      </div>
    </>
  )
}

export default {
  terms: TERMS['fy2-energia'],
  steps: { ketju: chain, korkeus: lift, nopeus: fast, rata: rail, pallo: ball, voimala: whole },
  free: {
    text: 'Rakenna oma vuoristorata. Kokeile: kuinka korkea mäki C voi olla, jotta vaunu pääsee sen yli? Riippuuko se massasta?',
    start: { hA: 12, hC: 7, m: 500 },
    Scene: FreeScene,
  },
  remember: [
    'Energiaa ei synny eikä häviä. Se muuttuu lajista toiseen tai siirtyy paikasta toiseen.',
    'Potentiaalienergia: $E_p=mgh$. Korkeus mitataan nollatasosta.',
    'Liike-energia: $E_k=\\tfrac12mv^2$. Kaksinkertainen nopeus antaa nelinkertaisen energian.',
    'Jos kitkaa ei ole, summa $E_p+E_k$ pysyy samana.',
    'Kitkassa, törmäyksissä ja koneissa osa energiasta muuttuu lämmöksi.',
  ],
  limits: 'Vuoristoradalla ei ole kitkaa eikä ilmanvastusta. Pallo menettää joka pompussa yhtä suuren osan energiasta; oikea pallo ei ole aivan näin säännöllinen. Voimalan häviöt ovat esimerkkilukuja: oikeassa voimalassa ja led-lampussa ne ovat pienempiä.',
} satisfies Lesson
