import { useMemo } from 'react'
import { about, fi, num, tex } from '../../format'
import { meeting, opening, placeFor, round, together, tone, tubeAt, tubeLoud, ways } from '../../physics/interfere'
import { bump } from '../../physics/wave'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, moves, Readings, RunBar, Slider } from '../../player/Controls'
import { useRun } from '../../player/useRun'
import { FieldView, Loudness, MeetView, Speakers, StringView, TubeView } from '../../scenes/interfere'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

const SOUND = 340

// ------------------------------------------------------------------ 1 · two pulses in one place
type Meet = { A: number; B0: number; B: number; ran: boolean; flat: boolean; guess: string; sum: string }
const [HALF, APART, PACE, WIDTH] = [4, 2.4, 2, 0.5]
function MeetScene({ s, set, solved }: SceneProps<Meet>) {
  const end = (2 * APART) / PACE
  const known = solved || (!!s.guess && about(num(s.sum, 'cm'), s.A + s.B0, 0.04))
  const run = useRun({ end, rate: 0.5, onEnd: () => set({ ran: true, flat: s.flat || Math.abs(s.A + s.B) < 0.06 }) })
  const [a, b] = [-APART + PACE * run.t, APART - PACE * run.t]
  const go = (B: number, live?: boolean) => {
    run.seek(0)
    set({ B }, live)
  }
  return (
    <>
      <MeetView
        half={HALF}
        most={4.2}
        y={(x) => meeting(s.A, s.B, APART, PACE, WIDTH, x, run.t)}
        parts={Math.abs(a - b) < 2.4 ? [(x) => s.A * bump(x - a, WIDTH), (x) => s.B * bump(x - b, WIDTH)] : undefined}
        moving={[
          { x: a, A: s.A, way: 1, name: 'A' },
          { x: b, A: s.B, way: -1, name: 'B' },
        ]}
        label={`Kaksi pulssia kulkee köydessä toisiaan kohti. Pulssin A korkeus on ${fi(s.A, 1)} cm ja pulssin B ${fi(s.B, 1)} cm.`}
      />
      <RunBar run={{ ...run, rate: run.rate / 0.5, setRate: (r) => run.setRate(r * 0.5) }} digits={2} step={0.02} disabled={!known} />
      <Slider label="Pulssin B korkeus" unit="cm" value={s.B} min={-3.5} max={3.5} step={0.1} digits={1} disabled={!known || solved} onLive={(B) => go(B, true)} onDone={(B) => go(B)} />
      <Fixed items={[`pulssi A: ${fi(s.A, 1)} cm`, `pulssi B alussa: ${fi(s.B0, 1)} cm`]} />
    </>
  )
}
const meet = step<Meet>({
  text: 'Kaksi pulssia kulkee samassa köydessä toisiaan kohti. Kun ne ovat samassa paikassa, niiden poikkeamat lasketaan yhteen. Tämä on [[interferenssi]].',
  start: { A: 2.4, B0: -1.5, B: -1.5, ran: false, flat: false, guess: '', sum: '' },
  tasks: [
    {
      text: 'Ennusta: mitä pulsseille tapahtuu kohtaamisen jälkeen?',
      key: 'guess',
      options: [
        ['bounce', 'Ne kimpoavat takaisin.'],
        ['gone', 'Ne katoavat.'],
        ['through', 'Ne jatkavat matkaa samanlaisina.'],
      ],
      lock: (s) => s.ran,
    },
    { text: 'Laske köyden poikkeama, kun pulssien huiput ovat samassa kohdassa.', key: 'sum', unit: 'cm' },
    { text: 'Aja koe loppuun.', done: (s) => s.ran },
    { text: 'Säädä pulssi B niin, että köysi on kohtaamisen hetkellä aivan suora. Aja koe.', done: (s) => s.flat },
  ],
  Scene: MeetScene,
  hint: 'Laske poikkeamat yhteen etumerkkien kanssa. Köysi on suora, kun summa on nolla.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    const sum = s.A + s.B0
    return (
      first(
        wrongNumber(s.sum, sum, 0.06, {
          at: 'sum',
          unit: 'cm',
          empty: 'Laske pulssien korkeudet yhteen.',
          far: `Pulssi A nostaa köyttä ${fi(s.A, 1)} cm. Pulssi B vie sitä alaspäin. Mikä on summa?`,
          usual: [
            [s.A - s.B0, 'Pulssi B on alaspäin. Mikä sen etumerkki on?', 0.08],
            [-sum, 'Kumpi pulssi on suurempi, ylöspäin vai alaspäin?', 0.08],
          ],
        }),
        !s.ran && { ok: false, say: 'Laskit oikein. Aja koe loppuun ja katso, mitä kohtaamisen jälkeen tapahtuu.' },
        !s.flat && { ok: false, say: 'Muuta pulssin B korkeutta. Milloin summa on nolla?' },
      ) ?? { ok: true, say: `Summa on ${fi(sum, 1)} cm. Kohtaamisen jälkeen pulssit jatkavat, kuin mitään ei olisi tapahtunut.${s.guess === 'through' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'through', sum: fi(s.A + s.B0, 1), ran: true, B: -s.A, flat: true }),
  vary: (n) => [{ A: 3, B0: -1.8, B: -1.8 }, { A: 1.6, B0: -0.9, B: -0.9 }, { A: 2.8, B0: -2.1, B: -2.1 }][(n - 1) % 3],
  after: (s) =>
    `$$y=y_A+y_B=${tex(s.A, 1)}\\ \\mathrm{cm}+(${tex(s.B0, 1)}\\ \\mathrm{cm})=${tex(s.A + s.B0, 1)}\\ \\mathrm{cm}$$\n\n- **Vahvistava** interferenssi: huippu osuu huippuun. Aallot ovat samassa [[vaihe|vaiheessa]].\n- **Heikentävä** interferenssi: huippu osuu pohjaan. Aallot ovat vastakkaisessa vaiheessa.\n\nVastamelukuuloke toimii näin. Se mittaa melun ja tekee äänen, joka on vastakkaisessa vaiheessa.`,
  limits: { A: [1, 3.5], B0: [-3.5, -0.5], B: [-3.5, 3.5] },
})

// ------------------------------------------------------------------ 2 · the difference of two ways
type Ears = { d: number; far: number; f: number; x: number; quiet: number; loud: number; guess: string; lam: string; half: string }
const waveOf = (s: Pick<Ears, 'f'>) => SOUND / s.f
const [WIDE, UP, TALL] = [5.2, 0.6, 4]
function EarsScene({ s, set, solved }: SceneProps<Ears>) {
  const lambda = waveOf(s)
  const waves = useMemo(
    () =>
      round(
        [
          { x: -s.d / 2, y: 0, a: 0.75 },
          { x: s.d / 2, y: 0, a: 0.75 },
        ],
        lambda,
        156,
        120,
        -WIDE / 2,
        -UP,
        WIDE,
        TALL,
      ),
    [s.d, lambda],
  )
  const run = useRun({ end: 0.06, rate: 0.0022 })
  const [a, b] = ways(s.d, s.far, s.x)
  const ds = Math.abs(a - b)
  const loud = together(ds, lambda)
  const free = !!s.guess && !solved
  const at = (x: number, live?: boolean) => {
    const [p, q] = ways(s.d, s.far, x)
    const u = Math.abs(p - q)
    const l = together(u, lambda)
    set({ x, ...(!live && l < 0.12 && u < 0.7 * lambda ? { quiet: u } : {}), ...(!live && l > 0.93 && u > 0.8 * lambda ? { loud: u } : {}) }, live)
  }
  return (
    <>
      <FieldView waves={waves} phase={s.f * run.t} paint="sound" height={(w) => Math.min(430, (w * TALL) / WIDE)} label={`Kaksi kaiutinta ylhäältä. Kuuntelija on ${fi(a, 2)} metrin päässä vasemmasta ja ${fi(b, 2)} metrin päässä oikeasta kaiuttimesta.`}>
        {Speakers({ d: s.d, far: s.far, x: s.x, wide: WIDE, up: UP, tall: TALL })}
      </FieldView>
      <RunBar run={{ ...run, rate: run.rate / 0.0022, setRate: (r) => run.setRate(r * 0.0022) }} scale={1000} unit="ms" speak="millisekuntia" digits={1} step={0.0005} />
      <Loudness value={s.guess || solved ? loud : undefined} />
      <Slider label="Kuuntelijan paikka keskeltä" sym="x" unit="m" value={s.x} min={-2.2} max={2.2} step={0.02} digits={2} disabled={!free} onLive={(x) => at(x, true)} onDone={(x) => at(x)} />
      <Readings
        items={[
          { label: 'Matkaero Δs täällä', value: `${fi(ds, 2)} m` },
          { label: 'Ensimmäinen heikko paikka', value: s.quiet ? `Δs = ${fi(s.quiet, 2)} m` : '?' },
          { label: 'Seuraava vahva paikka', value: s.loud ? `Δs = ${fi(s.loud, 2)} m` : '?' },
        ]}
      />
      <Fixed items={[`taajuus ${fi(s.f)} Hz`, `äänen nopeus ${fi(SOUND)} m/s`, 'kaiuttimet ovat samassa vaiheessa']} />
    </>
  )
}
const ears = step<Ears>({
  text: 'Kaksi kaiutinta soittaa samaa ääntä. Kuva on ylhäältä. Ääni kulkee kuuntelijan luo kahta reittiä. Reittien pituuksien ero on [[matkaero]] $\\Delta s$.',
  start: { d: 2, far: 3, f: 425, x: 0, quiet: 0, loud: 0, guess: '', lam: '', half: '' },
  tasks: [
    {
      text: 'Ennusta: seisot tasan keskellä. Millainen ääni on?',
      key: 'guess',
      options: [
        ['strong', 'vahva'],
        ['weak', 'heikko'],
      ],
      lock: (s) => s.quiet > 0,
    },
    { text: 'Kävele sivulle. Etsi ensin paikka, jossa ääni on heikko. Jatka ja etsi seuraava vahva paikka.', done: (s) => s.quiet > 0 && s.loud > 0 },
    { text: 'Laske äänen aallonpituus.', key: 'lam', unit: 'm' },
    {
      text: 'Vertaa matkaeroa ja aallonpituutta. Kuinka suuri matkaero on ensimmäisessä heikossa paikassa?',
      key: 'half',
      options: [
        ['half', 'puoli aallonpituutta'],
        ['one', 'yksi aallonpituus'],
        ['two', 'kaksi aallonpituutta'],
      ],
    },
  ],
  Scene: EarsScene,
  hint: 'Aallonpituus on nopeus jaettuna taajuudella. Jaa matkaero aallonpituudella.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.quiet) return { ok: false, say: 'Kävele hitaasti keskeltä sivulle. Pysähdy, kun ääni on heikko.' }
    if (!s.loud) return { ok: false, say: 'Jatka samaan suuntaan heikon paikan ohi. Pysähdy, kun ääni on taas vahva.' }
    const lambda = waveOf(s)
    return (
      first(
        wrongNumber(s.lam, lambda, lambda * 0.02, {
          at: 'lam',
          unit: 'm',
          empty: 'Laske λ = v/f.',
          far: `Laske ${fi(SOUND)} m/s : ${fi(s.f)} Hz.`,
          usual: [
            [s.f / SOUND, 'Jaoit väärin päin. Jaa nopeus taajuudella.', 0.03],
            [lambda / 2, 'Tämä on matkaero heikossa paikassa. Laske aallonpituus taajuuden avulla.', 0.02],
          ],
        }),
        wrongChoice(s.half, 'half', { at: 'half', empty: `Heikossa paikassa Δs ≈ ${fi(s.quiet, 2)} m. Vertaa sitä aallonpituuteen.`, wrong: { one: 'Kun matkaero on yksi aallonpituus, huippu osuu huippuun. Onko ääni silloin heikko?', two: 'Jaa matkaero aallonpituudella.' } }),
      ) ?? { ok: true, say: `Aallonpituus on ${fi(lambda, 2)} m. Kun matkaero on puoli aallonpituutta, huippu osuu pohjaan ja ääni on heikko.${s.guess === 'strong' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => {
    const lambda = waveOf(s)
    return { ...s, guess: s.guess || 'strong', quiet: lambda / 2, loud: lambda, x: Math.round(placeFor(s.d, s.far, lambda / 2) * 50) / 50, lam: fi(lambda, 3), half: 'half' }
  },
  vary: (n) => [{ d: 2.2, far: 3, f: 500 }, { d: 1.8, far: 2.8, f: 400 }, { d: 2.4, far: 3, f: 450 }][(n - 1) % 3],
  after: (s) =>
    `$$\\lambda=\\frac vf=\\frac{${SOUND}\\ \\mathrm{m/s}}{${tex(s.f)}\\ \\mathrm{Hz}}\\approx${tex(waveOf(s), 2)}\\ \\mathrm m$$\n\n**Vahva** ääni, kun matkaero on kokonainen määrä aallonpituuksia:\n\n$$\\Delta s=n\\lambda$$\n\n**Heikko** ääni, kun jää puolikas yli:\n\n$$\\Delta s=(n+\\tfrac12)\\lambda$$\n\nTässä $n=0,1,2,\\dots$ Energia ei katoa. Sitä on vähemmän heikoissa paikoissa ja enemmän vahvoissa.`,
  limits: { d: [1, 3], far: [2, 3.2], f: [300, 700], x: [-2.2, 2.2], quiet: [0, 3], loud: [0, 3] },
})

// ------------------------------------------------------------------ 3 · round the corner
type Gap = { a: number; lam: number; f: number; wide: boolean; slim: boolean; guess: string; l: string; door: string }
const [POOL, BEFORE, BEHIND] = [24, 4.5, 12]
function GapScene({ s, set, solved }: SceneProps<Gap>) {
  const waves = useMemo(() => opening(s.a, s.lam, 132, 91, POOL, BEFORE, BEHIND), [s.a, s.lam])
  const run = useRun({ end: 30, rate: 1 })
  const free = !!s.guess && !solved
  return (
    <>
      <FieldView waves={waves} phase={run.t * 0.9} height={(w) => Math.min(400, (w * (BEFORE + BEHIND)) / POOL)} label={`Vesiaalto ylhäältä. Seinässä on aukko, jonka leveys on ${fi(s.a, 1)} senttimetriä. Aallonpituus on ${fi(s.lam, 1)} senttimetriä.`}>
        {(w, h) => {
          const y = (BEFORE / (BEFORE + BEHIND)) * h
          const half = ((s.a / POOL) * w) / 2
          return (
            <>
              <path className="barrier" d={`M0 ${y - 5}H${w / 2 - half}v10H0zM${w} ${y - 5}H${w / 2 + half}v10H${w}z`} />
              <text className="tag" x={10} y={y - 12}>
                aukko {fi(s.a, 1)} cm
              </text>
            </>
          )
        }}
      </FieldView>
      <RunBar run={run} digits={1} />
      <Slider label="Aukon leveys" sym="a" unit="cm" value={s.a} min={1} max={14} step={0.5} digits={1} disabled={!free} onLive={(a) => set({ a }, true)} onDone={(a) => set({ a, wide: s.wide || a >= 5 * s.lam, slim: s.slim || a <= 1.05 * s.lam })} />
      <Fixed items={[`aallonpituus vedessä ${fi(s.lam, 1)} cm`, `ääni: ${fi(s.f)} Hz, nopeus ${fi(SOUND)} m/s`]} />
    </>
  )
}
const gap = step<Gap>({
  text: 'Vesiaalto tulee seinän luo. Seinässä on aukko. Aukon jälkeen aalto voi levitä myös sivuille. Tämä on [[diffraktio]].',
  start: { a: 7, lam: 2, f: 380, wide: false, slim: false, guess: '', l: '', door: '' },
  tasks: [
    {
      text: 'Ennusta: milloin aalto leviää eniten sivuille?',
      key: 'guess',
      options: [
        ['wide', 'kun aukko on leveä'],
        ['slim', 'kun aukko on kapea'],
        ['same', 'Aukon leveys ei vaikuta.'],
      ],
      lock: (s) => s.slim && s.wide,
    },
    { text: 'Kokeile leveää aukkoa, ainakin 5 aallonpituutta. Kokeile sitten kapeaa aukkoa, enintään 1 aallonpituus.', done: (s) => s.wide && s.slim },
    { text: 'Sitten ääni: laske sen aallonpituus kuvan alla olevista arvoista.', key: 'l', unit: 'm' },
    {
      text: 'Tämä ääni tulee oviaukosta, jonka leveys on 0,9 m. Kuuluuko se kulman taakse?',
      key: 'door',
      options: [
        ['yes', 'Kyllä: aallonpituus on suunnilleen aukon levyinen.'],
        ['no', 'Ei: ääni kulkee aukosta vain suoraan.'],
      ],
    },
  ],
  Scene: GapScene,
  hint: 'Vertaa aina aukon leveyttä ja aallonpituutta. Äänelle λ = v/f.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.wide || !s.slim) return { ok: false, say: s.wide ? `Kokeile vielä kapeaa aukkoa: enintään ${fi(s.lam, 1)} cm.` : `Kokeile vielä leveää aukkoa: ainakin ${fi(5 * s.lam)} cm.` }
    const l = SOUND / s.f
    return (
      first(
        wrongNumber(s.l, l, l * 0.02, {
          at: 'l',
          unit: 'm',
          empty: 'Laske λ = v/f.',
          far: `Laske ${fi(SOUND)} m/s : ${fi(s.f)} Hz.`,
          usual: [[s.f / SOUND, 'Jaoit väärin päin. Jaa nopeus taajuudella.', 0.03]],
        }),
        wrongChoice(s.door, 'yes', { at: 'door', empty: 'Vertaa oven leveyttä ja äänen aallonpituutta.', wrong: { no: `Aallonpituus on ${fi(l, 2)} m ja aukko 0,9 m. Miten vesiaalto käyttäytyi, kun aukko oli aallonpituuden levyinen?` } }),
      ) ?? { ok: true, say: `Äänen aallonpituus on ${fi(l, 2)} m, melkein sama kuin oven leveys. Siksi ääni leviää kulman taakse.${s.guess === 'slim' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'slim', wide: true, slim: true, a: s.lam, l: fi(SOUND / s.f, 3), door: 'yes' }),
  vary: (n) => [{ lam: 2.5, f: 360, a: 7 }, { lam: 1.5, f: 420, a: 5 }, { lam: 2, f: 400, a: 6 }][(n - 1) % 3],
  after: (s) =>
    `$$\\lambda=\\frac vf=\\frac{${SOUND}\\ \\mathrm{m/s}}{${tex(s.f)}\\ \\mathrm{Hz}}\\approx${tex(SOUND / s.f, 2)}\\ \\mathrm m$$\n\nDiffraktio on voimakas, kun aukko on suunnilleen aallonpituuden kokoinen tai pienempi.\n\nValon aallonpituus on noin 0,0005 mm. Ovi on siihen verrattuna valtava. Siksi valo kulkee ovesta suoraan ja tekee terävän varjon.\n\n**Huygensin periaate:** aukon jokainen piste lähettää uuden pyöreän aallon. Leveässä aukossa nämä aallot vahvistavat toisiaan vain suoraan eteenpäin.`,
  limits: { a: [1, 14], lam: [1.5, 3], f: [300, 500] },
})

// ------------------------------------------------------------------ 4 · a string has its own tones
type Cord = { L: number; v: number; f: number; found: number[]; guess: string; lam: string; speed: string }
const base = (s: Pick<Cord, 'L' | 'v'>) => tone(1, s.v, s.L)
const loopsAt = (s: Pick<Cord, 'L' | 'v'>, f: number) => {
  const n = Math.round(f / base(s))
  return n >= 1 && Math.abs(f - n * base(s)) <= 1.3 ? n : 0
}
function CordScene({ s, set, solved }: SceneProps<Cord>) {
  const run = useRun({ end: 60, rate: 1 })
  const n = loopsAt(s, s.f)
  const free = !!s.guess && !solved
  const hit = [...s.found].sort((a, b) => a - b)
  return (
    <>
      <StringView L={s.L} v={s.v} f={s.f} phase={run.t * 1.3} loops={n || undefined} label={`Kieli värähtelee taajuudella ${fi(s.f)} hertsiä. ${n ? `Siinä on ${n} kupua.` : 'Se liikkuu vain vähän.'}`} />
      <RunBar run={run} digits={1} />
      <Slider label="Värähtelijän taajuus" sym="f" unit="Hz" value={s.f} min={40} max={260} step={1} disabled={!free} onLive={(f) => set({ f }, true)} onDone={(f) => set({ f, found: loopsAt(s, f) && !s.found.includes(loopsAt(s, f)) ? [...s.found, loopsAt(s, f)] : s.found })} />
      <Readings items={hit.length ? hit.map((k) => ({ label: `${k} ${k > 1 ? 'kupua' : 'kupu'}`, value: `noin ${fi(k * base(s))} Hz` })) : [{ label: 'Löydetyt kuviot', value: 'ei vielä' }]} />
      <Fixed items={[`kielen pituus ${fi(s.L, 2)} m`, 'kuva on hidastettu ja liike suurennettu']} />
    </>
  )
}
const cord = step<Cord>({
  text: 'Aalto heijastuu kielen päistä ja kohtaa itsensä. Sopivalla taajuudella syntyy [[seisova aalto]]. Siinä on paikkoja, jotka eivät liiku: [[solmu|solmuja]]. Niiden välissä on [[kupu|kupuja]].',
  start: { L: 0.9, v: 126, f: 45, found: [], guess: '', lam: '', speed: '' },
  tasks: [
    {
      text: 'Ennusta: yhdellä taajuudella kielessä on yksi kupu. Milloin kupuja on kaksi?',
      key: 'guess',
      options: [
        ['half', 'puolella taajuudella'],
        ['double', 'kaksinkertaisella taajuudella'],
        ['four', 'nelinkertaisella taajuudella'],
      ],
      lock: (s) => s.found.length > 1,
    },
    { text: 'Etsi taajuudet, joilla kupuja on yksi, kaksi ja kolme. Liikuta säädintä hitaasti.', done: (s) => [1, 2, 3].every((n) => s.found.includes(n)) },
    { text: 'Laske aallonpituus, kun kupuja on kolme.', key: 'lam', unit: 'm' },
    { text: 'Laske aallon nopeus kielessä.', key: 'speed', unit: 'm/s' },
  ],
  Scene: CordScene,
  hint: 'Yksi kupu on puoli aallonpituutta. Kolme kupua täyttää koko kielen.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    const left = [1, 2, 3].filter((n) => !s.found.includes(n))
    if (left.length) return { ok: false, say: `Etsi vielä taajuus, jolla kupuja on ${['', 'yksi', 'kaksi', 'kolme'][left[0]]}. Kieli heilahtaa silloin paljon.` }
    const lam = (2 * s.L) / 3
    const f3 = 3 * base(s)
    return (
      first(
        wrongNumber(s.lam, lam, lam * 0.02, {
          at: 'lam',
          unit: 'm',
          empty: 'Kuinka pitkä yksi kupu on? Mikä osa se on aallonpituudesta?',
          far: `Kielen pituus ${fi(s.L, 2)} m on kolme kupua. Yksi kupu on puoli aallonpituutta.`,
          usual: [
            [s.L / 3, 'Tämä on yhden kuvun pituus. Se on vain puoli aallonpituutta.', 0.01],
            [s.L, 'Tämä on kielen pituus. Siinä on kolme puolikasta aaltoa.', 0.01],
            [2 * s.L, 'Näin on, kun kupuja on yksi.', 0.02],
          ],
        }),
        wrongNumber(s.speed, s.v, s.v * 0.025, {
          at: 'speed',
          unit: 'm/s',
          empty: 'Kerro aallonpituus samalla taajuudella, jolla kupuja oli kolme.',
          far: `Kun kupuja on kolme, taajuus on noin ${fi(f3)} Hz. Laske v = λf.`,
          usual: [
            [lam * base(s), 'Käytit yhden kuvun taajuutta. Aallonpituus ja taajuus kuuluvat samaan kuvioon.', 1.5],
            [s.v / 2, 'Tarkista aallonpituus: yksi kupu on puoli aaltoa.', 1.5],
          ],
        }),
      ) ?? { ok: true, say: `Aallonpituus on ${fi(lam, 2)} m ja nopeus ${fi(s.v)} m/s. Kupuja on kaksi, kun taajuus on kaksinkertainen.${s.guess === 'double' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'double', found: [1, 2, 3], f: Math.round(3 * base(s)), lam: fi((2 * s.L) / 3, 3), speed: fi(s.v) }),
  vary: (n) => [{ L: 0.75, v: 90, f: 45 }, { L: 0.66, v: 99, f: 50 }, { L: 1.05, v: 168, f: 50 }][(n - 1) % 3],
  after: (s) =>
    `$$L=n\\cdot\\frac{\\lambda}{2}\\qquad f_n=n\\cdot\\frac{v}{2L}$$\n\n$$\\lambda=\\frac{2\\cdot${tex(s.L, 2)}\\ \\mathrm m}{3}=${tex((2 * s.L) / 3, 2)}\\ \\mathrm m$$\n\n$$v=${tex((2 * s.L) / 3, 2)}\\ \\mathrm m\\cdot${tex(3 * base(s))}\\ \\mathrm{Hz}=${tex(s.v)}\\ \\mathrm{\\frac ms}$$\n\nPienin taajuus $f_1$ on [[perustaajuus]]. Muut ovat yliaaltoja: $2f_1$, $3f_1$, $4f_1$ …\n\nKun kitaristi lyhentää kieltä sormella, perustaajuus kasvaa. Kun hän kiristää kieltä, aallon nopeus ja taajuus kasvavat.`,
  limits: { L: [0.5, 1.4], v: [60, 260], f: [40, 260] },
})

// ------------------------------------------------------------------ 5 · a column of air
type Tube = { f: number; v: number; extra: number; l: number; marks: number[]; guess: string; lam: string; speed: string }
const DEEP = 0.62
const sound2 = (s: Tube) => tubeAt(2, s.f, s.v, s.extra) - tubeAt(1, s.f, s.v, s.extra)
const both = (s: Tube) => [1, 2].every((n) => s.marks.some((m) => Math.abs(m - tubeAt(n, s.f, s.v, s.extra)) < 0.006))
const measured = (s: Tube) => {
  const near = (n: number) => s.marks.reduce((a, m) => (Math.abs(m - tubeAt(n, s.f, s.v, s.extra)) < Math.abs(a - tubeAt(n, s.f, s.v, s.extra)) ? m : a), 9)
  return 2 * (near(2) - near(1))
}
function TubeScene({ s, set, solved }: SceneProps<Tube>) {
  const run = useRun({ end: 60, rate: 1 })
  const loud = tubeLoud(s.l, s.f, s.v, s.extra)
  const which = loud > 0.6 ? (s.l > tubeAt(2, s.f, s.v, s.extra) - 0.05 ? 3 : 1) : undefined
  const free = !!s.guess && !solved
  return (
    <>
      <TubeView l={s.l} tall={DEEP} loud={loud} waves={which} phase={run.t * 2} marks={s.marks} label={`Äänirauta soi putken päällä. Ilmapatsaan pituus on ${fi(s.l * 100, 1)} senttimetriä.`} />
      <Loudness value={s.guess || solved ? loud : undefined} />
      <Slider label="Ilmapatsaan pituus" sym="l" unit="cm" value={s.l * 100} min={5} max={DEEP * 100 - 1} step={0.1} nudge={0.5} digits={1} disabled={!free} onLive={(l) => set({ l: l / 100 }, true)} onDone={(l) => set({ l: l / 100 })} />
      <div className="sim-row spread">
        <button type="button" className="btn small" disabled={!free || loud < 0.8} onClick={() => set({ marks: [...s.marks.filter((m) => Math.abs(m - s.l) > 0.05), s.l].sort((a, b) => a - b).slice(-4) })}>
          Merkitse vahva kohta
        </button>
        {s.marks.length > 0 && free && (
          <button type="button" className="btn ghost small" onClick={() => set({ marks: [] })}>
            Poista merkit
          </button>
        )}
      </div>
      <Fixed items={[`ääniraudan taajuus ${fi(s.f)} Hz`]} />
    </>
  )
}
const tube = step<Tube>({
  text: 'Myös ilma putkessa voi värähdellä seisovana aaltona. Avoimessa päässä on kupu. Siirrä veden pintaa alaspäin: silloin ilmapatsas pitenee. Milloin ääni vahvistuu?',
  start: { f: 480, v: 343, extra: 0.009, l: 0.08, marks: [], guess: '', lam: '', speed: '' },
  tasks: [
    {
      text: 'Ennusta: mitä on veden pinnan kohdalla, putken suljetussa päässä?',
      key: 'guess',
      options: [
        ['anti', 'kupu: ilma liikkuu eniten'],
        ['node', 'solmu: ilma ei liiku'],
      ],
      lock: (s) => s.marks.length > 0,
    },
    { text: 'Etsi kaksi pituutta, joilla ääni on vahvin. Merkitse molemmat.', done: both },
    { text: 'Näiden pituuksien ero on puoli aallonpituutta. Laske aallonpituus.', key: 'lam', unit: 'cm' },
    { text: 'Laske äänen nopeus.', key: 'speed', unit: 'm/s' },
  ],
  Scene: TubeScene,
  hint: 'Aallonpituus on 2 · (pidempi − lyhyempi). Muunna se metreiksi ennen nopeuden laskemista.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!both(s)) return { ok: false, say: s.marks.length ? 'Etsi vielä toinen vahva kohta. Se on paljon alempana tai ylempänä. Säädä tarkasti, kunnes ääni on vahvin.' : 'Siirrä veden pintaa hitaasti alaspäin. Merkitse kohta, jossa ääni on vahvin.' }
    const lam = 200 * sound2(s)
    const mine = 100 * measured(s)
    return (
      first(
        !about(num(s.lam, 'cm'), mine, 0.01) &&
          wrongNumber(s.lam, lam, lam * 0.02, {
            at: 'lam',
            unit: 'cm',
            empty: 'Laske merkittyjen pituuksien ero ja kerro se kahdella.',
            far: 'Vähennä lyhyempi pituus pidemmästä. Ero on puoli aallonpituutta.',
            usual: [
              [lam / 2, 'Tämä on kahden merkin ero. Se on vasta puoli aallonpituutta.', 0.8],
              [400 * tubeAt(1, s.f, s.v, s.extra), 'Käytit vain ensimmäistä kohtaa. Kupu on vähän putken suun ulkopuolella, joten tulos on liian pieni. Käytä kahden kohdan eroa.', 0.9],
              [lam / 100, 'Vastaa senttimetreinä.', 0.02],
            ],
          }),
        wrongNumber(s.speed, s.v, s.v * 0.025, {
          at: 'speed',
          unit: 'm/s',
          empty: 'Laske v = λf.',
          far: `Muunna aallonpituus metreiksi ja kerro se taajuudella ${fi(s.f)} Hz.`,
          usual: [
            [s.v * 100, 'Aallonpituus on senttimetreinä. Muunna se metreiksi.', 900],
            [s.v / 2, 'Käytitkö puolikasta aallonpituutta?', 5],
          ],
        }),
      ) ?? { ok: true, say: `Aallonpituus on noin ${fi(lam, 1)} cm ja äänen nopeus noin ${fi(s.v)} m/s. Suljetussa päässä on solmu.${s.guess === 'node' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => {
    const marks = [1, 2].map((n) => Math.round(tubeAt(n, s.f, s.v, s.extra) * 1000) / 1000)
    return { ...s, guess: s.guess || 'node', marks, l: marks[1], lam: fi(200 * (marks[1] - marks[0]), 1), speed: fi(s.v) }
  },
  vary: (n) => [{ f: 500, v: 346, extra: 0.008 }, { f: 450, v: 340, extra: 0.009 }, { f: 520, v: 338, extra: 0.01 }][(n - 1) % 3],
  after: (s) =>
    `$$\\frac\\lambda2=l_2-l_1\\quad\\Rightarrow\\quad\\lambda\\approx${tex(200 * sound2(s), 1)}\\ \\mathrm{cm}$$\n\n$$v=\\lambda f\\approx${tex(2 * sound2(s), 3)}\\ \\mathrm m\\cdot${tex(s.f)}\\ \\mathrm{Hz}\\approx${tex(s.v)}\\ \\mathrm{\\frac ms}$$\n\n- **Toinen pää suljettu:** perustaajuus $f=\\frac v{4l}$. Yliaallot ovat $3f$, $5f$, $7f$ …\n- **Molemmat päät avoimet:** $f=\\frac v{2l}$. Yliaallot ovat $2f$, $3f$, $4f$ …\n\nSoittimen putki toimii samalla tavalla: pitkä putki soi matalasti ja lyhyt korkeasti.`,
  limits: { f: [400, 600], v: [330, 350], extra: [0, 0.02], l: [0.05, DEEP] },
})

// ------------------------------------------------------------------ everything free
type Free = { d: number; lam: number }
function FreeScene({ s, set }: SceneProps<Free>) {
  const [w0, up, tall] = [26, 2, 18]
  const waves = useMemo(
    () =>
      round(
        [
          { x: -s.d / 2, y: 0, a: 0.8 },
          { x: s.d / 2, y: 0, a: 0.8 },
        ],
        s.lam,
        156,
        120,
        -w0 / 2,
        -up,
        w0,
        up + tall,
      ),
    [s.d, s.lam],
  )
  const run = useRun({ end: 30, rate: 1 })
  return (
    <>
      <FieldView waves={waves} phase={run.t * 0.9} height={(w) => Math.min(460, (w * (up + tall)) / w0)} label={`Kaksi aaltolähdettä vedessä. Niiden väli on ${fi(s.d, 1)} senttimetriä ja aallonpituus ${fi(s.lam, 1)} senttimetriä.`}>
        {(w, h) => (
          <>
            {[-1, 1].map((q) => (
              <circle key={q} className="tip" cx={w / 2 + ((q * s.d) / 2 / w0) * w} cy={(up / (up + tall)) * h} r={6} />
            ))}
          </>
        )}
      </FieldView>
      <RunBar run={run} digits={1} />
      <Readings items={[{ label: 'Lähteiden väli aallonpituuksina', value: fi(s.d / s.lam, 1) }]} />
      <div className="sim-sliders">
        <Slider label="Lähteiden väli" sym="d" unit="cm" value={s.d} min={0} max={12} step={0.2} digits={1} {...moves(set, 'd')} />
        <Slider label="Aallonpituus" sym="λ" unit="cm" value={s.lam} min={1} max={5} step={0.1} digits={1} {...moves(set, 'lam')} />
      </div>
    </>
  )
}

export default {
  terms: TERMS['fy5-interferenssi'],
  steps: { summa: meet, matkaero: ears, aukko: gap, kieli: cord, putki: tube },
  free: {
    text: 'Kaksi sormea koskettaa veden pintaa samassa tahdissa. Joihinkin suuntiin ei lähde aaltoa. Milloin näitä suuntia on enemmän: kun lähteet ovat lähellä vai kaukana toisistaan?',
    start: { d: 5, lam: 2 },
    Scene: FreeScene,
  },
  remember: [
    'Aaltojen poikkeamat lasketaan yhteen. Kohtaamisen jälkeen aallot jatkavat muuttumattomina.',
    'Vahva: $\\Delta s=n\\lambda$. Heikko: $\\Delta s=(n+\\frac12)\\lambda$.',
    'Diffraktio on voimakas, kun aukko on suunnilleen aallonpituuden kokoinen tai pienempi.',
    'Seisovassa aallossa solmujen väli on $\\frac\\lambda2$. Yksi kupu on puoli aallonpituutta.',
    'Kieli: $f_n=n\\cdot\\frac v{2L}$. Suljetussa päässä on solmu ja avoimessa kupu.',
  ],
  limits: 'Aallot eivät vaimene matkalla paljon, eivätkä seinät tai maa heijasta niitä. Kaiuttimet ja sormet ovat pisteitä. Kielen liike on kuvassa paljon suurempi kuin oikeasti.',
} satisfies Lesson
