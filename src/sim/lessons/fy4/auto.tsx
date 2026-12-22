import { fi, near, tex } from '../../format'
import { at, drive, lasts, type Motion } from '../../physics/line'
import { first, wrongNumber } from '../../player/checks'
import { Fixed, Readings, RunBar, Slider } from '../../player/Controls'
import { useRun } from '../../player/useRun'
import { BusSide, RoadStrip, TimePlot } from '../../scenes/motion'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

/** 0, step, …, max */
const every = (step: number, max: number) => Array.from({ length: Math.round(max / step) + 1 }, (_, i) => i * step)
const DOTS = 'Pisteet tiellä näyttävät auton paikan sekunnin välein.'

// ------------------------------------------------------------------ 1 · constant speed
type Even = { v: number; seen: boolean; s4: string; sp: string }
const EVEN_T = 6

function EvenScene({ s, set, solved }: SceneProps<Even>) {
  const m = drive(s.v, 0, EVEN_T)
  const run = useRun({ end: EVEN_T, at: s.seen ? 4 : 0, onEnd: () => set({ seen: true }) })
  return (
    <>
      <RoadStrip m={m} t={run.t} max={50} label={`Auto ajaa suoralla tiellä. Aika ${fi(run.t, 1)} s, paikka noin ${fi(at(m, run.t).s)} metriä.`} />
      <TimePlot m={m} of="s" t={run.t} whole={s.seen} y={{ max: 50, sym: 's', unit: 'm', ticks: every(10, 50) }} height={250} onSeek={s.seen ? run.seek : undefined} label="Kuvaaja: auton paikka ajan funktiona. Se on nouseva suora." />
      <RunBar run={run} />
      <Fixed items={['Auton nopeus on koko ajan sama.', solved ? `v = ${fi(s.v, 1)} m/s` : 'Nopeutta ei kerrota.']} />
      <p className="muted small">{DOTS}</p>
    </>
  )
}

const even = step<Even>({
  text: 'Auto ajaa suoralla tiellä. Sen [[nopeus]] pysyy samana. Tämä on [[tasainen liike|tasaista liikettä]]. Kuvaaja näyttää auton paikan joka hetkellä.',
  start: { v: 6, seen: false, s4: '', sp: '' },
  tasks: [
    { text: 'Aja koe. Katso samalla autoa, pisteitä ja kuvaajaa.', done: (s) => s.seen },
    { text: 'Lue kuvaajasta: kuinka pitkän matkan auto kulkee 4 sekunnissa?', key: 's4', unit: 'm' },
    { text: 'Laske auton nopeus.', key: 'sp', unit: 'm/s' },
  ],
  Scene: EvenScene,
  hint: 'Etsi aika-akselilta 4 s. Mene suoraan ylös kuvaajalle ja siitä vasemmalle. Nopeus on matka jaettuna ajalla.',
  check: (s) =>
    (!s.seen ? { ok: false, say: 'Aja koe ensin loppuun.' } : undefined) ??
    first(
      wrongNumber(s.s4, 4 * s.v, 1.5, { at: 's4', unit: 'm', empty: 'Lue matka kuvaajasta, kun aika on 4 s.', far: 'Katso kuvaajaa kohdassa $t=4$ s. Millä korkeudella piste on pystyakselilla?', usual: [[EVEN_T * s.v, 'Tämä on matka 6 sekunnin kohdalla. Tehtävässä kysytään 4 sekuntia.']] }),
      wrongNumber(s.sp, s.v, 0.4, {
        at: 'sp',
        unit: 'm/s',
        empty: 'Matka on oikein. Jaa se ajalla.',
        far: 'Nopeus kertoo, montako metriä auto kulkee yhdessä sekunnissa. Jaa matka ajalla.',
        usual: [
          [16 * s.v, 'Kerroit matkan ajalla. Nopeus on matka **jaettuna** ajalla.', 6],
          [1 / s.v, 'Jaoit ajan matkalla. Nopeus on matka jaettuna ajalla.', 0.02],
          [3.6 * s.v, 'Tämä on nopeus yksikössä km/h. Tehtävässä yksikkö on m/s.', 1],
        ],
      }),
    ) ?? { ok: true, say: `Auto kulkee joka sekunti ${fi(s.v)} metriä.` },
  solve: (s) => ({ ...s, seen: true, s4: fi(4 * s.v), sp: fi(s.v, 1) }),
  vary: (n) => ({ v: [8, 5, 7][(n - 1) % 3] }),
  after: (s) =>
    `Tasaisessa liikkeessä pisteet ovat yhtä kaukana toisistaan, ja paikan kuvaaja on suora. Suoran [[kulmakerroin]] on nopeus:\n\n$$v=\\frac{\\Delta s}{\\Delta t}=\\frac{${tex(4 * s.v)}\\ \\mathrm{m}}{4{,}0\\ \\mathrm{s}}=${tex(s.v, 1)}\\ \\mathrm{\\tfrac{m}{s}}$$\n\nMitä jyrkempi suora on, sitä nopeammin auto ajaa.`,
  limits: { v: [1, 8] },
})

// ------------------------------------------------------------------ 2 · speeding up
type Faster = { a: number; guess: string; seen: boolean; dv: string }
const UP_T = 6

function FasterScene({ s, set, solved }: SceneProps<Faster>) {
  const m = drive(0, s.a, UP_T)
  const run = useRun({ end: UP_T, at: s.seen ? Infinity : 0, onEnd: () => set({ seen: true }) })
  return (
    <>
      <RoadStrip m={m} t={run.t} max={40} label={`Auto lähtee levosta ja kiihtyy. Aika ${fi(run.t, 1)} s.`} />
      <div className="sim-two even">
        <TimePlot m={m} of="s" t={run.t} whole={s.seen} y={{ max: 40, sym: 's', unit: 'm', ticks: every(10, 40) }} onSeek={s.seen ? run.seek : undefined} label="Kuvaaja: auton paikka ajan funktiona. Se kaareutuu ylöspäin." />
        <TimePlot m={m} of="v" t={run.t} whole={s.seen} y={{ max: 12, sym: 'v', unit: 'm/s', ticks: every(2, 12) }} onSeek={s.seen ? run.seek : undefined} label="Kuvaaja: auton nopeus ajan funktiona. Se on nouseva suora." />
      </div>
      <RunBar run={run} disabled={!s.guess} />
      {!s.guess && <p className="muted small">Ennusta ensin. Sitten voit ajaa kokeen.</p>}
      {solved && <Readings items={[{ label: 'Kiihtyvyys', value: `${fi(s.a, 1)} m/s²`, tone: 'a' }]} />}
      <p className="muted small">{DOTS}</p>
    </>
  )
}

const faster = step<Faster>({
  text: 'Nyt auto lähtee levosta, ja sen nopeus kasvaa tasaisesti. Tämä on [[tasaisesti kiihtyvä liike|tasaisesti kiihtyvää liikettä]].',
  start: { a: 2, guess: '', seen: false, dv: '' },
  tasks: [
    {
      text: 'Ennusta: millainen **paikan** kuvaaja on?',
      key: 'guess',
      options: [
        ['line', 'suora'],
        ['up', 'kaareutuu ylöspäin'],
        ['down', 'kaareutuu alaspäin'],
      ],
      lock: (s) => s.seen,
    },
    { text: 'Aja koe.', done: (s) => s.seen },
    { text: 'Lue **nopeuden** kuvaajasta: kuinka paljon nopeus kasvaa joka sekunti?', key: 'dv', unit: 'm/s' },
  ],
  Scene: FasterScene,
  hint: 'Lue nopeus esimerkiksi kohdissa 2 s ja 3 s. Kuinka suuri ero niillä on?',
  check: (s) =>
    (!s.guess ? { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' } : !s.seen ? { ok: false, say: 'Aja koe loppuun.' } : undefined) ??
    wrongNumber(s.dv, s.a, 0.25, {
      at: 'dv',
      unit: 'm/s',
      empty: 'Lue nopeuden kuvaajasta, kuinka paljon nopeus kasvaa yhdessä sekunnissa.',
      far: 'Ota kaksi kohtaa, joiden väli on 1 s. Vähennä pienempi nopeus suuremmasta.',
      usual: [
        [s.a * UP_T, 'Tämä on nopeus lopussa. Kuinka paljon nopeus kasvaa **yhdessä** sekunnissa?', 0.6],
        [(s.a * UP_T * UP_T) / 2, 'Tämä on matka. Katso oikeanpuoleista kuvaajaa, jossa on nopeus.', 2],
      ],
    }) ?? { ok: true, say: s.guess === 'up' ? 'Ennusteesi piti paikkansa: paikan kuvaaja kaareutuu ylöspäin.' : 'Koe näyttää, että paikan kuvaaja kaareutuu ylöspäin.' },
  solve: (s) => ({ ...s, guess: s.guess || 'up', seen: true, dv: fi(s.a, 1) }),
  vary: (n) => ({ a: [1.5, 1, 2.2][(n - 1) % 3] }),
  after: (s) =>
    `Auto kulkee joka sekunti pidemmän matkan kuin edellisellä sekunnilla. Siksi pisteiden väli kasvaa ja paikan kuvaaja kaareutuu ylöspäin.\n\nNopeuden kuvaaja on suora, koska nopeus kasvaa joka sekunti yhtä paljon. [[kiihtyvyys|Kiihtyvyys]] kertoo, kuinka paljon:\n\n$$a=\\frac{\\Delta v}{\\Delta t}=${tex(s.a, 1)}\\ \\mathrm{\\tfrac{m}{s^2}}$$`,
  limits: { a: [0.5, 2.2] },
})

// ------------------------------------------------------------------ 3 · braking
type Brake = { v0: number; a: number; goal: { v0: number; a: number }; /** the last run */ ran: { v0: number; a: number }[]; minus: string }
const BRAKE_T = 6

function BrakeScene({ s, set, solved }: SceneProps<Brake>) {
  const m = drive(s.v0, s.a, BRAKE_T)
  const goal = drive(s.goal.v0, s.goal.a, BRAKE_T)
  const same = !!s.ran[0] && s.ran[0].v0 === s.v0 && s.ran[0].a === s.a
  const run = useRun({ end: BRAKE_T, at: same ? Infinity : 0, onEnd: () => set({ ran: [{ v0: s.v0, a: s.a }] }) })
  const change = (patch: Partial<Brake>, live?: boolean) => {
    if (run.t > 0) run.seek(0)
    set(patch, live)
  }
  return (
    <>
      <RoadStrip m={m} t={run.t} max={100} step={20} label={`Auto tiellä. Alkunopeus ${fi(s.v0)} m/s, kiihtyvyys ${fi(s.a, 1)} m/s². Aika ${fi(run.t, 1)} s.`} />
      <TimePlot m={m} of="v" t={run.t} y={{ max: 16, sym: 'v', unit: 'm/s', ticks: every(2, 16) }} height={270} label={`Kuvaaja: nopeus ajan funktiona. Tavoite: nopeus on aluksi ${fi(s.goal.v0)} metriä sekunnissa ja nolla ${fi(-s.goal.v0 / s.goal.a, 1)} sekunnin kohdalla.`}>
        {(X, Y) => <path className="line goal" d={`M${X(0)} ${Y(s.goal.v0)}L${X(lastsMoving(goal))} ${Y(0)}`} />}
      </TimePlot>
      <RunBar run={run} />
      <div className="sim-sliders">
        <Slider label="Alkunopeus" sym={<>v<sub>0</sub></>} unit="m/s" value={s.v0} min={0} max={16} disabled={solved} onLive={(v0) => change({ v0 }, true)} onDone={(v0) => change({ v0 })} />
        <Slider label="Kiihtyvyys" sym="a" unit="m/s²" value={s.a} min={-4} max={4} step={0.5} digits={1} disabled={solved} onLive={(a) => change({ a }, true)} onDone={(a) => change({ a })} />
      </div>
      <p className="muted small">Katkoviiva on tavoite. Auton oma kuvaaja piirtyy, kun ajat kokeen.</p>
    </>
  )
}
const lastsMoving = (m: Motion) => m.legs[0].T

const brake = step<Brake>({
  text: 'Auto voi myös jarruttaa. Silloin nopeus pienenee ja liike on [[hidastuva liike|hidastuvaa]]. Katkoviiva näyttää, miten nopeuden pitää muuttua.',
  start: { v0: 4, a: 1, goal: { v0: 12, a: -2 }, ran: [], minus: '' },
  tasks: [
    { text: 'Lue katkoviivasta alkunopeus ja kiihtyvyys. Säädä auto niiden mukaan ja aja koe.', done: (s) => s.ran[0]?.v0 === s.goal.v0 && s.ran[0].a === s.goal.a },
    {
      text: 'Kiihtyvyyden edessä on miinusmerkki. Mitä se tarkoittaa tässä?',
      key: 'minus',
      options: [
        ['back', 'Auto ajaa taaksepäin.'],
        ['slow', 'Auton nopeus pienenee.'],
        ['still', 'Auto on paikallaan.'],
      ],
    },
  ],
  Scene: BrakeScene,
  hint: 'Alkunopeus on kohdassa $t=0$. Katso sitten, kuinka monessa sekunnissa nopeus pienenee nollaan. Kuinka paljon se pienenee yhdessä sekunnissa?',
  check: (s) => {
    const r = s.ran[0]
    if (!r) return { ok: false, say: 'Säädä alkunopeus ja kiihtyvyys. Aja sitten koe.' }
    if (r.v0 !== s.goal.v0) return { ok: false, say: `Autosi lähti nopeudella ${fi(r.v0)} m/s. Mistä kohdasta katkoviiva alkaa?` }
    if (r.a === -s.goal.a) return { ok: false, say: 'Suuruus on oikein, mutta autosi kiihtyi. Mikä etumerkki tarvitaan, kun nopeus pienenee?' }
    if (r.a > 0) return { ok: false, say: 'Autosi nopeus kasvoi. Katkoviiva laskee. Millainen kiihtyvyys silloin on?' }
    if (r.a !== s.goal.a) {
      const stop = -s.goal.v0 / s.goal.a
      return { ok: false, say: `Alkunopeus on oikein. Katkoviivalla nopeus pienenee arvosta ${fi(s.goal.v0)} m/s nollaan ${fi(stop, stop % 1 ? 1 : 0)} sekunnissa. Kuinka paljon se on yhdessä sekunnissa?` }
    }
    if (!s.minus) return { ok: false, at: 'minus', say: 'Kuvaajat ovat päällekkäin. Vastaa vielä kysymykseen miinusmerkistä.' }
    if (s.minus === 'back') return { ok: false, at: 'minus', say: 'Katso autoa: ajoiko se missään vaiheessa taaksepäin? Nopeus oli koko ajan positiivinen tai nolla.' }
    if (s.minus === 'still') return { ok: false, at: 'minus', say: 'Auto pysähtyi vasta lopussa. Kiihtyvyys oli negatiivinen jo jarrutuksen aikana.' }
    return { ok: true, say: 'Kuvaaja laskee, joten kulmakerroin ja kiihtyvyys ovat negatiivisia.' }
  },
  solve: (s) => ({ ...s, ...s.goal, ran: [{ ...s.goal }], minus: 'slow' }),
  vary: (n) => ({ goal: [{ v0: 10, a: -2.5 }, { v0: 15, a: -3 }, { v0: 9, a: -1.5 }][(n - 1) % 3] }),
  after: (s) =>
    `Nopeuden kuvaajan [[kulmakerroin]] on kiihtyvyys:\n\n$$a=\\frac{\\Delta v}{\\Delta t}=\\frac{0-${tex(s.goal.v0)}\\ \\mathrm{\\tfrac ms}}{${tex(-s.goal.v0 / s.goal.a, 1)}\\ \\mathrm{s}}=${tex(s.goal.a, 1)}\\ \\mathrm{\\tfrac{m}{s^2}}$$\n\nMiinusmerkki kertoo suunnan. Tässä kiihtyvyys osoittaa liikettä vastaan, joten auto hidastuu.`,
  limits: { v0: [0, 16], a: [-4, 4] },
})

// ------------------------------------------------------------------ 4 · the area under the graph
type Area = { v0: number; v1: number; swept: boolean; one: string; s: string }
const AREA_T = 4
const areaRun = (s: Area) => drive(s.v0, (s.v1 - s.v0) / AREA_T, AREA_T)

function AreaScene({ s, set, solved }: SceneProps<Area>) {
  const m = areaRun(s)
  const run = useRun({ end: AREA_T, at: s.swept ? Infinity : 0, onEnd: () => set({ swept: true }) })
  const seek = (t: number) => {
    run.seek(t)
    if (t >= AREA_T - 0.05 && !s.swept) set({ swept: true })
  }
  return (
    <>
      <RoadStrip m={m} t={run.t} max={60} hidden={!solved} label={`Auto tiellä. Aika ${fi(run.t, 1)} s.${solved ? ` Paikka ${fi(at(m, run.t).s)} m.` : ' Tien asteikko on piilossa.'}`} />
      <TimePlot m={m} of="v" t={run.t} whole area x={5} ticks={every(1, 5)} y={{ max: 20, sym: 'v', unit: 'm/s', ticks: [0, 5, 10, 15, 20] }} height={290} onSeek={seek} label={`Kuvaaja: nopeus kasvaa tasaisesti arvosta ${fi(s.v0)} arvoon ${fi(s.v1)} metriä sekunnissa neljässä sekunnissa. Yksi ruutu on 1 sekunti kertaa 5 metriä sekunnissa.`} />
      <RunBar run={{ ...run, seek }} />
      <p className="muted small">{solved ? 'Nyt tien asteikko näkyy. Vertaa sitä laskemaasi matkaan.' : 'Voit vetää aikaa myös kuvaajassa. Tien asteikko on piilossa, kunnes olet laskenut matkan.'}</p>
    </>
  )
}

const area = step<Area>({
  text: 'Auton nopeus muuttuu, joten kaava $s=vt$ ei enää toimi suoraan. Matka on silti piilossa nopeuden kuvaajassa: se on kuvaajan alla oleva [[fysikaalinen pinta-ala|pinta-ala]].',
  start: { v0: 5, v1: 15, swept: false, one: '', s: '' },
  tasks: [
    { text: 'Aja koe tai vedä aikaa. Katso, miten pinta-ala kasvaa.', done: (s) => s.swept },
    { text: 'Yhden ruudun leveys on 1 s ja korkeus 5 m/s. Kuinka monta metriä yksi ruutu vastaa?', key: 'one', unit: 'm' },
    { text: 'Kuinka pitkän matkan auto kulkee 4 sekunnissa?', key: 's', unit: 'm' },
  ],
  Scene: AreaScene,
  hint: 'Laske kokonaiset ruudut. Kaksi puolikasta on yhteensä yksi ruutu. Tai jaa alue suorakulmioon ja kolmioon.',
  check: (s) => {
    const right = ((s.v0 + s.v1) / 2) * AREA_T
    return (
      (!s.swept ? { ok: false, say: 'Aja koe tai vedä aika loppuun asti.' } : undefined) ??
      first(
        wrongNumber(s.one, 5, 0.01, { at: 'one', unit: 'm', empty: 'Laske ensin, kuinka monta metriä yksi ruutu on.', far: 'Kerro ruudun leveys ja korkeus: $1\\ \\mathrm{s}\\cdot5\\ \\mathrm{\\tfrac{m}{s}}$. Sekunnit supistuvat pois.' }),
        wrongNumber(s.s, right, 1, {
          at: 's',
          unit: 'm',
          empty: 'Laske nyt, kuinka monta ruutua kuvaajan alla on.',
          far: 'Laske ruudut uudelleen. Jokainen kokonainen ruutu on 5 m, ja puolikas on 2,5 m.',
          usual: [
            [s.v1 * AREA_T, 'Laskit loppunopeudella. Auto ei ajanut koko aikaa niin nopeasti.'],
            [s.v0 * AREA_T, 'Laskit vain suorakulmion. Sen päällä on vielä kolmio.'],
            [((s.v1 - s.v0) / 2) * AREA_T, 'Laskit vain kolmion. Sen alla on vielä suorakulmio.'],
            [right / 5, 'Tämä on ruutujen määrä. Kerro se vielä yhden ruudun matkalla.', 0.1],
          ],
        }),
      ) ?? { ok: true, say: `Auto kulkee ${fi(right)} m. Tien asteikko näyttää saman.` }
    )
  },
  solve: (s) => ({ ...s, swept: true, one: '5', s: fi(((s.v0 + s.v1) / 2) * AREA_T) }),
  vary: (n) => [{ v0: 0, v1: 20 }, { v0: 5, v1: 20 }, { v0: 15, v1: 5 }][(n - 1) % 3],
  after: (s) => {
    const [low, high] = [Math.min(s.v0, s.v1), Math.max(s.v0, s.v1)]
    const [rect, tri] = [low * AREA_T, ((high - low) / 2) * AREA_T]
    return `Jaa alue helppoihin osiin:\n\n$$s=\\underbrace{${tex(low)}\\ \\mathrm{\\tfrac ms}\\cdot4\\ \\mathrm s}_{${tex(rect)}\\ \\mathrm m}+\\underbrace{\\tfrac12\\cdot4\\ \\mathrm s\\cdot${tex(high - low)}\\ \\mathrm{\\tfrac ms}}_{${tex(tri)}\\ \\mathrm m}=${tex(rect + tri)}\\ \\mathrm m$$\n\nPinta-alan yksikkö on sekunti kertaa metri sekunnissa eli metri. Siksi sitä sanotaan **fysikaaliseksi pinta-alaksi**.`
  },
  limits: { v0: [0, 20], v1: [0, 20] },
})

// ------------------------------------------------------------------ 5 · three motions one after the other
type Bus = { v: number; T1: number; T2: number; T3: number; seen: boolean; even: string; a1: string; a3: string; s: string }
const busRun = (s: Bus): Motion => ({ v0: 0, legs: [{ a: s.v / s.T1, T: s.T1 }, { a: 0, T: s.T2 }, { a: -s.v / s.T3, T: s.T3 }] })
const span = (a: number, b: number) => `${fi(a)}–${fi(b)} s`

function BusScene({ s, set, solved }: SceneProps<Bus>) {
  const m = busRun(s)
  const T = lasts(m)
  const all = at(m, T).s
  const run = useRun({ end: T, at: s.seen ? Infinity : 0, rate: 2, onEnd: () => set({ seen: true }) })
  const now = at(m, run.t)
  return (
    <>
      <RoadStrip m={m} t={run.t} max={Math.ceil(all / 20) * 20 + 10} step={20} who={(turn) => <BusSide turn={turn} />} hidden={!solved} label={`Bussi tiellä. Aika ${fi(run.t, 1)} s, nopeus ${fi(now.v, 1)} m/s.`} />
      <TimePlot m={m} of="v" t={run.t} whole area={solved} x={Math.ceil(T / 2) * 2} ticks={every(2, Math.ceil(T / 2) * 2)} y={{ max: 16, sym: 'v', unit: 'm/s', ticks: every(2, 16) }} height={270} onSeek={run.seek} label={`Kuvaaja: nopeus kasvaa nollasta arvoon ${fi(s.v)} m/s ajassa ${fi(s.T1)} s, pysyy samana ${fi(s.T2)} s ja pienenee nollaan ajassa ${fi(s.T3)} s.`}>
        {(X, _Y, box) => [s.T1, s.T1 + s.T2].map((x) => <path key={x} className="line part" d={`M${X(x)} ${box.top}V${box.bottom}`} />)}
      </TimePlot>
      <RunBar run={run} />
      <Readings items={[{ label: 'Nopeus nyt', value: `${fi(now.v, 1)} m/s`, tone: 'v' }]} />
    </>
  )
}

const three = step<Bus>({
  text: 'Bussi lähtee pysäkiltä, ajaa hetken tasaista nopeutta ja pysähtyy seuraavalle pysäkille. Kuvaajassa on kolme erilaista liikettä peräkkäin.',
  start: { v: 10, T1: 5, T2: 10, T3: 4, seen: false, even: '', a1: '', a3: '', s: '' },
  tasks: [
    {
      text: 'Millä välillä bussin nopeus on vakio?',
      key: 'even',
      options: [
        ['1', 'alussa'],
        ['2', 'keskellä'],
        ['3', 'lopussa'],
      ],
    },
    { text: 'Laske kiihtyvyys alussa, ennen ensimmäistä pystyviivaa.', key: 'a1', unit: 'm/s²' },
    { text: 'Laske kiihtyvyys lopussa, toisen pystyviivan jälkeen.', key: 'a3', unit: 'm/s²' },
    { text: 'Laske koko matka pysäkiltä pysäkille.', key: 's', unit: 'm' },
  ],
  Scene: BusScene,
  hint: 'Kiihtyvyys on kulmakerroin: nopeuden muutos jaettuna ajalla. Matka on kuvaajan alla oleva pinta-ala: kaksi kolmiota ja yksi suorakulmio.',
  check: (s) => {
    const [a1, a3, T] = [s.v / s.T1, -s.v / s.T3, s.T1 + s.T2 + s.T3]
    const right = (s.v * s.T1) / 2 + s.v * s.T2 + (s.v * s.T3) / 2
    if (!s.even) return { ok: false, at: 'even', say: 'Etsi kuvaajasta kohta, jossa nopeus ei muutu.' }
    if (s.even !== '2') return { ok: false, at: 'even', say: 'Katso, nouseeko vai laskeeko kuvaaja tällä välillä. Kun nopeus on vakio, kuvaaja on vaakasuora.' }
    return (
      first(
        wrongNumber(s.a1, a1, 0.06, { at: 'a1', unit: 'm/s²', empty: 'Laske kiihtyvyys alussa: nopeuden muutos jaettuna ajalla.', far: `Alussa nopeus kasvaa nollasta arvoon ${fi(s.v)} m/s ajassa ${fi(s.T1)} s.`, usual: [[1 / a1, 'Jaoit ajan nopeudella. Laske nopeuden muutos jaettuna ajalla.'], [s.v * s.T1, 'Kerroit nopeuden ja ajan. Kiihtyvyys on nopeuden muutos **jaettuna** ajalla.']] }),
        wrongNumber(s.a3, a3, 0.06, {
          at: 'a3',
          unit: 'm/s²',
          empty: 'Laske vielä kiihtyvyys lopussa.',
          far: `Lopussa nopeus pienenee arvosta ${fi(s.v)} m/s nollaan ajassa ${fi(s.T3)} s. Lue aika kahden pystyviivan avulla.`,
          usual: [
            [-a3, 'Suuruus on oikein. Nopeus kuitenkin pienenee. Mikä etumerkki kiihtyvyydellä on?'],
            [-s.v / T, 'Jaoit koko ajalla. Jarrutus alkaa vasta toisen pystyviivan kohdalla.'],
          ],
        }),
        wrongNumber(s.s, right, 1.5, {
          at: 's',
          unit: 'm',
          empty: 'Laske vielä matka kuvaajan alla olevasta pinta-alasta.',
          far: 'Laske kolme osaa erikseen: kolmio, suorakulmio ja kolmio. Laske ne sitten yhteen.',
          usual: [
            [s.v * T, 'Laskit kuin bussi ajaisi koko ajan suurinta nopeutta. Alussa ja lopussa on kolmio, ei suorakulmio.'],
            [s.v * s.T2, 'Tämä on vain keskimmäinen osa. Lisää vielä alku ja loppu.'],
          ],
        }),
      ) ?? { ok: true, say: `${fi((s.v * s.T1) / 2)} m + ${fi(s.v * s.T2)} m + ${fi((s.v * s.T3) / 2)} m = ${fi(right)} m.` }
    )
  },
  solve: (s) => ({ ...s, seen: true, even: '2', a1: fi(s.v / s.T1, 1), a3: fi(-s.v / s.T3, 1), s: fi((s.v * s.T1) / 2 + s.v * s.T2 + (s.v * s.T3) / 2) }),
  vary: (n) => [{ v: 12, T1: 4, T2: 8, T3: 6 }, { v: 15, T1: 6, T2: 6, T3: 5 }, { v: 8, T1: 4, T2: 12, T3: 2 }][(n - 1) % 3],
  after:
    'Nopeuden kuvaaja kertoo kaiken:\n\n- nouseva suora: kiihtyvä liike, $a>0$\n- vaakasuora: tasainen liike, $a=0$\n- laskeva suora: hidastuva liike, $a<0$\n- pinta-ala kuvaajan alla: matka',
  limits: { v: [4, 15], T1: [2, 8], T2: [2, 14], T3: [2, 8] },
})

// ------------------------------------------------------------------ the end
type Free = { v0: number; a: number; T: number }
function FreeScene({ s, set }: SceneProps<Free>) {
  const m = drive(s.v0, s.a, s.T)
  const end = at(m, s.T)
  const run = useRun({ end: s.T, at: 0 })
  const change = (patch: Partial<Free>, live?: boolean) => {
    if (run.t > 0) run.seek(0)
    set(patch, live)
  }
  const far = Math.max(20, end.s)
  const max = [20, 40, 60, 100, 160, 240, 320, 400].find((x) => x >= far) ?? 500
  const top = Math.max(s.v0, end.v, 1)
  return (
    <>
      <RoadStrip m={m} t={run.t} max={max} step={max <= 60 ? 10 : max <= 160 ? 20 : 80} label={`Auto tiellä. Aika ${fi(run.t, 1)} s.`} />
      <div className="sim-two even">
        <TimePlot m={m} of="s" t={run.t} whole y={{ max, sym: 's', unit: 'm' }} height={190} onSeek={run.seek} label="Paikka ajan funktiona" />
        <TimePlot m={m} of="v" t={run.t} whole area y={{ max: [4, 8, 12, 20, 30, 40, 60].find((x) => x >= top) ?? 60, sym: 'v', unit: 'm/s' }} height={190} onSeek={run.seek} label="Nopeus ajan funktiona" />
      </div>
      <RunBar run={run} />
      <div className="sim-sliders">
        <Slider label="Alkunopeus" sym={<>v<sub>0</sub></>} unit="m/s" value={s.v0} min={0} max={20} onLive={(v0) => change({ v0 }, true)} onDone={(v0) => change({ v0 })} />
        <Slider label="Kiihtyvyys" sym="a" unit="m/s²" value={s.a} min={-5} max={5} step={0.5} digits={1} onLive={(a) => change({ a }, true)} onDone={(a) => change({ a })} />
        <Slider label="Aika" sym="t" unit="s" value={s.T} min={2} max={8} onLive={(T) => change({ T }, true)} onDone={(T) => change({ T })} />
      </div>
      <Readings items={[{ label: 'Matka lopussa', value: `${fi(end.s, 1)} m` }, { label: 'Nopeus lopussa', value: `${fi(end.v, 1)} m/s`, tone: 'v' }]} />
    </>
  )
}

const lesson: Lesson = {
  terms: TERMS['fy4-auto'],
  steps: { tasainen: even, kiihtyva: faster, jarrutus: brake, 'pinta-ala': area, kolme: three },
  free: {
    text: 'Muuta alkunopeutta ja kiihtyvyyttä. Kokeile esimerkiksi: auto ajaa 10 m/s ja jarruttaa 5 m/s². Kuinka pitkä jarrutusmatka on? Entä jos nopeus on 20 m/s?',
    start: { v0: 10, a: -5, T: 4 },
    Scene: FreeScene,
  },
  remember: [
    'Paikan kuvaajan kulmakerroin on nopeus. Nopeuden kuvaajan kulmakerroin on kiihtyvyys.',
    'Nopeuden kuvaajan alla oleva pinta-ala on matka.',
    'Kiihtyvyys kertoo, kuinka paljon nopeus muuttuu joka sekunti. Kun auto hidastuu, kiihtyvyys on negatiivinen.',
    'Kaava $s=vt$ toimii vain, kun nopeus on vakio.',
  ],
  limits: 'Tie on suora, ja kiihtyvyys on joka vaiheessa vakio. Oikeassa autossa kiihtyvyys muuttuu koko ajan vähän.',
}
export default lesson
