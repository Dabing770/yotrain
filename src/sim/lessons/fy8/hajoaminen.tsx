import { useMemo } from 'react'
import { fi, tex } from '../../format'
import { age, constant, count, left, moments, pulses, together } from '../../physics/decay'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, moves, Readings, RunBar, Slider, Toggle } from '../../player/Controls'
import { curve } from '../../player/Svg'
import { useRun } from '../../player/useRun'
import { MeasurePlot } from '../../scenes/bench'
import { GeigerView, SampleGrid, TwoSamples, WoodView } from '../../scenes/decay'
import { Table } from '../../scenes/measure'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

const scaled = <R extends { rate: number; setRate: (r: number) => void }>(run: R, k: number) => ({ ...run, rate: run.rate / k, setRate: (r: number) => run.setRate(r * k) })

// ------------------------------------------------------------------ 1 · half, and half again
type Half = { ran: boolean; guess: string; m0: number; T: number; k: number; m: string; next: string }
const [GRID, T1] = [400, 3]
const WHEN = moments(GRID, T1)
function HalfScene({ s, set, solved }: SceneProps<Half>) {
  const run = useRun({ end: 4 * T1, rate: 1.5, onEnd: () => set({ ran: true }) })
  const n = count(WHEN, run.t)
  const passed = Array.from({ length: Math.floor(run.t / T1 + 1e-6) + 1 }, (_, i): [number, number] => [i * T1, count(WHEN, i * T1)])
  return (
    <>
      <SampleGrid when={WHEN} t={run.t} cols={25} flash={0.18} label={`Näyte, jossa on aluksi ${GRID} ydintä. ${s.guess ? `Jäljellä on ${n}.` : ''}`} />
      <RunBar run={scaled(run, 1.5)} digits={1} unit="min" speak="minuuttia" step={0.1} disabled={!s.guess} />
      <Readings items={[{ label: 'Aika', value: `${fi(run.t, 1)} min` }, { label: 'Ytimiä jäljellä', value: s.guess ? fi(n) : '?', tone: 'v' }]} />
      <MeasurePlot x={{ max: 12.5, sym: 't', unit: 'min', ticks: [0, 3, 6, 9, 12] }} y={{ max: 430, sym: 'N', unit: '', ticks: [0, 100, 200, 300, 400] }} points={s.guess ? passed : [[0, GRID]]} height={210} label="Kuvaaja: jäljellä olevien ytimien määrä puoliintumisaikojen välein.">
        {(X, Y) => (s.ran || solved) && <path className="line fit" d={curve((t) => GRID * left(t, T1), 0, 12.3, X, Y)} />}
      </MeasurePlot>
      <Fixed items={['puoliintumisaika 3 min', `laske: fluori-18, aluksi ${fi(s.m0)} ng`, `puoliintumisaika ${fi(s.T)} min`, `aika ${fi(s.k * s.T)} min`]} />
    </>
  )
}
const half = step<Half>({
  text: 'Näytteessä on 400 epävakaata ydintä. Yksi piste on yksi ydin. [[puoliintumisaika|Puoliintumisaika]] on aika, jossa puolet ytimistä hajoaa. Tässä näytteessä se on 3 minuuttia.',
  start: { ran: false, guess: '', m0: 48, T: 110, k: 4, m: '', next: '' },
  tasks: [
    {
      text: 'Ennusta: paljonko ytimiä on jäljellä kuuden minuutin jälkeen?',
      key: 'guess',
      options: [
        ['none', 'ei yhtään'],
        ['quarter', 'noin neljäsosa'],
        ['half', 'noin puolet'],
      ],
      lock: (s) => s.ran,
    },
    { text: 'Aja koe loppuun. Katso määrää joka kolmas minuutti.', done: (s) => s.ran },
    { text: 'Kuvan alla on toinen näyte. Paljonko fluori-18:aa on jäljellä kysyttynä aikana?', key: 'm', unit: 'ng' },
    {
      text: 'Yksi ydin on säilynyt kuusi minuuttia. Millä todennäköisyydellä se hajoaa seuraavan kolmen minuutin aikana?',
      key: 'next',
      options: [
        ['half', '50 %'],
        ['sure', 'lähes 100 %, koska se on jo vanha'],
        ['less', '25 %'],
      ],
    },
  ],
  Scene: HalfScene,
  hint: 'Montako puoliintumisaikaa on kulunut? Puolita määrä niin monta kertaa.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.ran) return { ok: false, say: 'Aja koe loppuun.' }
    const m = s.m0 * 0.5 ** s.k
    return (
      first(
        wrongNumber(s.m, m, m * 0.03, {
          at: 'm',
          unit: 'ng',
          empty: 'Jaa aika puoliintumisajalla. Montako kertaa määrä puolittuu?',
          far: `Puoliintumisaikoja on ${s.k}. Aloita: ${fi(s.m0)} → ${fi(s.m0 / 2)} → …`,
          usual: [
            [s.m0 - m, 'Tämä määrä on hajonnut. Kysytään, paljonko on jäljellä.', m * 0.05],
            [s.m0 / s.k, 'Määrää ei jaeta ajalla. Se puolittuu joka kerta uudelleen.', 0.1],
            [s.m0 / (2 * s.k), 'Puolita aina edellinen tulos, älä alkuperäistä määrää.', 0.1],
          ],
        }),
        wrongChoice(s.next, 'half', { at: 'next', empty: 'Muistaako ydin, kuinka vanha se on?', wrong: { sure: 'Puoliintumisajassa puolet ytimistä hajoaa. Riippuiko se siitä, mistä hetkestä aloitit?', less: 'Neljäsosa on osuus kaikista alun ytimistä. Nyt kysytään yhtä ydintä, joka on vielä jäljellä.' } }),
      ) ?? { ok: true, say: `Jäljellä on ${fi(m, 1)} ng. Joka puoliintumisaika vie puolet siitä, mitä on jäljellä.${s.guess === 'quarter' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'quarter', ran: true, m: fi(s.m0 * 0.5 ** s.k, 1), next: 'half' }),
  vary: (n) => [{ m0: 72, k: 3 }, { m0: 160, k: 5 }, { m0: 56, k: 3 }][(n - 1) % 3],
  after: (s) =>
    `$$N=N_0\\left(\\tfrac12\\right)^{t/T_{1/2}}$$\n\n$$\\frac{t}{T_{1/2}}=\\frac{${tex(s.k * s.T)}\\ \\mathrm{min}}{${tex(s.T)}\\ \\mathrm{min}}=${s.k}$$\n\n$$m=${tex(s.m0)}\\ \\mathrm{ng}\\cdot\\left(\\tfrac12\\right)^{${s.k}}=${tex(s.m0 * 0.5 ** s.k, 1)}\\ \\mathrm{ng}$$\n\nYdin ei vanhene. Kun se on yhä jäljellä, sen mahdollisuus hajota on aina sama. Siksi käyrä puolittuu tasaisin väliajoin.\n\nLue tehtävä tarkasti: kysytäänkö, paljonko on **jäljellä** vai paljonko on **hajonnut**?`,
  limits: { m0: [10, 200], T: [100, 120], k: [2, 6] },
})

// ------------------------------------------------------------------ 2 · chance and large numbers
type Luck = { many: boolean; few3: number; many3: number; guess: string; T: number; lam: string; one: string }
const SIZES = { few: 20, many: 2000 }
const times = (n: number) => `${n} ${n === 1 ? 'koe' : 'koetta'}`
/** the largest distance of the first `tries` trials from the curve, in % of the start */
const off = (n: number, T: number, tries: number) => {
  let most = 0
  for (let k = 0; k < tries; k++) {
    const when = moments(n, T, (n < 100 ? 1 : 11) + k)
    for (let t = T / 4; t <= 4 * T; t += T / 4) most = Math.max(most, Math.abs(count(when, t) / n - left(t, T)))
  }
  return 100 * most
}
function LuckScene({ s, set, solved }: SceneProps<Luck>) {
  const n = s.many ? SIZES.many : SIZES.few
  const tries = s.many ? s.many3 : s.few3
  const run = useRun({ end: 4 * s.T, rate: s.T, onEnd: () => set(s.many ? { many3: Math.min(5, s.many3 + 1) } : { few3: Math.min(5, s.few3 + 1) }) })
  // while it runs, a new trial is drawn on top of the old ones
  const fresh = run.t > 0 && run.t < run.end
  const kind = s.many ? 11 : 1
  // worked out once for each trial: thousands of nuclei are too many for every frame
  const past = useMemo(() => Array.from({ length: tries + 1 }, (_, k) => moments(n, s.T, kind + k)), [n, s.T, kind, tries])
  const inOrder = useMemo(() => past.map((w) => [...w].sort((a, b) => a - b)), [past])
  const [few, many] = useMemo(() => [s.few3 >= 3 ? off(SIZES.few, s.T, s.few3) : 0, s.many3 >= 3 ? off(SIZES.many, s.T, s.many3) : 0], [s.few3, s.many3, s.T])
  const last = fresh ? tries : Math.max(0, tries - 1)
  const when = past[last]
  /** `w`: the moments of the decays, in order */
  const stairs = (w: number[], end: number, X: (v: number) => number, Y: (v: number) => number) => {
    const list = w.filter((x) => x <= end)
    const every = Math.max(1, Math.floor(list.length / 220))
    let d = `M${X(0)} ${Y(100)}`
    list.forEach((x, i) => {
      if (i % every === 0 || i === list.length - 1) d += `H${X(x).toFixed(1)}V${Y(100 * (1 - (i + 1) / w.length)).toFixed(1)}`
    })
    return `${d}H${X(end)}`
  }
  return (
    <>
      <SampleGrid when={when} t={run.t} cols={s.many ? 80 : 10} flash={s.T / 12} label={`Näyte, jossa on aluksi ${n} ydintä.`} />
      <MeasurePlot x={{ max: 4 * s.T, sym: 't', unit: 's' }} y={{ max: 104, sym: 'jäljellä', unit: '%', ticks: [0, 25, 50, 75, 100] }} height={230} label={`Kuvaaja: jäljellä oleva osuus ajan funktiona. Näytteellä on tehty ${times(tries)}.`}>
        {(X, Y) => (
          <>
            {Array.from({ length: tries }, (_, k) => (
              <path key={k} className={`line trial${s.many ? ' many' : ''}`} d={stairs(inOrder[k], 4 * s.T, X, Y)} />
            ))}
            {fresh && <path className={`line trial now${s.many ? ' many' : ''}`} d={stairs(inOrder[last], run.t, X, Y)} />}
            <path className="line fit" d={curve((t) => 100 * left(t, s.T), 0, 4 * s.T, X, Y)} />
          </>
        )}
      </MeasurePlot>
      <RunBar run={scaled(run, s.T)} digits={0} disabled={!s.guess || tries >= 5} />
      <div className="sim-row spread">
        <Toggle
          label="Näytteen koko"
          value={s.many ? 'many' : 'few'}
          options={[
            ['few', '20 ydintä'],
            ['many', '2000 ydintä'],
          ]}
          disabled={!s.guess || solved}
          onPick={(k) => {
            run.seek(0)
            set({ many: k === 'many' })
          }}
        />
        <span className="muted small">{times(tries)}</span>
      </div>
      <Readings
        items={[
          { label: 'Suurin poikkeama, 20', value: few ? `${fi(few)} %` : '–' },
          { label: 'Suurin poikkeama, 2000', value: many ? `${fi(many)} %` : '–' },
        ]}
      />
      <Fixed items={[`puoliintumisaika ${fi(s.T)} s`, 'oranssi: laskettu käyrä']} />
    </>
  )
}
const luck = step<Luck>({
  text: 'Kukaan ei voi tietää, milloin yksi ydin hajoaa. Silti suuresta näytteestä saa tarkan kellon. Tee sama koe monta kertaa pienellä ja suurella näytteellä. Vertaa tuloksia laskettuun käyrään.',
  start: { many: false, few3: 0, many3: 0, guess: '', T: 10, lam: '', one: '' },
  tasks: [
    {
      text: 'Ennusta: kummassa näytteessä tulokset ovat lähempänä laskettua käyrää?',
      key: 'guess',
      options: [
        ['few', '20 ytimen näytteessä'],
        ['many', '2000 ytimen näytteessä'],
        ['same', 'yhtä lähellä molemmissa'],
      ],
      lock: (s) => s.few3 >= 3 && s.many3 >= 3,
    },
    { text: 'Aja koe kolme kertaa, kun ytimiä on 20.', done: (s) => s.few3 >= 3 },
    { text: 'Aja koe kolme kertaa, kun ytimiä on 2000.', done: (s) => s.many3 >= 3 },
    {
      text: 'Voiko laskea, milloin yksi tietty ydin hajoaa?',
      key: 'one',
      options: [
        ['no', 'Ei. Tiedetään vain todennäköisyys.'],
        ['T', 'Kyllä: se hajoaa puoliintumisajan kuluttua.'],
        ['yes', 'Kyllä, jos mittari on tarpeeksi tarkka.'],
      ],
    },
    { text: 'Laske hajoamisvakio. Se kertoo, kuinka suuri osa ytimistä hajoaa sekunnissa.', key: 'lam', unit: '1/s' },
  ],
  Scene: LuckScene,
  hint: 'Hajoamisvakio on λ = ln 2 : T½. Laske ln 2 laskimella.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (s.few3 < 3) return { ok: false, say: `Pienellä näytteellä on tehty ${times(s.few3)}. Aja niitä ainakin kolme.` }
    if (s.many3 < 3) return { ok: false, say: `Suurella näytteellä on tehty ${times(s.many3)}. Aja niitä ainakin kolme.` }
    const lam = constant(s.T)
    return (
      first(
        wrongChoice(s.one, 'no', { at: 'one', empty: 'Hajosivatko samat pisteet joka kokeessa samaan aikaan?', wrong: { T: 'Hajosivatko kaikki ytimet yhtä aikaa puoliintumisajan kohdalla?', yes: 'Kaikki ytimet ovat aluksi aivan samanlaisia. Mitä tarkkakaan mittari voisi niistä lukea?' } }),
        wrongNumber(s.lam, lam, lam * 0.02, {
          at: 'lam',
          unit: '1/s',
          empty: 'Laske λ = ln 2 : T½.',
          far: `Laske 0,693 : ${fi(s.T)} s.`,
          usual: [
            [1 / s.T, 'Kaavassa on myös ln 2.', 0.002],
            [Math.LN2 * s.T, 'Jaa puoliintumisajalla, älä kerro.', 0.1],
            [100 * lam, 'Tämä on prosentteina. Kirjoita desimaalilukuna.', 0.1],
          ],
        }),
      ) ?? { ok: true, say: `Hajoamisvakio on ${fi(lam, 3)} 1/s: noin ${fi(100 * lam, 1)} % ytimistä hajoaa sekunnissa. Suuri näyte seuraa käyrää tarkasti.${s.guess === 'many' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, many: true, guess: s.guess || 'many', few3: Math.max(3, s.few3), many3: Math.max(3, s.many3), one: 'no', lam: fi(constant(s.T), 4) }),
  vary: (n) => [{ T: 8 }, { T: 14 }, { T: 6 }][(n - 1) % 3],
  after: (s) =>
    `$$\\lambda=\\frac{\\ln2}{T_{1/2}}=\\frac{0{,}693}{${tex(s.T)}\\ \\mathrm s}\\approx${tex(constant(s.T), 4)}\\ \\tfrac{1}{\\mathrm s}$$\n\n$\\lambda$ on [[hajoamisvakio]]. Tässä se **ei** ole aallonpituus. Sama laki voidaan kirjoittaa myös näin:\n\n$$N=N_0e^{-\\lambda t}$$\n\nHeitä sata noppaa ja poista kuutoset. Joka kierroksella häviää noin kuudesosa, mutta et tiedä etukäteen, mitkä nopat.\n\nOikeassa näytteessä ytimiä on miljardeja miljardeja. Siksi satunnaisuus ei näy.`,
  limits: { few3: [0, 5], many3: [0, 5], T: [5, 20] },
})

// ------------------------------------------------------------------ 3 · a counter
type Meter = { T: number; on: boolean; back: boolean; got: boolean; guess: string; net: string; sub: boolean; fit: number; fits: boolean; no: string }
const [START, NOISE] = [900, 40]
const BACK = pulses(NOISE, 500)
const seriesOf = (T: number) => Array.from({ length: 13 }, (_, i): [number, number] => [i / 2, pulses(START * left(i / 2, T) + NOISE, i)])
function MeterScene({ s, set, solved }: SceneProps<Meter>) {
  const all = seriesOf(s.T)
  const run = useRun({ end: s.on ? 6 : 1, rate: s.on ? 1 : 0.4, onEnd: () => set(s.on ? { got: true } : { back: true }) })
  const seen = s.on ? all.filter(([t]) => s.got || (run.t > 0 && t <= run.t)) : s.got ? all : []
  const last = s.on ? (seen.length ? (s.got && run.t === 0 ? all[0] : seen.filter(([t]) => t <= run.t).at(-1) ?? all[0])[1] : undefined) : undefined
  const net = seen.map(([t, n]): [number, number] => [t, Math.max(0, n - BACK)])
  return (
    <>
      <GeigerView sample={s.on} t={run.t} rate={s.on ? Math.max(3, 40 * left(run.t, s.T)) : 5} shown={s.on ? (run.t > 0 || s.got ? fi(last ?? 0) : '–') : s.back || run.t >= 1 ? fi(BACK) : s.guess && run.t > 0 ? '…' : '–'} label={`Säteilymittari${s.on ? ' ja näyte' : ' ilman näytettä'}.`} />
      <RunBar run={scaled(run, s.on ? 1 : 0.4)} digits={1} unit="min" speak="minuuttia" step={0.1} disabled={!s.guess} />
      <div className="sim-row spread">
        <Toggle
          label="Näyte"
          value={s.on ? 'on' : 'off'}
          options={[
            ['off', 'ilman näytettä'],
            ['on', 'näyte paikalla'],
          ]}
          disabled={!s.back || solved}
          onPick={(k) => {
            run.seek(0)
            set({ on: k === 'on' })
          }}
        />
        {s.got && (
          <Toggle
            label="Tausta"
            value={s.sub ? 'sub' : 'raw'}
            options={[
              ['raw', 'mitattu'],
              ['sub', 'tausta vähennetty'],
            ]}
            onPick={(k) => set({ sub: k === 'sub', fits: s.fits || (k === 'sub' && Math.abs(s.fit - s.T) < 0.11) })}
          />
        )}
      </div>
      <MeasurePlot x={{ max: 6.2, sym: 't', unit: 'min', ticks: [0, 1, 2, 3, 4, 5, 6] }} y={{ max: 1000, sym: 'n', unit: '1/min', ticks: [0, 200, 400, 600, 800, 1000] }} points={s.sub ? net : []} other={s.sub ? [] : seen} height={230} label={`Kuvaaja: pulssit minuutissa. Mittauksia on ${seen.length}.`}>
        {(X, Y) => s.got && <path className="line fit" d={curve((t) => (s.sub ? START : all[0][1]) * left(t, s.fit), 0, 6.1, X, Y)} />}
      </MeasurePlot>
      {s.got && <Slider label="Käyrän puoliintumisaika" sym="T½" unit="min" value={s.fit} min={0.5} max={4} step={0.05} digits={2} disabled={solved} onLive={(fit) => set({ fit }, true)} onDone={(fit) => set({ fit, fits: s.fits || (s.sub && Math.abs(fit - s.T) < 0.11) })} />}
      <Fixed items={[`tausta: ${s.back ? `${BACK} pulssia/min` : 'ei vielä mitattu'}`, `ensimmäinen mittaus: ${s.got ? `${all[0][1]} pulssia/min` : '–'}`]} />
    </>
  )
}
const meter = step<Meter>({
  text: 'Säteilymittari napsahtaa, kun säteily osuu putkeen. Hajoamisia sekunnissa kutsutaan [[aktiivisuus|aktiivisuudeksi]]. Mittari näkee niistä vain osan, mutta osuus pysyy samana. Mittaa ensin ilman näytettä.',
  start: { T: 1.17, on: false, back: false, got: false, guess: '', net: '', sub: false, fit: 3, fits: false, no: '' },
  tasks: [
    {
      text: 'Ennusta: mitä mittari näyttää, kun näyte on viety pois?',
      key: 'guess',
      options: [
        ['zero', 'nollaa'],
        ['some', 'muutamia kymmeniä pulsseja minuutissa'],
        ['same', 'yhtä paljon kuin näytteen kanssa'],
      ],
      lock: (s) => s.back,
    },
    { text: 'Mittaa minuutti ilman näytettä.', done: (s) => s.back },
    { text: 'Tuo näyte paikalle ja mittaa kuusi minuuttia.', done: (s) => s.got },
    { text: 'Katso ensimmäistä mittausta. Montako pulssia minuutissa tuli **näytteestä**?', key: 'net', unit: '1/min' },
    { text: 'Vähennä tausta kuvaajasta. Säädä käyrä pisteiden kautta.', done: (s) => s.fits },
    {
      text: 'Kokeile: jos taustaa ei vähennä, millaiselta puoliintumisaika näyttää?',
      key: 'no',
      options: [
        ['long', 'liian pitkältä'],
        ['short', 'liian lyhyeltä'],
        ['same', 'oikealta'],
      ],
    },
  ],
  Scene: MeterScene,
  hint: 'Mitattu määrä on näyte ja tausta yhdessä. Missä kohdassa käyrää tausta näkyy eniten?',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.back) return { ok: false, say: 'Mittaa ensin minuutti ilman näytettä.' }
    if (!s.got) return { ok: false, say: 'Valitse: näyte paikalla. Mittaa kuusi minuuttia.' }
    const n0 = seriesOf(s.T)[0][1]
    return (
      first(
        wrongNumber(s.net, n0 - BACK, 3, { at: 'net', unit: '1/min', empty: 'Mitä mittari näytti ilman näytettä?', far: `Laske ${n0} − ${BACK}.`, usual: [[n0 + BACK, 'Tausta on jo mukana luvussa. Lisäätkö vai vähennätkö?', 3], [n0, 'Tässä on mukana myös taustasäteily.', 3]] }),
        !s.fits && { ok: false, say: s.sub ? `Käyrän puoliintumisaika on ${fi(s.fit, 2)} min. Kulkeeko käyrä pisteiden ylä- vai alapuolella?` : 'Valitse kuvaajaan: tausta vähennetty. Säädä sitten käyrää.' },
        wrongChoice(s.no, 'long', { at: 'no', empty: 'Valitse kuvaajaan mitatut arvot. Säädä käyrä niiden kautta.', wrong: { short: 'Tausta ei pienene. Loppupään pisteet jäävät silloin liian ylös. Näyttääkö näyte vähenevän nopeammin vai hitaammin?', same: 'Katso kuvaajan loppua. Pääsevätkö mitatut pisteet nollaan?' } }),
      ) ?? { ok: true, say: `Näytteestä tuli ${fi(n0 - BACK)} pulssia minuutissa. Puoliintumisaika on noin ${fi(s.T, 1)} minuuttia.${s.guess === 'some' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, on: true, back: true, got: true, guess: s.guess || 'some', net: String(seriesOf(s.T)[0][1] - BACK), sub: true, fit: Math.round(s.T * 20) / 20, fits: true, no: 'long' }),
  vary: (n) => [{ T: 1.55 }, { T: 0.95 }, { T: 1.3 }][(n - 1) % 3],
  after:
    '[[taustasäteily|Taustasäteilyä]] on kaikkialla. Se tulee avaruudesta, maaperästä, rakennuksista ja omasta kehostasi. Se ei vähene kokeen aikana.\n\nMittauksen vaiheet:\n\n1. Mittaa tausta ilman näytettä.\n2. Mittaa näyte tasaisin väliajoin.\n3. Vähennä tausta jokaisesta arvosta.\n4. Sovita eksponenttifunktio.\n\nPisteet hyppivät käyrän ympärillä, koska hajoaminen on sattumaa. Pidempi mittausaika antaa tarkemman tuloksen.',
  limits: { T: [0.8, 1.8], fit: [0.5, 4] },
})

// ------------------------------------------------------------------ 4 · a straight line
type Log = { T: number; A0: number; log: boolean; seen: boolean; guess: string; lam: string; half: string }
const HOURS = [0, 1, 2, 3, 4, 5, 6]
const measured = (s: Pick<Log, 'T' | 'A0'>) => HOURS.map((t) => [t, Math.round(s.A0 * left(t, s.T))] as [number, number])
const slope = (s: Pick<Log, 'T' | 'A0'>) => {
  const m = measured(s)
  return Math.log(m[0][1] / m[6][1]) / 6
}
function LogScene({ s, set, solved }: SceneProps<Log>) {
  const pts = measured(s)
  const logs = pts.map(([t, A]) => [t, Math.log(A)] as [number, number])
  return (
    <>
      {s.log ? (
        <MeasurePlot x={{ max: 6.4, sym: 't', unit: 'h', ticks: [0, 1, 2, 3, 4, 5, 6] }} y={{ min: 2, max: 7, sym: 'ln A', unit: '', ticks: [2, 3, 4, 5, 6, 7] }} points={logs} height={260} label="Kuvaaja: aktiivisuuden luonnollinen logaritmi ajan funktiona. Pisteet ovat suoralla.">
          {(X, Y) => <path className="line fit" d={curve((t) => Math.log(s.A0) - constant(s.T) * t, 0, 6.3, X, Y)} />}
        </MeasurePlot>
      ) : (
        <MeasurePlot x={{ max: 6.4, sym: 't', unit: 'h', ticks: [0, 1, 2, 3, 4, 5, 6] }} y={{ max: 700, sym: 'A', unit: 'kBq', ticks: [0, 200, 400, 600] }} points={pts} height={260} label="Kuvaaja: aktiivisuus ajan funktiona. Käyrä loivenee." />
      )}
      <div className="sim-row spread">
        <Toggle
          label="Pystyakseli"
          value={s.log ? 'ln' : 'A'}
          options={[
            ['A', 'aktiivisuus A'],
            ['ln', 'ln A'],
          ]}
          disabled={!s.guess || solved}
          onPick={(k) => set({ log: k === 'ln', seen: s.seen || k === 'ln' })}
        />
      </div>
      <Table
        cols={[
          { sym: 't', unit: 'h', digits: 0 },
          { sym: 'A', unit: 'kBq', digits: 0 },
          ...(s.seen ? [{ sym: 'ln A', unit: '', digits: 2 }] : []),
        ]}
        rows={pts.map(([t, A]) => (s.seen ? [t, A, Math.log(A)] : [t, A]))}
        name="Mitattu aktiivisuus"
      />
    </>
  )
}
const line = step<Log>({
  text: 'Sairaalassa mitattiin fluori-18-näytteen aktiivisuus tunnin välein. Käyrästä on vaikea nähdä, onko se todella eksponentiaalinen. Siihen on keino: laske jokaisesta arvosta luonnollinen logaritmi.',
  start: { T: 1.83, A0: 600, log: false, seen: false, guess: '', lam: '', half: '' },
  tasks: [
    {
      text: 'Ennusta: miltä kuvaaja näyttää, kun pystyakselilla on ln A?',
      key: 'guess',
      options: [
        ['down', 'suora alaspäin'],
        ['bend', 'käyrä, joka loivenee'],
        ['up', 'suora ylöspäin'],
      ],
      lock: (s) => s.seen,
    },
    { text: 'Vaihda pystyakselille ln A.', done: (s) => s.seen },
    { text: 'Laske suoran kulmakertoimesta hajoamisvakio.', key: 'lam', unit: '1/h' },
    { text: 'Laske puoliintumisaika.', key: 'half', unit: 'h' },
  ],
  Scene: LogScene,
  hint: 'Kulmakerroin on Δ(ln A) : Δt. Valitse suoran alku ja loppu. Hajoamisvakio on kulmakerroin ilman miinusmerkkiä. T½ = ln 2 : λ.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.seen) return { ok: false, say: 'Vaihda pystyakselille ln A.' }
    const m = measured(s)
    const lam = slope(s)
    const T = Math.LN2 / lam
    return (
      first(
        wrongNumber(s.lam, lam, lam * 0.04, {
          at: 'lam',
          unit: '1/h',
          empty: 'Paljonko ln A muuttuu kuudessa tunnissa?',
          far: `Laske (${fi(Math.log(m[0][1]), 2)} − ${fi(Math.log(m[6][1]), 2)}) : 6 h.`,
          usual: [
            [-lam, 'Kulmakerroin on −λ. Hajoamisvakio itse on positiivinen.', lam * 0.04],
            [(m[0][1] - m[6][1]) / 6, 'Käytä ln A:n arvoja, älä aktiivisuuksia.', 3],
            [lam / Math.LN10, 'Käytitkö kymmenkantaista logaritmia? Tässä tarvitaan luonnollinen logaritmi ln.', 0.006],
          ],
        }),
        wrongNumber(s.half, T, T * 0.05, { at: 'half', unit: 'h', empty: 'Laske T½ = ln 2 : λ.', far: `Laske 0,693 : ${fi(lam, 3)}.`, usual: [[1 / lam, 'Kaavassa on ln 2, ei ykköstä.', 0.05], [Math.LN2 * lam, 'Jaa hajoamisvakiolla, älä kerro.', 0.02]] }),
      ) ?? { ok: true, say: `Hajoamisvakio on ${fi(lam, 2)} 1/h ja puoliintumisaika ${fi(T, 1)} h. Suora osoittaa, että vähenemä on eksponentiaalinen.${s.guess === 'down' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, log: true, seen: true, guess: s.guess || 'down', lam: fi(slope(s), 3), half: fi(Math.LN2 / slope(s), 2) }),
  vary: (n) => [{ T: 2.6, A0: 520 }, { T: 1.5, A0: 640 }, { T: 3.4, A0: 450 }][(n - 1) % 3],
  after: (s) => {
    const m = measured(s)
    return `Ota logaritmi hajoamislaista:\n\n$$A=A_0e^{-\\lambda t}\\ \\Rightarrow\\ \\ln A=\\ln A_0-\\lambda t$$\n\nTämä on suoran yhtälö. Kulmakerroin on $-\\lambda$.\n\n$$\\lambda=\\frac{${tex(Math.log(m[0][1]), 2)}-${tex(Math.log(m[6][1]), 2)}}{6\\ \\mathrm h}\\approx${tex(slope(s), 3)}\\ \\tfrac1{\\mathrm h}$$\n\n$$T_{1/2}=\\frac{\\ln2}{\\lambda}\\approx${tex(Math.LN2 / slope(s), 1)}\\ \\mathrm h$$\n\nJos pisteet eivät ole suoralla, näytteessä on kahta ainetta tai tausta on jäänyt vähentämättä.`
  },
  limits: { T: [1.2, 4], A0: [300, 690] },
})

// ------------------------------------------------------------------ 5 · becquerels
type Act = { N: number; Ta: number; ran: boolean; guess: string; lam: string; A: string; why: string }
const [IODINE] = [8.02 * 24]
const lamS = (h: number) => constant(h * 3600)
/** MBq, for N in 10¹³ nuclei */
const megaBq = (s: Pick<Act, 'N'>, h: number) => (lamS(h) * s.N * 1e13) / 1e6
function ActScene({ s, set, solved }: SceneProps<Act>) {
  const run = useRun({ end: 6, rate: 1, onEnd: () => set({ ran: true }) })
  const rates: [number, number] = [32, (32 * s.Ta) / IODINE]
  const shown = (k: 0 | 1) => (solved ? `${fi(megaBq(s, k ? IODINE : s.Ta), 0)} MBq` : s.guess ? `${fi(Math.floor(run.t * rates[k]))} välähdystä` : '')
  return (
    <>
      <TwoSamples names={['teknetium-99m', 'jodi-131']} rates={rates} t={run.t} shown={[shown(0), shown(1)]} label={`Kaksi näytettä, joissa on yhtä monta ydintä. ${run.t > 1 ? 'Teknetium välähtää paljon useammin.' : ''}`} />
      <RunBar run={run} digits={0} disabled={!s.guess} />
      <Fixed items={[`kummassakin ${fi(s.N, 1)} · 10¹³ ydintä`, `teknetium-99m: T½ = ${fi(s.Ta, 2)} h`, 'jodi-131: T½ = 8,02 vrk']} />
    </>
  )
}
const act = step<Act>({
  text: 'Kahdessa näytteessä on yhtä monta ydintä. Toinen aine on lyhytikäinen, toinen pitkäikäinen. Aktiivisuus lasketaan kaavalla $A=\\lambda N$. Sen yksikkö on becquerel: 1 Bq on yksi hajoaminen sekunnissa.',
  start: { N: 1.5, Ta: 6.01, ran: false, guess: '', lam: '', A: '', why: '' },
  tasks: [
    {
      text: 'Ennusta: kumpi näyte on aktiivisempi?',
      key: 'guess',
      options: [
        ['short', 'teknetium, jonka puoliintumisaika on lyhyt'],
        ['long', 'jodi, jonka puoliintumisaika on pitkä'],
        ['same', 'yhtä aktiiviset'],
      ],
      lock: (s) => s.ran,
    },
    { text: 'Aja koe ja laske välähdyksiä.', done: (s) => s.ran },
    { text: 'Laske teknetiumin hajoamisvakio. Kirjoita vain luku ennen kymmenpotenssia $10^{-5}$.', key: 'lam', unit: '· 10⁻⁵ 1/s' },
    { text: 'Laske teknetiumnäytteen aktiivisuus.', key: 'A', unit: 'MBq' },
    {
      text: 'Miksi lyhytikäinen aine sopii potilaan kuvaamiseen?',
      key: 'why',
      options: [
        ['gone', 'Kuva saadaan nopeasti, ja aine häviää pian kehosta.'],
        ['weak', 'Se säteilee koko ajan heikommin.'],
        ['never', 'Se ei säteile kehon sisällä.'],
      ],
    },
  ],
  Scene: ActScene,
  hint: 'Muunna puoliintumisaika sekunneiksi. Laske λ = ln 2 : T½ ja sitten A = λN. 1 MBq = 10⁶ Bq.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.ran) return { ok: false, say: 'Aja koe loppuun.' }
    const lam = lamS(s.Ta) * 1e5
    const A = megaBq(s, s.Ta)
    return (
      first(
        wrongNumber(s.lam, lam, lam * 0.02, {
          at: 'lam',
          unit: '10⁻⁵ 1/s',
          empty: 'Muunna ensin tunnit sekunneiksi.',
          far: `Puoliintumisaika on ${fi(s.Ta, 2)} · 3600 s. Jaa ln 2 sillä.`,
          usual: [
            [constant(s.Ta), 'Aktiivisuutta varten aika pitää olla sekunteina, ei tunteina.', 0.003],
            [lam * 60, 'Muunsitko tunnit minuuteiksi? Tarvitaan sekunteja.', lam],
            [lam * 10, 'Tarkista kymmenpotenssi.', lam * 0.2],
            [lam / 10, 'Tarkista kymmenpotenssi.', lam * 0.002],
          ],
        }),
        wrongNumber(s.A, A, A * 0.03, {
          at: 'A',
          unit: 'MBq',
          empty: 'Kerro hajoamisvakio ytimien määrällä.',
          far: `Laske ${fi(lam, 2)} · 10⁻⁵ · ${fi(s.N, 1)} · 10¹³ Bq. Muunna megabecquereleiksi.`,
          usual: [
            [A * 1e6, 'Muunna becquerelit megabecquereleiksi.', A * 3e4],
            [A * 1000, 'Tarkista yksikkö: 1 MBq = 10⁶ Bq.', A * 30],
            [A / 1000, 'Tarkista yksikkö: 1 MBq = 10⁶ Bq.', A / 3e4],
          ],
        }),
        wrongChoice(s.why, 'gone', { at: 'why', empty: 'Mitä aineelle on tapahtunut vuorokauden kuluttua?', wrong: { weak: 'Kumpi näyte välähti useammin alussa?', never: 'Hajoaminen ei riipu siitä, missä aine on. Mitä vuorokauden kuluttua on jäljellä?' } }),
      ) ?? { ok: true, say: `Aktiivisuus on noin ${fi(A)} MBq. Jodinäytteen aktiivisuus on vain ${fi(megaBq(s, IODINE))} MBq.${s.guess === 'short' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, ran: true, guess: s.guess || 'short', lam: fi(lamS(s.Ta) * 1e5, 2), A: fi(megaBq(s, s.Ta)), why: 'gone' }),
  vary: (n) => [{ N: 2 }, { N: 1.2 }, { N: 2.5 }][(n - 1) % 3],
  after: (s) =>
    `$$\\lambda=\\frac{\\ln2}{${tex(s.Ta, 2)}\\cdot3600\\ \\mathrm s}\\approx${tex(lamS(s.Ta) * 1e5, 2)}\\cdot10^{-5}\\ \\tfrac1{\\mathrm s}$$\n\n$$A=\\lambda N=${tex(lamS(s.Ta) * 1e5, 2)}\\cdot10^{-5}\\ \\tfrac1{\\mathrm s}\\cdot${tex(s.N, 1)}\\cdot10^{13}$$\n\n$$A\\approx${tex(megaBq(s, s.Ta) / 100, 1)}\\cdot10^{8}\\ \\mathrm{Bq}\\approx${tex(megaBq(s, s.Ta))}\\ \\mathrm{MBq}$$\n\nLyhytikäinen aine säteilee voimakkaasti mutta lyhyen aikaa. Pitkäikäinen aine säteilee heikosti mutta kauan.\n\nAktiivisuus vähenee samalla tavalla kuin ytimien määrä: $A=A_0\\left(\\tfrac12\\right)^{t/T_{1/2}}$.`,
  limits: { N: [0.5, 5], Ta: [5.9, 6.1] },
})

// ------------------------------------------------------------------ 6 · carbon as a clock
type Old = { share: number; t: number; found: boolean; guess: string; age: string; dino: string }
const CARBON = 5730
function OldScene({ s, set, solved }: SceneProps<Old>) {
  const now = left(s.t, CARBON)
  return (
    <>
      <WoodView share={now} years={s.t} label={`Vanha puu. Hiili-14:ää on jäljellä ${fi(100 * now)} prosenttia.`} />
      <Slider label="Aika" sym="t" unit="vuotta" value={s.t} min={0} max={20000} step={50} nudge={50} disabled={!s.guess || solved} onLive={(t) => set({ t }, true)} onDone={(t) => set({ t, found: s.found || Math.abs(left(t, CARBON) - s.share) < 0.006 })} />
      <MeasurePlot x={{ max: 21000, sym: 't', unit: 'vuotta', ticks: [0, 5000, 10000, 15000, 20000] }} y={{ max: 105, sym: 'hiili-14', unit: '%', ticks: [0, 25, 50, 75, 100] }} cursor={s.guess ? [s.t, 100 * now] : undefined} height={220} label={`Kuvaaja: hiili-14:n osuus ajan funktiona. Nyt osuus on ${fi(100 * now)} prosenttia.`}>
        {(X, Y) => <path className="line fit" d={curve((t) => 100 * left(t, CARBON), 0, 21000, X, Y)} />}
      </MeasurePlot>
      <Readings items={[{ label: 'Hiili-14:ää jäljellä', value: `${fi(100 * now, 1)} %`, tone: 'v' }]} />
      <Fixed items={[`vanha vene: hiili-14:ää jäljellä ${fi(100 * s.share)} %`, 'hiili-14: T½ = 5730 vuotta']} />
    </>
  )
}
const old = step<Old>({
  text: 'Elävä puu ottaa ilmasta hiiltä. Siinä on aina vähän radioaktiivista hiili-14:ää. Kun puu kuolee, uutta hiiltä ei enää tule. Hiili-14 vähenee, ja jäljellä oleva osuus kertoo ajan. Tämä on [[radiohiiliajoitus]].',
  start: { share: 0.72, t: 0, found: false, guess: '', age: '', dino: '' },
  tasks: [
    {
      text: 'Järvestä löytyi vanha vene. Katso hiili-14:n osuus kuvan alta. Ennusta: kuinka vanha vene on?',
      key: 'guess',
      options: [
        ['young', 'alle 5730 vuotta'],
        ['old', 'yli 5730 vuotta'],
        ['same', 'tasan 5730 vuotta'],
      ],
      lock: (s) => s.found,
    },
    { text: 'Siirrä aikaa, kunnes hiili-14:ää on yhtä paljon kuin veneessä.', done: (s) => s.found },
    { text: 'Laske veneen ikä tarkasti logaritmilla.', key: 'age', unit: 'vuotta' },
    {
      text: 'Dinosauruksen luu on 66 miljoonaa vuotta vanha. Miksi sen ikää ei voi mitata hiilellä?',
      key: 'dino',
      options: [
        ['none', 'Hiili-14:ää ei ole enää jäljellä.'],
        ['bone', 'Luussa ei ole koskaan ollut hiiltä.'],
        ['slow', 'Hiili-14 ei ole vielä alkanut hajota.'],
      ],
    },
  ],
  Scene: OldScene,
  hint: 'Kaava: t = T½ · ln(N₀ : N) : ln 2. Osuus kirjoitetaan desimaalilukuna.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.found) return { ok: false, say: `Kuvassa hiili-14:ää on nyt ${fi(100 * left(s.t, CARBON), 1)} %. Veneessä sitä on ${fi(100 * s.share)} %. Siirrä aikaa.` }
    const t = age(s.share, CARBON)
    return (
      first(
        wrongNumber(s.age, t, t * 0.015, {
          at: 'age',
          unit: 'vuotta',
          empty: 'Laske t = T½ · ln(1 : osuus) : ln 2.',
          far: `Laske 5730 · ln(1 : ${fi(s.share, 2)}) : ln 2.`,
          usual: [
            [((1 - s.share) / 0.5) * CARBON, 'Laskitko tasaisella vauhdilla? Hajoaminen on alussa nopeampaa.', 40],
            [age(1 - s.share, CARBON), 'Käytit hajonnutta osuutta. Mikä osuus on jäljellä?', 100],
            [CARBON * Math.log(1 / s.share), 'Jaa vielä luvulla ln 2.', 30],
            [(1 - s.share) * CARBON, 'Aika ei ole suoraan verrannollinen hajonneeseen osuuteen.', 25],
          ],
        }),
        wrongChoice(s.dino, 'none', { at: 'dino', empty: 'Montako puoliintumisaikaa 66 miljoonassa vuodessa on?', wrong: { bone: 'Eläimet syövät kasveja, joissa on hiiltä. Mitä hiili-14:lle on ehtinyt tapahtua?', slow: 'Hajoaminen alkaa heti. Mitä on jäljellä tuhansien puoliintumisaikojen jälkeen?' } }),
      ) ?? { ok: true, say: `Vene on noin ${fi(Math.round(t / 100) * 100)} vuotta vanha. Hiiltä on jäljellä yli puolet, joten ikä on alle yhden puoliintumisajan.${s.guess === 'young' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, t: Math.round(age(s.share, CARBON) / 50) * 50, found: true, guess: s.guess || 'young', age: String(Math.round(age(s.share, CARBON))), dino: 'none' }),
  vary: (n) => [{ share: 0.83 }, { share: 0.64 }, { share: 0.55 }][(n - 1) % 3],
  after: (s) =>
    `$$t=T_{1/2}\\cdot\\frac{\\ln(N_0/N)}{\\ln2}=5730\\cdot\\frac{\\ln(1/${tex(s.share, 2)})}{\\ln2}\\ \\text{vuotta}$$\n\n$$t\\approx${tex(Math.round(age(s.share, CARBON) / 10) * 10)}\\ \\text{vuotta}$$\n\nMenetelmä olettaa, että ilmassa oli ennen yhtä paljon hiili-14:ää kuin nyt. Määrä on vaihdellut vähän, joten tulos korjataan puiden vuosirenkaiden avulla.\n\nHiili toimii noin 50 000 vuoteen asti. Kivien ikä mitataan aineilla, joiden puoliintumisaika on paljon pidempi, kuten uraanilla ja kaliumilla.`,
  limits: { share: [0.52, 0.95], t: [0, 20000] },
})

// ------------------------------------------------------------------ everything free
type Free = { Tf: number; Tb: number }
function FreeScene({ s, set }: SceneProps<Free>) {
  const T = together(s.Tf, s.Tb)
  return (
    <>
      <MeasurePlot x={{ max: 30, sym: 't', unit: 'vrk', ticks: [0, 5, 10, 15, 20, 25, 30] }} y={{ max: 105, sym: 'jäljellä', unit: '%', ticks: [0, 25, 50, 75, 100] }} height={270} label={`Kuvaaja: aineen määrä kehossa. Yhteinen puoliintumisaika on ${fi(T, 1)} vuorokautta.`}>
        {(X, Y) => (
          <>
            <path className="line other dashed" d={curve((t) => 100 * left(t, s.Tf), 0, 30, X, Y)} />
            <path className="line part" d={curve((t) => 100 * left(t, s.Tb), 0, 30, X, Y)} />
            <path className="line fit" d={curve((t) => 100 * left(t, T), 0, 30, X, Y)} />
          </>
        )}
      </MeasurePlot>
      <div className="sim-sliders">
        <Slider label="Hajoamisen puoliintumisaika" unit="vrk" value={s.Tf} min={1} max={30} step={0.5} digits={1} {...moves(set, 'Tf')} />
        <Slider label="Poistumisen puoliintumisaika" unit="vrk" value={s.Tb} min={1} max={60} step={0.5} digits={1} {...moves(set, 'Tb')} />
      </div>
      <Readings items={[{ label: 'Yhdessä', value: `${fi(T, 1)} vrk`, tone: 'v' }]} />
      <Fixed items={['oranssi: aine kehossa', 'violetti: vain hajoaminen', 'ohut: vain poistuminen']} />
    </>
  )
}

export default {
  terms: TERMS['fy8-hajoaminen'],
  steps: { puolet: half, sattuma: luck, mittaus: meter, suora: line, aktiivisuus: act, ajoitus: old },
  free: {
    text: 'Potilas saa radioaktiivista lääkettä. Se vähenee kahdella tavalla: ytimet hajoavat, ja keho poistaa ainetta. Säädä molempia. Voiko yhteinen puoliintumisaika olla pidempi kuin kumpikaan niistä?',
    start: { Tf: 6, Tb: 12 },
    Scene: FreeScene,
  },
  remember: [
    '$N=N_0\\left(\\tfrac12\\right)^{t/T_{1/2}}=N_0e^{-\\lambda t}$',
    '$\\lambda=\\frac{\\ln2}{T_{1/2}}$. Sama laki koskee ytimien määrää ja aktiivisuutta.',
    'Aktiivisuus: $A=\\lambda N$. Silloin $\\lambda$:n yksikkö on 1/s ja aktiivisuuden Bq.',
    'Yksi ydin hajoaa sattumalta. Suuri määrä ytimiä seuraa käyrää tarkasti.',
    'Vähennä taustasäteily ennen laskuja.',
    'Ikä: $t=T_{1/2}\\cdot\\frac{\\ln(N_0/N)}{\\ln2}$.',
  ],
  limits: 'Kuvissa on vain vähän ytimiä. Mittari näkee oikeasti vain pienen osan säteilystä. Tytärydin voi itsekin olla radioaktiivinen, mutta tässä sitä ei oteta huomioon.',
} satisfies Lesson
