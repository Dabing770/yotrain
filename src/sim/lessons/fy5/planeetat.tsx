import { useMemo } from 'react'
import { about, fi, num, tex } from '../../format'
import { circular, EARTH, escape, fallAt, fly, GAMMA, lap, MARS, MOON, onEllipse, SUN, yearOf } from '../../physics/orbit'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, moves, Readings, RunBar, Slider, Toggle } from '../../player/Controls'
import { useRun } from '../../player/useRun'
import { MeasurePlot, Record } from '../../scenes/bench'
import { CometView, OrbitView, PullView, RoomView } from '../../scenes/orbit'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

const curve = (f: (x: number) => number, from: number, to: number, X: (x: number) => number, Y: (y: number) => number) =>
  Array.from({ length: 81 }, (_, i) => from + ((to - from) * i) / 80)
    .map((x, i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(f(x)).toFixed(1)}`)
    .join('')

// ------------------------------------------------------------------ 1 · one over the distance squared
type Far = { F0: number; far: number; r: number; list: { r: number; F: number }[]; guess: string; F: string }
const wide = (l: { r: number }[]) => l.length >= 3 && l[0].r <= 1.21 && l[l.length - 1].r >= 1.99
function FarScene({ s, set, solved }: SceneProps<Far>) {
  const F = s.F0 / (s.r * s.r)
  const known = solved || about(num(s.F, 'N'), s.F0 / (s.far * s.far), 0.02)
  const max = known ? 5 : 2.5
  return (
    <>
      <PullView r={s.r} max={5} F={F} most={s.F0} hidden={!s.guess && s.r > 1.01} label={`Luotain on ${fi(s.r, 1)} Maan säteen päässä Maan keskipisteestä. Maa vetää sitä ${fi(F)} newtonin voimalla.`} />
      <Slider label="Etäisyys keskipisteestä" sym="r" unit="R" value={s.r} min={1} max={max} step={0.1} digits={1} disabled={!s.guess && !solved} {...moves(set, 'r')} />
      <MeasurePlot
        x={{ max: 5, sym: 'r', unit: 'R' }}
        y={{ max: Math.ceil(s.F0 / 200) * 200, sym: 'F', unit: 'N' }}
        points={s.list.map((p) => [p.r, p.F])}
        height={210}
        label={`Kuvaaja: voima etäisyyden funktiona, ${s.list.length} mittausta.`}
      >
        {(X, Y) => known && <path className="line fit" d={curve((r) => s.F0 / (r * r), 1, 5, X, Y)} />}
      </MeasurePlot>
      <Record list={s.list} now={{ r: s.r, F }} by="r" set={(list) => set({ list })} disabled={!s.guess || solved} />
      <Fixed items={[`voima pinnalla ${fi(s.F0)} N`, 'R = Maan säde', `laske voima, kun r = ${fi(s.far)}R`]} />
    </>
  )
}
const far = step<Far>({
  text: '[[gravitaatio|Gravitaatio]] on massojen välinen vetovoima. Se heikkenee, kun etäisyys kasvaa. Etäisyys mitataan Maan **keskipisteestä**, ei pinnasta. Siirrä luotainta ja mittaa voima.',
  start: { F0: 900, far: 3, r: 1, list: [], guess: '', F: '' },
  tasks: [
    {
      text: 'Ennusta: etäisyys keskipisteestä kaksinkertaistuu. Kuinka suuri voima on?',
      key: 'guess',
      options: [
        ['same', 'yhtä suuri'],
        ['half', 'puolet'],
        ['quarter', 'neljäsosa'],
      ],
      lock: (s) => s.list.length > 1,
    },
    { text: 'Mittaa voima ainakin kolmella etäisyydellä. Aloita pinnalta ja mene ainakin etäisyydelle $2R$.', done: (s) => wide(s.list) },
    { text: 'Laske voima etäisyydellä, joka on annettu kuvan alla. Luotainta ei voi vielä siirtää sinne.', key: 'F', unit: 'N' },
  ],
  Scene: FarScene,
  hint: 'Vertaa mittauksia etäisyyksillä R ja 2R. Voima on kääntäen verrannollinen etäisyyden neliöön.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!wide(s.list)) return { ok: false, say: 'Mittaa ainakin kolme voimaa: yksi pinnalla ja yksi etäisyydellä 2R tai kauempana.' }
    const F = s.F0 / (s.far * s.far)
    return (
      wrongNumber(s.F, F, F * 0.02, {
        at: 'F',
        unit: 'N',
        empty: 'Katso, mitä voimalle tapahtui etäisyydellä 2R. Käytä samaa sääntöä.',
        far: `Etäisyys kasvaa ${fi(s.far)}-kertaiseksi. Kuinka monesosaan voima pienenee?`,
        usual: [
          [s.F0 / s.far, 'Voima ei pienene samassa suhteessa kuin etäisyys kasvaa. Katso mittauksia etäisyyksillä R ja 2R.', 6],
          [s.F0 / Math.pow(s.far - 1, 2), 'Mittasitko etäisyyden pinnasta? Se mitataan keskipisteestä.', 5],
          [s.F0 / Math.pow(2, s.far), 'Kerro etäisyys itsellään: r · r.', 4],
        ],
      }) ?? { ok: true, say: `Voima on enää ${fi(F)} N. Kun etäisyys on ${fi(s.far)}-kertainen, voima jaetaan luvulla ${fi(s.far * s.far)}.${s.guess === 'quarter' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'quarter', list: [1, 1.5, 2].map((r) => ({ r, F: s.F0 / (r * r) })), F: fi(s.F0 / (s.far * s.far), 1), r: s.far }),
  vary: (n) => [{ F0: 640, far: 4, r: 1 }, { F0: 1200, far: 5, r: 1 }, { F0: 720, far: 3, r: 1 }][(n - 1) % 3],
  after: (s) =>
    `**Gravitaatiolaki:**\n\n$$F=\\gamma\\,\\frac{m_1m_2}{r^2}$$\n\n$\\gamma=6{,}67\\cdot10^{-11}\\ \\mathrm{\\frac{N\\cdot m^2}{kg^2}}$ on gravitaatiovakio. Massat eivät muutu, joten voit verrata suoraan:\n\n$$F=\\frac{${tex(s.F0)}\\ \\mathrm N}{${s.far}^2}\\approx${tex(s.F0 / s.far ** 2)}\\ \\mathrm N$$\n\nLuotain vetää Maata yhtä suurella voimalla. Maan massa on niin suuri, että Maan liike ei juuri muutu.`,
  limits: { F0: [200, 2000], far: [2, 5], r: [1, 5] },
})

// ------------------------------------------------------------------ 2 · thrown so fast that it misses the Earth
type Throw = { h: number; v: number; runs: number[]; fell: boolean; circle: boolean; guess: string; vc: string }
const top = (s: Pick<Throw, 'h'>) => EARTH.R + s.h * 1000
const ring = (s: Pick<Throw, 'h'>) => circular(EARTH.M, top(s)) / 1000
const FAST = 8
const DAY = 86400
function ThrowScene({ s, set, solved }: SceneProps<Throw>) {
  const r0 = top(s)
  const path = (v: number) => fly(EARTH.M, EARTH.R, r0, v * 1000, DAY)
  const flight = useMemo(() => path(s.v), [s.v, r0])
  const old = useMemo(() => s.runs.filter((v) => v !== s.v).slice(-3).map((v) => path(v).list), [s.runs, s.v, r0])
  const end = flight.list[flight.list.length - 1].t
  const round = Math.abs(s.v / ring(s) - 1) < 0.0125
  const run = useRun({
    end,
    rate: 1500,
    at: solved ? end * 0.18 : 0,
    onEnd: () => set({ runs: [...s.runs.filter((v) => v !== s.v), s.v].slice(-6), fell: s.fell || flight.end === 'ground', circle: s.circle || round }),
  })
  const over = run.t >= end
  const pick = (v: number, live?: boolean) => {
    run.seek(0)
    set({ v }, live)
  }
  const a = 1 / (2 / r0 - (FAST * 1000) ** 2 / (GAMMA * EARTH.M))
  return (
    <>
      <OrbitView
        R={EARTH.R}
        list={flight.list}
        old={old}
        t={run.t}
        from={r0}
        v={s.v * 1000}
        crash={flight.end === 'ground'}
        up={r0 * 1.12}
        down={2 * a - r0}
        note={!over ? undefined : flight.end === 'ground' ? 'Satelliitti putosi Maahan.' : round ? 'Rata on ympyrä.' : 'Rata on ellipsi, ei ympyrä.'}
        mild={over && flight.end !== 'ground'}
        label={`Satelliitti lähtee vaakasuoraan ${fi(s.h)} kilometrin korkeudelta nopeudella ${fi(s.v, 2)} kilometriä sekunnissa. ${over ? (flight.end === 'ground' ? 'Se putosi Maahan.' : round ? 'Se kiertää ympyrää.' : 'Se kiertää ellipsiä.') : ''}`}
      />
      <RunBar run={{ ...run, rate: run.rate / 1500, setRate: (r) => run.setRate(r * 1500) }} scale={1 / 3600} step={36} unit="h" speak="tuntia" digits={2} disabled={!s.guess && !solved} />
      <Slider label="Lähtönopeus" sym="v" unit="km/s" value={s.v} min={4} max={FAST} step={0.05} nudge={0.1} digits={2} disabled={(!s.guess && !solved) || solved} onLive={(v) => pick(v, true)} onDone={(v) => pick(v)} />
      <Fixed items={[`korkeus pinnasta ${fi(s.h)} km`, 'Maan säde 6370 km', 'Maan massa 5,97 · 10²⁴ kg', 'γ = 6,67 · 10⁻¹¹ N·m²/kg²']} />
    </>
  )
}
const thrown = step<Throw>({
  text: '[[satelliitti|Satelliitti]] lähtee korkealta vaakasuoraan. Moottori ei ole päällä. Ympyräradalla gravitaatio kääntää liikettä juuri sopivasti: $\\gamma\\frac{mM}{r^2}=\\frac{mv^2}{r}$, joten $v=\\sqrt{\\frac{\\gamma M}{r}}$.',
  start: { h: 2000, v: 5, runs: [], fell: false, circle: false, guess: '', vc: '' },
  tasks: [
    {
      text: 'Ennusta: mikä pitää satelliitin [[rata|radalla]]?',
      key: 'guess',
      options: [
        ['none', 'Avaruudessa ei ole gravitaatiota.'],
        ['motor', 'Moottori työntää sitä koko ajan.'],
        ['side', 'Se putoaa koko ajan, mutta liikkuu nopeasti sivulle.'],
      ],
      lock: (s) => s.circle,
    },
    { text: 'Laukaise satelliitti liian hitaasti. Katso, mitä tapahtuu.', done: (s) => s.fell },
    { text: 'Laske nopeus, jolla rata on ympyrä. Laske ensin $r$: Maan säde ja korkeus yhteensä.', key: 'vc', unit: 'km/s' },
    { text: 'Laukaise satelliitti ympyräradalle.', done: (s) => s.circle },
  ],
  Scene: ThrowScene,
  hint: 'Muunna kilometrit metreiksi ennen laskemista. Tulos on metreinä sekunnissa. Muunna se lopuksi yksikköön km/s.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.fell) return { ok: false, say: 'Kokeile ensin pientä nopeutta, esimerkiksi 5 km/s. Aja koe loppuun.' }
    const v = ring(s)
    return (
      first(
        wrongNumber(s.vc, v, v * 0.012, {
          at: 'vc',
          unit: 'km/s',
          empty: `Laske r = 6370 km + ${fi(s.h)} km ja sitten v = √(γM/r).`,
          far: 'Sijoita r metreinä: v = √(γM/r). Jaa tulos luvulla 1000.',
          usual: [
            [v * 1000, 'Tulos on yksikössä m/s. Muunna se yksikköön km/s.', 90],
            [circular(EARTH.M, EARTH.R) / 1000, 'Käytit pelkkää Maan sädettä. Lisää siihen korkeus.', 0.06],
            [circular(EARTH.M, s.h * 1000) / 1000, 'Etäisyys mitataan Maan keskipisteestä. Lisää korkeuteen Maan säde.', 0.2],
            [v * v, 'Unohditko neliöjuuren?', 1],
            [v * v * 1000, 'Unohditko neliöjuuren?', 700],
          ],
        }),
        !s.circle && { ok: false, say: `Laskit oikein. Valitse nopeudeksi noin ${fi(v, 2)} km/s ja aja koe loppuun.` },
      ) ?? { ok: true, say: `Nopeudella ${fi(v, 2)} km/s rata on ympyrä. Satelliitti putoaa koko ajan, mutta Maan pinta kaartuu sen alta pois.${s.guess === 'side' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'side', fell: true, circle: true, runs: [5], vc: fi(ring(s), 2), v: Math.round(ring(s) * 20) / 20 }),
  vary: (n) => [{ h: 1500, v: 5 }, { h: 2600, v: 4.5 }, { h: 1200, v: 5.5 }][(n - 1) % 3],
  after: (s) =>
    `$$r=6370\\ \\mathrm{km}+${tex(s.h)}\\ \\mathrm{km}=${tex(top(s) / 1e6, 2)}\\cdot10^6\\ \\mathrm m$$\n\n$$v=\\sqrt{\\frac{\\gamma M}{r}}\\approx${tex(ring(s), 2)}\\ \\mathrm{\\frac{km}{s}}$$\n\nSatelliitin massa supistuu pois. Raskas ja kevyt satelliitti kulkevat samalla radalla yhtä nopeasti.\n\nJos nopeus on liian pieni, satelliitti putoaa Maahan. Jos se on suurempi, rata venyy ellipsiksi.`,
  limits: { h: [800, 4000], v: [4, FAST] },
})

// ------------------------------------------------------------------ 3 · why does an astronaut float?
type Float = { h: number; m: number; place: string; seen: string[]; guess: string; g: string; why: string }
const there = (s: Pick<Float, 'h'>) => fallAt(EARTH.M, EARTH.R + s.h * 1000)
function FloatScene({ s, set, solved }: SceneProps<Float>) {
  const g = there(s)
  const known = solved || about(num(s.g, 'm/s²'), g, 0.015)
  const orbit = s.place === 'orbit'
  return (
    <>
      <RoomView orbit={orbit} N={orbit ? 0 : s.m * g} hidden={!known} h={s.h} label={orbit ? 'Huone kiertää Maata. Astronautti leijuu vaa’an yläpuolella.' : 'Huone on korkean tornin päässä. Astronautti seisoo vaa’alla.'} />
      <div className="sim-row spread">
        <Toggle
          label="Huone"
          value={s.place}
          options={[
            ['tower', 'tornin päässä'],
            ['orbit', 'kiertää Maata'],
          ]}
          onPick={(place) => set({ place, seen: [...new Set([...s.seen, place])] })}
          disabled={!known}
        />
      </div>
      <Readings
        items={[
          { label: 'Vaa’an lukema', value: known ? `${fi(orbit ? 0 : s.m * g)} N` : '? N' },
          { label: 'Astronautin paino mg', value: known ? `${fi(s.m * g)} N` : '? N' },
        ]}
      />
      <Fixed items={[`korkeus ${fi(s.h)} km`, `astronautti ${fi(s.m)} kg`, 'Maan säde 6370 km', 'Maan massa 5,97 · 10²⁴ kg']} />
    </>
  )
}
const floats = step<Float>({
  text: 'Gravitaatio antaa kaikille kappaleille saman putoamiskiihtyvyyden: $g=\\gamma\\frac{M}{r^2}$. Astronautti on vaa’alla suljetussa huoneessa. Vertaa kahta tapausta samalla korkeudella.',
  start: { h: 600, m: 68, place: 'tower', seen: [], guess: '', g: '', why: '' },
  tasks: [
    {
      text: 'Ennusta: kuinka suuri putoamiskiihtyvyys on tällä korkeudella?',
      key: 'guess',
      options: [
        ['zero', 'nolla'],
        ['half', 'noin puolet pinnan arvosta'],
        ['most', 'vain vähän pienempi kuin pinnalla'],
      ],
      lock: (s) => s.seen.length > 1,
    },
    { text: 'Laske putoamiskiihtyvyys tällä korkeudella.', key: 'g', unit: 'm/s²' },
    { text: 'Lue vaaka, kun huone on tornin päässä ja kun se kiertää Maata.', done: (s) => s.seen.includes('orbit') && s.seen.includes('tower') },
    {
      text: 'Miksi vaaka näyttää radalla nollaa?',
      key: 'why',
      options: [
        ['none', 'Radalla ei ole gravitaatiota.'],
        ['fall', 'Astronautti ja huone putoavat yhtä nopeasti.'],
        ['air', 'Huoneessa ei ole ilmaa.'],
      ],
    },
  ],
  Scene: FloatScene,
  hint: 'Etäisyys on Maan säde ja korkeus yhteensä. Muista metrit ja neliö.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    const g = there(s)
    const r = EARTH.R + s.h * 1000
    return (
      first(
        wrongNumber(s.g, g, g * 0.013, {
          at: 'g',
          unit: 'm/s²',
          empty: 'Laske g = γM/r². Mikä on r?',
          far: `Sijoita r = 6370 km + ${fi(s.h)} km metreinä. Korota r toiseen potenssiin.`,
          usual: [
            [9.81, 'Tämä on putoamiskiihtyvyys pinnalla. Etäisyys on nyt suurempi.', 0.03],
            [fallAt(EARTH.M, s.h * 1000), 'Etäisyys mitataan Maan keskipisteestä. Lisää Maan säde.', 40],
            [(9.81 * EARTH.R) / r, 'Etäisyys on kaavassa toisessa potenssissa.', 0.1],
          ],
        }),
        !s.seen.includes('orbit') && { ok: false, say: 'Laskit oikein. Katso nyt vaakaa, kun huone kiertää Maata.' },
        !s.seen.includes('tower') && { ok: false, say: 'Katso vaakaa myös, kun huone on tornin päässä.' },
        wrongChoice(s.why, 'fall', {
          at: 'why',
          empty: 'Astronautin paino on molemmissa huoneissa yhtä suuri. Miksi lukemat ovat erilaiset?',
          wrong: { none: `Laskit juuri, että g on ${fi(g, 1)} m/s². Onko se nolla?`, air: 'Tornin huoneessa vaaka toimii. Muuttuisiko lukema nollaksi, jos ilma poistetaan?' },
        }),
      ) ?? { ok: true, say: `Putoamiskiihtyvyys on ${fi(g, 1)} m/s². Radalla astronautti ja vaaka putoavat yhdessä, joten ne eivät paina toisiaan.${s.guess === 'most' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'most', g: fi(there(s), 2), seen: ['tower', 'orbit'], place: 'orbit', why: 'fall' }),
  vary: (n) => [{ h: 800, m: 75 }, { h: 1000, m: 62 }, { h: 700, m: 80 }][(n - 1) % 3],
  after: (s) =>
    `$$g=\\gamma\\,\\frac{M}{r^2}$$\n\n$$r=${tex((EARTH.R + s.h * 1000) / 1e6, 2)}\\cdot10^6\\ \\mathrm m\\quad\\Rightarrow\\quad g\\approx${tex(there(s), 1)}\\ \\mathrm{\\frac{m}{s^2}}$$\n\nAstronautin paino on ${fi(s.m * there(s))} N molemmissa huoneissa. Tornissa vaaka työntää astronauttia ylöspäin yhtä paljon. Radalla mikään ei työnnä. Vain gravitaatio vaikuttaa, ja se kääntää liikettä.\n\n**Painottomuus** tarkoittaa siis, että tukivoima puuttuu. Se ei tarkoita, että gravitaatio puuttuu.`,
  limits: { h: [300, 2000], m: [40, 120] },
})

// ------------------------------------------------------------------ 4 · a planet on the scales
type Weigh = { M: number; R: number; name: string; r: number; list: { r: number; T: number }[]; k: number; fitted: boolean; mass: string }
const cube = (r: number) => r ** 3 / 100 // 10²⁰ m³, r in 10⁶ m
const square = (T: number) => T ** 2 / 1e8 // 10⁸ s²
const steep = (M: number) => (4 * Math.PI ** 2) / (GAMMA * M) / 1e-12 // 10⁻¹² s²/m³
const heavy = (k: number) => (4 * Math.PI ** 2) / (GAMMA * k * 1e-12) / 1e23
const enough = (l: { r: number }[]) => l.length >= 3 && l[l.length - 1].r - l[0].r >= 3.9
function WeighScene({ s, set, solved }: SceneProps<Weigh>) {
  const T = lap(s.M, s.r * 1e6)
  const flight = useMemo(() => {
    const n = 240
    return Array.from({ length: n + 1 }, (_, i) => {
      const a = (2 * Math.PI * i) / n
      return { t: (T * i) / n, x: s.r * 1e6 * Math.sin(a), y: s.r * 1e6 * Math.cos(a), v: 0 }
    })
  }, [T, s.r])
  const run = useRun({ end: T, rate: 7000, onEnd: () => set({ list: [...s.list.filter((p) => p.r !== s.r), { r: s.r, T }].sort((a, b) => a.r - b.r).slice(-10) }) })
  const pick = (r: number, live?: boolean) => {
    run.seek(0)
    set({ r }, live)
  }
  const ready = enough(s.list)
  const tilt = (k: number, live?: boolean) => set({ k, ...(live ? {} : { fitted: about(k, steep(s.M), 0.025) }) }, live)
  const high = Math.ceil((steep(s.M) * cube(12) * 1.08) / 6) * 6
  return (
    <>
      <div className="sim-two even">
        <OrbitView R={s.R} kind="mars" list={flight} t={run.t} from={s.r * 1e6} circle={s.r * 1e6} up={12.8e6} down={12.8e6} height={250} label={`Luotain kiertää ympyrärataa, jonka säde on ${fi(s.r, 1)} miljoonaa metriä. Aika ${fi(run.t / 3600, 1)} tuntia.`} />
        <MeasurePlot
          x={{ max: 18, sym: 'r³', unit: '10²⁰ m³' }}
          y={{ max: high, sym: 'T²', unit: '10⁸ s²' }}
          points={s.list.map((p) => [cube(p.r), square(p.T)])}
          line={ready ? s.k : undefined}
          onLine={ready && !solved ? tilt : undefined}
          height={250}
          label={`Kuvaaja: kiertoajan neliö säteen kuution funktiona, ${s.list.length} mittausta.`}
        />
      </div>
      <RunBar run={{ ...run, rate: run.rate / 7000, setRate: (r) => run.setRate(r * 7000) }} scale={1 / 1000} step={1} unit="· 10³ s" speak="tuhatta sekuntia" digits={1} disabled={solved} />
      <Slider label="Radan säde" sym="r" unit="· 10⁶ m" value={s.r} min={5} max={12} step={0.5} digits={1} disabled={solved} onLive={(r) => pick(r, true)} onDone={(r) => pick(r)} />
      <Slider label="Kulmakerroin" sym="k" unit="· 10⁻¹² s²/m³" value={s.k} min={0} max={6} step={0.02} digits={2} disabled={!ready || solved} onLive={(k) => tilt(k, true)} onDone={(k) => tilt(k)} />
      <Readings items={[{ label: 'Mitatut kiertoajat (10³ s)', value: s.list.length ? s.list.map((p) => fi(p.T / 1000, 1)).join(' · ') : '–' }]} />
      <Fixed items={['γ = 6,67 · 10⁻¹¹ N·m²/kg²']} />
    </>
  )
}
const weigh = step<Weigh>({
  text: 'Luotain kiertää tuntematonta taivaankappaletta. Mittaa sen [[kiertoaika]] eri radoilla. Suhde $\\frac{T^2}{r^3}$ on kaikilla radoilla sama: $\\frac{T^2}{r^3}=\\frac{4\\pi^2}{\\gamma M}$. Siitä saat massan $M$.',
  start: { M: MARS.M, R: MARS.R, name: 'Mars', r: 6, list: [], k: 0.4, fitted: false, mass: '' },
  tasks: [
    { text: 'Aja luotain kokonainen kierros ainakin kolmella radalla. Valitse säteet kaukaa toisistaan.', done: (s) => enough(s.list) },
    { text: 'Käännä suora kulkemaan pisteiden läpi.', done: (s) => s.fitted },
    { text: 'Laske massa kulmakertoimen avulla. Kirjoita vain luku ennen kymmenpotenssia $10^{23}$.', key: 'mass', unit: '· 10²³ kg' },
  ],
  Scene: WeighScene,
  hint: 'Kulmakerroin k on T²/r³. Ratkaise massa: M = 4π²/(γk). Muista kymmenpotenssit.',
  check: (s) => {
    if (!enough(s.list)) return { ok: false, say: s.list.length < 3 ? 'Mittaa kiertoaika ainakin kolmella radalla. Aja jokainen kierros loppuun.' : 'Säteet ovat liian lähellä toisiaan. Mittaa myös paljon pienempi tai suurempi rata.' }
    if (!s.fitted) return { ok: false, say: 'Muuta kulmakerrointa, kunnes suora kulkee kaikkien pisteiden läpi.' }
    const [M, own] = [s.M / 1e23, heavy(s.k)]
    if (about(num(s.mass, '· 10²³ kg'), own, 0.02)) return { ok: true, say: `Massa on noin ${fi(own, 1)} · 10²³ kg. Kappale on ${s.name}!` }
    return (
      wrongNumber(s.mass, M, M * 0.03, {
        at: 'mass',
        unit: '· 10²³ kg',
        empty: 'Ratkaise massa kaavasta T²/r³ = 4π²/(γM). Kulmakerroin on T²/r³.',
        far: `Laske 4π² jaettuna tulolla 6,67 · 10⁻¹¹ · ${fi(s.k, 2)} · 10⁻¹². Kirjoita tulos muodossa … · 10²³ kg.`,
        usual: [
          [M * 1e-1, 'Tarkista kymmenpotenssi. Tulos on kymmenen kertaa suurempi.', M * 0.004],
          [M * 10, 'Tarkista kymmenpotenssi. Tulos on kymmenen kertaa pienempi.', M * 0.4],
          [M / (4 * Math.PI ** 2), 'Unohditko luvun 4π²?', M * 0.001],
          [M / Math.PI, 'Pii on kaavassa toisessa potenssissa: 4π².', M * 0.01],
        ],
      }) ?? { ok: true, say: `Massa on noin ${fi(M, 1)} · 10²³ kg. Kappale on ${s.name}!` }
    )
  },
  solve: (s) => ({ ...s, list: [6, 9, 12].map((r) => ({ r, T: lap(s.M, r * 1e6) })), k: steep(s.M), fitted: true, mass: fi(s.M / 1e23, 2) }),
  vary: (n) => [{ M: 3.3e23, R: 2.44e6, name: 'Merkurius', k: 0.8 }, { M: 1.35e23, R: 2.57e6, name: 'Titan, Saturnuksen kuu', k: 2 }, { M: 1.48e23, R: 2.63e6, name: 'Ganymedes, Jupiterin kuu', k: 2 }][(n - 1) % 3],
  after: (s) =>
    `**Keplerin kolmas laki** tulee gravitaatiolaista, kun $v=\\frac{2\\pi r}{T}$:\n\n$$\\frac{T^2}{r^3}=\\frac{4\\pi^2}{\\gamma M}\\quad\\Rightarrow\\quad M=\\frac{4\\pi^2}{\\gamma k}$$\n\n$$M=\\frac{4\\pi^2}{6{,}67\\cdot10^{-11}\\cdot${tex(steep(s.M), 2)}\\cdot10^{-12}}\\ \\mathrm{kg}\\approx${tex(s.M / 1e23, 1)}\\cdot10^{23}\\ \\mathrm{kg}$$\n\nLuotaimen omaa massaa ei tarvita. Samalla tavalla punnitaan Aurinko: sen kiertäjiä ovat planeetat.\n\nIso rata tarkoittaa pitkää matkaa **ja** hidasta nopeutta.`,
  limits: { M: [1e23, 1e24], R: [1.5e6, 4e6], r: [5, 12], k: [0, 20] },
})

// ------------------------------------------------------------------ 5 · a comet
type Comet = { near: number; far: number; done: boolean; guess: string; area: string; v: string }
const speedAt = (s: Pick<Comet, 'near' | 'far'>, share: number) => onEllipse(SUN, s.near * 1e9, s.far * 1e9, share).v / 1000
const SLICE = 0.04
function CometScene({ s, set, solved }: SceneProps<Comet>) {
  const T = yearOf(SUN, s.near * 1e9, s.far * 1e9)
  const run = useRun({ end: T, rate: T / 9, at: solved ? T / 2 : 0, onEnd: () => set({ done: true }) })
  const share = run.t / T
  const known = solved || about(num(s.v, 'km/s'), speedAt(s, 0.5), 0.02)
  const c = onEllipse(SUN, s.near * 1e9, s.far * 1e9, share)
  const secret = !known && share > 0.28 && share < 0.72
  const cell = (s.near + s.far) / 21
  const squares = (Math.PI * ((s.near + s.far) / 2) * Math.sqrt(s.near * s.far) * 2 * SLICE) / cell ** 2
  const marks: [number, number, string][] = [
    ...(s.done || share > SLICE ? [[-SLICE, SLICE, 'close'] as [number, number, string]] : []),
    ...(s.done || share > 0.5 + SLICE ? [[0.5 - SLICE, 0.5 + SLICE, 'away'] as [number, number, string]] : []),
  ]
  return (
    <>
      <CometView M={SUN} near={s.near * 1e9} far={s.far * 1e9} share={share} marks={marks} cell={cell * 1e9} v={c.v} label={`Komeetta kiertää Aurinkoa ellipsiradalla. Etäisyys Auringosta on ${fi(c.r / 1e9)} miljoonaa kilometriä.`} />
      <RunBar run={{ ...run, rate: (run.rate * 9) / T, setRate: (r) => run.setRate((r * T) / 9) }} scale={1 / (365.25 * DAY)} step={100000} unit="vuotta" speak="vuotta" digits={2} disabled={!s.guess && !solved} />
      <Readings
        items={[
          { label: 'Nopeus', value: secret ? '? km/s' : `${fi(c.v / 1000, 1)} km/s`, tone: 'v' },
          { label: 'Etäisyys Auringosta', value: `${fi(c.r / 1e9)} milj. km` },
          ...(marks.length > 1 ? [{ label: 'Ala lähellä ja kaukana', value: `${fi(squares)} ja ${fi(squares)} ruutua` }] : []),
        ]}
      />
      <Fixed items={[`lähin kohta ${fi(s.near)} milj. km`, `nopeus siellä ${fi(speedAt(s, 0), 1)} km/s`, `kaukaisin kohta ${fi(s.far)} milj. km`]} />
    </>
  )
}
const comet = step<Comet>({
  text: 'Komeetan rata on [[ellipsi]]. Aurinko ei ole keskellä. Ajattele janaa Auringosta komeettaan. Kuva värittää alan, jonka jana piirtää lähellä Aurinkoa ja kaukana siitä. Molemmat alat syntyvät yhtä pitkässä ajassa.',
  start: { near: 90, far: 540, done: false, guess: '', area: '', v: '' },
  tasks: [
    {
      text: 'Ennusta: missä komeetta on nopein?',
      key: 'guess',
      options: [
        ['near', 'lähellä Aurinkoa'],
        ['far', 'kaukana Auringosta'],
        ['same', 'Nopeus on koko ajan sama.'],
      ],
      lock: (s) => s.done,
    },
    { text: 'Aja komeetta yhden kierroksen ympäri. Seuraa nopeutta ja etäisyyttä.', done: (s) => s.done },
    {
      text: 'Vertaa väritettyjä aloja. Laske vaikka ruutuja.',
      key: 'area',
      options: [
        ['near', 'lähellä suurempi'],
        ['far', 'kaukana suurempi'],
        ['same', 'yhtä suuret'],
      ],
    },
    { text: 'Laske komeetan nopeus kaukaisimmassa kohdassa. Käytä tietoa, että alat ovat yhtä suuret: $r_1v_1=r_2v_2$.', key: 'v', unit: 'km/s' },
  ],
  Scene: CometScene,
  hint: 'Radan päissä ala on melkein kolmio: ½ · r · vΔt. Samassa ajassa alat ovat yhtä suuret, joten r₁v₁ = r₂v₂.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.done) return { ok: false, say: 'Aja koko kierros loppuun.' }
    const [v1, v2] = [speedAt(s, 0), speedAt(s, 0.5)]
    return (
      first(
        wrongChoice(s.area, 'same', { at: 'area', empty: 'Laske väritetyt ruudut molemmista aloista.', wrong: { near: 'Lähellä ala on lyhyt mutta leveä. Laske sen ruudut.', far: 'Kaukana ala on pitkä mutta kapea. Laske sen ruudut.' } }),
        wrongNumber(s.v, v2, v2 * 0.025, {
          at: 'v',
          unit: 'km/s',
          empty: `Lähellä r₁ = ${fi(s.near)} milj. km ja v₁ = ${fi(v1, 1)} km/s. Kaukana r₂ = ${fi(s.far)} milj. km.`,
          far: `Etäisyys on kaukana ${fi(s.far / s.near, 1)}-kertainen. Mitä nopeudelle tapahtuu, kun tulo rv ei muutu?`,
          usual: [
            [(v1 * s.far) / s.near, 'Kaukana komeetta on hitaampi. Jaoitko väärin päin?', 3],
            [v1 / Math.sqrt(s.far / s.near), 'Tätä sääntöä käytetään ympyräradoille. Käytä nyt yhtä suuria aloja.', 0.6],
            [v1 / (s.far / s.near) ** 2, 'Etäisyys ei ole nyt toisessa potenssissa: r₁v₁ = r₂v₂.', 0.1],
          ],
        }),
      ) ?? { ok: true, say: `Kaukana nopeus on enää ${fi(v2, 1)} km/s. Yhtä pitkissä ajoissa jana piirtää yhtä suuret alat.${s.guess === 'near' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'near', done: true, area: 'same', v: fi(speedAt(s, 0.5), 1) }),
  vary: (n) => [{ near: 110, far: 550 }, { near: 80, far: 560 }, { near: 120, far: 480 }][(n - 1) % 3],
  after: (s) =>
    `$$r_1v_1=r_2v_2\\quad\\Rightarrow\\quad v_2=\\frac{r_1v_1}{r_2}$$\n\n$$v_2=\\frac{${tex(s.near)}\\cdot${tex(speedAt(s, 0), 1)}}{${tex(s.far)}}\\ \\mathrm{\\frac{km}{s}}\\approx${tex(speedAt(s, 0.5), 1)}\\ \\mathrm{\\frac{km}{s}}$$\n\n**Keplerin lait** planeetoille ja komeetoille:\n\n1. Rata on ellipsi, ja Aurinko on sen polttopisteessä.\n2. Jana Auringosta planeettaan piirtää yhtä pitkissä ajoissa yhtä suuret alat.\n3. Suhde $\\frac{T^2}{a^3}$ on sama kaikille. $a$ on puolet radan pituudesta.\n\nEnergia kertoo saman: kun komeetta tulee lähemmäs, potentiaalienergia muuttuu liike-energiaksi.`,
  limits: { near: [50, 200], far: [300, 700] },
})

// ------------------------------------------------------------------ everything free
type Free = { planet: string; h: number; v: number }
const BODY = { earth: EARTH, mars: MARS, moon: MOON }
function FreeScene({ s, set }: SceneProps<Free>) {
  const { M, R } = BODY[s.planet as keyof typeof BODY] ?? EARTH
  const r = R * (1 + s.h)
  const vc = circular(M, r)
  const v = s.v * vc
  const flight = useMemo(() => {
    const all = fly(M, R, r, v, lap(M, r) * 6, 500)
    const cut = all.list.findIndex((p) => Math.hypot(p.x, p.y) > r * 7)
    return cut > 0 ? { list: all.list.slice(0, cut), end: 'away' as const } : all
  }, [M, R, r, v])
  const end = flight.list[flight.list.length - 1].t
  const rate = end / 6
  const run = useRun({ end, rate })
  const over = run.t >= end
  const reach = flight.list.reduce((m, p) => Math.max(m, -p.y), R)
  const change = (patch: Partial<Free>, live?: boolean) => {
    run.seek(0)
    set(patch, live)
  }
  return (
    <>
      <OrbitView
        R={R}
        kind={s.planet as 'earth'}
        list={flight.list}
        t={run.t}
        from={r}
        v={(v / vc) * 6000}
        crash={flight.end === 'ground'}
        up={r * 1.15}
        down={Math.max(reach * 1.06, r)}
        note={!over ? undefined : flight.end === 'ground' ? 'Satelliitti putosi.' : flight.end === 'away' ? 'Satelliitti karkaa kauas.' : undefined}
        label={`Satelliitti lähtee nopeudella ${fi(v / 1000, 2)} kilometriä sekunnissa.`}
      />
      <RunBar run={{ ...run, rate: run.rate / rate, setRate: (k) => run.setRate(k * rate) }} scale={1 / 3600} step={60} unit="h" speak="tuntia" digits={1} />
      <Toggle
        label="Keskuskappale"
        value={s.planet}
        options={[
          ['earth', 'Maa'],
          ['mars', 'Mars'],
          ['moon', 'Kuu'],
        ]}
        onPick={(planet) => change({ planet })}
      />
      <div className="sim-sliders">
        <Slider label="Korkeus pinnasta" sym="h" unit="km" value={(s.h * R) / 1000} digits={0} min={(0.1 * R) / 1000} max={(6 * R) / 1000} step={R / 100000} nudge={R / 20000} onLive={(x) => change({ h: (x * 1000) / R }, true)} onDone={(x) => change({ h: (x * 1000) / R })} />
        <Slider label="Lähtönopeus" sym="v" unit="km/s" value={v / 1000} min={(vc * 0.4) / 1000} max={(vc * 1.5) / 1000} step={vc / 200000} nudge={vc / 50000} digits={2} onLive={(x) => change({ v: (x * 1000) / vc }, true)} onDone={(x) => change({ v: (x * 1000) / vc })} />
      </div>
      <Readings
        items={[
          { label: 'Ympyräradan nopeus', value: `${fi(vc / 1000, 2)} km/s` },
          { label: 'Pakonopeus', value: `${fi(escape(M, r) / 1000, 2)} km/s` },
          { label: 'Kierros', value: flight.end === 'round' ? `${fi(end / 3600, 1)} h` : 'ei kokonaista' },
        ]}
      />
    </>
  )
}

export default {
  terms: TERMS['fy5-planeetat'],
  steps: { etaisyys: far, laukaisu: thrown, leijuminen: floats, punnitus: weigh, komeetta: comet },
  free: {
    text: 'Vaihda keskuskappaletta, korkeutta ja nopeutta. Etsi pienin nopeus, jolla satelliitti ei enää palaa. Kuinka moninkertainen se on ympyräradan nopeuteen verrattuna?',
    start: { planet: 'earth', h: 0.6, v: 1 },
    Scene: FreeScene,
  },
  remember: [
    'Massat vetävät toisiaan: $F=\\gamma\\frac{m_1m_2}{r^2}$. Kaksinkertaisella etäisyydellä voima on neljäsosa.',
    'Etäisyys $r$ mitataan keskipisteestä. Lisää korkeuteen planeetan säde.',
    'Ympyräradalla $\\gamma\\frac{mM}{r^2}=\\frac{mv^2}{r}$. Kaukana satelliitti on hitaampi ja kiertoaika pidempi.',
    'Satelliitti ja astronautti putoavat koko ajan yhdessä. Siksi astronautti leijuu.',
    '$\\frac{T^2}{r^3}=\\frac{4\\pi^2}{\\gamma M}$: kiertäjän avulla voit punnita keskuskappaleen.',
    'Ellipsiradalla kappale on nopein lähellä Aurinkoa.',
  ],
  limits: 'Vain yksi taivaankappale vetää satelliittia. Ilmakehä ei jarruta. Planeetta on pyöreä ja paikallaan, ja satelliitin massa on siihen verrattuna hyvin pieni.',
} satisfies Lesson
