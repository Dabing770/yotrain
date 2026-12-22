import { about, clamp, fi, near, num, tex } from '../../format'
import { balance, bandOf, BANDS, C, heatColour, lightColour, peakAt, planck, radiated, sizeOf, sunAt, SUN, WIEN } from '../../physics/radiation'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, moves, Readings, Slider, Toggle } from '../../player/Controls'
import { curve, Plot, Stage } from '../../player/Svg'
import { HotPlate, PlanetView, RoomView, SPAN, SpectrumBar, StarView, type Thing } from '../../scenes/radiation'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

/** A length as people write it */
function metres(m: number): string {
  const list: [number, string][] = [[1e-12, 'pm'], [1e-9, 'nm'], [1e-6, 'µm'], [1e-3, 'mm'], [1e-2, 'cm'], [1, 'm']]
  const [unit, name] = [...list].reverse().find(([u]) => m >= u * 0.9995) ?? list[0]
  const x = m / unit
  return `${fi(x, x < 9.95 ? 1 : 0)} ${name}`
}
function hertz(f: number): string {
  const n = Math.floor(Math.log10(f) + 1e-9)
  const sup = [...String(n)].map((c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(c)]).join('')
  return `${fi(f / 10 ** n, 1)} · 10${sup} Hz`
}

// ------------------------------------------------------------------ 1 · one line for all of them
type Line = { x: number; device: string; GHz: number; same: string; seen: string[]; cm: string; there: boolean }
const waveOf = (s: Pick<Line, 'GHz'>) => C / (s.GHz * 1e9)
function LineScene({ s, set, solved }: SceneProps<Line>) {
  const now = bandOf(10 ** s.x)
  const goal = Math.log10(waveOf(s))
  const known = solved || about(num(s.cm, 'cm'), waveOf(s) * 100, 0.02)
  const put = (v: number, live?: boolean) => {
    const x = Math.round(clamp(v, SPAN[0], SPAN[1]) * 50) / 50
    set({ x, ...(live ? {} : { seen: [...new Set([...s.seen, bandOf(10 ** x).id])], there: s.there || (known && near(x, goal, 0.09)) }) }, live)
  }
  return (
    <>
      <SpectrumBar x={s.x} onMove={put} label={`Sähkömagneettinen spektri. Merkki on kohdassa ${metres(10 ** s.x)}: ${now.name}.`} />
      <Slider label="Aallonpituus" sym="λ" value={s.x} min={SPAN[0]} max={SPAN[1]} step={0.02} nudge={0.1} digits={2} show={metres(10 ** s.x)} onLive={(x) => put(x, true)} onDone={(x) => put(x)} />
      <Readings items={[{ label: 'Laji', value: now.name, tone: 'v' }, { label: 'Taajuus', value: hertz(C / 10 ** s.x) }, { label: 'Yhtä pitkä kuin', value: sizeOf(10 ** s.x) }, { label: 'Käyttö', value: now.use }]} />
      <Fixed items={[`${s.device}: taajuus ${fi(s.GHz, s.GHz < 1 ? 3 : 1)} GHz`, `käyty ${s.seen.length} / ${BANDS.length}`]} />
    </>
  )
}
const lineStep = step<Line>({
  text: 'Radioaalto, valo ja röntgensäteily ovat sama ilmiö: [[sähkömagneettinen aalto]]. Vain aallonpituus on eri. Kaikki nämä aallot järjestyksessä ovat [[spektri]]. Vedä merkkiä ja katso, mitä mistäkin löytyy.',
  start: { x: 0.5, device: '5G-puhelin', GHz: 3.5, same: '', seen: [], cm: '', there: false },
  tasks: [
    { text: `Käy kaikilla ${BANDS.length} alueella.`, done: (s) => s.seen.length >= BANDS.length },
    {
      text: 'Mikä on kaikille näille aalloille sama tyhjiössä?',
      key: 'same',
      options: [
        ['length', 'aallonpituus'],
        ['f', 'taajuus'],
        ['c', 'nopeus'],
      ],
    },
    { text: 'Kuvan alla on yksi laite ja sen taajuus. Laske aallonpituus.', key: 'cm', unit: 'cm' },
    { text: 'Siirrä merkki tälle aallonpituudelle. Mihin lajiin aalto kuuluu?', done: (s) => s.there },
  ],
  Scene: LineScene,
  hint: 'Aaltoliikkeen perusyhtälö: c = λf. Valonnopeus on 3,00 · 10⁸ m/s. 1 GHz = 10⁹ Hz.',
  check: (s) => {
    if (s.seen.length < BANDS.length) {
      const left = BANDS.find((b) => !s.seen.includes(b.id))!
      return { ok: false, say: `Yhä käymättä: ${left.name}. ${left.id === 'light' ? 'Se on hyvin kapea alue infrapunan ja ultravioletin välissä.' : ''}`.trim() }
    }
    const cm = waveOf(s) * 100
    return (
      first(
        wrongChoice(s.same, 'c', { at: 'same', empty: 'Vertaa lukemia, kun siirrät merkkiä. Mikä ei muutu?', wrong: { length: 'Aallonpituus muuttuu, kun siirrät merkkiä.', f: 'Taajuus muuttuu, kun siirrät merkkiä. Kerro taajuus ja aallonpituus keskenään.' } }),
        wrongNumber(s.cm, cm, cm * 0.02, {
          at: 'cm',
          unit: 'cm',
          empty: 'Laske λ = c/f.',
          far: `Laske 3,00 · 10⁸ : (${fi(s.GHz, s.GHz < 1 ? 3 : 1)} · 10⁹). Tulos on metreinä.`,
          usual: [
            [cm / 100, 'Tämä on metreinä. Muunna senttimetreiksi.', cm / 3000],
            [1 / (cm / 100), 'Jaoit väärin päin: λ = c/f.', 0.1 / cm],
          ],
        }),
        !s.there && { ok: false, say: 'Laskit oikein. Siirrä nyt merkki tälle aallonpituudelle.' },
      ) ?? { ok: true, say: `Aallonpituus on ${fi(cm, cm < 9.95 ? 1 : 0)} cm. Laji on ${bandOf(cm / 100).name}. Kaikki kulkevat tyhjiössä valon nopeudella.` }
    )
  },
  solve: (s) => ({ ...s, x: Math.round(Math.log10(waveOf(s)) * 50) / 50, seen: BANDS.map((b) => b.id), same: 'c', cm: fi(waveOf(s) * 100, 2), there: true }),
  vary: (n) => [{ device: 'lentokoneen radio', GHz: 0.125 }, { device: 'auton tutka', GHz: 77 }, { device: 'satelliittipaikannus', GHz: 1.6 }][(n - 1) % 3],
  after: (s) =>
    `$$\\lambda=\\frac cf=\\frac{3{,}00\\cdot10^8\\ \\mathrm{\\frac ms}}{${tex(s.GHz, s.GHz < 1 ? 3 : 1)}\\cdot10^9\\ \\mathrm{Hz}}\\approx${tex(waveOf(s) * 100, waveOf(s) < 0.0995 ? 1 : 0)}\\ \\mathrm{cm}$$\n\nMitä lyhyempi aallonpituus, sitä suurempi on yhden **fotonin** energia. Siksi ultravioletti-, röntgen- ja gammasäteily voivat vahingoittaa soluja. Radioaallot ja näkyvä valo eivät tee niin.\n\nSähkömagneettinen aalto ei tarvitse väliainetta. Ääni tarvitsee, joten se ei ole sähkömagneettinen aalto.`,
  limits: { x: [-13, 3], GHz: [0.1, 100] },
})

// ------------------------------------------------------------------ 2 · where the peak is
type Top = { T: number; nm: number }
type Peak = { T: number; nm: number; list: Top[]; guess: string; star: number; K: string; seen: boolean }
const peakNm = (T: number) => peakAt(T) * 1e9
const relative = (nm: number, T: number) => planck(nm * 1e-9, T) / planck(2.898e-3 / T, T)
const Rainbow = ({ X, y0, y1 }: { X: (v: number) => number; y0: number; y1: number }) => (
  <g className="rainbow">
    {Array.from({ length: 30 }, (_, i) => (
      <rect key={i} x={X(400 + i * 10)} y={y1} width={X(410) - X(400) + 0.6} height={y0 - y1} fill={lightColour(405 + i * 10)} />
    ))}
  </g>
)
function PeakScene({ s, set, solved }: SceneProps<Peak>) {
  const right = WIEN / (s.star * 1e-9)
  const known = solved || about(num(s.K, 'K'), right, 0.02)
  const hit = Math.abs(s.nm - peakNm(s.T)) < Math.max(12, peakNm(s.T) * 0.035)
  const free = !!s.guess && !solved
  return (
    <>
      <StarView T={s.T} height={118} size={0.8} label={`Tähti, jonka pinnan lämpötila on ${fi(s.T)} kelviniä.`} />
      <Stage height={238} label={`Kuvaaja: säteilyn voimakkuus aallonpituuden funktiona, kun lämpötila on ${fi(s.T)} kelviniä.`}>
        {(w, h) => (
          <Plot w={w} h={h} x={{ max: 2000, sym: 'λ', unit: 'nm', ticks: w < 460 ? [0, 500, 1000, 1500, 2000] : [0, 250, 500, 750, 1000, 1250, 1500, 1750, 2000] }} y={{ max: 1.1, sym: 'I', unit: '', ticks: [0] }}>
            {(X, Y) => (
              <>
                <Rainbow X={X} y0={Y(0)} y1={Y(1.1)} />
                <path className="line fit" d={curve((nm) => relative(Math.max(20, nm), s.T), 60, 2000, X, Y, 220)} />
                <path className="line part" d={`M${X(s.nm)} ${Y(0)}V${Y(1.08)}`} />
                <circle className="dot read" cx={X(s.nm)} cy={Y(relative(s.nm, s.T))} r={6} />
              </>
            )}
          </Plot>
        )}
      </Stage>
      <div className="sim-sliders">
        <Slider label="Lämpötila" sym="T" unit="K" value={s.T} min={2500} max={9000} step={50} nudge={100} disabled={!free} onLive={(T) => set({ T }, true)} onDone={(T) => set({ T, seen: s.seen || (known && about(T, right, 0.012)) })} />
        <Slider label="Mittaviiva" sym="λ" unit="nm" value={s.nm} min={200} max={1500} step={5} nudge={10} disabled={!free} {...moves(set, 'nm')} />
      </div>
      <div className="sim-row spread">
        <button type="button" className="btn small" disabled={!free} onClick={() => set({ list: [...s.list.filter((p) => p.T !== s.T), { T: s.T, nm: s.nm }].sort((a, b) => a.T - b.T).slice(-6) })}>
          Tallenna huippu
        </button>
        <span className="muted small">{s.guess && !hit ? 'Vie viiva käyrän huippuun.' : `${s.list.length} tallennettu`}</span>
      </div>
      {s.list.length > 0 && (
        <p className="sim-list-of" aria-label="Tallennetut huiput ja tulo lambda kertaa T">
          {s.list.map((p) => (
            <span key={p.T}>
              {fi(p.T)} K · {fi(p.nm)} nm = {fi((p.T * p.nm) / 1e6, 2)} mm·K
            </span>
          ))}
        </p>
      )}
      <Fixed items={[`tuntemattoman tähden huippu: ${fi(s.star)} nm`, 'käyrän korkeus on aina skaalattu samaksi', 'värit: näkyvä valo']} />
    </>
  )
}
const good = (list: Top[]) => list.filter((p) => about(p.nm * p.T, WIEN * 1e9, 0.045))
const peakStep = step<Peak>({
  text: 'Kuuma kappale säteilee. Malli on [[musta kappale]]: se imee kaiken säteilyn ja säteilee itse parhaalla mahdollisella tavalla. Tähti on melkein tällainen. Muuta lämpötilaa ja mittaa [[huippuaallonpituus]].',
  start: { T: 3000, nm: 600, list: [], guess: '', star: 410, K: '', seen: false },
  tasks: [
    {
      text: 'Ennusta: tähti on kuumempi. Mihin suuntaan spektrin huippu siirtyy?',
      key: 'guess',
      options: [
        ['short', 'kohti lyhyempiä aallonpituuksia'],
        ['long', 'kohti pitempiä aallonpituuksia'],
        ['stay', 'Se ei siirry.'],
      ],
      lock: (s) => s.list.length > 1,
    },
    { text: 'Mittaa huippu kolmessa eri lämpötilassa. Vertaa tuloja λ · T.', done: (s) => good(s.list).length > 2 },
    { text: 'Tuntemattoman tähden huippu on kuvan alla. Laske sen lämpötila.', key: 'K', unit: 'K' },
    { text: 'Säädä tämä lämpötila. Minkä värinen tähti on?', done: (s) => s.seen },
  ],
  Scene: PeakScene,
  hint: 'Tulo λ · T on aina sama: 2,90 · 10⁻³ m·K. Muunna nanometrit metreiksi.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (good(s.list).length < 3) return { ok: false, say: s.list.length > good(s.list).length ? 'Yksi viiva ei ollut käyrän huipussa. Mittaa se lämpötila uudelleen.' : `Huippuja on ${s.list.length}. Mittaa kolmessa lämpötilassa.` }
    const T = WIEN / (s.star * 1e-9)
    return (
      first(
        wrongNumber(s.K, T, T * 0.02, {
          at: 'K',
          unit: 'K',
          empty: 'Laske T = 2,90 · 10⁻³ m·K : λ.',
          far: `Muunna ${fi(s.star)} nm metreiksi: ${fi(s.star)} · 10⁻⁹ m. Jaa sillä 2,90 · 10⁻³.`,
          usual: [
            [T / 1000, 'Tarkista kymmenpotenssi: nano on 10⁻⁹.', T / 30000],
            [T - 273, 'Vastaa kelvineinä.', 60],
          ],
        }),
        !s.seen && { ok: false, say: 'Laskit oikein. Säädä nyt tämä lämpötila ja katso tähteä.' },
      ) ?? { ok: true, say: `Tähden pinnan lämpötila on noin ${fi(Math.round(T / 10) * 10)} K. Kuuma tähti on sinertävä, viileämpi punertava.${s.guess === 'short' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => {
    const T = WIEN / (s.star * 1e-9)
    return { ...s, guess: s.guess || 'short', list: [3000, 4500, 6000].map((t) => ({ T: t, nm: Math.round(peakNm(t) / 5) * 5 })), K: fi(Math.round(T / 10) * 10), T: Math.round(T / 50) * 50, nm: s.star, seen: true }
  },
  vary: (n) => [{ star: 540, T: 4000 }, { star: 350, T: 3500 }, { star: 830, T: 6000 }][(n - 1) % 3],
  after: (s) =>
    `**Wienin siirtymälaki:**\n\n$$\\lambda_{\\text{max}}T=2{,}90\\cdot10^{-3}\\ \\mathrm{m\\cdot K}$$\n\n$$T=\\frac{2{,}90\\cdot10^{-3}\\ \\mathrm{m\\cdot K}}{${tex(s.star)}\\cdot10^{-9}\\ \\mathrm m}\\approx${tex(Math.round(WIEN / (s.star * 1e-9) / 10) * 10)}\\ \\mathrm K$$\n\n- noin 3000 K: punertava tähti\n- noin 5800 K: Aurinko, huippu noin 500 nm\n- yli 10 000 K: sinertävä tähti\n\nNäin tähtien lämpötila mitataan ilman lämpömittaria. Vanha fysiikka ei osannut selittää käyrän muotoa. Max Planck selitti sen vuonna 1900: energia lähtee pieninä paketteina eli **kvantteina**.`,
  limits: { T: [2500, 9000], nm: [200, 1500], star: [330, 900] },
})

// ------------------------------------------------------------------ 3 · how much it radiates
type Hot = { T: number; T0: number; A: number; C: number; guess: string; seen: number[]; P: string }
const kelvin = (c: number) => c + 273
function HotScene({ s, set, solved }: SceneProps<Hot>) {
  const M = radiated(1, s.T)
  return (
    <>
      <HotPlate T={s.T} share={M / radiated(1, 1200)} label={`Musta levy, jonka lämpötila on ${fi(s.T)} kelviniä. Mittari näyttää ${fi(M / 1000, 2)} kilowattia neliömetriä kohti.`} />
      <Slider label="Levyn lämpötila" sym="T" unit="K" value={s.T} min={300} max={1200} step={10} nudge={50} disabled={!s.guess || solved} onLive={(T) => set({ T }, true)} onDone={(T) => set({ T, seen: [...new Set([...s.seen, T])].slice(-20) })} />
      <Readings items={[{ label: 'Celsiusasteina', value: `${fi(s.T - 273)} °C` }, { label: 'Säteilyteho yhdestä neliömetristä', value: s.guess ? `${fi(M / 1000, M < 9950 ? 2 : 1)} kW` : '?', tone: 'v' }]} />
      <Fixed items={[`mittaa ${fi(s.T0)} K ja ${fi(2 * s.T0)} K`, `saunan kiuas: ${fi(s.C)} °C, ${fi(s.A, 1)} m²`, 'σ = 5,67 · 10⁻⁸ W/(m²·K⁴)']} />
    </>
  )
}
const hot = step<Hot>({
  text: 'Musta levy lämpenee, ja mittari ottaa vastaan sen säteilyn. Kuinka paljon teho kasvaa, kun lämpötila kasvaa? Lämpötila on aina **kelvineinä**.',
  start: { T: 300, T0: 400, A: 1.2, C: 180, guess: '', seen: [], P: '' },
  tasks: [
    {
      text: 'Ennusta: lämpötila kelvineinä kaksinkertaistuu. Kuinka moninkertainen säteilyteho on?',
      key: 'guess',
      options: [
        ['2', '2-kertainen'],
        ['4', '4-kertainen'],
        ['16', '16-kertainen'],
      ],
      lock: (s) => [s.T0, 2 * s.T0].every((T) => s.seen.includes(T)),
    },
    { text: 'Mittaa teho kahdessa lämpötilassa, jotka ovat kuvan alla. Jaa tehot keskenään.', done: (s) => [s.T0, 2 * s.T0].every((T) => s.seen.includes(T)) },
    { text: 'Laske saunan kiukaan säteilyteho. Kiuas on musta. Arvot ovat kuvan alla.', key: 'P', unit: 'W' },
  ],
  Scene: HotScene,
  hint: 'Stefanin–Boltzmannin laki: P = σAT⁴. Muunna ensin lämpötila: T = t + 273.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    const left = [s.T0, 2 * s.T0].find((T) => !s.seen.includes(T))
    if (left) return { ok: false, say: `Säädä vielä ${fi(left)} K ja lue teho.` }
    const P = radiated(s.A, kelvin(s.C))
    return (
      first(
        wrongNumber(s.P, P, P * 0.02, {
          at: 'P',
          unit: 'W',
          empty: 'Laske P = σAT⁴.',
          far: `Laske 5,67 · 10⁻⁸ · ${fi(s.A, 1)} · ${fi(kelvin(s.C))}⁴.`,
          usual: [
            [radiated(s.A, s.C), 'Käytit celsiusasteita. Muunna ensin kelvineiksi.', P * 0.005],
            [radiated(1, kelvin(s.C)), 'Tämä on yhden neliömetrin teho. Kerro vielä pinta-alalla.', P * 0.015],
            [P / 1000, 'Tämä on kilowatteina. Muunna wateiksi.', P / 30000],
          ],
        }),
      ) ?? { ok: true, say: `Kiuas säteilee noin ${fi(P / 1000, 1)} kW. Kun lämpötila kaksinkertaistuu, teho on 2⁴ = 16-kertainen.${s.guess === '16' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || '16', seen: [s.T0, 2 * s.T0], T: 2 * s.T0, P: fi(Math.round(radiated(s.A, kelvin(s.C)) / 10) * 10) }),
  vary: (n) => [{ T0: 500, A: 0.8, C: 220 }, { T0: 450, A: 1.5, C: 140 }, { T0: 550, A: 0.9, C: 250 }][(n - 1) % 3],
  after: (s) =>
    `**Stefanin–Boltzmannin laki:**\n\n$$P=\\sigma AT^4$$\n\n$$P=5{,}67\\cdot10^{-8}\\cdot${tex(s.A, 1)}\\cdot${tex(kelvin(s.C))}^4\\ \\mathrm W\\approx${tex(radiated(s.A, kelvin(s.C)) / 1000, 1)}\\ \\mathrm{kW}$$\n\nKiuas myös **saa** säteilyä seinistä. Jos seinät ovat 60 °C, se saa takaisin noin ${fi(radiated(s.A, 333) / 1000, 1)} kW.\n\nLämpösäteily on suurimmaksi osaksi infrapunaa. Metalli alkaa hehkua punaisena vasta, kun se on kuumempaa kuin noin 800 K.`,
  limits: { T: [300, 1200], T0: [300, 600], A: [0.3, 3], C: [80, 300] },
})

// ------------------------------------------------------------------ 4 · in the dark
type Dark = { camera: boolean; at: string; cup: number; seen: string[]; guess: string; um: string; eye: string }
const NAMES: [Thing, string][] = [
  ['cat', 'kissa'],
  ['cup', 'kuppi'],
  ['window', 'ikkuna'],
]
const temps = (s: Pick<Dark, 'cup'>) => ({ cat: 34, cup: s.cup, window: 6 })
const micron = (c: number) => peakAt(kelvin(c)) * 1e6
function DarkScene({ s, set, solved }: SceneProps<Dark>) {
  const at = (NAMES.some(([k]) => k === s.at) ? s.at : 'cat') as Thing
  const t = temps(s)[at]
  const known = solved || about(num(s.um, 'µm'), micron(s.cup), 0.02)
  const look = (camera: boolean, k: Thing) => set({ camera, at: k, seen: camera ? [...new Set([...s.seen, k])] : s.seen })
  return (
    <>
      <RoomView camera={s.camera} at={at} temps={temps(s)} label={`Pimeä huone ${s.camera ? 'lämpökameralla' : 'silmällä'} katsottuna. Tähtäin on kohdassa ${NAMES.find(([k]) => k === at)![1]}.${s.camera ? ` Lämpötila on ${fi(t)} celsiusastetta.` : ''}`} />
      <div className="sim-row spread">
        <Toggle
          label="Katso"
          value={s.camera ? 'cam' : 'eye'}
          options={[
            ['eye', 'silmällä'],
            ['cam', 'lämpökameralla'],
          ]}
          disabled={!s.guess}
          onPick={(v) => look(v === 'cam', at)}
        />
        <Toggle label="Tähtäin" value={at} options={NAMES} disabled={!s.guess} onPick={(k) => look(s.camera, k)} />
      </div>
      <Readings items={[{ label: 'Lämpötila', value: s.camera ? `${fi(t)} °C` : 'ei näy' }, { label: 'Säteilyn huippu', value: !s.camera ? '–' : at === 'cup' && !known ? 'laske' : `${fi(micron(t), 1)} µm`, tone: 'v' }]} />
      <Fixed items={['huoneessa ei ole valoa', `kahvikuppi ${fi(s.cup)} °C`, 'silmä näkee 0,4–0,7 µm']} />
    </>
  )
}
const dark = step<Dark>({
  text: 'Huone on täysin pimeä. Silmä ei näe mitään. Lämpökamera kuitenkin näkee kissan, kahvikupin ja kylmän ikkunan. Mistä kamera saa säteilyä?',
  start: { camera: false, at: 'cat', cup: 57, seen: [], guess: '', um: '', eye: '' },
  tasks: [
    {
      text: 'Ennusta: mistä säteily tulee?',
      key: 'guess',
      options: [
        ['lamp', 'Kamerassa on lamppu.'],
        ['self', 'Kaikki esineet säteilevät itse.'],
        ['left', 'Kamera vahvistaa huoneen heikkoa valoa.'],
      ],
      lock: (s) => s.seen.length > 2,
    },
    { text: 'Vaihda lämpökamera. Tähtää kissaan, kuppiin ja ikkunaan.', done: (s) => s.seen.length > 2 },
    { text: 'Laske aallonpituus, jolla kahvikuppi säteilee eniten.', key: 'um', unit: 'µm' },
    {
      text: 'Mitä säteilyä se on?',
      key: 'eye',
      options: [
        ['uv', 'ultraviolettia'],
        ['light', 'näkyvää valoa'],
        ['infra', 'infrapunaa'],
      ],
    },
  ],
  Scene: DarkScene,
  hint: 'Wienin laki: λ = 2,90 · 10⁻³ m·K : T. Muunna celsiusasteet kelvineiksi. 1 µm = 10⁻⁶ m.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    const left = NAMES.find(([k]) => !s.seen.includes(k))
    if (left) return { ok: false, say: `Valitse lämpökamera ja tähtää: ${left[1]}.` }
    const um = micron(s.cup)
    return (
      first(
        wrongNumber(s.um, um, um * 0.02, {
          at: 'um',
          unit: 'µm',
          empty: 'Käytä Wienin lakia.',
          far: `Lämpötila on ${fi(kelvin(s.cup))} K. Jaa 2,90 · 10⁻³ sillä ja muunna mikrometreiksi.`,
          usual: [
            [(WIEN / s.cup) * 1e6, 'Käytit celsiusasteita. Muunna ensin kelvineiksi.', 1],
            [um * 1000, 'Tämä on nanometreinä. Muunna mikrometreiksi.', um * 30],
          ],
        }),
        wrongChoice(s.eye, 'infra', { at: 'eye', empty: 'Silmä näkee 0,4–0,7 µm. Onko tämä lyhyempi vai pitempi?', wrong: { uv: 'Ultravioletin aallonpituus on lyhyempi kuin 0,4 µm. Onko tämä?', light: 'Silmä näkee vain 0,4–0,7 µm. Onko tämä siinä välissä?' } }),
      ) ?? { ok: true, say: `Kuppi säteilee eniten aallonpituudella ${fi(um, 1)} µm. Se on infrapunaa. Kaikki kappaleet säteilevät, myös kylmä ikkuna.${s.guess === 'self' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, camera: true, at: 'cup', seen: ['cat', 'cup', 'window'], guess: s.guess || 'self', um: fi(micron(s.cup), 2), eye: 'infra' }),
  vary: (n) => [{ cup: 47, at: 'window' }, { cup: 67 }, { cup: 52, at: 'cup' }][(n - 1) % 3],
  after: (s) =>
    `$$\\lambda_{\\text{max}}=\\frac{2{,}90\\cdot10^{-3}\\ \\mathrm{m\\cdot K}}{${tex(kelvin(s.cup))}\\ \\mathrm K}\\approx${tex(micron(s.cup), 1)}\\ \\mathrm{\\mu m}$$\n\nTavalliset esineet säteilevät eniten noin 8–10 mikrometrin kohdalla. Lämpökameran ilmaisin toimii juuri tällä alueella. Värit kuvassa ovat keinotekoisia: ne näyttävät lämpötilan.\n\nLämpökameralla etsitään talon lämpövuotoja, eksyneitä ihmisiä ja kuumia sähköliitoksia.`,
  limits: { cup: [40, 80] },
})

// ------------------------------------------------------------------ 5 · how warm is a planet
type World = { name: string; d: number; a: number; T: number; guess: string; I: string; done: boolean; C: string }
const gainOf = (s: Pick<World, 'd' | 'a'>) => (sunAt(s.d) * (1 - s.a)) / 4
const calm = (s: Pick<World, 'd' | 'a'>) => balance(sunAt(s.d), s.a)
const PLANETS: { [k: string]: string } = { Mars: '#c1623d', Merkurius: '#9a9189', Kuu: '#b9bcc0', Venus: '#e0c88a' }
function WorldScene({ s, set, solved }: SceneProps<World>) {
  const known = solved || about(num(s.I, 'W/m²'), sunAt(s.d), 0.02)
  const [gain, loss] = [gainOf(s), radiated(1, s.T)]
  const top = gain * 2.8
  const bar = (label: string, W: number, kind: string) => (
    <div className={`sim-share ${kind}`}>
      <span>{label}</span>
      <span className="track">
        <i style={{ width: `${Math.min(100, (100 * W) / top)}%` }} />
      </span>
      <b>{known ? `${fi(W, W < 9.95 ? 1 : 0)} W` : '?'}</b>
    </div>
  )
  return (
    <>
      <PlanetView name={s.name} tone={PLANETS[s.name] ?? '#999'} gain={0.5} loss={known ? Math.min(1, loss / gain / 2) : 0.5} label={`Aurinko ja ${s.name}. Pinnan lämpötila on ${fi(s.T)} kelviniä.`} />
      <Slider label="Pinnan lämpötila" sym="T" unit="K" value={s.T} min={100} max={500} step={1} nudge={5} disabled={!known || solved} onLive={(T) => set({ T }, true)} onDone={(T) => set({ T, done: s.done || near(T, calm(s), 1.6) })} />
      <div className="sim-shares">
        {bar('Saa', gain, 'k')}
        {bar('Säteilee', loss, 'f')}
      </div>
      <Fixed items={['tehot pinnan yhtä neliömetriä kohti', `etäisyys Auringosta ${fi(s.d, 2)} × Maan etäisyys`, `heijastaa ${fi(s.a * 100)} %`, `Maan luona ${fi(SUN)} W/m²`]} />
    </>
  )
}
const world = step<World>({
  text: 'Planeetta saa Auringosta valoa ja säteilee itse lämpöä. Jos se saa enemmän kuin säteilee, se lämpenee. Lopulta tehot ovat yhtä suuret: tämä on **energiatasapaino**. Tällä taivaankappaleella ei ole ilmakehää, tai se jätetään pois.',
  start: { name: 'Mars', d: 1.52, a: 0.25, T: 280, guess: '', I: '', done: false, C: '' },
  tasks: [
    { text: 'Laske Auringon säteilyn intensiteetti taivaankappaleen luona. Se pienenee etäisyyden neliössä.', key: 'I', unit: 'W/m²' },
    { text: 'Etsi lämpötila, jossa molemmat tehot ovat yhtä suuret.', done: (s) => s.done },
    { text: 'Muunna tämä lämpötila celsiusasteiksi.', key: 'C', unit: '°C' },
    {
      text: 'Taivaankappale on vähän kylmempi kuin tämä. Mitä tapahtuu?',
      key: 'guess',
      options: [
        ['warm', 'Se lämpenee, koska se saa enemmän kuin säteilee.'],
        ['cold', 'Se jäähtyy, koska avaruus on kylmä.'],
        ['stay', 'Se pysyy samassa lämpötilassa.'],
      ],
    },
  ],
  Scene: WorldScene,
  hint: 'Kaksinkertainen etäisyys: neljäsosa intensiteetistä. Jaa siis Maan arvo etäisyyden neliöllä.',
  check: (s) => {
    const I = sunAt(s.d)
    const C = calm(s) - 273
    return (
      first(
        wrongNumber(s.I, I, I * 0.02, {
          at: 'I',
          unit: 'W/m²',
          empty: `Laske ${fi(SUN)} W/m² : ${fi(s.d, 2)}².`,
          far: `Laske ${fi(SUN)} : ${fi(s.d, 2)}².`,
          usual: s.d === 1 ? [] : [[SUN / s.d, 'Säteily leviää pallon pinnalle. Jaa etäisyyden neliöllä.', I * 0.02], [SUN * s.d * s.d, s.d > 1 ? 'Kauempana säteily on heikompaa. Jaa, älä kerro.' : 'Lähempänä säteily on voimakkaampaa. Jaa etäisyyden neliöllä.', I * 0.05]],
        }),
        !s.done && { ok: false, say: 'Laskit oikein. Säädä nyt lämpötilaa, kunnes palkit ovat yhtä pitkät.' },
        wrongNumber(s.C, C, 2.6, { at: 'C', unit: '°C', empty: 'Vähennä 273.', far: `Lämpötila on ${fi(calm(s))} K. Vähennä 273.`, usual: [[calm(s) + 273, 'Vähennä 273, älä lisää.', 3]] }),
        wrongChoice(s.guess, 'warm', { at: 'guess', empty: 'Kumpi palkki on pitempi, kun lämpötila on matala?', wrong: { cold: 'Vertaa palkkeja matalassa lämpötilassa. Kumpi on pitempi?', stay: 'Vertaa palkkeja matalassa lämpötilassa. Ovatko ne yhtä pitkät?' } }),
      ) ?? { ok: true, say: `Tasapaino on noin ${fi(calm(s))} K eli ${fi(C)} °C. Liian kylmä kappale lämpenee ja liian kuuma jäähtyy, kunnes tehot ovat yhtä suuret.` }
    )
  },
  solve: (s) => ({ ...s, I: fi(sunAt(s.d)), T: Math.round(calm(s)), done: true, C: fi(Math.round(calm(s)) - 273), guess: 'warm' }),
  vary: (n) => [{ name: 'Kuu', d: 1, a: 0.11, T: 220 }, { name: 'Merkurius', d: 0.39, a: 0.07, T: 300 }, { name: 'Venus', d: 0.72, a: 0.76, T: 300 }][(n - 1) % 3],
  after: (s) =>
    `$$\\frac{I(1-a)}{4}=\\sigma T^4\\quad\\Rightarrow\\quad T=\\sqrt[4]{\\frac{${tex(1 - s.a, 2)}\\cdot${tex(sunAt(s.d))}}{4\\sigma}}\\approx${tex(calm(s))}\\ \\mathrm K$$\n\nMiksi neljä? Aurinko valaisee ympyrän, jonka ala on $\\pi R^2$. Lämpö lähtee koko pallon pinnalta, ja se on $4\\pi R^2$.\n\n${s.name === 'Venus' ? 'Oikeasti Venuksen pinta on yli 460 °C. Sen paksu ilmakehä päästää valon sisään, mutta pidättää lämpösäteilyn. Tämä on **kasvihuoneilmiö**.' : 'Maan keskilämpötila olisi tällä laskulla noin −19 °C. Oikeasti se on noin +15 °C. Ero on **kasvihuoneilmiö**: ilmakehä pidättää osan lämpösäteilystä.'}`,
  limits: { d: [0.3, 2], a: [0, 0.8], T: [100, 500] },
})

// ------------------------------------------------------------------ everything free
type Free = { T: number; r: number }
const STARS: [string, number, number][] = [
  ['Betelgeuze', 3500, 760],
  ['Proxima', 3000, 0.15],
  ['Aurinko', 5800, 1],
  ['Sirius', 9900, 1.7],
  ['Rigel', 12000, 75],
]
function FreeScene({ s, set }: SceneProps<Free>) {
  const L = s.r ** 2 * (s.T / 5800) ** 4
  const digits = L < 0.1 ? 4 : L < 10 ? 2 : 0
  return (
    <>
      <StarView T={s.T} size={clamp(0.36 + 0.24 * Math.log10(s.r + 0.1), 0.12, 1)} height={210} label={`Tähti, jonka lämpötila on ${fi(s.T)} kelviniä ja säde ${fi(s.r, 1)} kertaa Auringon säde.`} />
      <Readings items={[{ label: 'Säteilyn huippu', value: `${fi(peakNm(s.T))} nm (${bandOf(peakAt(s.T)).short})` }, { label: 'Teho Aurinkoon verrattuna', value: `${fi(L, digits)}-kertainen`, tone: 'v' }]} />
      <div className="sim-row">
        {STARS.map(([name, T, r]) => (
          <button key={name} type="button" className="btn ghost small" onClick={() => set({ T, r })}>
            <span className="sim-swatch" style={{ background: heatColour(T) }} /> {name}
          </button>
        ))}
      </div>
      <div className="sim-sliders">
        <Slider label="Pinnan lämpötila" sym="T" unit="K" value={s.T} min={2500} max={15000} step={100} {...moves(set, 'T')} />
        <Slider label="Säde Aurinkoon verrattuna" sym="r" value={s.r} min={0.1} max={800} step={0.1} nudge={1} digits={1} {...moves(set, 'r')} />
      </div>
    </>
  )
}

export default {
  terms: TERMS['fy7-sateily'],
  steps: { spektri: lineStep, wien: peakStep, teho: hot, lampokamera: dark, planeetta: world },
  free: {
    text: 'Vertaa oikeita tähtiä. Betelgeuze on viileämpi kuin Aurinko, mutta se säteilee paljon enemmän. Miksi? Teho riippuu lämpötilasta ja pinta-alasta.',
    start: { T: 5800, r: 1 },
    Scene: FreeScene,
  },
  remember: [
    '$c=\\lambda f$. Kaikki sähkömagneettiset aallot kulkevat tyhjiössä yhtä nopeasti.',
    'Lyhyt aallonpituus: suuri fotonin energia.',
    'Wien: $\\lambda_{\\text{max}}T=2{,}90\\cdot10^{-3}\\ \\mathrm{m\\cdot K}$. Kuuma: lyhyt huippuaallonpituus.',
    'Stefan–Boltzmann: $P=\\sigma AT^4$. Kaksinkertainen lämpötila, 16-kertainen teho.',
    'Lämpötila on kaavoissa aina kelvineinä.',
  ],
  limits: 'Kaikki kappaleet ovat mustia kappaleita. Oikea pinta säteilee vähän vähemmän. Tähtien värit on laskettu silmälle: oikeasti ne näyttävät usein melkein valkoisilta. Planeetan lämpötila on sama joka paikassa.',
} satisfies Lesson
