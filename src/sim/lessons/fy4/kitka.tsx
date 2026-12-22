import { fi, near, tex } from '../../format'
import { at, drive } from '../../physics/line'
import { friction, most, ramp, rampEnd, sliding, weight, type Floor } from '../../physics/pull'
import { first, wrongNumber } from '../../player/checks'
import { Fixed, Readings, RunBar, Slider } from '../../player/Controls'
import { useRun } from '../../player/useRun'
import { TimePlot } from '../../scenes/motion'
import { BoxView, FrictionPlot, rampWords } from '../../scenes/pull'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

/** Wood on wood: 53 N at most before it slides, 40 N while it does */
const WOOD: Floor = { m: 12, mu0: 0.45, mu: 0.34 }
/** The pull grows by this much every second, N */
const RATE = 5
/** How far the box may slide in one run, m */
const FAR = 1.1

// ------------------------------------------------------------------ 1 · friction on a box that stands still
type Still = { P: number; top: number; guess: string; f: string }

function StillScene({ s, set, solved }: SceneProps<Still>) {
  const pull = (P: number, live?: boolean) => set({ P, top: Math.max(s.top, P) }, live)
  return (
    <>
      <BoxView f={WOOD} P={s.P} F={s.P} label={`Laatikko on paikallaan lattialla. Sitä vedetään oikealle ${fi(s.P)} newtonin voimalla. Kitka osoittaa vasemmalle.`} />
      <Slider label="Vetovoima" sym="F" unit="N" value={s.P} min={0} max={50} disabled={solved || !s.guess} onLive={(P) => pull(P, true)} onDone={(P) => pull(P)} />
      {!s.guess && <p className="muted small">Ennusta ensin. Sitten voit vetää.</p>}
      <Readings
        items={[
          { label: 'Vetovoima', value: `${fi(s.P)} N` },
          { label: 'Kitka', value: solved ? `${fi(s.P)} N` : '? N' },
          { label: 'Laatikko', value: 'on paikallaan' },
        ]}
      />
    </>
  )
}

const still = step<Still>({
  text: 'Laatikko on puulattialla. Vedät sitä vaakasuoraan jousivaa’alla, mutta se ei liiku. Laatikon ja lattian välissä vaikuttaa [[lepokitka]].',
  start: { P: 0, top: 0, guess: '', f: '' },
  tasks: [
    {
      text: 'Ennusta: vedät 20 N:n voimalla, ja laatikko pysyy paikallaan. Kuinka suuri kitka on?',
      key: 'guess',
      options: [
        ['less', 'alle 20 N'],
        ['same', 'tasan 20 N'],
        ['more', 'yli 20 N'],
      ],
      lock: (s) => s.top > 0,
    },
    { text: 'Vedä ensin 20 N:n ja sitten 45 N:n voimalla. Vertaa nuolia $\\bar F$ ja $\\bar F_\\mu$.', done: (s) => s.top >= 45 },
    { text: 'Kuinka suuri kitka on, kun vedät 45 N:n voimalla?', key: 'f', unit: 'N' },
  ],
  Scene: StillScene,
  hint: 'Laatikko on paikallaan, joten sen kiihtyvyys on nolla. Kuinka suuri kokonaisvoima silloin on? Mitkä kaksi voimaa ovat vaakasuorassa?',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (s.top < 45) return { ok: false, say: 'Kasvata vetovoimaa ainakin arvoon 45 N. Katso, mitä kitkan nuolelle tapahtuu.' }
    return (
      wrongNumber(s.f, 45, 0.5, {
        at: 'f',
        unit: 'N',
        empty: 'Mieti, kuinka suuri kitka on 45 N:n vedolla.',
        far: 'Laatikko ei liiku. Silloin vaakasuorien voimien summa on nolla. Kuinka pitkä kitkan nuoli on verrattuna vetovoiman nuoleen?',
        usual: [
          [20, 'Se oli kitka 20 N:n vedolla. Pysyikö kitkan nuoli samanpituisena, kun vedit kovempaa?'],
          [most(WOOD), 'Tämä on suurin mahdollinen lepokitka. Tarvitaanko nyt näin paljon?'],
          [sliding(WOOD), 'Laatikko ei vielä liu’u. Lepokitka on nyt juuri niin suuri kuin tarvitaan.'],
          [weight(WOOD.m), 'Tämä on laatikon paino. Se on pystysuunnassa. Mitkä voimat ovat vaakasuunnassa?', 1],
          [0, 'Jos kitka olisi nolla, mikään ei pitäisi laatikkoa paikallaan. Mitä silloin tapahtuisi?'],
        ],
      }) ?? { ok: true, say: s.guess === 'same' ? 'Ennusteesi piti paikkansa: lepokitka on yhtä suuri kuin vetovoima.' : 'Lepokitka on yhtä suuri kuin vetovoima. Jos se olisi pienempi, laatikko lähtisi liikkeelle. Jos se olisi suurempi, laatikko lähtisi taaksepäin.' }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'same', P: 45, top: 45, f: '45' }),
  after:
    'Lepokitkalla ei ole yhtä kiinteää arvoa. Se **mukautuu**: kun vedät kovempaa, sekin kasvaa. Niin kauan kuin laatikko on paikallaan,\n\n$$F_\\mu=F$$\n\nPystysuunnassa [[paino]] ja [[tukivoima]] kumoavat toisensa samalla tavalla.',
  limits: { P: [0, 50], top: [0, 50] },
})

// ------------------------------------------------------------------ 2 · the most that friction can do
type Peak = Floor & { seen: boolean; peak: string; low: string }

/** The pull grows slowly until the box slides; the graph follows. */
function useRamp(f: Floor, seen: boolean, onEnd: () => void) {
  const end = rampEnd(f, RATE, FAR)
  // it starts well before anything happens, but not from nothing
  return useRun({ end, at: seen ? end : 0, rate: 2, onEnd })
}

function PeakScene({ s, set, solved }: SceneProps<Peak>) {
  const run = useRamp(s, s.seen, () => set({ seen: true }))
  const r = ramp(s, RATE, run.t)
  const upTo = s.seen ? RATE * run.end : r.P
  return (
    <>
      <BoxView f={s} P={r.P} F={r.friction} x={r.x} height={284} label={rampWords(s, RATE, run.t)} note={r.slides ? 'Laatikko liukuu' : undefined} />
      <RunBar run={run} step={0.2} />
      <Readings
        items={[
          { label: 'Vetovoima', value: `${fi(r.P, 1)} N` },
          { label: 'Laatikko', value: r.slides ? 'liukuu' : 'on paikallaan' },
        ]}
      />
      <FrictionPlot f={s} P={r.P} upTo={upTo} marks={solved} label="Kuvaaja: kitka vetovoiman funktiona. Kitka kasvaa ensin yhtä paljon kuin vetovoima. Kun laatikko lähtee liukumaan, kitka pienenee äkkiä ja pysyy sitten samana." />
    </>
  )
}

const peak = step<Peak>({
  text: 'Lepokitka ei voi kasvaa loputtomasti. Nyt vetovoima kasvaa hitaasti. Kuvaaja näyttää, kuinka suuri kitka on kullakin vetovoimalla.',
  start: { ...WOOD, seen: false, peak: '', low: '' },
  tasks: [
    { text: 'Aja koe loppuun asti. Katso, milloin laatikko lähtee liikkeelle.', done: (s) => s.seen },
    { text: 'Kuinka suuri kitka on **suurimmillaan**?', key: 'peak', unit: 'N' },
    { text: 'Kuinka suuri kitka on, kun laatikko **liukuu**?', key: 'low', unit: 'N' },
  ],
  Scene: PeakScene,
  hint: 'Vedä aikaa edestakaisin ja etsi hetki, jolloin laatikko lähtee liikkeelle. Lue kuvaajasta kitka juuri ennen sitä ja heti sen jälkeen.',
  check: (s) => {
    const [top, low] = [most(s), sliding(s)]
    return (
      (!s.seen ? { ok: false, say: 'Aja koe loppuun asti: vetovoiman pitää kasvaa, kunnes laatikko liukuu.' } : undefined) ??
      first(
        wrongNumber(s.peak, top, 1.6, {
          at: 'peak',
          unit: 'N',
          empty: 'Lue kuvaajasta huipun korkeus.',
          far: 'Etsi kuvaajasta korkein kohta. Kuinka suuri kitka siinä on?',
          usual: [
            [low, 'Tämä on kitka liukumisen aikana. Etsi kohta juuri ennen liikkeelle lähtöä.', 1.6],
            [RATE * rampEnd(s, RATE, FAR), 'Tämä on vetovoima kokeen lopussa. Katso pystyakselia: siinä on kitka.', 1.2],
          ],
        }),
        wrongNumber(s.low, low, 1.6, {
          at: 'low',
          unit: 'N',
          empty: 'Huippu on oikein. Lue vielä kitka, kun laatikko liukuu.',
          far: 'Katso kuvaajan loppua, jossa viiva on vaakasuora. Millä korkeudella se on?',
          usual: [[top, 'Laatikko liukuu jo. Pysyikö kitka huipun tasolla?', 1.6], [0, 'Liikkuvaankin laatikkoon vaikuttaa kitka. Millä korkeudella vaakasuora osa on?']],
        }),
      ) ?? { ok: true, say: 'Laatikko on vaikeampi saada liikkeelle kuin pitää liikkeessä.' }
    )
  },
  solve: (s) => ({ ...s, seen: true, peak: fi(most(s)), low: fi(sliding(s)) }),
  vary: (n) => [{ m: 10, mu0: 0.6, mu: 0.45 }, { m: 14, mu0: 0.36, mu: 0.25 }, { m: 8, mu0: 0.7, mu: 0.5 }][(n - 1) % 3],
  after: (s) =>
    `Kuvaajassa on kolme osaa:\n\n- **Nouseva suora:** laatikko on paikallaan, ja lepokitka on yhtä suuri kuin vetovoima.\n- **Huippu:** [[täysi lepokitka]], tässä noin ${fi(most(s))} N. Enempää lepokitkaa ei ole.\n- **Vaakasuora osa:** [[liukukitka]], tässä noin ${fi(sliding(s))} N. Se ei riipu siitä, kuinka kovaa vedät.`,
  limits: { m: [4, 30], mu0: [0.05, 1], mu: [0.05, 1] },
})

// ------------------------------------------------------------------ 3 · the coefficients
type Mu = Floor & { N: string; mu0s: string; mus: string }

function MuScene({ s, solved }: SceneProps<Mu>) {
  return (
    <>
      <BoxView f={s} P={most(s)} F={most(s)} height={284} label={`Laatikko juuri ennen liikkeelle lähtöä. Vetovoima ja kitka ovat ${fi(most(s))} newtonia.`} />
      <FrictionPlot f={s} P={most(s)} upTo={80} marks label={`Kuvaaja: täysi lepokitka ${fi(most(s))} N ja liukukitka ${fi(sliding(s))} N.`} height={220} />
      <Fixed items={[`massa ${fi(s.m)} kg`, `täysi lepokitka ${fi(most(s))} N`, `liukukitka ${fi(sliding(s))} N`, 'g = 9,81 m/s²']} />
      {solved && (
        <Readings
          items={[
            { label: 'Lepokitkakerroin', value: fi(s.mu0, 2) },
            { label: 'Liukukitkakerroin', value: fi(s.mu, 2) },
          ]}
        />
      )}
    </>
  )
}

const coefficients = step<Mu>({
  text: 'Painava laatikko painaa lattiaa kovemmin, ja siksi kitka on suurempi. [[kitkakerroin|Kitkakerroin]] kertoo, kuinka suuri kitka on **verrattuna tukivoimaan**. Se kuvaa pelkkiä pintoja.',
  start: { ...WOOD, N: '', mu0s: '', mus: '' },
  tasks: [
    { text: 'Laske tukivoima.', key: 'N', unit: 'N' },
    { text: 'Laske lepokitkakerroin $\\mu_0$.', key: 'mu0s', unit: '' },
    { text: 'Laske liukukitkakerroin $\\mu$.', key: 'mus', unit: '' },
  ],
  Scene: MuScene,
  hint: 'Lattia on vaakasuora, ja vedät vaakasuoraan. Silloin tukivoima on yhtä suuri kuin paino, $N=mg$. Täysi lepokitka on $\\mu_0N$. Ratkaise siitä $\\mu_0$.',
  check: (s) => {
    const N = weight(s.m)
    const k = (key: 'mu0s' | 'mus', right: number, F: number, other: number, name: string) =>
      wrongNumber(s[key], right, 0.012, {
        at: key,
        empty: `Laske ${name}: kitka jaettuna tukivoimalla.`,
        far: `Jaa kitka ${fi(F)} N tukivoimalla. Kerroin on yleensä pienempi kuin 1.`,
        usual: [
          [N / F, 'Jaoit väärin päin. Kitka tulee osoittajaan ja tukivoima nimittäjään.', 0.05],
          [F / s.m, 'Jaoit massalla. Kaavassa on tukivoima newtoneina.', 0.1],
          [other, 'Käytit toista kitkaa. Lepokitkakerroin lasketaan huipusta, liukukitkakerroin vaakasuorasta osasta.'],
          [F * N, 'Kerroit voimat keskenään. Kerroin on kitka **jaettuna** tukivoimalla.', 30],
        ],
      })
    return (
      first(
        wrongNumber(s.N, N, 1, { at: 'N', unit: 'N', empty: 'Laske ensin tukivoima.', far: 'Pystysuunnassa on vain paino ja tukivoima. Laatikko ei liiku ylös eikä alas, joten ne ovat yhtä suuret.', usual: [[s.m, 'Tämä on massa kilogrammoina. Tukivoima on voima: kerro massa luvulla $g$.', 0.2], [N - most(s), 'Vetovoima on vaakasuorassa. Se ei muuta tukivoimaa.']] }),
        k('mu0s', s.mu0, most(s), s.mu, 'lepokitkakerroin'),
        k('mus', s.mu, sliding(s), s.mu0, 'liukukitkakerroin'),
      ) ?? { ok: true, say: 'Kertoimilla ei ole yksikköä, koska newtonit supistuvat pois.' }
    )
  },
  solve: (s) => ({ ...s, N: fi(weight(s.m)), mu0s: fi(s.mu0, 2), mus: fi(s.mu, 2) }),
  vary: (n) => [{ m: 10, mu0: 0.6, mu: 0.45 }, { m: 14, mu0: 0.36, mu: 0.25 }, { m: 8, mu0: 0.7, mu: 0.5 }][(n - 1) % 3],
  after: (s) =>
    `Tukivoima on $N=mg\\approx${tex(weight(s.m))}\\ \\mathrm N$.\n\n$$\\mu_0=\\frac{F_{\\mu0}}{N}=\\frac{${tex(most(s))}\\ \\mathrm N}{${tex(weight(s.m))}\\ \\mathrm N}\\approx${tex(s.mu0, 2)}$$\n\n$$\\mu=\\frac{F_\\mu}{N}=\\frac{${tex(sliding(s))}\\ \\mathrm N}{${tex(weight(s.m))}\\ \\mathrm N}\\approx${tex(s.mu, 2)}$$\n\nMuista ero: $\\mu_0N$ on lepokitkan **suurin** arvo. Todellinen lepokitka on usein pienempi.`,
  limits: { m: [4, 30], mu0: [0.05, 1], mu: [0.05, 1] },
})

// ------------------------------------------------------------------ 4 · pulling a box that already slides
type Slide = { P: number; ran: number[]; a: string }
const V0 = 1
const SLIDE_T = 3
const slideRun = (P: number) => drive(V0, (P - sliding(WOOD)) / WOOD.m, SLIDE_T)

function SlideScene({ s, set, solved }: SceneProps<Slide>) {
  const m = slideRun(s.P)
  const same = s.ran[0] === s.P
  const run = useRun({ end: SLIDE_T, at: same ? SLIDE_T : 0, onEnd: () => set({ ran: [s.P] }) })
  const now = at(m, run.t)
  const stopped = now.v < 0.001
  const change = (P: number, live?: boolean) => {
    if (run.t > 0) run.seek(0)
    set({ P }, live)
  }
  return (
    <>
      <BoxView f={WOOD} P={s.P} F={stopped ? Math.min(s.P, most(WOOD)) : sliding(WOOD)} x={Math.min(now.s, 9) * 0.2} vertical={false} height={176} label={`Laatikko liukuu oikealle. Vetovoima ${fi(s.P)} N, kitka ${fi(sliding(WOOD))} N, vauhti ${fi(now.v, 1)} m/s.`} note={stopped ? 'Laatikko pysähtyi' : undefined} />
      <TimePlot m={m} of="v" t={run.t} y={{ max: 5, sym: 'v', unit: 'm/s' }} height={200} label="Kuvaaja: laatikon vauhti ajan funktiona" />
      <RunBar run={run} />
      <Slider label="Vetovoima" sym="F" unit="N" value={s.P} min={20} max={70} disabled={solved} onLive={(P) => change(P, true)} onDone={(P) => change(P)} />
      <Fixed items={[`massa ${fi(WOOD.m)} kg`, `täysi lepokitka ${fi(most(WOOD))} N`, `liukukitka ${fi(sliding(WOOD))} N`, 'vauhti alussa 1,0 m/s']} />
    </>
  )
}

const slide = step<Slide>({
  text: 'Nyt laatikko liukuu jo, ja sen vauhti on alussa 1,0 m/s. Liukukitka on koko ajan 40 N, vetipä laatikkoa kuinka kovaa tahansa.',
  start: { P: 55, ran: [], a: '' },
  tasks: [
    { text: 'Valitse vetovoima niin, että laatikon **vauhti pysyy samana**. Aja koe.', done: (s) => near(s.ran[0] ?? 0, sliding(WOOD), 1) },
    { text: 'Sitten vetovoima kasvaa arvoon 64 N. Laske laatikon kiihtyvyys.', key: 'a', unit: 'm/s²' },
  ],
  Scene: SlideScene,
  hint: 'Kun vauhti pysyy samana, kiihtyvyys on nolla. Kuinka suuri kokonaisvoima silloin on? Toisessa kohdassa laske ensin kokonaisvoima: vetovoima miinus liukukitka.',
  check: (s) => {
    const [Fk, P] = [sliding(WOOD), s.ran[0]]
    if (P === undefined) return { ok: false, say: 'Valitse vetovoima ja aja koe loppuun.' }
    if (!near(P, Fk, 1)) {
      if (near(P, most(WOOD), 2)) return { ok: false, say: 'Näin suuri voima tarvitaan liikkeelle lähtöön. Nyt laatikko liukuu jo, ja kitka on pienempi. Mitä vauhdille tapahtui?' }
      return P > Fk
        ? { ok: false, say: `Vauhti kasvoi, kun vedit ${fi(P)} N:n voimalla. Kumpi on silloin suurempi, vetovoima vai kitka?` }
        : { ok: false, say: `Vauhti pieneni, kun vedit ${fi(P)} N:n voimalla. Kumpi on silloin suurempi, vetovoima vai kitka?` }
    }
    return (
      wrongNumber(s.a, (64 - Fk) / WOOD.m, 0.06, {
        at: 'a',
        unit: 'm/s²',
        empty: 'Tasainen vauhti onnistui. Laske vielä kiihtyvyys, kun vetovoima on 64 N.',
        far: 'Vaakasuunnassa vaikuttavat vetovoima 64 N ja liukukitka 40 N. Laske kokonaisvoima ja jaa se massalla.',
        usual: [
          [64 / WOOD.m, 'Unohdit kitkan. Laske ensin kokonaisvoima.'],
          [(64 - most(WOOD)) / WOOD.m, 'Vähensit täyden lepokitkan. Laatikko liukuu jo. Kumpi kitka silloin vaikuttaa?'],
          [(64 + Fk) / WOOD.m, 'Kitka osoittaa liikettä vastaan. Pitääkö se lisätä vai vähentää?'],
          [64 - Fk, 'Tämä on kokonaisvoima. Jaa se vielä massalla.', 0.5],
        ],
      }) ?? { ok: true, say: 'Tasaiseen vauhtiin riittää voima, joka on yhtä suuri kuin kitka. Kaikki sen yli kiihdyttää laatikkoa.' }
    )
  },
  solve: (s) => ({ ...s, P: 40, ran: [40], a: fi((64 - sliding(WOOD)) / WOOD.m, 1) }),
  after:
    'Tasaisessa liikkeessä voimien summa on nolla, joten $F=F_\\mu=40\\ \\mathrm N$. Vetovoiman ei tarvitse olla suurempi kuin kitka.\n\nKun vetovoima on 64 N, laatikko kiihtyy:\n\n$$a=\\frac{F-F_\\mu}{m}=\\frac{64\\ \\mathrm N-40\\ \\mathrm N}{12\\ \\mathrm{kg}}=2{,}0\\ \\mathrm{\\tfrac{m}{s^2}}$$',
  limits: { P: [20, 70] },
})

// ------------------------------------------------------------------ 5 · another floor
type Other = Floor & { seen: boolean; peak: string; k: string; twice: string; two: boolean }

function OtherScene({ s, set, solved }: SceneProps<Other>) {
  const f = { ...s, m: s.two ? 2 * s.m : s.m }
  const run = useRamp(f, s.seen, () => !s.seen && set({ seen: true }))
  const r = ramp(f, RATE, run.t)
  const max = s.two ? 160 : 80
  return (
    <>
      <BoxView f={{ ...f }} P={r.P * (s.two ? 0.5 : 1)} F={r.friction * (s.two ? 0.5 : 1)} x={r.x} boxes={s.two ? 2 : 1} floor="rubber" vertical={false} height={176} label={rampWords(f, RATE, run.t)} note={r.slides ? 'Laatikko liukuu' : undefined} />
      <RunBar run={run} step={0.2} />
      <Readings
        items={[
          { label: 'Vetovoima', value: `${fi(r.P, 1)} N` },
          { label: 'Laatikko', value: r.slides ? 'liukuu' : 'on paikallaan' },
        ]}
      />
      <FrictionPlot f={f} P={r.P} upTo={s.seen ? RATE * run.end : r.P} max={max} label="Kuvaaja: kitka vetovoiman funktiona kumimatolla" />
      {solved && (
        <div className="sim-row">
          <button
            type="button"
            className={`btn small${s.two ? ' on' : ''}`}
            aria-pressed={s.two}
            onClick={() => {
              run.seek(0)
              set({ two: !s.two })
            }}
          >
            Toinen laatikko päälle
          </button>
          <span className="muted small">Kokeile: aja koe kahdella laatikolla. {s.two ? 'Nuolet on piirretty puolet pienempinä.' : ''}</span>
        </div>
      )}
    </>
  )
}

const other = step<Other>({
  text: 'Lattialle laitetaan kumimatto, ja laatikko vaihtuu. Et tiedä kitkakerrointa. Mittaa se itse.',
  start: { m: 8, mu0: 0.7, mu: 0.55, seen: false, peak: '', k: '', twice: '', two: false },
  tasks: [
    { text: 'Aja koe loppuun asti.', done: (s) => s.seen },
    { text: 'Lue kuvaajasta täysi lepokitka.', key: 'peak', unit: 'N' },
    { text: 'Laske lepokitkakerroin $\\mu_0$. Laatikon massa lukee kuvassa.', key: 'k', unit: '' },
    {
      text: 'Laatikon päälle nostetaan toinen samanlainen laatikko. Mitä täydelle lepokitkalle tapahtuu?',
      key: 'twice',
      options: [
        ['same', 'Se pysyy samana.'],
        ['double', 'Se kaksinkertaistuu.'],
        ['four', 'Se nelinkertaistuu.'],
      ],
    },
  ],
  Scene: OtherScene,
  hint: 'Tee samat vaiheet kuin puulattialla: lue huippu, laske tukivoima $N=mg$ ja jaa. Viimeisessä kohdassa mieti, mitä tukivoimalle tapahtuu.',
  check: (s) => {
    const [top, N] = [most(s), weight(s.m)]
    return (
      (!s.seen ? { ok: false, say: 'Aja koe loppuun asti: vetovoiman pitää kasvaa, kunnes laatikko liukuu.' } : undefined) ??
      first(
        wrongNumber(s.peak, top, 1.6, { at: 'peak', unit: 'N', empty: 'Lue kuvaajasta huipun korkeus.', far: 'Etsi kuvaajasta korkein kohta. Kuinka suuri kitka siinä on?', usual: [[sliding(s), 'Tämä on liukukitka. Etsi kohta juuri ennen liikkeelle lähtöä.', 1.6]] }),
        wrongNumber(s.k, s.mu0, 0.025, {
          at: 'k',
          empty: 'Huippu on oikein. Laske siitä lepokitkakerroin.',
          far: `Laske ensin tukivoima: laatikon massa on ${fi(s.m)} kg. Jaa sitten täysi lepokitka tukivoimalla.`,
          usual: [
            [N / top, 'Jaoit väärin päin. Kitka tulee osoittajaan ja tukivoima nimittäjään.', 0.04],
            [top / s.m, 'Jaoit massalla. Kaavassa on tukivoima newtoneina.', 0.2],
            [s.mu, 'Tämä on liukukitkakerroin. Käytä huipun arvoa.'],
            [WOOD.mu0, 'Tämä oli puulattian kerroin. Laske uusi kerroin tästä mittauksesta.', 0.005],
          ],
        }),
      ) ??
      (!s.twice
        ? { ok: false, at: 'twice', say: 'Kerroin on oikein. Vastaa vielä kysymykseen kahdesta laatikosta.' }
        : s.twice === 'same'
          ? { ok: false, at: 'twice', say: 'Kitkakerroin pysyy samana, koska pinnat ovat samat. Mutta mitä tukivoimalle tapahtuu?' }
          : s.twice === 'four'
            ? { ok: false, at: 'twice', say: 'Tukivoima kaksinkertaistuu. Täysi lepokitka on $\\mu_0N$. Kuinka moninkertaiseksi se silloin tulee?' }
            : { ok: true, say: `Kumimatolla kerroin on ${fi(s.mu0, 2)}. Kahdella laatikolla tukivoima ja täysi lepokitka ovat kaksinkertaiset, mutta kerroin on sama.` })
    )
  },
  solve: (s) => ({ ...s, seen: true, peak: fi(most(s)), k: fi(s.mu0, 2), twice: 'double' }),
  vary: (n) => [{ m: 10, mu0: 0.65, mu: 0.5 }, { m: 6, mu0: 0.8, mu: 0.6 }, { m: 9, mu0: 0.75, mu: 0.6 }][(n - 1) % 3],
  after: (s) =>
    `$$\\mu_0=\\frac{F_{\\mu0}}{mg}=\\frac{${tex(most(s))}\\ \\mathrm N}{${tex(s.m)}\\ \\mathrm{kg}\\cdot9{,}81\\ \\mathrm{\\tfrac{m}{s^2}}}\\approx${tex(s.mu0, 2)}$$\n\nKitkakerroin riippuu vain pinnoista. Se ei riipu massasta eikä siitä, kuinka suuri kosketuspinta on. Täysi lepokitka sen sijaan kasvaa samassa suhteessa kuin tukivoima.`,
  limits: { m: [4, 12], mu0: [0.05, 1], mu: [0.05, 1] },
})

// ------------------------------------------------------------------ the end
type Free = Floor & { P: number }
function FreeScene({ s, set }: SceneProps<Free>) {
  const P = s.P
  const F = friction(s, P)
  const moves = P > most(s)
  return (
    <>
      <BoxView f={s} P={P} F={F} vertical={false} height={176} label={`Laatikkoa vedetään ${fi(P)} newtonin voimalla. ${moves ? 'Laatikko liukuu.' : 'Laatikko on paikallaan.'}`} note={moves ? 'Laatikko liukuu' : undefined} />
      <FrictionPlot f={s} P={P} upTo={160} max={160} label="Kuvaaja: kitka vetovoiman funktiona" />
      <div className="sim-sliders">
        <Slider label="Vetovoima" sym="F" unit="N" value={P} min={0} max={160} onLive={(x) => set({ P: x }, true)} onDone={(x) => set({ P: x })} />
        <Slider label="Massa" sym="m" unit="kg" value={s.m} min={4} max={20} onLive={(m) => set({ m }, true)} onDone={(m) => set({ m })} />
        <Slider label="Lepokitkakerroin" sym={<>μ<sub>0</sub></>} value={s.mu0} min={0.1} max={0.8} step={0.05} digits={2} onLive={(mu0) => set({ mu0, mu: Math.min(s.mu, mu0) }, true)} onDone={(mu0) => set({ mu0, mu: Math.min(s.mu, mu0) })} />
        <Slider label="Liukukitkakerroin" sym="μ" value={s.mu} min={0.05} max={0.8} step={0.05} digits={2} onLive={(mu) => set({ mu, mu0: Math.max(mu, s.mu0) }, true)} onDone={(mu) => set({ mu, mu0: Math.max(mu, s.mu0) })} />
      </div>
      <Readings
        items={[
          { label: 'Kitka', value: `${fi(F)} N` },
          { label: 'Täysi lepokitka', value: `${fi(most(s))} N` },
          { label: 'Kiihtyvyys', value: `${fi(moves ? (P - F) / s.m : 0, 1)} m/s²`, tone: 'a' },
        ]}
      />
    </>
  )
}

const lesson: Lesson = {
  terms: TERMS['fy4-kitka'],
  steps: { lepo: still, huippu: peak, kertoimet: coefficients, liuku: slide, pinta: other },
  free: {
    text: 'Muuta vetovoimaa, massaa ja pintoja. Kokeile: millä vetovoimalla laatikko lähtee liikkeelle, jos massa kaksinkertaistuu? Entä jos lattia on jäässä ($\\mu_0\\approx0{,}1$)?',
    start: { ...WOOD, mu: 0.35, P: 30 },
    Scene: FreeScene,
  },
  remember: [
    'Kun kappale on paikallaan, lepokitka on yhtä suuri kuin vetovoima. Se mukautuu.',
    'Lepokitkalla on suurin arvo, täysi lepokitka: $F_{\\mu0}=\\mu_0N$.',
    'Kun kappale liukuu, kitka on $F_\\mu=\\mu N$. Se on vähän pienempi kuin täysi lepokitka.',
    'Tasaiseen vauhtiin tarvitaan voima, joka on yhtä suuri kuin kitka.',
  ],
  limits: 'Lattia on vaakasuora, ja vetovoima on vaakasuora. Kitkakertoimet ovat vakioita. Oikeassa mittauksessa ne vaihtelevat vähän.',
}
export default lesson
