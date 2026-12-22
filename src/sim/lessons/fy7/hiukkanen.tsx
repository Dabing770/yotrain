import { about, fi, near, num, tex } from '../../format'
import { across, bend, cyclotron, E, massOf, ME, MP, push, radius, selector, speedFor, turnTime, U, type Vec } from '../../physics/particle'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, moves, Readings, RunBar, Slider, Toggle } from '../../player/Controls'
import { useRun } from '../../player/useRun'
import { AcrossView, CycloView, PlateView, RoundView, ScrewView, SelectorView, SpaceView, SpectroView, ThrowView } from '../../scenes/particle'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

// ------------------------------------------------------------------ 1 · which way the force points
type Hand = { q: string; into: boolean; into0: boolean; turn: number; seen: string[]; a: string; b: string }
const Q: { [k: string]: { name: string; q: number } } = { p: { name: 'protoni', q: 1 }, e: { name: 'elektroni', q: -1 }, n: { name: 'neutroni', q: 0 } }
const chargeOf = (k: string) => (Q[k] ?? Q.p).q
const caseOf = (q: string, into: boolean) => q + (into ? 'x' : 'o')
const upFor = (q: number, into: boolean) => (q === 0 ? 'on' : (q > 0) === into ? 'up' : 'down')
function HandScene({ s, set, solved }: SceneProps<Hand>) {
  const q = chargeOf(s.q)
  const run = useRun({ end: 1, rate: 0.4, onEnd: () => set({ seen: [...new Set([...s.seen, caseOf(s.q, s.into)])] }) })
  const known = solved || s.seen.includes(caseOf(s.q, s.into))
  const [v, B]: [Vec, Vec] = [
    [1, 0, 0],
    [0, 0, s.into ? -1 : 1],
  ]
  // the electron waits for its own prediction
  const ready = solved || (s.q === 'p' ? !!s.a : !!s.b)
  const change = (patch: Partial<Hand>) => {
    run.seek(0)
    set(patch)
  }
  return (
    <>
      <ThrowView q={q} into={s.into} s={run.t} force={known || run.t > 0} label={`${(Q[s.q] ?? Q.p).name} lentää vasemmalta kenttään. Kenttä osoittaa ${s.into ? 'poispäin katsojasta' : 'katsojaa kohti'}.${known ? ` Hiukkanen ${q === 0 ? 'jatkaa suoraan' : upFor(q, s.into) === 'up' ? 'kaartuu ylös' : 'kaartuu alas'}.` : ''}`} />
      <RunBar run={{ ...run, rate: run.rate / 0.4, setRate: (r) => run.setRate(r * 0.4) }} digits={1} scale={10} unit="ns" speak="nanosekuntia" step={0.02} disabled={!ready} />
      <div className="sim-row spread">
        <Toggle label="Hiukkanen" value={s.q} options={Object.entries(Q).map(([k, x]) => [k, x.name] as [string, string])} disabled={!s.a || solved} onPick={(k) => change({ q: k })} />
        <Toggle
          label="Kentän suunta"
          value={s.into ? 'in' : 'out'}
          options={[
            ['in', '× poispäin'],
            ['out', '• kohti'],
          ]}
          disabled={!s.b || solved}
          onPick={(k) => change({ into: k === 'in' })}
        />
      </div>
      <SpaceView v={v} B={B} F={known ? push(q, v, B) : undefined} turn={s.turn} label={`Sama tilanne avaruudessa. Nopeus osoittaa oikealle, kenttä ${s.into ? 'kuvan sisään' : 'ulos kuvasta'}.`} />
      <Slider label="Käännä kuvaa" unit="°" value={s.turn} min={-70} max={70} step={5} {...moves(set, 'turn')} />
      <p className="sim-caption">Oikea käsi: peukalo v, etusormi B, keskisormi F.</p>
    </>
  )
}
const hand = step<Hand>({
  text: 'Magneettikenttä työntää vain **liikkuvaa** varausta. Voima on kohtisuorassa sekä nopeutta että kenttää vastaan. Suunnan löydät [[oikean käden sääntö|oikean käden säännöllä]]. Merkki × näyttää nuolen sulat: kenttä menee poispäin sinusta. Piste • on nuolen kärki: kenttä tulee sinua kohti.',
  start: { q: 'p', into: true, into0: true, turn: -35, seen: [], a: '', b: '' },
  tasks: [
    {
      text: 'Protoni lentää oikealle. Katso kentän suunta. Mihin suuntaan voima osoittaa kentän reunalla?',
      key: 'a',
      options: [
        ['up', 'ylös'],
        ['down', 'alas'],
        ['on', 'oikealle'],
        ['in', 'kentän suuntaan'],
      ],
      lock: (s) => s.seen.length > 0,
    },
    { text: 'Aja koe loppuun ja tarkista.', done: (s) => s.seen.includes(caseOf('p', s.into0)) },
    {
      text: 'Vaihda elektroni. Mihin suuntaan se kaartuu samassa kentässä?',
      key: 'b',
      options: [
        ['up', 'ylös'],
        ['down', 'alas'],
        ['on', 'Se jatkaa suoraan.'],
      ],
      lock: (s) => s.seen.some((c) => c.startsWith('e')),
    },
    { text: 'Tarkista. Käännä sitten kenttä ja kokeile elektronia uudelleen.', done: (s) => s.seen.includes('ex') && s.seen.includes('eo') },
    { text: 'Kokeile vielä neutronia.', done: (s) => s.seen.some((c) => c.startsWith('n')) },
  ],
  Scene: HandScene,
  hint: 'Pidä oikean käden peukalo, etusormi ja keskisormi kohtisuorassa toisiaan vastaan. Peukalo oikealle, etusormi kentän suuntaan. Elektronille voima on vastakkainen.',
  check: (s) => {
    if (!s.a) return { ok: false, at: 'a', say: 'Käytä oikeaa kättä ja valitse suunta. Väärä vastaus ei haittaa.' }
    if (!s.seen.includes(caseOf('p', s.into0))) return { ok: false, say: 'Aja koe loppuun protonilla ja vertaa.' }
    const [a, b] = [upFor(1, s.into0), upFor(-1, s.into0)]
    return (
      first(
        wrongChoice(s.a, a, { at: 'a', empty: 'Valitse suunta.', wrong: { [b]: 'Käytitkö oikeaa kättä? Vasen käsi antaa vastakkaisen suunnan.', on: 'Voima on aina kohtisuorassa nopeutta vastaan. Voiko se silloin osoittaa oikealle?', in: 'Voima on aina kohtisuorassa kenttää vastaan. Voiko se silloin osoittaa kentän suuntaan?' } }),
        wrongChoice(s.b, b, { at: 'b', empty: 'Elektronin varaus on negatiivinen. Mitä voiman suunnalle tapahtuu?', wrong: { [a]: 'Tämä on positiivisen hiukkasen suunta. Elektronin varaus on negatiivinen.', on: 'Suoraan jatkaa vain hiukkanen, jolla ei ole varausta.' } }),
        !s.seen.includes(caseOf('e', s.into0)) && { ok: false, say: 'Päästä elektroni kenttään ja tarkista.' },
        !(s.seen.includes('ex') && s.seen.includes('eo')) && { ok: false, say: 'Käännä nyt kentän suunta ja kokeile elektronia uudelleen.' },
        !s.seen.some((c) => c.startsWith('n')) && { ok: false, say: 'Kokeile vielä neutronia. Mikä on sen varaus?' },
      ) ?? { ok: true, say: `Protoni kaartuu ${a === 'up' ? 'ylös' : 'alas'} ja elektroni ${b === 'up' ? 'ylös' : 'alas'}. Neutroni jatkaa suoraan, koska sillä ei ole varausta.` }
    )
  },
  solve: (s) => ({ ...s, q: 'p', into: s.into0, seen: ['px', 'po', 'ex', 'eo', 'nx'], a: upFor(1, s.into0), b: upFor(-1, s.into0) }),
  vary: (n) => [{ into: false, into0: false }, { turn: 30 }, { into: false, into0: false, turn: 30 }][(n - 1) % 3],
  after:
    '$$F=QvB\\sin\\alpha$$\n\n$\\alpha$ on nopeuden ja kentän välinen kulma. Kun ne ovat kohtisuorassa, $F=QvB$. Kun hiukkanen lentää kentän suuntaan, voima on nolla.\n\nVoima kääntyy, jos varauksen merkki vaihtuu **tai** kentän suunta vaihtuu. Jos molemmat vaihtuvat, voima pysyy samana.\n\nKun hiukkanen kääntyy, myös voima kääntyy. Se on aina kohtisuorassa nopeutta vastaan.',
  limits: { turn: [-70, 70] },
})

// ------------------------------------------------------------------ 2 · how large the circle is
type Round = { v: number; B: number; base: { v: number; B: number }; seen: string[]; v1: number; B1: number; guess: string; same: string; r: string; hit: boolean }
const cm = (v: number, B: number) => radius(MP, v * 1e6, E, B) * 100
const isGoal = (s: Pick<Round, 'v' | 'B' | 'v1' | 'B1'>) => near(s.v, s.v1, 0.01) && near(s.B, s.B1, 0.001)
function RoundScene({ s, set, solved }: SceneProps<Round>) {
  const right = cm(s.v1, s.B1)
  const known = solved || about(num(s.r, 'cm'), right, 0.03)
  const r = cm(s.v, s.B)
  const secret = isGoal(s) && !known
  const r0 = cm(s.base.v, s.base.B)
  const note = () => {
    const [dv, dB] = [near(s.v, 2 * s.base.v, 0.01), near(s.B, 2 * s.base.B, 0.001)]
    const [ov, oB] = [near(s.v, s.base.v, 0.01), near(s.B, s.base.B, 0.001)]
    return dv && oB ? 'v' : ov && dB ? 'B' : ''
  }
  const run = useRun({
    end: 1,
    rate: 0.45,
    onEnd: () => {
      const k = note()
      set({ seen: k ? [...new Set([...s.seen, k])] : s.seen, hit: s.hit || (known && isGoal(s)) })
    },
  })
  const free = !!s.guess && !solved
  const change = (patch: Partial<Round>, live?: boolean) => {
    run.seek(0)
    set(patch, live)
  }
  return (
    <>
      <RoundView r={r} old={r !== r0 ? r0 : undefined} turn={run.t} secret={secret} label={`Protoni kiertää ympyrää magneettikentässä. ${secret ? '' : `Radan säde on ${fi(r, 1)} senttimetriä.`}`} />
      <RunBar run={{ ...run, rate: run.rate / 0.45, setRate: (x) => run.setRate(x * 0.45) }} digits={0} scale={turnTime(MP, E, s.B) * 1e9} unit="ns" speak="nanosekuntia" step={0.02} disabled={!s.guess} />
      <div className="sim-sliders">
        <Slider label="Protonin nopeus" sym="v" unit="· 10⁶ m/s" value={s.v} min={1} max={3.6} step={0.2} digits={1} disabled={!free} onLive={(v) => change({ v }, true)} onDone={(v) => change({ v })} />
        <Slider label="Magneettivuon tiheys" sym="B" unit="T" value={s.B} min={0.3} max={0.8} step={0.05} digits={2} disabled={!free} onLive={(B) => change({ B }, true)} onDone={(B) => change({ B })} />
      </div>
      <Readings items={[{ label: 'Radan säde', value: secret ? 'laske ensin' : s.guess ? `${fi(r, 1)} cm` : '?' }, { label: 'Vauhti nyt', value: `${fi(s.v, 1)} · 10⁶ m/s`, tone: 'v' }]} />
      <Fixed items={[`harmaa ympyrä: ${fi(s.base.v, 1)} · 10⁶ m/s, ${fi(s.base.B, 2)} T`, `laske säde: ${fi(s.v1, 1)} · 10⁶ m/s, ${fi(s.B1, 2)} T`, 'protonin massa 1,67 · 10⁻²⁷ kg', 'e = 1,60 · 10⁻¹⁹ C']} />
    </>
  )
}
const round = step<Round>({
  text: 'Voima osoittaa aina kohti samaa pistettä, joten protoni kulkee ympyrää. Magneettinen voima on nyt keskeisvoima: $QvB=\\frac{mv^2}{r}$. Muuta kerralla vain yhtä asiaa.',
  start: { v: 1.6, B: 0.3, base: { v: 1.6, B: 0.3 }, seen: [], v1: 2.4, B1: 0.35, guess: '', same: '', r: '', hit: false },
  tasks: [
    {
      text: 'Ennusta: kenttä kaksinkertaistuu. Mitä radan säteelle tapahtuu?',
      key: 'guess',
      options: [
        ['half', 'Se puolittuu.'],
        ['same', 'Se ei muutu.'],
        ['double', 'Se kaksinkertaistuu.'],
      ],
      lock: (s) => s.seen.includes('B'),
    },
    { text: 'Kaksinkertaista vain kenttä ja aja koe. Palauta kenttä. Kaksinkertaista sitten vain nopeus ja aja koe.', done: (s) => s.seen.length > 1 },
    {
      text: 'Miten protonin vauhti muuttuu kierroksen aikana?',
      key: 'same',
      options: [
        ['up', 'Se kasvaa.'],
        ['same', 'Se ei muutu.'],
        ['down', 'Se pienenee.'],
      ],
    },
    { text: 'Laske säde arvoilla, jotka ovat kuvan alla.', key: 'r', unit: 'cm' },
    { text: 'Säädä nämä arvot, aja koe ja tarkista.', done: (s) => s.hit },
  ],
  Scene: RoundScene,
  hint: 'Ratkaise r yhtälöstä QvB = mv²/r. Saat r = mv/(QB). Tulos on metreinä.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (s.seen.length < 2) return { ok: false, say: s.seen.includes('B') ? `Palauta kenttä arvoon ${fi(s.base.B, 2)} T ja kaksinkertaista nopeus arvoon ${fi(2 * s.base.v, 1)}. Aja koe loppuun.` : `Säädä kentäksi ${fi(2 * s.base.B, 2)} T ja nopeudeksi ${fi(s.base.v, 1)}. Aja koe loppuun.` }
    const r = cm(s.v1, s.B1)
    return (
      first(
        wrongChoice(s.same, 'same', { at: 'same', empty: 'Katso lukemaa Vauhti nyt, kun protoni kiertää.', wrong: { up: 'Voima on kohtisuorassa liikettä vastaan. Voiko se tehdä työtä?', down: 'Voima on kohtisuorassa liikettä vastaan. Voiko se tehdä työtä?' } }),
        wrongNumber(s.r, r, r * 0.03, {
          at: 'r',
          unit: 'cm',
          empty: 'Laske r = mv/(QB) ja muunna senttimetreiksi.',
          far: `Laske 1,67 · 10⁻²⁷ · ${fi(s.v1, 1)} · 10⁶ : (1,60 · 10⁻¹⁹ · ${fi(s.B1, 2)}).`,
          usual: [
            [r / 100, 'Tämä on metreinä. Muunna senttimetreiksi.', r / 3000],
            [2 * r, 'Tämä on halkaisija. Kysytään sädettä.', r * 0.05],
            [r * s.B1 * s.B1, 'Kenttä on nimittäjässä: jaa sillä.', r * 0.02],
          ],
        }),
        !s.hit && { ok: false, say: 'Laskit oikein. Säädä nyt nämä arvot ja aja koe.' },
      ) ?? { ok: true, say: `Säde on ${fi(r, 1)} cm. Kaksinkertainen nopeus antaa kaksinkertaisen säteen, kaksinkertainen kenttä puolet.${s.guess === 'half' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'half', seen: ['v', 'B'], same: 'same', r: fi(cm(s.v1, s.B1), 2), v: s.v1, B: s.B1, hit: true }),
  vary: (n) => [{ v1: 3.2, B1: 0.5 }, { v1: 2.8, B1: 0.35 }, { v1: 3.6, B1: 0.4 }][(n - 1) % 3],
  after: (s) =>
    `$$QvB=\\frac{mv^2}{r}\\quad\\Rightarrow\\quad r=\\frac{mv}{QB}$$\n\n$$r=\\frac{1{,}67\\cdot10^{-27}\\cdot${tex(s.v1, 1)}\\cdot10^6}{1{,}60\\cdot10^{-19}\\cdot${tex(s.B1, 2)}}\\ \\mathrm m\\approx${tex(cm(s.v1, s.B1), 1)}\\ \\mathrm{cm}$$\n\nVoima on kohtisuorassa liikettä vastaan. Siksi se **ei tee työtä**: vauhti ja liike-energia pysyvät samoina. Vain nopeuden suunta muuttuu.\n\nCERNin rengas on 27 km pitkä, koska protonien nopeus on lähes valon nopeus ja magneettien kenttä on noin 8 T. Suurilla nopeuksilla laskuihin tarvitaan suhteellisuusteoriaa.`,
  limits: { v: [1, 4], B: [0.2, 0.8], v1: [1, 4], B1: [0.2, 0.8] },
})

// ------------------------------------------------------------------ 3 · an electric field instead
type Side = { field: string; v: number; l: number; kV: number; seen: string[]; guess: string; shape: string; t: string; y: string }
const HALF = 2.5
const pass = (s: Pick<Side, 'v' | 'l' | 'kV'>) => across(s.l / 100, s.v * 1e7, s.kV * 1000)
/** the magnetic field that pushes as hard at the start, and its circle in cm */
const equalR = (s: Pick<Side, 'v' | 'kV'>) => radius(ME, s.v * 1e7, E, (s.kV * 1000) / (s.v * 1e7)) * 100
function SideScene({ s, set, solved }: SceneProps<Side>) {
  const field = s.field === 'B' ? 'B' : 'E'
  const run = useRun({ end: 1, rate: 0.4, onEnd: () => set({ seen: [...new Set([...s.seen, field])] }) })
  const p = pass(s)
  const known = solved || (about(num(s.t, 'ns'), p.t * 1e9, 0.02) && about(num(s.y, 'cm'), p.y * 100, 0.03))
  const v = field === 'E' ? Math.hypot(s.v * 1e7, p.a * p.t * run.t) / 1e7 : s.v
  return (
    <>
      <AcrossView field={field} l={s.l} half={HALF} y={p.y * 100} r={equalR(s)} s={run.t} label={`Elektroni lentää ${field === 'E' ? 'levyjen väliin sähkökenttään' : 'magneettikenttään'} ja kaartuu ylös. Vauhti on nyt ${fi(v, 2)} kertaa kymmenen miljoonaa metriä sekunnissa.`} />
      <RunBar run={{ ...run, rate: run.rate / 0.4, setRate: (r) => run.setRate(r * 0.4) }} digits={1} scale={p.t * 1e9} unit="ns" speak="nanosekuntia" step={0.02} disabled={!s.guess} />
      <div className="sim-row spread">
        <Toggle
          label="Kenttä"
          value={field}
          options={[
            ['E', 'sähkökenttä'],
            ['B', 'magneettikenttä'],
          ]}
          disabled={!s.guess}
          onPick={(k) => {
            run.seek(0)
            set({ field: k })
          }}
        />
      </div>
      <Readings items={[{ label: 'Vauhti nyt', value: s.guess ? `${fi(v, 2)} · 10⁷ m/s` : '?', tone: 'v' }, { label: 'Poikkeama lopussa', value: known ? `${fi(field === 'E' ? p.y * 100 : bend(s.l, equalR(s)), 1)} cm` : '?' }]} />
      <Fixed items={[`alkunopeus ${fi(s.v, 1)} · 10⁷ m/s`, `kentän pituus ${fi(s.l, 1)} cm`, `sähkökenttä ${fi(s.kV)} kV/m`, 'elektronin massa 9,11 · 10⁻³¹ kg', 'e = 1,60 · 10⁻¹⁹ C']} />
    </>
  )
}
const side = step<Side>({
  text: 'Elektroni lentää vuorotellen kahden kentän läpi. Alussa voima on molemmissa yhtä suuri. Sähkökentässä voima osoittaa koko ajan ylös. Magneettikentässä voima kääntyy nopeuden mukana.',
  start: { field: 'E', v: 2, l: 8, kV: 15, seen: [], guess: '', shape: '', t: '', y: '' },
  tasks: [
    {
      text: 'Ennusta: missä kentässä elektronin vauhti kasvaa?',
      key: 'guess',
      options: [
        ['E', 'vain sähkökentässä'],
        ['B', 'vain magneettikentässä'],
        ['both', 'molemmissa'],
      ],
      lock: (s) => s.seen.length > 1,
    },
    { text: 'Aja koe loppuun molemmissa kentissä.', done: (s) => s.seen.length > 1 },
    {
      text: 'Minkä muotoinen rata on sähkökentässä?',
      key: 'shape',
      options: [
        ['line', 'suora'],
        ['para', 'paraabeli'],
        ['circle', 'ympyrän kaari'],
      ],
    },
    { text: 'Laske, kuinka kauan elektroni on sähkökentässä.', key: 't', unit: 'ns' },
    { text: 'Laske, kuinka paljon se poikkeaa siellä sivulle.', key: 'y', unit: 'cm' },
  ],
  Scene: SideScene,
  hint: 'Vaakasuunnassa nopeus ei muutu: t = l/v. Pystysuunnassa on tasainen kiihtyvyys a = eE/m, joten y = ½at².',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (s.seen.length < 2) return { ok: false, say: `Aja koe loppuun myös ${s.seen.includes('E') ? 'magneettikentässä' : 'sähkökentässä'}. Seuraa vauhtia.` }
    const p = pass(s)
    const [t, y] = [p.t * 1e9, p.y * 100]
    return (
      first(
        wrongChoice(s.shape, 'para', { at: 'shape', empty: 'Vertaa heittoliikkeeseen: vaakasuora nopeus ei muutu, ja voima on koko ajan sama.', wrong: { line: 'Elektroniin vaikuttaa voima. Voiko rata olla suora?', circle: 'Ympyrä syntyy, kun voima on aina kohtisuorassa nopeutta vastaan. Kumpi kenttä tekee näin?' } }),
        wrongNumber(s.t, t, t * 0.02, {
          at: 't',
          unit: 'ns',
          empty: 'Laske aika: matka jaettuna vaakasuoralla nopeudella.',
          far: `Laske ${fi(s.l / 100, 3)} m : (${fi(s.v, 1)} · 10⁷ m/s). 1 ns = 10⁻⁹ s.`,
          usual: [
            [t * 100, 'Muunna senttimetrit metreiksi.', t * 3],
            [t / 10, 'Tarkista kymmenpotenssi.', t / 200],
          ],
        }),
        wrongNumber(s.y, y, y * 0.03, {
          at: 'y',
          unit: 'cm',
          empty: 'Laske ensin kiihtyvyys a = eE/m, sitten y = ½at².',
          far: `Kiihtyvyys on noin ${fi(p.a / 1e15, 2)} · 10¹⁵ m/s² ja aika ${fi(t, 1)} · 10⁻⁹ s.`,
          usual: [
            [2 * y, 'Unohdit kertoimen ½.', y * 0.05],
            [y / 100, 'Tämä on metreinä. Muunna senttimetreiksi.', y / 3000],
            [y * 10, 'Tämä on millimetreinä. Muunna senttimetreiksi.', y / 3],
          ],
        }),
      ) ?? { ok: true, say: `Aika on ${fi(t, 1)} ns ja poikkeama ${fi(y, 1)} cm. Sähkökenttä tekee työtä, joten vauhti kasvaa. Magneettikenttä vain kääntää.${s.guess === 'E' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'E', seen: ['E', 'B'], shape: 'para', t: fi(pass(s).t * 1e9, 2), y: fi(pass(s).y * 100, 2) }),
  vary: (n) => [{ v: 2.5, l: 8, kV: 20 }, { v: 1.8, l: 6, kV: 18 }, { v: 3, l: 9, kV: 25 }][(n - 1) % 3],
  after: (s) => {
    const p = pass(s)
    return `$$t=\\frac lv=\\frac{${tex(s.l / 100, 3)}\\ \\mathrm m}{${tex(s.v, 1)}\\cdot10^7\\ \\mathrm{\\frac ms}}=${tex(p.t * 1e9, 1)}\\ \\mathrm{ns}$$\n\n$$a=\\frac{eE}{m}\\approx${tex(p.a / 1e15, 2)}\\cdot10^{15}\\ \\mathrm{\\frac{m}{s^2}}$$\n\n$$y=\\tfrac12at^2\\approx${tex(p.y * 100, 1)}\\ \\mathrm{cm}$$\n\n- **Sähkökenttä:** voima $F=QE$ vaikuttaa myös paikallaan olevaan varaukseen. Rata on paraabeli, ja vauhti muuttuu.\n- **Magneettikenttä:** voima $F=QvB$ vaikuttaa vain liikkuvaan varaukseen. Rata on ympyrän kaari, eikä vauhti muutu.`
  },
  limits: { v: [1, 4], l: [5, 10], kV: [10, 30] },
})

// ------------------------------------------------------------------ 4 · only one speed gets through
type Sel = { V: number; d: number; B: number; v: number; kind: string; ran: string[]; right: string; ok: boolean; guess: string; fast: boolean; heavy: string; both: boolean }
const LEN = 50
const KINDS: { [k: string]: { name: string; q: number; m: number } } = { p: { name: 'protoni', q: E, m: MP }, a: { name: 'alfahiukkanen', q: 2 * E, m: 4 * U } }
const strength = (s: Pick<Sel, 'V' | 'd'>) => s.V / (s.d / 1000)
const vRight = (s: Pick<Sel, 'V' | 'd' | 'B'>) => strength(s) / s.B / 1e5
/** s, and how it ends: through the hole, into the wall, or into a plate */
function flight(s: Pick<Sel, 'V' | 'd' | 'B' | 'v' | 'kind'>) {
  const k = KINDS[s.kind] ?? KINDS.p
  const dt = (LEN / 1000 / (s.v * 1e5)) * 0.004
  for (let i = 1; i < 900; i++) {
    const p = selector(i * dt, s.v * 1e5, strength(s), s.B, k.q, k.m)
    if (Math.abs(p.y * 1000) >= s.d / 2 - 0.3) return { t: i * dt, end: p.y > 0 ? 'up' : 'down' }
    if (p.x * 1000 >= LEN) return { t: i * dt, end: Math.abs(p.y * 1000) < 0.5 ? 'through' : p.y > 0 ? 'up' : 'down' }
  }
  return { t: 900 * dt, end: 'down' }
}
function SelScene({ s, set, solved }: SceneProps<Sel>) {
  const k = KINDS[s.kind] ?? KINDS.p
  const f = flight(s)
  const right = vRight(s)
  const known = solved || about(num(s.right, '10⁵ m/s'), right, 0.02)
  const run = useRun({
    end: 1,
    rate: 0.45,
    onEnd: () => {
      const good = f.end === 'through'
      set({ ok: s.ok || (good && s.kind === 'p'), fast: s.fast || (!!s.guess && s.kind === 'p' && s.v > right * 1.05), both: s.both || (good && s.kind === 'a') })
    },
  })
  const change = (patch: Partial<Sel>, live?: boolean) => {
    run.seek(0)
    set(patch, live)
  }
  const done = run.t >= 1
  return (
    <>
      <SelectorView v={s.v * 1e5} field={strength(s)} B={s.B} q={k.q} m={k.m} l={LEN} d={s.d} t={run.t * f.t} label={`${k.name} lentää levyjen välissä. Nopeus on ${fi(s.v, 1)} kertaa satatuhatta metriä sekunnissa.${done ? (f.end === 'through' ? ' Se menee reiän läpi.' : ` Se osuu ${f.end === 'up' ? 'ylös' : 'alas'}.`) : ''}`} />
      <RunBar run={{ ...run, rate: run.rate / 0.45, setRate: (r) => run.setRate(r * 0.45) }} digits={0} scale={f.t * 1e9} unit="ns" speak="nanosekuntia" step={0.02} disabled={!known} />
      <Slider label="Hiukkasen nopeus" sym="v" unit="· 10⁵ m/s" value={s.v} min={1} max={8} step={0.1} digits={1} disabled={!known || solved} onLive={(v) => change({ v }, true)} onDone={(v) => change({ v })} />
      <div className="sim-row spread">
        <Toggle label="Hiukkanen" value={s.kind} options={Object.entries(KINDS).map(([id, x]) => [id, x.name] as [string, string])} disabled={!s.heavy || solved} onPick={(v) => change({ kind: v })} />
      </div>
      <Readings items={[{ label: 'Tulos', value: !done ? '–' : f.end === 'through' ? 'reiästä läpi' : f.end === 'up' ? 'osui ylös' : 'osui alas', tone: done ? (f.end === 'through' ? 'good' : 'bad') : undefined }]} />
      <Fixed items={[`levyjen jännite ${fi(s.V)} V`, `levyjen väli ${fi(s.d, 1)} mm`, `B = ${fi(s.B, 2)} T`, 'nuoli alas: sähköinen voima', 'nuoli ylös: magneettinen voima']} />
    </>
  )
}
const sel = step<Sel>({
  text: '[[nopeusvalitsin|Nopeusvalitsimessa]] on kaksi kenttää yhtä aikaa. Sähköinen voima vetää positiivista hiukkasta alas, ja magneettinen voima työntää sitä ylös. Hiukkanen lentää suoraan reiästä läpi vain, jos voimat ovat yhtä suuret: $QE=QvB$.',
  start: { V: 480, d: 8, B: 0.2, v: 1.5, kind: 'p', ran: [], right: '', ok: false, guess: '', fast: false, heavy: '', both: false },
  tasks: [
    { text: 'Laske nopeus, jolla protoni pääsee läpi. Kirjoita vain luku ennen kymmenpotenssia $10^5$.', key: 'right', unit: '· 10⁵ m/s' },
    { text: 'Säädä tämä nopeus ja aja koe.', done: (s) => s.ok },
    {
      text: 'Ennusta: mihin suuntaan nopeampi protoni kaartuu?',
      key: 'guess',
      options: [
        ['up', 'ylös'],
        ['down', 'alas'],
        ['on', 'Se lentää suoraan.'],
      ],
      lock: (s) => s.fast,
    },
    { text: 'Aja koe nopeammalla protonilla.', done: (s) => s.fast },
    {
      text: 'Alfahiukkasen varaus on kaksinkertainen ja massa noin nelinkertainen. Millä nopeudella se pääsee läpi?',
      key: 'heavy',
      options: [
        ['same', 'samalla nopeudella kuin protoni'],
        ['slow', 'hitaammin'],
        ['fast', 'nopeammin'],
      ],
      lock: (s) => s.both,
    },
    { text: 'Vaihda alfahiukkanen ja tarkista.', done: (s) => s.both },
  ],
  Scene: SelScene,
  hint: 'Sähkökenttä on E = U/d. Varaus Q on yhtälön QE = QvB molemmilla puolilla, joten se katoaa.',
  check: (s) => {
    const v = vRight(s)
    return (
      first(
        wrongNumber(s.right, v, v * 0.02, {
          at: 'right',
          unit: '10⁵ m/s',
          empty: 'Laske ensin sähkökenttä E = U/d. Ratkaise sitten v.',
          far: `Sähkökenttä on ${fi(strength(s) / 1000)} kV/m. Jaa se kentällä ${fi(s.B, 2)} T.`,
          usual: [
            [v / 1000, 'Muunna millimetrit metreiksi.', v / 30000],
            [(strength(s) * s.B) / 1e5, 'Jaa magneettikentällä, älä kerro.', v * 0.003],
            [v * 10, 'Tarkista kymmenpotenssi.', v / 5],
            [v / 10, 'Tarkista kymmenpotenssi.', v / 500],
          ],
        }),
        !s.ok && { ok: false, say: 'Laskit oikein. Säädä nopeus ja aja koe protonilla.' },
        !s.guess && { ok: false, at: 'guess', say: 'Ennusta: kumpi voima riippuu nopeudesta?' },
        !s.fast && { ok: false, say: 'Kasvata nopeutta selvästi ja aja koe protonilla.' },
        wrongChoice(s.heavy, 'same', { at: 'heavy', empty: 'Katso kaavaa v = E/B. Onko siinä varausta tai massaa?', wrong: { slow: 'Molemmat voimat kaksinkertaistuvat, kun varaus kaksinkertaistuu. Onko niiden summa vielä nolla?', fast: 'Molemmat voimat kaksinkertaistuvat, kun varaus kaksinkertaistuu. Onko niiden summa vielä nolla?' } }),
        !s.both && { ok: false, say: `Vaihda alfahiukkanen ja säädä nopeudeksi ${fi(v, 1)} · 10⁵ m/s.` },
      ) ?? { ok: true, say: `Läpi pääsee vain nopeus ${fi(v, 1)} · 10⁵ m/s. Nopeampi hiukkanen kaartuu ylös, koska magneettinen voima kasvaa.${s.guess === 'up' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, right: fi(vRight(s), 2), ok: true, guess: s.guess || 'up', fast: true, heavy: 'same', both: true, kind: 'a', v: Math.round(vRight(s) * 10) / 10 }),
  vary: (n) => [{ V: 360, d: 6, B: 0.15 }, { V: 500, d: 10, B: 0.2 }, { V: 420, d: 7, B: 0.24 }][(n - 1) % 3],
  after: (s) =>
    `$$E=\\frac Ud=\\frac{${tex(s.V)}\\ \\mathrm V}{${tex(s.d / 1000, 4)}\\ \\mathrm m}=${tex(strength(s) / 1000)}\\ \\mathrm{\\frac{kV}{m}}$$\n\n$$QE=QvB\\quad\\Rightarrow\\quad v=\\frac EB=${tex(vRight(s), 1)}\\cdot10^5\\ \\mathrm{\\frac ms}$$\n\n- Nopeampi hiukkanen: $QvB$ on suurempi kuin $QE$. Se kaartuu ylös.\n- Hitaampi hiukkanen: $QE$ voittaa. Se kaartuu alas.\n- Varaus ja massa eivät vaikuta läpäisevään nopeuteen.\n\nNäin saadaan suihku, jossa kaikilla hiukkasilla on sama nopeus.`,
  limits: { V: [300, 600], d: [5, 12], B: [0.1, 0.3], v: [1, 8] },
})

// ------------------------------------------------------------------ 5 · weighing an ion
type Mass = { a: number; b: number; el: string; v: number; B: number; guess: string; ran: boolean; d: string; m: string }
const dOf = (A: number, s: Pick<Mass, 'v' | 'B'>) => 2 * radius(A * U, s.v * 1e5, E, s.B) * 100
const ELEMENTS: { [k: string]: string } = { Cl: 'kloorin', K: 'kaliumin', Mg: 'magnesiumin' }
function MassScene({ s, set }: SceneProps<Mass>) {
  const run = useRun({ end: 1, rate: 0.4, onEnd: () => set({ ran: true }) })
  const [d1, d2] = [dOf(s.a, s), dOf(s.b, s)]
  const from = Math.floor(d1) - 2
  return (
    <>
      <SpectroView list={[{ d: d1, name: 'a' }, { d: d2, name: 'b' }]} s={run.t} label={`Kaksi ionia lentää puoliympyrän ja osuu levyyn. ${s.ran ? 'Jäljet ovat levyllä.' : ''}`} />
      <RunBar run={{ ...run, rate: run.rate / 0.4, setRate: (r) => run.setRate(r * 0.4) }} digits={1} scale={(turnTime(s.a * U, E, s.B) / 2) * 1e6} unit="µs" speak="mikrosekuntia" step={0.02} disabled={!s.guess} />
      <PlateView from={from} to={from + 7} hits={s.ran || run.t >= 1 ? [d1, d2] : []} label={`Suurennettu levy ja mitta-asteikko välillä ${from}–${from + 7} senttimetriä.${s.ran ? ` Jäljet ovat kohdissa ${fi(d1, 1)} ja ${fi(d2, 1)}.` : ''}`} />
      <Fixed items={[`nopeus ${fi(s.v, 1)} · 10⁵ m/s`, `B = ${fi(s.B, 2)} T`, 'varaus +e = 1,60 · 10⁻¹⁹ C', '1 u = 1,66 · 10⁻²⁷ kg']} />
    </>
  )
}
const mass = step<Mass>({
  text: '[[massaspektrometri|Massaspektrometri]] punnitsee ioneja. Nopeusvalitsimen jälkeen kaikilla ioneilla on sama nopeus ja varaus. Ne lentävät puoliympyrän ja osuvat levyyn. Näytteessä on kahta erimassaista ionia.',
  start: { a: 35, b: 37, el: 'Cl', v: 1.5, B: 0.3, guess: '', ran: false, d: '', m: '' },
  tasks: [
    {
      text: 'Ennusta: kumpi ioni osuu levyyn kauempana?',
      key: 'guess',
      options: [
        ['heavy', 'raskaampi'],
        ['light', 'kevyempi'],
        ['same', 'Ne osuvat samaan kohtaan.'],
      ],
      lock: (s) => s.ran,
    },
    { text: 'Aja koe loppuun.', done: (s) => s.ran },
    { text: 'Lue suurennetulta levyltä kauempana olevan jäljen paikka.', key: 'd', unit: 'cm' },
    { text: 'Laske tämän ionin massa atomimassayksikköinä.', key: 'm', unit: 'u' },
  ],
  Scene: MassScene,
  hint: 'Jäljen paikka on ympyrän halkaisija. Säde on puolet siitä. Massa: m = QBr/v. Jaa lopuksi luvulla 1,66 · 10⁻²⁷ kg.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.ran) return { ok: false, say: 'Aja koe loppuun. Jäljet näkyvät sitten levyllä.' }
    const d = dOf(s.b, s)
    const mine = num(s.d, 'cm')
    const m = Number.isFinite(mine) && near(mine, d, 0.16) ? massOf(mine / 100, s.v * 1e5, s.B) / U : s.b
    return (
      first(
        wrongNumber(s.d, d, 0.16, { at: 'd', unit: 'cm', empty: 'Lue asteikolta oikeanpuoleinen jälki. Yksi väli on 0,2 cm.', far: 'Yksi numeroväli on 1 cm ja yksi pieni väli 0,2 cm. Lue oikeanpuoleinen jälki.', usual: [[dOf(s.a, s), 'Tämä on lähempänä oleva jälki. Kysytään kauempana olevaa.', 0.2]] }),
        wrongNumber(s.m, m, 0.45, {
          at: 'm',
          unit: 'u',
          empty: 'Laske säde metreinä ja sitten m = QBr/v.',
          far: `Säde on ${fi(d / 200, 3)} m. Laske 1,60 · 10⁻¹⁹ · ${fi(s.B, 2)} · r : (${fi(s.v, 1)} · 10⁵) ja muunna yksikköön u.`,
          usual: [[2 * m, 'Käytit halkaisijaa. Kaavassa on säde.', 1], [m / 2, 'Jaoit kahdella liian monta kertaa.', 0.5]],
        }),
      ) ?? { ok: true, say: `Massa on noin ${fi(s.b)} u. Se on ${ELEMENTS[s.el] ?? 'saman alkuaineen'} ioni. Raskaampi ioni kulkee isomman ympyrän.${s.guess === 'heavy' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'heavy', ran: true, d: fi(dOf(s.b, s), 1), m: fi(massOf(Number(dOf(s.b, s).toFixed(1)) / 100, s.v * 1e5, s.B) / U, 1) }),
  vary: (n) => [{ a: 39, b: 41, el: 'K', v: 1.2, B: 0.25 }, { a: 24, b: 26, el: 'Mg', v: 2, B: 0.28 }, { a: 35, b: 37, el: 'Cl', v: 1.4, B: 0.25 }][(n - 1) % 3],
  after: (s) =>
    `$$r=\\frac{mv}{QB}\\quad\\Rightarrow\\quad m=\\frac{QBr}{v}$$\n\n$$m=\\frac{1{,}60\\cdot10^{-19}\\cdot${tex(s.B, 2)}\\cdot${tex(dOf(s.b, s) / 200, 3)}}{${tex(s.v, 1)}\\cdot10^5}\\ \\mathrm{kg}\\approx${tex(s.b)}\\ \\mathrm u$$\n\nToinen jälki on kohdassa ${fi(dOf(s.a, s), 1)} cm: sen massa on noin ${fi(s.a)} u. Ionit ovat saman alkuaineen **isotooppeja**. Niillä on yhtä monta protonia mutta eri määrä neutroneja.\n\nMassaspektrometrillä etsitään esimerkiksi dopingaineita ja myrkkyjä.`,
  limits: { a: [20, 45], b: [20, 45], v: [1, 3], B: [0.2, 0.4] },
})

// ------------------------------------------------------------------ 6 · an accelerator
type Cyclo = { kV: number; goal: number; B: number; guess: string; n: string; ran: boolean; time: string; v: string }
const crossings = (s: Pick<Cyclo, 'kV' | 'goal'>) => Math.round((s.goal * 1000) / s.kV)
const endV = (s: Pick<Cyclo, 'goal'>) => speedFor(s.goal * 1e6, MP) / 1e7
function CycloScene({ s, set, solved }: SceneProps<Cyclo>) {
  const n = crossings(s)
  const known = solved || near(num(s.n, 'kertaa'), n, 0.4)
  const run = useRun({ end: n, rate: n / 12, onEnd: () => set({ ran: true }) })
  const k = run.t
  const done = k === 0 ? 0 : Math.min(n, Math.floor(k) + 1)
  const c = cyclotron(done, s.kV * 1000, s.B)
  const half = (turnTime(MP, E, s.B) / 2) * 1e9
  return (
    <>
      <CycloView k={k} V={s.kV * 1000} B={s.B} R={cyclotron(n, s.kV * 1000, s.B).r * 1.03} label={`Hiukkaskiihdytin ylhäältä. Protoni on ylittänyt raon ${done} kertaa. Radan säde on ${fi(c.r * 100, 1)} senttimetriä.`} />
      <RunBar run={{ ...run, rate: (run.rate * 12) / n, setRate: (r) => run.setRate((r * n) / 12) }} scale={half / 1000} digits={2} unit="µs" speak="mikrosekuntia" step={0.5} disabled={!known || !s.guess} />
      <Readings
        items={[
          { label: 'Ylityksiä', value: String(done) },
          { label: 'Energia', value: known ? `${fi(c.eV / 1e6, 2)} MeV` : '?' },
          { label: 'Radan säde', value: `${fi(c.r * 100, 1)} cm`, tone: 'v' },
          { label: 'Viimeinen puolikierros', value: done ? `${fi(half, 1)} ns` : '–' },
        ]}
      />
      <Fixed items={[`raon jännite ${fi(s.kV)} kV`, `tavoite ${fi(s.goal, 1)} MeV`, `B = ${fi(s.B, 1)} T`, 'protonin massa 1,67 · 10⁻²⁷ kg']} />
    </>
  )
}
const cyclo = step<Cyclo>({
  text: 'Tässä [[hiukkaskiihdytin|hiukkaskiihdyttimessä]] on kaksi puolikasta ja niiden välissä kapea rako. Raossa on jännite: se kiihdyttää protonia jokaisella ylityksellä. Magneettikenttä kääntää protonin takaisin rakoon. Jännitteen suunta vaihtuu aina sopivasti.',
  start: { kV: 50, goal: 2, B: 1, guess: '', n: '', ran: false, time: '', v: '' },
  tasks: [
    {
      text: 'Mikä antaa protonille energiaa?',
      key: 'guess',
      options: [
        ['E', 'raon sähkökenttä'],
        ['B', 'magneettikenttä'],
        ['both', 'molemmat'],
      ],
      lock: (s) => s.ran,
    },
    { text: 'Montako kertaa protonin pitää ylittää rako, jotta se saa tavoitteen energian?', key: 'n', unit: 'kertaa' },
    { text: 'Aja koe loppuun. Seuraa puolikierroksen aikaa.', done: (s) => s.ran },
    {
      text: 'Miten puolikierroksen aika muuttuu, kun protoni saa lisää nopeutta?',
      key: 'time',
      options: [
        ['short', 'Se lyhenee.'],
        ['same', 'Se pysyy samana.'],
        ['long', 'Se pitenee.'],
      ],
    },
    { text: 'Laske protonin nopeus lopussa. Kirjoita vain luku ennen kymmenpotenssia $10^7$.', key: 'v', unit: '· 10⁷ m/s' },
  ],
  Scene: CycloScene,
  hint: 'Yksi ylitys antaa energian QU. Esimerkiksi jännite 50 kV antaa protonille 50 keV. 1 MeV = 1000 keV. Nopeus: E = ½mv², ja 1 MeV = 1,60 · 10⁻¹³ J.',
  check: (s) => {
    const n = crossings(s)
    const v = endV(s)
    return (
      first(
        wrongChoice(s.guess, 'E', { at: 'guess', empty: 'Kumpi voima voi tehdä työtä?', wrong: { B: 'Magneettinen voima on kohtisuorassa nopeutta vastaan. Voiko se tehdä työtä?', both: 'Magneettinen voima on kohtisuorassa nopeutta vastaan. Voiko se tehdä työtä?' } }),
        wrongNumber(s.n, n, 0.4, {
          at: 'n',
          unit: 'kertaa',
          empty: 'Paljonko energiaa yksi ylitys antaa elektronivoltteina?',
          far: `Yksi ylitys antaa ${fi(s.kV)} keV. Tavoite on ${fi(s.goal * 1000)} keV.`,
          usual: [[n / 1000, '1 MeV on 1000 keV.', n / 5000], [2 * n, 'Rako ylitetään kaksi kertaa kierroksella, mutta kysytään ylityksiä. Yksi ylitys antaa QU.', 1], [n / 2, 'Tämä on kierrosten määrä. Kysytään ylityksiä.', 0.6]],
        }),
        !s.ran && { ok: false, say: 'Laskit oikein. Aja nyt koe loppuun.' },
        wrongChoice(s.time, 'same', { at: 'time', empty: 'Vertaa lukemaa Viimeinen puolikierros alussa ja lopussa.', wrong: { short: 'Protoni on nopeampi, mutta matka on myös pitempi. Mitä lukema näyttää?', long: 'Matka on pitempi, mutta protoni on myös nopeampi. Mitä lukema näyttää?' } }),
        wrongNumber(s.v, v, v * 0.02, {
          at: 'v',
          unit: '10⁷ m/s',
          empty: 'Muunna energia jouleiksi ja ratkaise v kaavasta E = ½mv².',
          far: `Energia on ${fi(s.goal * 1.6, 2)} · 10⁻¹³ J. Laske v = √(2E/m).`,
          usual: [
            [v / Math.SQRT2, 'Unohdit luvun 2: v² = 2E/m.', v * 0.02],
            [v * 10, 'Tarkista kymmenpotenssi.', v / 5],
            [v / 10, 'Tarkista kymmenpotenssi.', v / 500],
          ],
        }),
      ) ?? { ok: true, say: `Protoni ylittää raon ${fi(n)} kertaa. Lopussa nopeus on ${fi(v, 2)} · 10⁷ m/s. Puolikierros kestää aina yhtä kauan.` }
    )
  },
  solve: (s) => ({ ...s, guess: 'E', n: fi(crossings(s)), ran: true, time: 'same', v: fi(endV(s), 2) }),
  vary: (n) => [{ kV: 40, goal: 1.2 }, { kV: 80, goal: 2.4 }, { kV: 60, goal: 1.8 }][(n - 1) % 3],
  after: (s) =>
    `$$n=\\frac{E}{QU}=\\frac{${tex(s.goal * 1000)}\\ \\mathrm{keV}}{${tex(s.kV)}\\ \\mathrm{keV}}=${tex(crossings(s))}$$\n\n$$v=\\sqrt{\\frac{2E}{m}}=\\sqrt{\\frac{2\\cdot${tex(s.goal * 1.6, 2)}\\cdot10^{-13}}{1{,}67\\cdot10^{-27}}}\\ \\mathrm{\\frac ms}\\approx${tex(endV(s), 2)}\\cdot10^7\\ \\mathrm{\\frac ms}$$\n\nKierrosaika on $T=\\frac{2\\pi r}{v}=\\frac{2\\pi m}{QB}$. Nopeus ei ole kaavassa. Siksi jännitteen suuntaa voi vaihtaa aina samassa tahdissa.\n\n**Sähkökenttä kiihdyttää, magneettikenttä kääntää.** Sairaaloissa tällaisilla laitteilla tehdään lääkeaineita kuvauksia varten. Suurimmissa kiihdyttimissä nopeus on lähes valon nopeus, ja niissä tahtia ja kenttää pitää muuttaa.`,
  limits: { kV: [20, 100], goal: [0.5, 3], B: [0.8, 1.5] },
})

// ------------------------------------------------------------------ everything free
type Free = { a: number; q: string; B: number; turn: number }
function FreeScene({ s, set }: SceneProps<Free>) {
  const run = useRun({ end: 1, at: 1, rate: 0.12 })
  const q = s.q === 'e' ? -1 : 1
  return (
    <>
      <ScrewView a={s.a} q={q} k={1 / s.B} s={run.t} turn={s.turn} label={`Hiukkasen rata avaruudessa. Nopeuden ja kentän välinen kulma on ${fi(s.a)} astetta. Rata on ${s.a === 0 ? 'suora' : s.a === 90 ? 'ympyrä' : 'kierukka'}.`} />
      <RunBar run={{ ...run, rate: run.rate / 0.12, setRate: (r) => run.setRate(r * 0.12) }} digits={0} scale={100} unit="%" speak="prosenttia" step={0.02} />
      <div className="sim-row spread">
        <Toggle
          label="Varaus"
          value={s.q}
          options={[
            ['p', 'positiivinen'],
            ['e', 'negatiivinen'],
          ]}
          onPick={(v) => set({ q: v })}
        />
      </div>
      <div className="sim-sliders">
        <Slider label="Nopeuden ja kentän välinen kulma" sym="α" unit="°" value={s.a} min={0} max={90} step={5} {...moves(set, 'a')} />
        <Slider label="Kentän voimakkuus" sym="B" value={s.B} min={0.7} max={2.5} step={0.1} digits={1} {...moves(set, 'B')} />
        <Slider label="Käännä kuvaa" unit="°" value={s.turn} min={-80} max={80} step={5} {...moves(set, 'turn')} />
      </div>
    </>
  )
}

export default {
  terms: TERMS['fy7-hiukkanen'],
  steps: { suunta: hand, rata: round, sahko: side, valitsin: sel, massa: mass, kiihdytin: cyclo },
  free: {
    text: 'Auringosta tulee varattuja hiukkasia Maan kenttään. Ne kiertävät kenttäviivaa kuin ruuvi. Muuta kulmaa ja käännä kuvaa. Milloin rata on ympyrä? Milloin se on suora?',
    start: { a: 65, q: 'e', B: 1.2, turn: 25 },
    Scene: FreeScene,
  },
  remember: [
    '$F=QvB\\sin\\alpha$. Voima on kohtisuorassa nopeutta ja kenttää vastaan.',
    'Oikea käsi: peukalo $v$, etusormi $B$, keskisormi $F$. Elektronille voima on vastakkainen.',
    '$r=\\frac{mv}{QB}$: rata on ympyrä.',
    'Magneettikenttä ei muuta vauhtia. Sähkökenttä voi muuttaa.',
    'Nopeusvalitsin: $v=\\frac EB$.',
    'Kiihdytin: sähkökenttä kiihdyttää, magneettikenttä kääntää.',
  ],
  limits: 'Hiukkasten välisiä voimia ja painovoimaa ei oteta mukaan. Kentät ovat tasaisia ja loppuvat jyrkästi. Vaiheessa 1 kaikki radat on piirretty yhtä suuriksi: oikeasti elektronin ympyrä olisi melkein 2000 kertaa pienempi kuin protonin. Hyvin suurilla nopeuksilla kaavat muuttuvat.',
} satisfies Lesson
