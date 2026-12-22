import { useEffect } from 'react'
import { fi, near, tex } from '../../format'
import { at, type Motion } from '../../physics/line'
import { away, force, type Push } from '../../physics/push'
import { first, wrongNumber } from '../../player/checks'
import { Fixed, Readings, RunBar, Slider } from '../../player/Controls'
import { AimArrow, Arrow, Stage } from '../../player/Svg'
import { useRun } from '../../player/useRun'
import { Carts, Skaters, SpeedPlot } from '../../scenes/carts'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

/** How long the spring pushes, and how long a run is, s */
const T = 0.2
const END = 1
const F0 = 6
const push = (s: { a: number; b: number; F?: number }): Push => ({ a: s.a, b: s.b, F: s.F ?? F0, T })
/** What the lightest cart needs at the biggest force: the same scale for every run. */
const far = (F: number) => at(away({ a: 1, b: 1, F, T }, 1, END), END).s
const runOf = (p: Push, m: number): Motion => away(p, m, END)
const words = (p: Push, t: number) =>
  `Kaksi vaunua radalla. Vaunu A ${fi(p.a, 1)} kg, vaunu B ${fi(p.b, 1)} kg. ${t <= 0 ? 'Ne ovat paikallaan.' : force(p, t) ? 'Jousi työntää niitä erilleen.' : 'Ne liukuvat poispäin toisistaan.'}`
const speeds = (p: Push) => [
  { m: runOf(p, p.a), name: 'A' },
  { m: runOf(p, p.b), name: 'B' },
]

// ------------------------------------------------------------------ 1 · the forces are equal
type Who = { a: number; b: number; guess: string; ran: boolean; da: number | null; db: number | null; who: string }

function WhoScene({ s, set, solved }: SceneProps<Who>) {
  const p = push(s)
  const run = useRun({ end: END, at: s.ran ? END : 0, rate: 0.25, onEnd: () => set({ ran: true }) })
  // the result is there to see while they push
  const { seek } = run
  useEffect(() => void (solved && seek(T / 2)), [solved]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <Carts p={p} t={run.t} far={far(F0)} forces={solved} height={190} label={words(p, run.t)}>
        {({ a, b }) =>
          s.ran &&
          !solved &&
          run.t >= END && (
            <>
              <AimArrow x={a[0]} y={a[1] - 76} deg={s.da} len={36} snap={[0, 180]} kind="pull" label="F_A" name="Vaunuun A vaikuttava voima, suunta" onAim={(da, live) => set({ da }, live)} />
              <AimArrow x={b[0]} y={b[1] - 76} deg={s.db} len={36} snap={[0, 180]} kind="pull" label="F_B" name="Vaunuun B vaikuttava voima, suunta" onAim={(db, live) => set({ db }, live)} />
            </>
          )
        }
      </Carts>
      <RunBar run={run} step={0.05} digits={2} disabled={!s.guess} />
      {!s.guess && <p className="muted small">Ennusta ensin. Sitten voit laukaista jousen.</p>}
      {s.ran && (
        <Readings
          items={[
            { label: 'Anturi A, suurin lukema', value: `${fi(F0, 1)} N` },
            { label: 'Anturi B, suurin lukema', value: `${fi(F0, 1)} N` },
          ]}
        />
      )}
      <p className="muted small">Kummassakin vaunussa on voima-anturi. Se näyttää, kuinka suuri voima työntää vaunua.</p>
    </>
  )
}

const who = step<Who>({
  text: 'Vaunut A ja B ovat paikallaan sileällä radalla. Vaunussa A on jousi. Kun jousi laukeaa, se työntää vaunua B. Vaunu B on raskaampi.',
  start: { a: 1, b: 2, guess: '', ran: false, da: null, db: null, who: '' },
  tasks: [
    {
      text: 'Ennusta: kumpaan vaunuun vaikuttaa suurempi voima?',
      key: 'guess',
      options: [
        ['a', 'vaunuun A'],
        ['b', 'vaunuun B'],
        ['same', 'voimat ovat yhtä suuret'],
      ],
      lock: (s) => s.ran,
    },
    { text: 'Laukaise jousi. Seuraa antureita ja vaunuja.', done: (s) => s.ran },
    { text: 'Piirrä kumpaankin vaunuun voima, joka työntää sitä.', done: (s) => s.da !== null && s.db !== null },
    {
      text: 'Vertaa antureiden lukemia. Kumpi vaunu työntää toista kovempaa?',
      key: 'who',
      options: [
        ['a', 'vaunu A'],
        ['b', 'vaunu B'],
        ['same', 'yhtä kovaa'],
      ],
    },
  ],
  Scene: WhoScene,
  hint: 'Vaunu A lähtee vasemmalle. Mikä kappale työnsi sitä? Katso myös molempien antureiden suurin lukema.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.ran) return { ok: false, say: 'Laukaise jousi ja anna vaunujen liukua loppuun asti.' }
    if (s.da === null || s.db === null) return { ok: false, say: 'Piirrä voimanuoli kumpaankin vaunuun: vedä ympyrästä tai napauta sitä.' }
    if (s.da !== 180) return { ok: false, say: 'Vaunu A oli ensin paikallaan ja lähti vasemmalle. Mihin suuntaan sitä työnnettiin?' }
    if (s.db !== 0) return { ok: false, say: 'Vaunu B oli ensin paikallaan ja lähti oikealle. Mihin suuntaan sitä työnnettiin?' }
    if (!s.who) return { ok: false, at: 'who', say: 'Nuolet ovat oikein. Vertaa vielä antureiden lukemia.' }
    if (s.who === 'a') return { ok: false, at: 'who', say: 'Jousi on vaunussa A, mutta katso antureita. Kuinka suuri voima työnsi vaunua A, ja kuinka suuri vaunua B?' }
    if (s.who === 'b') return { ok: false, at: 'who', say: 'Vaunu B on raskaampi, mutta näkyykö se antureiden lukemissa?' }
    return { ok: true, say: s.guess === 'same' ? 'Ennusteesi piti paikkansa. Voimat ovat yhtä suuret ja vastakkaissuuntaiset.' : 'Voimat ovat yhtä suuret ja vastakkaissuuntaiset, vaikka jousi on vaunussa A ja vaunu B on raskaampi.' }
  },
  solve: (s) => ({ ...s, guess: s.guess || 'same', ran: true, da: 180, db: 0, who: 'same' }),
  vary: (n) => [{ a: 3, b: 1.5 }, { a: 1.5, b: 4 }, { a: 2, b: 2 }][(n - 1) % 3],
  after:
    'Voima on aina kahden kappaleen [[vuorovaikutus]]. Kun A työntää B:tä, B työntää A:ta **yhtä suurella** ja **vastakkaisella** voimalla. Tämä on [[voiman ja vastavoiman laki]]:\n\n$$\\bar F_A=-\\bar F_B$$\n\nVoimat vaikuttavat eri kappaleisiin. Siksi ne eivät kumoa toisiaan, ja molemmat vaunut lähtevät liikkeelle.',
  limits: { a: [1, 5], b: [1, 5] },
})

// ------------------------------------------------------------------ 2 · the accelerations are not
type Acc = { a: number; b: number; F: number; aa: string; ab: string }

function AccScene({ s, solved }: SceneProps<Acc>) {
  const p = push(s)
  const run = useRun({ end: END, rate: 0.25 })
  const top = Math.ceil((s.F / Math.min(s.a, s.b)) * T * 5 + 0.5) / 5
  return (
    <>
      <Carts p={p} t={run.t} far={far(s.F / Math.min(s.a, s.b))} label={words(p, run.t)} />
      <SpeedPlot list={speeds(p)} t={run.t} x={{ max: END, ticks: [0, 0.2, 0.4, 0.6, 0.8, 1] }} y={{ max: top }} label={`Kuvaaja: vaunujen vauhti ajan funktiona. Työnnön aikana A:n vauhti kasvaa ${s.a < s.b ? 'nopeammin' : 'hitaammin'} kuin B:n.`} />
      <RunBar run={run} step={0.05} digits={2} />
      <Fixed items={[`voima ${fi(s.F, 1)} N`, `työnnön kesto ${fi(T, 2)} s`, `A: ${fi(s.a, 1)} kg`, `B: ${fi(s.b, 1)} kg`]} />
      {solved && (
        <Readings
          items={[
            { label: 'A:n kiihtyvyys', value: `${fi(s.F / s.a, 1)} m/s²`, tone: 'a' },
            { label: 'B:n kiihtyvyys', value: `${fi(s.F / s.b, 1)} m/s²`, tone: 'a' },
          ]}
        />
      )}
    </>
  )
}

const accelerations = step<Acc>({
  text: 'Voimat ovat yhtä suuret, mutta vaunut eivät lähde yhtä nopeasti. [[kiihtyvyys|Kiihtyvyys]] riippuu voimasta ja [[massa|massasta]]. Tämä on [[dynamiikan peruslaki]]: $\\Sigma F=ma$.',
  start: { a: 1, b: 2, F: F0, aa: '', ab: '' },
  tasks: [
    { text: 'Laske vaunun A kiihtyvyys työnnön aikana.', key: 'aa', unit: 'm/s²' },
    { text: 'Laske vaunun B kiihtyvyys työnnön aikana.', key: 'ab', unit: 'm/s²' },
  ],
  Scene: AccScene,
  hint: 'Kumpaankin vaunuun vaikuttaa vaakasuunnassa vain yksi voima. Ratkaise yhtälöstä $F=ma$ kiihtyvyys: $a=\\frac Fm$. Käytä kummallekin vaunulle sen omaa massaa.',
  check: (s) => {
    const one = (key: 'aa' | 'ab', m: number, other: number, name: string) =>
      wrongNumber(s[key], s.F / m, 0.06, {
        at: key,
        unit: 'm/s²',
        empty: `Laske vaunun ${name} kiihtyvyys: voima jaettuna massalla.`,
        far: `Vaunun ${name} massa on ${fi(m, 1)} kg, ja sitä työntää ${fi(s.F, 1)} N. Mitä saat, kun jaat voiman massalla?`,
        usual: [
          [s.F * m, 'Kerroit voiman ja massan. Ratkaise yhtälöstä $F=ma$ ensin $a$.'],
          [m / s.F, 'Jaoit massan voimalla. Kiihtyvyys on voima jaettuna massalla.'],
          [s.F / (s.a + s.b), 'Laskit vaunujen yhteisellä massalla. Voima työntää vain yhtä vaunua, joten käytä sen omaa massaa.'],
          [s.F / other, `Tämä on toisen vaunun kiihtyvyys. Mikä on vaunun ${name} massa?`],
        ],
      })
    return first(one('aa', s.a, s.b, 'A'), one('ab', s.b, s.a, 'B')) ?? { ok: true, say: 'Sama voima antaa kevyemmälle vaunulle suuremman kiihtyvyyden. Aja koe ja vertaa kuvaajien jyrkkyyttä.' }
  },
  solve: (s) => ({ ...s, aa: fi(s.F / s.a, 1), ab: fi(s.F / s.b, 1) }),
  vary: (n) => [{ a: 4, b: 1, F: 8 }, { a: 1.5, b: 3, F: 9 }, { a: 5, b: 2, F: 10 }][(n - 1) % 3],
  after: (s) =>
    `Voima on sama, mutta massa on eri:\n\n$$a_A=\\frac{F}{m_A}=\\frac{${tex(s.F, 1)}\\ \\mathrm N}{${tex(s.a, 1)}\\ \\mathrm{kg}}=${tex(s.F / s.a, 1)}\\ \\mathrm{\\tfrac{m}{s^2}}$$\n\n$$a_B=\\frac{F}{m_B}=\\frac{${tex(s.F, 1)}\\ \\mathrm N}{${tex(s.b, 1)}\\ \\mathrm{kg}}=${tex(s.F / s.b, 1)}\\ \\mathrm{\\tfrac{m}{s^2}}$$\n\nMitä suurempi massa on, sitä vaikeampi kappaleen nopeutta on muuttaa.`,
  limits: { a: [1, 5], b: [1, 5], F: [1, 10] },
})

// ------------------------------------------------------------------ 3 · choose the masses
type Mass = { a: number; b: number; times: number; ran: { a: number; b: number }[]; forces: string }

/** One run with these masses; changing them goes back to the start. */
function useCarts(s: { a: number; b: number }, ran: { a: number; b: number } | undefined, onEnd: () => void, set: (patch: Partial<{ a: number; b: number }>, live?: boolean) => void) {
  const same = ran?.a === s.a && ran?.b === s.b
  const run = useRun({ end: END, at: same ? END : 0, rate: 0.25, onEnd })
  return {
    run,
    change: (patch: Partial<{ a: number; b: number }>, live?: boolean) => {
      if (run.t > 0) run.seek(0)
      set(patch, live)
    },
  }
}
const MassSliders = ({ s, change, off }: { s: { a: number; b: number }; change: (patch: Partial<{ a: number; b: number }>, live?: boolean) => void; off?: boolean }) => (
  <>
    <Slider label="Vaunun A massa" sym={<>m<sub>A</sub></>} unit="kg" value={s.a} min={1} max={5} step={0.5} digits={1} disabled={off} onLive={(a) => change({ a }, true)} onDone={(a) => change({ a })} />
    <Slider label="Vaunun B massa" sym={<>m<sub>B</sub></>} unit="kg" value={s.b} min={1} max={5} step={0.5} digits={1} disabled={off} onLive={(b) => change({ b }, true)} onDone={(b) => change({ b })} />
  </>
)

function MassScene({ s, set, solved }: SceneProps<Mass>) {
  const p = push(s)
  const { run, change } = useCarts(s, s.ran[0], () => set({ ran: [{ a: s.a, b: s.b }] }), set)
  const done = s.ran[0]?.a === s.a && s.ran[0].b === s.b && run.t >= END
  return (
    <>
      <Carts p={p} t={run.t} far={far(F0)} label={words(p, run.t)} />
      <SpeedPlot list={speeds(p)} t={run.t} height={190} x={{ max: END, ticks: [0, 0.2, 0.4, 0.6, 0.8, 1] }} y={{ max: 1.4, ticks: [0, 0.2, 0.4, 0.6, 0.8, 1, 1.2, 1.4] }} label="Kuvaaja: vaunujen vauhti ajan funktiona" />
      <RunBar run={run} step={0.05} digits={2} />
      <div className="sim-sliders">
        <MassSliders s={s} change={change} off={solved} />
      </div>
      <Readings
        items={[
          { label: 'A:n kiihtyvyys', value: done ? `${fi(F0 / s.a, 1)} m/s²` : '–', tone: 'a' },
          { label: 'B:n kiihtyvyys', value: done ? `${fi(F0 / s.b, 1)} m/s²` : '–', tone: 'a' },
          { label: 'Kumpikin anturi', value: done ? `${fi(F0, 1)} N` : '–' },
        ]}
      />
    </>
  )
}

const NAMES: Record<number, string> = { 2: 'kaksinkertainen', 3: 'kolminkertainen', 4: 'nelinkertainen' }
const masses = step<Mass>({
  text: 'Nyt voit muuttaa vaunujen massoja. Jousi työntää joka kerta 6,0 N:n voimalla.',
  start: { a: 2, b: 2, times: 3, ran: [], forces: '' },
  tasks: [
    { text: 'Valitse massat niin, että vaunun A kiihtyvyys on **kolme kertaa** niin suuri kuin vaunun B. Aja koe.', done: (s) => !!s.ran[0] && near(s.ran[0].b / s.ran[0].a, s.times, 0.01) },
    {
      text: 'Mitä voimille tapahtui, kun muutit massoja?',
      key: 'forces',
      options: [
        ['heavy', 'Raskaampaan vaunuun vaikuttaa suurempi voima.'],
        ['light', 'Kevyempään vaunuun vaikuttaa suurempi voima.'],
        ['same', 'Voimat ovat edelleen yhtä suuret.'],
      ],
    },
  ],
  Scene: MassScene,
  hint: 'Voima on sama. Jos massa on kolminkertainen, kuinka suuri kiihtyvyys on? Kumman vaunun pitää olla raskaampi?',
  check: (s) => {
    const r = s.ran[0]
    if (!r) return { ok: false, say: 'Valitse massat ja aja koe loppuun.' }
    const k = r.b / r.a
    if (near(1 / k, s.times, 0.01)) return { ok: false, say: `Nyt B:n kiihtyvyys on ${NAMES[s.times]}. Tehtävässä A:n pitää kiihtyä enemmän. Kumpi vaunu on silloin kevyempi?` }
    if (near(k, 1, 0.01)) return { ok: false, say: 'Massat ovat samat, ja siksi kiihtyvyydetkin ovat samat. Muuta toista massaa.' }
    if (!near(k, s.times, 0.01)) return { ok: false, say: `Nyt A:n kiihtyvyys on ${fi(F0 / r.a, 1)} m/s² ja B:n ${fi(F0 / r.b, 1)} m/s². Montako kertaa suurempi A:n kiihtyvyys on?` }
    if (!s.forces) return { ok: false, at: 'forces', say: 'Kiihtyvyyksien suhde on oikein. Katso vielä antureita ja vastaa kysymykseen voimista.' }
    if (s.forces !== 'same') return { ok: false, at: 'forces', say: 'Katso antureita: mitä kumpikin näyttää? Vaikuttaako vaunun massa lukemaan?' }
    return { ok: true, say: `Kun massojen suhde on 1 : ${s.times}, kiihtyvyyksien suhde on ${s.times} : 1. Voimat ovat silti yhtä suuret.` }
  },
  solve: (s) => ({ ...s, a: 1, b: s.times, ran: [{ a: 1, b: s.times }], forces: 'same' }),
  after:
    'Kun voima on sama, massa ja kiihtyvyys ovat **kääntäen verrannolliset**: kolminkertainen massa antaa kolmasosan kiihtyvyydestä.\n\n$$m_Aa_A=m_Ba_B=F$$\n\nÄlä sekoita voimaa ja kiihtyvyyttä. Kevyt vaunu lähtee nopeammin, mutta sitä ei työnnetä kovempaa.',
  limits: { a: [1, 5], b: [1, 5], times: [2, 4] },
})

// ------------------------------------------------------------------ 4 · after the push
type Free = { a: number; b: number; guess: string; seen: boolean; when: string; net: string }

function LooseScene({ s, set, solved }: SceneProps<Free>) {
  const p = push(s)
  const run = useRun({ end: END, at: s.seen ? END : 0, rate: 0.25, onEnd: () => set({ seen: true }) })
  return (
    <>
      <Carts p={p} t={run.t} far={far(F0)} label={words(p, run.t)} />
      <SpeedPlot list={speeds(p).slice(1)} t={run.t} height={230} x={{ max: END, ticks: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1] }} y={{ max: 1, ticks: [0, 0.2, 0.4, 0.6, 0.8, 1] }} label="Kuvaaja: vaunun B vauhti ajan funktiona. Se kasvaa ensin tasaisesti ja pysyy sitten samana.">
        {(X, _Y, box) => solved && <path className="line part" d={`M${X(T)} ${box.top}V${box.bottom}`} />}
      </SpeedPlot>
      <RunBar run={run} step={0.05} digits={2} disabled={!s.guess} />
      {!s.guess && <p className="muted small">Ennusta ensin. Sitten voit laukaista jousen.</p>}
    </>
  )
}

const loose = step<Free>({
  text: 'Jousi työntää vain hetken. Sen jälkeen vaunut eivät enää kosketa toisiaan. Rata on niin sileä, että kitkaa ei oteta huomioon.',
  start: { a: 1, b: 2, guess: '', seen: false, when: '', net: '' },
  tasks: [
    {
      text: 'Ennusta: mitä vaunun B vauhdille tapahtuu työnnön jälkeen?',
      key: 'guess',
      options: [
        ['slow', 'Se pienenee.'],
        ['same', 'Se pysyy samana.'],
        ['grow', 'Se kasvaa edelleen.'],
      ],
      lock: (s) => s.seen,
    },
    { text: 'Laukaise jousi.', done: (s) => s.seen },
    { text: 'Lue kuvaajasta: millä hetkellä jousi lakkaa työntämästä?', key: 'when', unit: 's' },
    {
      text: 'Mikä on vaunuun B vaikuttava [[kokonaisvoima]] työnnön jälkeen?',
      key: 'net',
      options: [
        ['on', 'liikkeen suuntainen'],
        ['zero', 'nolla'],
        ['back', 'liikettä vastaan'],
      ],
    },
  ],
  Scene: LooseScene,
  hint: 'Kun jousi työntää, vauhti kasvaa. Etsi kuvaajasta kohta, jossa vauhti lakkaa kasvamasta. Mitkä kappaleet koskettavat vaunua sen jälkeen?',
  check: (s) =>
    (!s.guess ? { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' } : !s.seen ? { ok: false, say: 'Laukaise jousi ja anna vaunun liukua loppuun asti.' } : undefined) ??
    wrongNumber(s.when, T, 0.025, { at: 'when', unit: 's', empty: 'Etsi kuvaajasta kohta, jossa viiva muuttuu vaakasuoraksi.', far: 'Työntö loppuu silloin, kun vauhti lakkaa kasvamasta. Missä kohdassa kuvaaja taittuu?', usual: [[END, 'Tämä on kokeen loppu. Vauhti lakkasi kasvamasta jo paljon aikaisemmin.', 0.02]] }) ??
    (!s.net
      ? { ok: false, at: 'net', say: 'Aika on oikein. Vastaa vielä kysymykseen kokonaisvoimasta.' }
      : s.net === 'on'
        ? { ok: false, at: 'net', say: 'Mikä kappale työntäisi vaunua eteenpäin? Jos voima vaikuttaisi, vauhti kasvaisi. Mitä kuvaaja näyttää?' }
        : s.net === 'back'
          ? { ok: false, at: 'net', say: 'Jos voima vaikuttaisi liikettä vastaan, vauhti pienenisi. Mitä kuvaaja näyttää?' }
          : { ok: true, say: s.guess === 'same' ? 'Ennusteesi piti paikkansa: vauhti pysyy samana.' : 'Koe näyttää, että vauhti pysyy samana. Liike ei tarvitse voimaa.' }),
  solve: (s) => ({ ...s, guess: s.guess || 'same', seen: true, when: fi(T, 2), net: 'zero' }),
  vary: (n) => [{ a: 1, b: 1.5 }, { a: 2, b: 3 }, { a: 3, b: 1 }][(n - 1) % 3],
  after:
    'Työnnön jälkeen vaunuun vaikuttavat vain paino ja tukivoima, ja ne kumoavat toisensa. [[kokonaisvoima|Kokonaisvoima]] on nolla, joten nopeus ei muutu. Tämä on [[jatkavuuden laki]].\n\nVoima ei jää vaunun sisään. Liikkeen **muutos** tarvitsee voimaa, liike itse ei.',
  limits: { a: [1, 5], b: [1, 5] },
})

// ------------------------------------------------------------------ 5 · which forces are a pair
type Pairs = { g: string; n: string; p: string }
const BODY: Record<string, { on: 'B' | 'A' | 'earth' | 'track'; way: 'up' | 'down' | 'left' | 'right' }> = {
  trackUp: { on: 'B', way: 'up' },
  bUp: { on: 'earth', way: 'up' },
  bDown: { on: 'track', way: 'down' },
  earthDown: { on: 'B', way: 'down' },
  bLeft: { on: 'A', way: 'left' },
  on: { on: 'B', way: 'right' },
}

function PairScene({ s, solved }: SceneProps<Pairs>) {
  return (
    <>
      <Stage height={316} label="Vaunu A työntää vaunua B radalla. Alhaalla on Maa. Kuvassa ovat voimat, joiden paria etsit, ja valitsemasi vastavoimat." className="sim-track">
        {(w) => {
          const [xa, xb] = [w * 0.34, w * 0.62]
          const top = 112
          const wide = Math.min(104, w * 0.24)
          const draw = (on: string, way: string, kind: 'G' | 'N' | 'pull', faint: boolean) => {
            // as long as there is room for the letter after the tip
            const len = Math.min(62, w - xb - wide / 2 - 28)
            const spot = {
              B: { up: [xb + 18, top + 44], down: [xb - 18, top + 24], left: [xb, top + 10], right: [xb + wide / 2, top + 14] },
              A: { left: [xa - wide / 2, top + 14], up: [xa, top], down: [xa, top], right: [xa, top] },
              earth: { up: [xb - 18, 288], down: [xb, 262], left: [xb, 262], right: [xb, 262] },
              track: { down: [xb + 18, top + 46], up: [xb, top], left: [xb, top], right: [xb, top] },
            }[on as 'B']![way as 'up']!
            const [dx, dy] = { up: [0, -len], down: [0, len], left: [-len, 0], right: [len, 0] }[way as 'up']!
            return <Arrow key={`${on}${way}${kind}${faint}`} x={spot[0]} y={spot[1]} dx={dx} dy={dy} kind={kind} need={faint} label={on === 'B' && !faint ? { G: 'G', N: 'N', pull: 'F' }[kind] : undefined} />
          }
          const chosen = (key: keyof Pairs, kind: 'G' | 'N' | 'pull') => s[key] && BODY[s[key]] && draw(BODY[s[key]].on, BODY[s[key]].way, kind, !solved)
          return (
            <>
              <path className="earth" d={`M-10 316V286Q${w / 2} 258 ${w + 10} 286V316z`} />
              <text className="sim-small on-earth" x={10} y={307}>
                Maa
              </text>
              <rect className="track" x={0} y={top + 46} width={w} height={10} />
              <text className="sim-small" x={10} y={top + 76}>
                rata
              </text>
              {[
                [xa, 'A'],
                [xb, 'B'],
              ].map(([x, name]) => (
                <g key={name} className="sim-cart">
                  <rect className="body" x={(x as number) - wide / 2} y={top} width={wide} height={32} rx={5} />
                  <circle className="tyre" cx={(x as number) - wide / 4} cy={top + 38} r={8} />
                  <circle className="tyre" cx={(x as number) + wide / 4} cy={top + 38} r={8} />
                  <text className="who" x={x as number} y={top + 21} textAnchor="middle">
                    {name}
                  </text>
                </g>
              ))}
              <path className="spring" d={`M${xa + wide / 2} ${top + 14}l${(xb - xa - wide) * 0.2} -6l${(xb - xa - wide) * 0.2} 12l${(xb - xa - wide) * 0.2} -12l${(xb - xa - wide) * 0.2} 12L${xb - wide / 2} ${top + 14}`} />
              {draw('B', 'down', 'G', false)}
              {draw('B', 'up', 'N', false)}
              {draw('B', 'right', 'pull', false)}
              {chosen('g', 'G')}
              {chosen('n', 'N')}
              {chosen('p', 'pull')}
            </>
          )
        }}
      </Stage>
      <p className="muted small">Yhtenäiset nuolet ovat vaunuun B vaikuttavat voimat. Valitsemasi vastavoima näkyy katkoviivalla siinä kappaleessa, johon se vaikuttaa.</p>
    </>
  )
}

const pairs = step<Pairs>({
  text: 'Jokaisella voimalla on [[vastavoima]]. Vaunuun B vaikuttaa työnnön aikana kolme voimaa. Etsi jokaiselle vastavoima.',
  start: { g: '', n: '', p: '' },
  tasks: [
    {
      text: 'Vaunu A työntää vaunua B oikealle. Mikä on vastavoima?',
      key: 'p',
      options: [
        ['on', 'Vaunu B jatkaa oikealle.'],
        ['bLeft', 'Vaunu B työntää vaunua A vasemmalle.'],
      ],
    },
    {
      text: '**Paino:** Maa vetää vaunua B alaspäin. Mikä on vastavoima?',
      key: 'g',
      options: [
        ['trackUp', 'Rata työntää vaunua B ylöspäin.'],
        ['bUp', 'Vaunu B vetää Maata ylöspäin.'],
        ['bDown', 'Vaunu B työntää rataa alaspäin.'],
      ],
    },
    {
      text: '**Tukivoima:** rata työntää vaunua B ylöspäin. Mikä on vastavoima?',
      key: 'n',
      options: [
        ['earthDown', 'Maa vetää vaunua B alaspäin.'],
        ['bUp', 'Vaunu B vetää Maata ylöspäin.'],
        ['bDown', 'Vaunu B työntää rataa alaspäin.'],
      ],
    },
  ],
  Scene: PairScene,
  hint: 'Vaihda kappaleiden paikkaa: jos A vaikuttaa B:hen, vastavoimalla B vaikuttaa A:han. Molemmissa on samat kaksi kappaletta.',
  check: (s) => {
    if (!s.p) return { ok: false, at: 'p', say: 'Aloita työntävästä voimasta: mikä kappale vaikuttaa ja mihin?' }
    if (s.p !== 'bLeft') return { ok: false, at: 'p', say: 'Tämä on liike, ei voima. Mihin kappaleeseen vaunu B vaikuttaa?' }
    if (!s.g) return { ok: false, at: 'g', say: 'Etsi sitten painon vastavoima.' }
    if (s.g === 'trackUp') return { ok: false, at: 'g', say: 'Paino ja tukivoima vaikuttavat **samaan** kappaleeseen, vaunuun B. Vastavoima vaikuttaa aina toiseen kappaleeseen. Mikä kappale aiheuttaa painon?' }
    if (s.g !== 'bUp') return { ok: false, at: 'g', say: 'Painossa kappaleet ovat Maa ja vaunu B. Tässä voimassa on mukana rata. Mitkä kaksi kappaletta vastavoimassa pitää olla?' }
    if (!s.n) return { ok: false, at: 'n', say: 'Etsi vielä tukivoiman vastavoima.' }
    if (s.n === 'earthDown') return { ok: false, at: 'n', say: 'Tukivoima ja paino vaikuttavat **samaan** kappaleeseen, vaunuun B. Mihin kappaleeseen vaunu B vaikuttaa, kun rata työntää sitä?' }
    if (s.n !== 'bDown') return { ok: false, at: 'n', say: 'Tukivoimassa kappaleet ovat rata ja vaunu B. Mitkä kaksi kappaletta vastavoimassa pitää olla?' }
    return { ok: true, say: 'Jokaisessa parissa on samat kaksi kappaletta, mutta ne ovat vaihtaneet paikkaa.' }
  },
  solve: () => ({ g: 'bUp', n: 'bDown', p: 'bLeft' }),
  after:
    'Tunnista voima ja vastavoima näin:\n\n- Niissä on samat kaksi kappaletta.\n- Ne vaikuttavat **eri** kappaleisiin.\n- Ne ovat yhtä suuret ja vastakkaissuuntaiset.\n\nPaino ja tukivoima ovat tässä yhtä suuret, mutta ne eivät ole voima ja vastavoima: molemmat vaikuttavat vaunuun.',
})

// ------------------------------------------------------------------ 6 · the same on ice
type Ice = { a: number; b: number; F: number; back: string; aa: string; ab: string }
const ICE_T = 0.6
const ICE_END = 2

function IceScene({ s, solved }: SceneProps<Ice>) {
  const p: Push = { a: s.a, b: s.b, F: s.F, T: ICE_T }
  const [A, B] = [away(p, s.a, ICE_END), away(p, s.b, ICE_END)]
  const run = useRun({ end: ICE_END, rate: 0.5 })
  const t = solved ? run.t : 0
  return (
    <>
      <Skaters p={p} t={t} far={Math.max(at(A, ICE_END).s, at(B, ICE_END).s)} forces label={`Aikuinen ja lapsi seisovat luistimilla vastakkain ja työntävät toisiaan käsillä. Aikuisen massa ${fi(s.a)} kg, lapsen ${fi(s.b)} kg.`} />
      {solved ? (
        <>
          <SpeedPlot
            list={[
              { m: A, name: 'aikuinen' },
              { m: B, name: 'lapsi' },
            ]}
            t={run.t}
            height={190}
            x={{ max: ICE_END }}
            y={{ max: Math.ceil((s.F / Math.min(s.a, s.b)) * ICE_T * 5 + 0.5) / 5 }}
            label="Kuvaaja: aikuisen ja lapsen vauhti ajan funktiona"
          />
          <RunBar run={run} step={0.1} />
        </>
      ) : (
        <Fixed items={[`aikuinen ${fi(s.a)} kg`, `lapsi ${fi(s.b)} kg`, `aikuinen työntää lasta voimalla ${fi(s.F)} N`]} />
      )}
      {!solved && <p className="muted small">Voit ajaa kokeen, kun olet vastannut oikein.</p>}
    </>
  )
}

const ice = step<Ice>({
  text: 'Aikuinen ja lapsi seisovat luistimilla. Aikuinen työntää lasta. Jäällä on niin vähän kitkaa, että sitä ei oteta huomioon.',
  start: { a: 75, b: 25, F: 50, back: '', aa: '', ab: '' },
  tasks: [
    { text: 'Kuinka suurella voimalla lapsi vaikuttaa aikuiseen?', key: 'back', unit: 'N' },
    { text: 'Laske lapsen kiihtyvyys työnnön aikana.', key: 'ab', unit: 'm/s²' },
    { text: 'Laske aikuisen kiihtyvyys työnnön aikana.', key: 'aa', unit: 'm/s²' },
  ],
  Scene: IceScene,
  hint: 'Aloita voiman ja vastavoiman laista. Laske sitten kummankin kiihtyvyys erikseen: $a=\\frac Fm$.',
  check: (s) =>
    first(
      wrongNumber(s.back, s.F, 0.5, {
        at: 'back',
        unit: 'N',
        empty: 'Mieti ensin, kuinka suuri vastavoima on.',
        far: 'Aikuinen työntää lasta. Mitä voiman ja vastavoiman laki sanoo vastavoiman suuruudesta?',
        usual: [
          [0, 'Lapsi ei ehkä työnnä tahallaan, mutta aikuinenkin alkaa liukua. Mikä voima työntää aikuista?'],
          [(s.F * s.b) / s.a, 'Massa ei vaikuta vastavoimaan. Muista vaunut: mitä antureissa luki?'],
          [(s.F * s.a) / s.b, 'Massa ei vaikuta vastavoimaan. Muista vaunut: mitä antureissa luki?'],
        ],
      }),
      wrongNumber(s.ab, s.F / s.b, 0.06, {
        at: 'ab',
        unit: 'm/s²',
        empty: 'Laske lapsen kiihtyvyys: voima jaettuna lapsen massalla.',
        far: `Lapsen massa on ${fi(s.b)} kg, ja häntä työntää ${fi(s.F)} N.`,
        usual: [[s.b / s.F, 'Jaoit massan voimalla. Kiihtyvyys on voima jaettuna massalla.'], [s.F / s.a, 'Tämä on aikuisen kiihtyvyys. Käytä lapsen massaa.']],
      }),
      wrongNumber(s.aa, s.F / s.a, 0.03, {
        at: 'aa',
        unit: 'm/s²',
        empty: 'Laske vielä aikuisen kiihtyvyys.',
        far: `Aikuisen massa on ${fi(s.a)} kg. Kuinka suuri voima häntä työntää?`,
        usual: [[0, 'Aikuiseenkin vaikuttaa voima. Kuinka suuri se on?', 0.001], [s.F / s.b, 'Tämä on lapsen kiihtyvyys. Käytä aikuisen massaa.']],
      }),
    ) ?? { ok: true, say: `Voimat ovat yhtä suuret, mutta lapsen kiihtyvyys on ${fi(s.a / s.b, s.a % s.b ? 1 : 0)} kertaa niin suuri kuin aikuisen.` },
  solve: (s) => ({ ...s, back: fi(s.F), ab: fi(s.F / s.b, 1), aa: fi(s.F / s.a, 2) }),
  vary: (n) => [{ a: 80, b: 40, F: 60 }, { a: 90, b: 30, F: 45 }, { a: 70, b: 35, F: 70 }][(n - 1) % 3],
  after: (s) =>
    `Lapsi vaikuttaa aikuiseen ${fi(s.F)} N:n voimalla. Kiihtyvyydet ovat\n\n$$a_{\\text{lapsi}}=\\frac{${tex(s.F)}\\ \\mathrm N}{${tex(s.b)}\\ \\mathrm{kg}}=${tex(s.F / s.b, 1)}\\ \\mathrm{\\tfrac{m}{s^2}}$$\n\n$$a_{\\text{aikuinen}}=\\frac{${tex(s.F)}\\ \\mathrm N}{${tex(s.a)}\\ \\mathrm{kg}}=${tex(s.F / s.a, 2)}\\ \\mathrm{\\tfrac{m}{s^2}}$$`,
  limits: { a: [30, 120], b: [15, 100], F: [10, 200] },
})

// ------------------------------------------------------------------ the end
type Play = { a: number; b: number; F: number }
function PlayScene({ s, set }: SceneProps<Play>) {
  const p = push(s)
  const run = useRun({ end: END, rate: 0.25 })
  const change = (patch: Partial<Play>, live?: boolean) => {
    if (run.t > 0) run.seek(0)
    set(patch, live)
  }
  return (
    <>
      <Carts p={p} t={run.t} far={far(10)} label={words(p, run.t)} />
      <SpeedPlot list={speeds(p)} t={run.t} height={190} x={{ max: END, ticks: [0, 0.2, 0.4, 0.6, 0.8, 1] }} y={{ max: 2.2, ticks: [0, 0.5, 1, 1.5, 2] }} label="Kuvaaja: vaunujen vauhti ajan funktiona" />
      <RunBar run={run} step={0.05} digits={2} />
      <div className="sim-sliders">
        <MassSliders s={s} change={change} />
        <Slider label="Jousen voima" sym="F" unit="N" value={s.F} min={1} max={10} step={0.5} digits={1} onLive={(F) => change({ F }, true)} onDone={(F) => change({ F })} />
      </div>
      <Readings
        items={[
          { label: 'A:n kiihtyvyys', value: `${fi(s.F / s.a, 1)} m/s²`, tone: 'a' },
          { label: 'B:n kiihtyvyys', value: `${fi(s.F / s.b, 1)} m/s²`, tone: 'a' },
        ]}
      />
    </>
  )
}

const lesson: Lesson = {
  terms: TERMS['fy4-tyonto'],
  steps: { voimat: who, kiihtyvyydet: accelerations, massat: masses, irti: loose, parit: pairs, uusi: ice },
  free: {
    text: 'Muuta massoja ja jousen voimaa. Kokeile: milloin vaunut saavat saman vauhdin? Mitä tapahtuu, kun voima kaksinkertaistuu?',
    start: { a: 1, b: 3, F: 6 },
    Scene: PlayScene,
  },
  remember: [
    'Kun A vaikuttaa B:hen, B vaikuttaa A:han yhtä suurella ja vastakkaisella voimalla.',
    'Voima ja vastavoima vaikuttavat eri kappaleisiin. Siksi ne eivät kumoa toisiaan.',
    'Kiihtyvyys on kokonaisvoima jaettuna massalla: $a=\\frac{\\Sigma F}{m}$.',
    'Jos kokonaisvoima on nolla, nopeus ei muutu. Liike ei tarvitse voimaa.',
  ],
  limits: 'Kitkaa ja ilmanvastusta ei ole. Jousen voima pysyy mallissa samana koko työnnön ajan. Oikean jousen voima pienenee, kun jousi pitenee.',
}
export default lesson
