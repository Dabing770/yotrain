import { useMemo } from 'react'
import { about, fi, near, num, tex } from '../../format'
import { ALPHA, bent, density, lakeFilm, longer, more, PETROL, type Solid } from '../../physics/expand'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, moves, Readings, RunBar, Slider, Toggle } from '../../player/Controls'
import { curve } from '../../player/Svg'
import { useRun } from '../../player/useRun'
import { MeasurePlot, Record } from '../../scenes/bench'
import { Bridge, LakeView, PetrolTank, RingView, RodBench, StripView } from '../../scenes/expand'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

const METAL: { [k in Solid]: { name: string; of: string } } = {
  al: { name: 'alumiini', of: 'alumiinia' },
  cu: { name: 'kupari', of: 'kuparia' },
  steel: { name: 'teräs', of: 'terästä' },
  glass: { name: 'lasi', of: 'lasia' },
}
const inPpm = (k: Solid) => ALPHA[k] * 1e6

// ------------------------------------------------------------------ 1 · how much does a rod grow?
type Rod = { of: Solid; T: number; twice: boolean; list: { T: number; d: number }[]; k: string; a: string; which: string; long: string }
const SHORT = 0.8
const grown = (s: Pick<Rod, 'of'>, T: number, l = SHORT) => longer(ALPHA[s.of], l, T - 20) * 1000
function RodScene({ s, set, solved }: SceneProps<Rod>) {
  const l = s.twice ? 2 * SHORT : SHORT
  const d = grown(s, s.T, l)
  return (
    <>
      <RodBench l={l} d={d} T={s.T} most={2} label={`Metallitanko, pituus alussa ${fi(l, 2)} metriä. Lämpötila on ${fi(s.T)} astetta, ja tanko on pidentynyt ${fi(d, 2)} millimetriä.`} />
      <Slider label="Tangon lämpötila" sym="t" unit="°C" value={s.T} min={20} max={100} step={5} nudge={10} {...moves(set, 'T')} />
      {!s.twice && <Record list={s.list} now={{ T: s.T, d: Number(d.toFixed(2)) }} by="T" set={(list) => set({ list })} disabled={solved} />}
      <MeasurePlot x={{ min: 20, max: 105, sym: 't', unit: '°C', ticks: [20, 40, 60, 80, 100] }} y={{ max: 4, sym: 'Δl', unit: 'mm', ticks: [0, 1, 2, 3, 4] }} points={s.list.map((p) => [p.T, p.d])} cursor={[s.T, d]} height={236} label={`Kuvaaja: tangon piteneminen lämpötilan funktiona. Mittauksia on ${s.list.length}.`}>
        {(X, Y) => solved && <path className="line fit" d={`M${X(20)} ${Y(0)}L${X(100)} ${Y(grown(s, 100))}`} />}
      </MeasurePlot>
      <div className="sim-row spread">
        <Toggle
          label="Tangon pituus"
          value={s.twice ? 'two' : 'one'}
          options={[
            ['one', '0,80 m'],
            ['two', '1,60 m'],
          ]}
          onPick={(x) => set({ twice: x === 'two' })}
        />
      </div>
    </>
  )
}
const rod = step<Rod>({
  text: 'Kun aine lämpenee, sen hiukkaset värähtelevät voimakkaammin ja tarvitsevat enemmän tilaa. Aine laajenee: tämä on [[lämpölaajeneminen]]. Höyry lämmittää tankoa, ja mittakello näyttää, kuinka paljon se pitenee.',
  start: { of: 'cu', T: 20, twice: false, list: [], k: '', a: '', which: '', long: '' },
  tasks: [
    { text: 'Tallenna piteneminen ainakin neljässä eri lämpötilassa. Pituus on 0,80 m.', done: (s) => s.list.length >= 4 },
    { text: 'Kuinka paljon tanko pitenee yhtä astetta kohti?', key: 'k', unit: 'mm' },
    { text: 'Laske pituuden lämpötilakerroin. Kirjoita luku, joka kerrotaan 10⁻⁶:lla.', key: 'a', unit: '·10⁻⁶ 1/K' },
    {
      text: 'Mitä ainetta tanko on?',
      key: 'which',
      options: (Object.keys(METAL) as Solid[]).map((k) => [k, `${METAL[k].name} (${fi(inPpm(k))})`] as [string, string]),
    },
    {
      text: 'Kokeile tankoa, joka on samaa ainetta mutta kaksi kertaa pidempi. Kuinka paljon se pitenee samassa lämpötilassa?',
      key: 'long',
      options: [
        ['same', 'yhtä paljon'],
        ['twice', 'kaksi kertaa enemmän'],
        ['half', 'puolet vähemmän'],
      ],
    },
  ],
  Scene: RodScene,
  hint: 'Jaa piteneminen lämpötilan muutoksella. Jaa tulos vielä tangon pituudella millimetreinä.',
  check: (s) => {
    if (s.list.length < 4) return { ok: false, say: `${s.list.length ? `Mittauksia on ${s.list.length}.` : 'Mittauksia ei ole vielä.'} Muuta lämpötilaa ja tallenna.` }
    const k = grown(s, 21)
    const a = inPpm(s.of)
    return (
      first(
        wrongNumber(s.k, k, k * 0.05, {
          at: 'k',
          unit: 'mm',
          empty: 'Valitse kuuma mittaus. Kuinka monta astetta tanko lämpeni, ja kuinka paljon se piteni?',
          far: `Jaa piteneminen lämpötilan **muutoksella**. Tanko oli alussa 20 °C.`,
          usual: [
            [grown(s, 100) / 100, 'Jaoit loppulämpötilalla. Tanko oli alussa jo 20-asteinen.', k * 0.03],
            [grown(s, 100), 'Tämä on piteneminen 80 asteen matkalla. Kuinka paljon se on yhdellä asteella?', 0.03],
            [80 / grown(s, 100), 'Jaoit väärin päin. Jaa piteneminen asteilla.', 4],
          ],
        }),
        wrongNumber(s.a, a, a * 0.06, {
          at: 'a',
          unit: '·10⁻⁶ 1/K',
          empty: 'Jaa edellinen tulos tangon alkupituudella. Muunna molemmat samaan yksikköön.',
          far: `Laske ${fi(k, 4)} mm : 800 mm. Kerro tulos miljoonalla.`,
          usual: [
            [(k / SHORT) * 1e6, 'Pituudet ovat eri yksiköissä. Muunna 0,80 m millimetreiksi.', a * 60],
            [k / SHORT, 'Pituudet ovat eri yksiköissä. Muunna 0,80 m millimetreiksi.', 0.001],
            [a / 1e6, 'Kirjoita vain luku, joka on kymmenen potenssin edessä.', 1e-6],
          ],
        }),
        wrongChoice(s.which, s.of, { at: 'which', empty: 'Vertaa tulostasi aineiden kertoimiin.', wrong: Object.fromEntries((Object.keys(METAL) as Solid[]).filter((x) => x !== s.of).map((x) => [x, `Tämän aineen kerroin on ${fi(inPpm(x))} · 10⁻⁶ 1/K. Onko tuloksesi lähempänä jotakin muuta?`])) }),
        wrongChoice(s.long, 'twice', { at: 'long', empty: 'Vaihda pituudeksi 1,60 m ja lue mittakello.', wrong: { same: 'Kokeile pidempää tankoa samassa lämpötilassa. Mitä mittakello näyttää?', half: 'Jokainen metri pitenee yhtä paljon. Kuinka monta metriä tankoa on?' } }),
      ) ?? { ok: true, say: `Pituuden lämpötilakerroin on noin ${fi(a)} · 10⁻⁶ 1/K. Tanko on ${METAL[s.of].of}. Kaksi kertaa pidempi tanko pitenee kaksi kertaa enemmän.` }
    )
  },
  solve: (s) => ({ ...s, T: 100, list: [40, 60, 80, 100].map((T) => ({ T, d: Number(grown(s, T).toFixed(2)) })), k: fi(grown(s, 21), 4), a: fi(inPpm(s.of)), which: s.of, long: 'twice' }),
  vary: (n) => [{ of: 'al' as Solid }, { of: 'steel' as Solid }, { of: 'glass' as Solid }][(n - 1) % 3],
  after: (s) => {
    const d = grown(s, 100)
    return `$$\\Delta l=\\alpha l_0\\Delta t\\quad\\Rightarrow\\quad\\alpha=\\frac{\\Delta l}{l_0\\Delta t}$$\n\n$$\\alpha=\\frac{${tex(d, 2)}\\ \\mathrm{mm}}{800\\ \\mathrm{mm}\\cdot80\\ \\mathrm K}\\approx${tex(inPpm(s.of))}\\cdot10^{-6}\\ \\frac1{\\mathrm K}$$\n\nTämä on [[pituuden lämpötilakerroin]] $\\alpha$. Se on aineen ominaisuus. Se ei riipu tangon pituudesta.\n\nPiteneminen riippuu kolmesta asiasta: aineesta, alkupituudesta ja lämpötilan muutoksesta. Kuvaaja on suora.`
  },
  limits: { T: [20, 100] },
})

// ------------------------------------------------------------------ 2 · just enough room for a bridge
type Span = { L: number; t0: number; gap: number; T: number; need: string; hot: boolean; cold: boolean; winter: string }
const SUMMER = 35
const WINTER = -35
const grows = (s: Pick<Span, 'L' | 't0'>, T: number) => longer(ALPHA.steel, s.L, T - s.t0) * 1000
const enough = (s: Span) => s.gap >= grows(s, SUMMER) - 0.05 && s.gap <= grows(s, SUMMER) + 5
function SpanScene({ s, set, solved }: SceneProps<Span>) {
  const now = s.gap - grows(s, s.T)
  const typed = solved || !!s.need.trim()
  const heat = (T: number) => set({ T, hot: s.hot || (T >= SUMMER && enough(s)), cold: s.cold || (T <= WINTER && enough(s)) })
  return (
    <>
      <Bridge L={s.L} gap={now} T={s.T} label={`Terässilta, pituus ${fi(s.L)} metriä. Lämpötila on ${fi(s.T)} astetta. ${now < 0 ? 'Rako on kiinni, ja silta taipuu.' : `Raon leveys on ${fi(now)} millimetriä.`}`} />
      <Slider label={`Rako, kun lämpötila on ${fi(s.t0)} °C`} unit="mm" value={s.gap} min={0} max={80} step={1} nudge={5} disabled={solved || !typed} onLive={(gap) => set({ gap }, true)} onDone={(gap) => set({ gap, hot: false, cold: false })} />
      <Slider label="Lämpötila nyt" sym="t" unit="°C" value={s.T} min={WINTER} max={SUMMER} step={1} nudge={5} disabled={!typed} onLive={(T) => set({ T }, true)} onDone={heat} />
      <Fixed items={[`sillan pituus ${fi(s.L)} m`, 'teräs: α = 12 · 10⁻⁶ 1/K']} />
      {!typed && <p className="muted small">Laske ensin. Sitten voit säätää raon ja testata.</p>}
    </>
  )
}
const span = step<Span>({
  text: 'Silta pitenee kesällä ja lyhenee talvella. Siksi sen päähän jätetään rako, [[liikuntasauma]]. Liian kapea rako rikkoo sillan. Turhan leveä rako on vaarallinen liikenteelle.',
  start: { L: 80, t0: 10, gap: 0, T: 10, need: '', hot: false, cold: false, winter: '' },
  tasks: [
    { text: 'Kuinka paljon silta pitenee, kun lämpötila nousee 35 asteeseen?', key: 'need', unit: 'mm' },
    { text: 'Säädä juuri riittävä rako ja testaa se 35 asteessa.', done: (s) => s.hot && enough(s) },
    { text: 'Kokeile myös talvea, −35 °C.', done: (s) => s.cold && enough(s) },
    {
      text: 'Kuinka rako muuttuu, kun lämpötila laskee?',
      key: 'winter',
      options: [
        ['wide', 'Se levenee.'],
        ['narrow', 'Se kapenee.'],
        ['same', 'Se pysyy samana.'],
      ],
    },
  ],
  Scene: SpanScene,
  hint: 'Piteneminen on αl₀Δt. Lämpötilan muutos lasketaan rakennuspäivän lämpötilasta. Muunna tulos millimetreiksi.',
  check: (s) => {
    const d = grows(s, SUMMER)
    return (
      first(
        wrongNumber(s.need, d, d * 0.03, {
          at: 'need',
          unit: 'mm',
          empty: `Kuinka monta astetta silta lämpenee? Se rakennettiin lämpötilassa ${fi(s.t0)} °C.`,
          far: `Laske 12 · 10⁻⁶ 1/K · ${fi(s.L)} m · ${fi(SUMMER - s.t0)} K ja muunna tulos millimetreiksi.`,
          usual: [
            [d / 1000, 'Tämä on metreinä. Muunna se millimetreiksi.', d * 0.00003],
            [longer(ALPHA.steel, s.L, SUMMER) * 1000, 'Käytit loppulämpötilaa. Kaavassa on lämpötilan **muutos**.', 0.8],
            [longer(ALPHA.steel, s.L, SUMMER - WINTER) * 1000, 'Tämä on ero talven ja kesän välillä. Silta rakennetaan kuitenkin lämpötilassa ' + fi(s.t0) + ' °C.', 1],
          ],
        }),
        s.gap < d - 0.05 && { ok: false, say: `Rako on ${fi(s.gap)} mm. Mitä sillalle tapahtuu, kun lämpötila on 35 °C?` },
        s.gap > d + 5 && { ok: false, say: `Rako ${fi(s.gap)} mm riittää, mutta se on turhan leveä. Mikä on pienin rako, joka riittää?` },
        !s.hot && { ok: false, say: 'Nosta nyt lämpötila 35 asteeseen ja katso, mahtuuko silta.' },
        !s.cold && { ok: false, say: 'Hyvä. Kokeile vielä talvea: laske lämpötila −35 asteeseen.' },
        wrongChoice(s.winter, 'wide', { at: 'winter', empty: 'Vertaa raon leveyttä lämpötiloissa 35 °C ja −35 °C.', wrong: { narrow: 'Lyheneekö vai piteneekö silta pakkasessa?', same: 'Lue raon leveys kahdessa lämpötilassa.' } }),
      ) ?? { ok: true, say: `Silta pitenee ${fi(d)} mm, joten rako ${fi(s.gap)} mm riittää. Pakkasessa rako on ${fi(s.gap - grows(s, WINTER))} mm.` }
    )
  },
  solve: (s) => ({ ...s, gap: Math.ceil(grows(s, SUMMER) - 0.05), T: WINTER, need: fi(grows(s, SUMMER)), hot: true, cold: true, winter: 'wide' }),
  vary: (n) => [{ L: 110, t0: 5, T: 5 }, { L: 60, t0: -5, T: -5 }, { L: 140, t0: 15, T: 15 }][(n - 1) % 3],
  after: (s) => {
    const d = grows(s, SUMMER)
    return `$$\\Delta l=\\alpha l_0\\Delta t$$\n\n$$\\Delta l=12\\cdot10^{-6}\\cdot${tex(s.L)}\\cdot${tex(SUMMER - s.t0)}\\ \\mathrm m\\approx${tex(d / 1000, 3)}\\ \\mathrm m$$\n\nSe on noin ${fi(d)} mm.\n\nTalvella silta lyhenee ja rako levenee. Siksi liikuntasaumassa on usein kumia tai metallikampa, jonka yli autot ajavat.\n\nBetonin ja teräksen kertoimet ovat melkein samat. Siksi teräsbetoni ei halkea, kun lämpötila muuttuu.`
  },
  limits: { L: [10, 500], t0: [-20, 30], gap: [0, 80], T: [-35, 35] },
})

// ------------------------------------------------------------------ 3 · a strip that switches a fan on
type Strip = { T: number; gap: number; warm: boolean; guess: string; outer: string; cold: string; set: boolean }
const WISH = 90
const turnOf = (T: number) => bent(ALPHA.al, ALPHA.steel, 100, 1, T - 20)
const drop = (T: number) => (turnOf(T) * 100) / 2
const starts = (gap: number) => 20 + gap / drop(21)
function StripScene({ s, set, solved }: SceneProps<Strip>) {
  const on = drop(s.T) >= s.gap - 1e-6
  const ready = solved || s.warm
  return (
    <>
      <StripView T={s.T} turn={turnOf(s.T)} drop={drop(s.T)} gap={ready ? s.gap : undefined} on={ready && on} label={`Kaksoismetalliliuska, alumiini ylhäällä ja teräs alhaalla. Lämpötila on ${fi(s.T)} astetta. Liuska ${s.T > 22 ? 'taipuu alaspäin' : s.T < 18 ? 'taipuu ylöspäin' : 'on suora'}.${ready ? ` Tuuletin on ${on ? 'päällä' : 'pois päältä'}.` : ''}`} />
      <Slider label="Lämpötila" sym="t" unit="°C" value={s.T} min={-30} max={140} step={1} nudge={10} disabled={!s.guess && !solved} onLive={(T) => set({ T }, true)} onDone={(T) => set({ T, warm: s.warm || T >= 80 })} />
      {ready && <Slider label="Koskettimen etäisyys liuskasta" unit="mm" value={s.gap} min={1} max={10} step={0.1} nudge={0.5} digits={1} disabled={solved} {...moves(set, 'gap')} />}
      {ready && <Readings items={[{ label: 'Tuuletin', value: on ? 'päällä' : 'pois päältä', tone: on ? 'good' : undefined }]} />}
    </>
  )
}
const strip = step<Strip>({
  text: '[[kaksoismetalli|Kaksoismetallissa]] on kaksi metallia tiukasti kiinni toisissaan. Ylhäällä on alumiini, alhaalla teräs. Alumiini laajenee enemmän. Mitä liuskalle tapahtuu, kun se lämpenee?',
  start: { T: 20, gap: 2, warm: false, guess: '', outer: '', cold: '', set: false },
  tasks: [
    {
      text: 'Ennusta: mihin suuntaan liuska taipuu lämmitettäessä?',
      key: 'guess',
      options: [
        ['up', 'ylöspäin'],
        ['down', 'alaspäin'],
        ['none', 'Se ei taivu.'],
      ],
      lock: (s) => s.warm,
    },
    { text: 'Lämmitä liuska vähintään 80 asteeseen.', done: (s) => s.warm },
    {
      text: 'Kumpi metalli on silloin kaaren ulkoreunalla?',
      key: 'outer',
      options: [
        ['al', 'alumiini, koska se pitenee enemmän'],
        ['steel', 'teräs, koska se pitenee vähemmän'],
      ],
    },
    {
      text: 'Mihin suuntaan liuska taipuu pakkasessa? Voit kokeilla.',
      key: 'cold',
      options: [
        ['up', 'ylöspäin'],
        ['down', 'alaspäin'],
        ['none', 'Se ei taivu.'],
      ],
    },
    { text: 'Tuulettimen pitää käynnistyä, kun lämpötila on 90 °C. Säädä kosketin sopivalle etäisyydelle.', done: (s) => near(starts(s.gap), WISH, 3) },
  ],
  Scene: StripScene,
  hint: 'Kaaressa ulkoreuna on pidempi kuin sisäreuna. Kumpi metalli tarvitsee enemmän tilaa?',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.warm) return { ok: false, say: 'Nosta lämpötila vähintään 80 asteeseen ja katso liuskaa.' }
    const at = starts(s.gap)
    return (
      first(
        wrongChoice(s.outer, 'al', { at: 'outer', empty: 'Katso kaarta: kumpi metalli kulkee pidemmän matkan?', wrong: { steel: 'Ulkoreuna on kaaren **pidempi** reuna. Kumpi metalli pitenee enemmän?' } }),
        wrongChoice(s.cold, 'up', { at: 'cold', empty: 'Laske lämpötila alle 20 asteen ja katso liuskaa.', wrong: { down: 'Pakkasessa molemmat lyhenevät. Kumpi lyhenee enemmän?', none: 'Kokeile lämpötilaa −30 °C. Onko liuska suora?' } }),
        !near(at, WISH, 3) && { ok: false, say: at < WISH ? `Nyt tuuletin käynnistyy jo ${fi(at)} asteessa. Pitääkö kosketin siirtää lähemmäs vai kauemmas?` : `Nyt tuuletin käynnistyy vasta ${fi(at)} asteessa. Pitääkö kosketin siirtää lähemmäs vai kauemmas?` },
      ) ?? { ok: true, say: `Liuska taipuu alaspäin, koska alumiini pitenee enemmän. Kun kosketin on ${fi(s.gap, 1)} mm:n päässä, tuuletin käynnistyy noin ${fi(at)} asteessa.${s.guess === 'down' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, T: 95, warm: true, guess: s.guess || 'down', outer: 'al', cold: 'up', gap: Number(drop(WISH).toFixed(1)) }),
  after:
    'Metallit ovat kiinni toisissaan, joten ne eivät voi pidentyä eri verran suorina. Liuska taipuu niin, että enemmän laajeneva metalli on **ulkoreunalla**.\n\nPakkasessa alumiini lyhenee enemmän. Silloin se on sisäreunalla, ja liuska taipuu toiseen suuntaan.\n\nKaksoismetallia käytetään termostaateissa ja vedenkeittimissä: liuska avaa tai sulkee virtapiirin oikeassa lämpötilassa. Sähköä ei tarvita lämpötilan mittaamiseen.',
  limits: { T: [-30, 140], gap: [1, 10] },
})

// ------------------------------------------------------------------ 4 · the hole in a ring
type Ring = { hole: number; shaft: number; T: number; seen: boolean; inside: boolean; guess: string; t: string; tight: string }
const wide = (s: Pick<Ring, 'hole'>, T: number) => s.hole + longer(ALPHA.steel, s.hole, T - 20)
const least = (s: Pick<Ring, 'hole' | 'shaft'>) => 20 + (s.shaft / s.hole - 1) / ALPHA.steel
function RingScene({ s, set, solved }: SceneProps<Ring>) {
  const d = wide(s, s.T)
  const fits = d >= s.shaft - 1e-6
  const known = solved || about(num(s.t, '°C'), least(s), 0.03)
  return (
    <>
      <RingView T={s.T} d={d} shaft={s.shaft} inside={s.inside} label={`Teräsrengas, lämpötila ${fi(s.T)} astetta. Reiän halkaisija on ${fi(d, 2)} millimetriä ja akselin ${fi(s.shaft, 2)} millimetriä. ${s.inside ? 'Akseli on renkaassa.' : fits ? 'Akseli mahtuu.' : 'Akseli ei mahdu.'}`} />
      <Slider label="Renkaan lämpötila" sym="t" unit="°C" value={s.T} min={20} max={260} step={1} nudge={10} disabled={(!s.guess && !solved) || s.inside} onLive={(T) => set({ T }, true)} onDone={(T) => set({ T, seen: s.seen || T >= 80 })} />
      <div className="sim-row spread">
        <button type="button" className="btn small" disabled={!fits || s.inside || !known} onClick={() => set({ inside: true })}>
          Työnnä akseli renkaaseen
        </button>
        <span className="muted small">{s.inside ? 'Akseli on paikallaan.' : fits ? 'Reikä on tarpeeksi suuri.' : 'Reikä on liian pieni.'}</span>
      </div>
      <Fixed items={['erot on piirretty hyvin suuriksi', 'teräs: α = 12 · 10⁻⁶ 1/K']} />
    </>
  )
}
const ring = step<Ring>({
  text: 'Teräsrengas pitää saada akselin ympärille, mutta reikä on hieman liian pieni. Mitä reiälle tapahtuu, kun rengasta lämmitetään?',
  start: { hole: 40, shaft: 40.05, T: 20, seen: false, inside: false, guess: '', t: '', tight: '' },
  tasks: [
    {
      text: 'Ennusta: mitä reiälle tapahtuu, kun rengas lämpenee?',
      key: 'guess',
      options: [
        ['small', 'Se pienenee, koska metalli laajenee joka suuntaan.'],
        ['large', 'Se suurenee.'],
        ['same', 'Se pysyy samana.'],
      ],
      lock: (s) => s.seen,
    },
    { text: 'Lämmitä rengasta vähintään 80 asteeseen ja lue reiän halkaisija.', done: (s) => s.seen },
    { text: 'Laske, mihin lämpötilaan rengas pitää vähintään lämmittää, jotta akseli mahtuu siihen.', key: 't', unit: '°C' },
    { text: 'Lämmitä rengas ja työnnä akseli sisään.', done: (s) => s.inside },
    {
      text: 'Miksi liitos on tiukka, kun rengas on jäähtynyt?',
      key: 'tight',
      options: [
        ['shrink', 'Rengas supistuu ja puristaa akselia.'],
        ['weld', 'Metallit sulavat yhteen.'],
        ['grow', 'Akseli laajenee, kun rengas jäähtyy.'],
      ],
    },
  ],
  Scene: RingScene,
  hint: 'Reikä laajenee samalla tavalla kuin samankokoinen metallilevy. Käytä kaavaa Δl = αl₀Δt, jossa l₀ on reiän halkaisija.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.seen) return { ok: false, say: 'Lämmitä rengasta vähintään 80 asteeseen. Mitä reiän halkaisija tekee?' }
    const T = least(s)
    const gap = s.shaft - s.hole
    return (
      first(
        wrongNumber(s.t, T, 3, {
          at: 't',
          unit: '°C',
          empty: `Reiän pitää kasvaa ${fi(gap, 2)} mm. Ratkaise kaavasta lämpötilan muutos.`,
          far: `Laske Δt = ${fi(gap, 2)} mm : (12 · 10⁻⁶ 1/K · ${fi(s.hole, 2)} mm). Lisää se alkulämpötilaan 20 °C.`,
          usual: [
            [T - 20, 'Tämä on lämpötilan **muutos**. Mikä renkaan lämpötila on silloin?'],
            [T - 40, 'Vähensit alkulämpötilan. Pitääkö se lisätä?'],
          ],
        }),
        !s.inside && { ok: false, say: 'Laskit oikein. Lämmitä rengas nyt tarpeeksi kuumaksi ja työnnä akseli sisään.' },
        wrongChoice(s.tight, 'shrink', { at: 'tight', empty: 'Mitä renkaan reiälle tapahtuu, kun rengas jäähtyy?', wrong: { weld: 'Teräs sulaa vasta noin 1500 asteessa. Kuinka kuuma rengas oli?', grow: 'Rengas luovuttaa hieman lämpöä akselille. Mutta mitä reiän koolle tapahtuu, kun rengas jäähtyy?' } }),
      ) ?? { ok: true, say: `Reikä suurenee, kun rengas lämpenee. Akseli mahtuu, kun rengas on vähintään ${fi(T)} °C.${s.guess === 'large' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, T: Math.ceil(least(s)) + 2, seen: true, inside: true, guess: s.guess || 'large', t: fi(least(s)), tight: 'shrink' }),
  vary: (n) => [{ hole: 30, shaft: 30.05 }, { hole: 60, shaft: 60.07 }, { hole: 25, shaft: 25.04 }][(n - 1) % 3],
  after: (s) => {
    const gap = s.shaft - s.hole
    return `Ajattele, että reiässä olisi samaa metallia. Lämmitettäessä se kasvaisi yhtä paljon kuin muu levy. Siksi reikäkin kasvaa.\n\n$$\\Delta l=\\alpha l_0\\Delta t\\quad\\Rightarrow\\quad\\Delta t=\\frac{\\Delta l}{\\alpha l_0}$$\n\n$$\\Delta t=\\frac{${tex(gap, 2)}\\ \\mathrm{mm}}{12\\cdot10^{-6}\\cdot${tex(s.hole)}\\ \\mathrm{mm}}\\ \\mathrm K\\approx${tex(least(s) - 20)}\\ \\mathrm K$$\n\n$$t=20\\ ^\\circ\\mathrm C+${tex(least(s) - 20)}\\ ^\\circ\\mathrm C\\approx${tex(least(s))}\\ ^\\circ\\mathrm C$$\n\nNäin kiinnitetään esimerkiksi junan pyörän teräsrenkaat. Sama temppu avaa hillopurkin: lämmin vesi laajentaa kannen.`
  },
  limits: { hole: [10, 200], shaft: [10, 201], T: [20, 260] },
})

// ------------------------------------------------------------------ 5 · a full tank in the sun
type Tank = { V: number; t0: number; t1: number; T: number; fill: number; over: string; dense: string }
const MOST = (s: Tank) => s.V / (1 + PETROL * (s.t1 - s.t0))
const spill = (s: Tank, V = s.V) => Math.max(0, V + more(PETROL, V, s.t1 - s.t0) - s.V)
const safe = (s: Tank) => s.fill <= MOST(s) + 1e-6 && s.fill >= MOST(s) - 1
function TankScene({ s, set, solved }: SceneProps<Tank>) {
  const V = s.fill * (1 + PETROL * (s.T - s.t0))
  const over = Math.max(0, V - s.V)
  const typed = solved || !!s.over.trim()
  const known = solved || about(num(s.over, 'l'), spill(s), 0.03)
  return (
    <>
      <PetrolTank V={V} full={s.V} T={s.T} spilt={over} label={`Bensatankki, tilavuus ${fi(s.V)} litraa. Bensiiniä tankattiin ${fi(s.fill, 1)} litraa. Lämpötila on ${fi(s.T)} astetta. ${over > 0 ? 'Bensiiniä valuu yli.' : 'Bensiini mahtuu tankkiin.'}`} />
      <Slider label="Bensiinin lämpötila" sym="t" unit="°C" value={s.T} min={s.t0} max={s.t1} step={1} nudge={2} disabled={!typed} {...moves(set, 'T')} />
      <Slider label={`Tankataan ${fi(s.t0)}-asteista bensiiniä`} unit="l" value={s.fill} min={s.V - 8} max={s.V} step={0.1} nudge={0.5} digits={1} disabled={solved || !known} {...moves(set, 'fill')} />
      <Readings
        items={[
          { label: 'Bensiinin tilavuus nyt', value: known ? `${fi(V, 2)} l` : '? l' },
          { label: 'Valunut yli', value: known ? `${fi(over, 2)} l` : '? l', tone: known && over > 0.005 ? 'bad' : undefined },
        ]}
      />
      <Fixed items={[`tankki ${fi(s.V)} l`, 'bensiini: γ = 0,95 · 10⁻³ 1/K']} />
      {!typed && <p className="muted small">Laske ensin. Sitten voit lämmittää tankkia ja tarkistaa.</p>}
    </>
  )
}
const tank = step<Tank>({
  text: 'Tankki täytetään aivan täyteen. Bensiini tulee viileästä maanalaisesta säiliöstä. Sitten auto jää aurinkoon. Neste laajenee kaikkiin suuntiin: $\\Delta V=\\gamma V_0\\Delta t$.',
  start: { V: 60, t0: 8, t1: 32, T: 8, fill: 60, over: '', dense: '' },
  tasks: [
    { text: 'Kuinka paljon bensiiniä valuu yli, kun se lämpenee kuumimpaan lämpötilaan?', key: 'over', unit: 'l' },
    { text: 'Tankkaa vähemmän: säädä suurin määrä, joka ei valu yli kuumanakaan.', done: safe },
    {
      text: 'Bensiinin massa ei muutu, kun se lämpenee. Mitä sen tiheydelle tapahtuu?',
      key: 'dense',
      options: [
        ['up', 'Se kasvaa.'],
        ['down', 'Se pienenee.'],
        ['same', 'Se pysyy samana.'],
      ],
    },
  ],
  Scene: TankScene,
  hint: 'Laske tilavuuden muutos: γ kertaa alkutilavuus kertaa lämpötilan muutos.',
  check: (s) => {
    const over = spill(s)
    return (
      first(
        wrongNumber(s.over, over, over * 0.03, {
          at: 'over',
          unit: 'l',
          empty: `Bensiini lämpenee ${fi(s.t0)} asteesta ${fi(s.t1)} asteeseen. Kuinka paljon sen tilavuus kasvaa?`,
          far: `Laske 0,95 · 10⁻³ 1/K · ${fi(s.V)} l · ${fi(s.t1 - s.t0)} K.`,
          usual: [
            [more(PETROL, s.V, s.t1), 'Käytit loppulämpötilaa. Kaavassa on lämpötilan **muutos**.', 0.03],
            [s.V + over, 'Tämä on bensiinin uusi tilavuus. Kuinka paljon tulee yli?', 0.2],
            [over * 1000, 'Tarkista kymmenen potenssi: 0,95 · 10⁻³ on 0,00095.', 50],
          ],
        }),
        s.fill > MOST(s) + 1e-6 && { ok: false, say: 'Laskit oikein. Tankkaa nyt vähemmän ja lämmitä tankki. Valuuko vielä yli?' },
        s.fill < MOST(s) - 1 && { ok: false, say: 'Mitään ei valu yli, mutta tankkiin mahtuisi enemmän. Etsi suurin määrä.' },
        wrongChoice(s.dense, 'down', { at: 'dense', empty: 'Tiheys on massa jaettuna tilavuudella. Kumpi niistä muuttuu?', wrong: { up: 'Tilavuus kasvaa ja massa pysyy samana. Mitä osamäärälle m : V tapahtuu?', same: 'Sama massa vie enemmän tilaa. Pysyykö m : V samana?' } }),
      ) ?? { ok: true, say: `Yli valuu ${fi(over, 2)} l. Jos tankkaat enintään ${fi(MOST(s), 1)} l, kaikki mahtuu tankkiin.` }
    )
  },
  solve: (s) => ({ ...s, T: s.t1, fill: Math.floor(MOST(s) * 10) / 10, over: fi(spill(s), 2), dense: 'down' }),
  vary: (n) => [{ V: 45, t0: 10, t1: 36, T: 10, fill: 45 }, { V: 70, t0: 6, t1: 28, T: 6, fill: 70 }, { V: 55, t0: 12, t1: 40, T: 12, fill: 55 }][(n - 1) % 3],
  after: (s) =>
    `$$\\Delta V=\\gamma V_0\\Delta t$$\n\n$$\\Delta V=0{,}95\\cdot10^{-3}\\cdot${tex(s.V)}\\cdot${tex(s.t1 - s.t0)}\\ \\mathrm l\\approx${tex(spill(s), 2)}\\ \\mathrm l$$\n\nTässä $\\gamma$ on [[tilavuuden lämpötilakerroin]]. Kiinteille aineille $\\gamma\\approx3\\alpha$, koska kappale laajenee kolmeen suuntaan. Nesteet laajenevat paljon enemmän.\n\nMyös tankki laajenee, mutta hyvin vähän. Oikeissa tankeissa on tyhjää tilaa laajenemista varten.\n\nTiheys pienenee, kun aine lämpenee. Siksi lämmin vesi ja lämmin ilma nousevat ylös.`,
  limits: { V: [10, 200], t0: [-10, 20], t1: [21, 60], T: [-10, 60], fill: [2, 200] },
})

// ------------------------------------------------------------------ 6 · why does a lake freeze from the top?
type Pond = { ran: boolean; t: number; guess: string; peak: string; why: string }
const WEEKS = 8
function PondScene({ s, set, solved }: SceneProps<Pond>) {
  const film = useMemo(() => lakeFilm(12, -8, WEEKS), [])
  const run = useRun({ end: WEEKS, at: s.ran ? WEEKS : 0, onEnd: () => set({ ran: true }) })
  const now = film[Math.min(film.length - 1, Math.round(run.t * 10))]
  const bottom = now.layers[now.layers.length - 1]
  return (
    <>
      <LakeView layers={now.layers} ice={now.ice} air={-8} label={`Järvi, kun pakkasta on kestänyt ${fi(run.t, 1)} viikkoa. Pinnalla vesi on ${fi(now.layers[0], 1)} astetta ja pohjalla ${fi(bottom, 1)} astetta. Jäätä on ${fi(now.ice * 100)} senttimetriä.`} />
      <RunBar run={run} step={0.2} unit="viikkoa" speak="viikkoa" disabled={!s.guess && !solved} />
      <MeasurePlot x={{ max: 12, sym: 't', unit: '°C', ticks: [0, 2, 4, 6, 8, 10, 12] }} y={{ min: 999.4, max: 1000, sym: 'ρ', unit: 'kg/m³', ticks: [999.4, 999.6, 999.8, 1000], digits: 1 }} cursor={undefined} height={216} label={`Kuvaaja: veden tiheys lämpötilan funktiona. Lämpötilassa ${fi(s.t, 1)} astetta tiheys on ${fi(density(s.t), 2)} kilogrammaa kuutiometrissä.`}>
        {(X, Y) => (
          <>
            <path className="line fit" d={curve(density, 0, 12, X, Y)} />
            <path className="line part" d={`M${X(s.t)} ${Y(999.4)}V${Y(density(s.t))}H${X(0)}`} />
            <circle className="dot read" cx={X(s.t)} cy={Y(density(s.t))} r={6.5} />
          </>
        )}
      </MeasurePlot>
      <Slider label="Lue kuvaajaa: lämpötila" sym="t" unit="°C" value={s.t} min={0} max={12} step={0.5} nudge={0.5} digits={1} {...moves(set, 't')} />
      <Readings items={[{ label: 'Veden tiheys', value: `${fi(density(s.t), 2)} kg/m³` }]} />
    </>
  )
}
const pond = step<Pond>({
  text: 'Useimmat aineet ovat sitä tiheämpiä, mitä kylmempiä ne ovat. Vesi on poikkeus. Seuraa järveä, kun ulkona on pakkasta.',
  start: { ran: false, t: 12, guess: '', peak: '', why: '' },
  tasks: [
    {
      text: 'Ennusta: missä talvisen järven vesi on lämpimintä?',
      key: 'guess',
      options: [
        ['top', 'heti jään alla'],
        ['bottom', 'pohjalla'],
        ['same', 'Se on kaikkialla 0 °C.'],
      ],
      lock: (s) => s.ran,
    },
    { text: 'Anna kahdeksan viikon kulua.', done: (s) => s.ran },
    { text: 'Missä lämpötilassa vesi on tiheintä? Lue kuvaajasta.', key: 'peak', unit: '°C' },
    {
      text: 'Miksi järvi jäätyy pinnalta eikä pohjasta?',
      key: 'why',
      options: [
        ['light', 'Alle 4-asteinen vesi on kevyempää, joten se jää pinnalle.'],
        ['sink', 'Kylmin vesi vajoaa aina pohjalle.'],
        ['ground', 'Maa lämmittää järveä alhaalta.'],
      ],
    },
  ],
  Scene: PondScene,
  hint: 'Tiheä vesi vajoaa. Etsi kuvaajan huippu: missä lämpötilassa tiheys on suurin?',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.ran) return { ok: false, say: 'Käynnistä koe ja anna kahdeksan viikon kulua.' }
    return (
      first(
        wrongNumber(s.peak, 4, 0.5, {
          at: 'peak',
          unit: '°C',
          empty: 'Siirrä kuvaajan pistettä. Missä kohdassa tiheys on suurin?',
          far: 'Etsi kuvaajan korkein kohta ja lue sen lämpötila vaaka-akselilta.',
          usual: [[12, 'Vertaa tiheyttä 12 asteessa ja 6 asteessa. Kumpi on suurempi?']],
        }),
        wrongChoice(s.why, 'light', { at: 'why', empty: 'Mitä tapahtuu pintavedelle, kun se jäähtyy 4 asteesta 0 asteeseen?', wrong: { sink: 'Vertaa kuvaajasta tiheyksiä lämpötiloissa 0 °C ja 4 °C. Kumpi vesi vajoaa?', ground: 'Mallissa maa ei lämmitä järveä, ja silti se jäätyi pinnalta. Mitä tiheys tekee?' } }),
      ) ?? { ok: true, say: `Vesi on tiheintä noin 4 asteessa, ja se vajoaa pohjalle. Kylmempi vesi jää pinnalle ja jäätyy.${s.guess === 'bottom' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, ran: true, t: 4, guess: s.guess || 'bottom', peak: '4', why: 'light' }),
  after:
    'Syksyllä pintavesi jäähtyy, tihenee ja vajoaa. Näin koko järvi sekoittuu, kunnes kaikki vesi on noin 4-asteista.\n\nSen jälkeen pintavesi jäähtyy vielä, mutta nyt siitä tulee **kevyempää**. Se jää pinnalle ja jäätyy. Jää kelluu, koska sen tiheys on vain noin 917 kg/m³.\n\nJää suojaa järveä pakkaselta. Pohjalla on 4-asteista vettä, ja kalat selviävät talvesta.\n\nSama ilmiö rikkoo putkia: vesi laajenee jäätyessään noin 9 %.',
  limits: { t: [0, 12] },
})

// ------------------------------------------------------------------ everything free
type Free = { of: Solid; l: number; T: number }
function FreeScene({ s, set }: SceneProps<Free>) {
  const d = longer(ALPHA[s.of], s.l, s.T - 20) * 1000
  return (
    <>
      <RodBench l={s.l} d={d} T={s.T} most={5} label={`Tanko: ${METAL[s.of].name}, ${fi(s.l, 2)} metriä. Se on pidentynyt ${fi(d, 2)} millimetriä.`} />
      <MeasurePlot x={{ min: 20, max: 320, sym: 't', unit: '°C', ticks: [20, 80, 140, 200, 260, 320] }} y={{ max: 16, sym: 'Δl', unit: 'mm', ticks: [0, 4, 8, 12, 16] }} cursor={[s.T, d]} height={236} label="Kuvaaja: neljän aineen piteneminen lämpötilan funktiona.">
        {(X, Y) =>
          (Object.keys(METAL) as Solid[]).map((k) => (
            <path key={k} className={`line ${k === s.of ? 'fit' : 'part'}`} d={`M${X(20)} ${Y(0)}L${X(320)} ${Y(longer(ALPHA[k], s.l, 300) * 1000)}`} />
          ))
        }
      </MeasurePlot>
      <div className="sim-row spread">
        <Toggle label="Aine" value={s.of} options={(Object.keys(METAL) as Solid[]).map((k) => [k, METAL[k].name])} onPick={(of) => set({ of })} />
      </div>
      <Slider label="Alkupituus" sym="l" unit="m" value={s.l} min={0.2} max={2} step={0.1} digits={1} {...moves(set, 'l')} />
      <Slider label="Lämpötila" sym="t" unit="°C" value={s.T} min={20} max={320} step={5} nudge={20} {...moves(set, 'T')} />
    </>
  )
}

export default {
  terms: TERMS['fy3-laajeneminen'],
  steps: { tanko: rod, silta: span, liuska: strip, reika: ring, bensa: tank, jarvi: pond },
  free: {
    text: 'Vertaa neljää ainetta. Kokeile: kuinka pitkä alumiinitanko pitenee yhtä paljon kuin kahden metrin terästanko?',
    start: { of: 'al', l: 1, T: 120 },
    Scene: FreeScene,
  },
  remember: [
    'Pituus: $\\Delta l=\\alpha l_0\\Delta t$. Tilavuus: $\\Delta V=\\gamma V_0\\Delta t$.',
    'Kaavassa on lämpötilan muutos, ei loppulämpötila.',
    'Reikä suurenee, kun levy lämpenee.',
    'Kaksoismetallissa enemmän laajeneva metalli on lämpimänä ulkoreunalla.',
    'Kun aine lämpenee, sen tiheys pienenee. Vesi on poikkeus: se on tiheintä noin 4 °C:ssa.',
  ],
  limits: 'Pituuden muutokset ovat niin pieniä, että kuvissa ne on piirretty paljon suuremmiksi. Kertoimet ovat vakioita vain, kun lämpötila ei muutu kovin paljon. Järven malli ei ota huomioon tuulta, virtauksia eikä maasta tulevaa lämpöä.',
} satisfies Lesson
