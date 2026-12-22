import { fi, tex } from '../../format'
import { behind, CONCRETE, mu, radon, rate, shortest, thickness, through, tube, TUNGSTEN, WEIGHT, type Ray, type Wall } from '../../physics/shield'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, moves, Readings, RunBar, Slider, Toggle } from '../../player/Controls'
import { curve } from '../../player/Svg'
import { useRun } from '../../player/useRun'
import { MeasurePlot, Record } from '../../scenes/bench'
import { BeamView, HouseView, LOOK, TissueView, WorkerView, XrayView } from '../../scenes/shield'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

const SIGN: { [k in Ray]: string } = { a: 'α', b: 'β', g: 'γ' }
const RAYS: Ray[] = ['a', 'b', 'g']

// ------------------------------------------------------------------ 1 · what gets through
type Pass = { src: string; wall: string; got: string[]; guess: string; x: string; xs: string; why: string }
const PLATES: Wall[] = ['paper', 'alu', 'lead']
const six = (got: string[]) => RAYS.flatMap((r) => ['paper', 'alu'].map((w) => `${r}-${w}`)).filter((k) => got.includes(k)).length
function PassScene({ s, set, solved }: SceneProps<Pass>) {
  const ray = (s.src === 'x' ? s.x : s.src) as Ray
  const wall = s.wall as Wall
  const share = through(ray, wall)
  const key = `${s.src}-${wall}`
  const run = useRun({ end: 3, rate: 1, onEnd: () => set({ got: s.got.includes(key) || wall === 'none' ? s.got : [...s.got, key] }) })
  const change = (patch: Partial<Pass>) => {
    run.seek(0)
    set(patch)
  }
  return (
    <>
      <BeamView ray={ray} hidden={s.src === 'x'} name={s.src === 'x' ? 'X' : SIGN[ray]} share={share} thick={LOOK[wall].thick} look={wall} t={run.t} shown={run.t >= 2.5 ? `${fi(100 * share)} %` : '–'} plate={LOOK[wall].name} label={`Lähde ${s.src === 'x' ? 'X' : SIGN[ray]}${wall === 'none' ? ' ilman levyä' : ` ja levy: ${LOOK[wall].name}`}. ${run.t >= 2.5 ? `Säteilystä ${fi(100 * share)} prosenttia tulee läpi.` : ''}`} />
      <RunBar run={run} digits={1} disabled={!s.guess} />
      <div className="sim-row spread">
        <Toggle label="Lähde" value={s.src} options={[...RAYS.map((r) => [r, SIGN[r]] as [string, string]), ['x', 'X']]} disabled={!s.guess} onPick={(src) => change({ src })} />
        <Toggle
          label="Levy"
          value={wall}
          options={[
            ['none', 'ei levyä'],
            ['paper', 'paperi'],
            ['alu', 'alumiini'],
            ['lead', 'lyijy'],
          ]}
          disabled={!s.guess}
          onPick={(w) => change({ wall: w })}
        />
      </div>
      <div className="sim-data">
        <div className="sim-data-box">
          <table className="sim-table" aria-label="Kuinka monta prosenttia säteilystä tulee läpi">
            <thead>
              <tr>
                <th scope="col">läpi (%)</th>
                <th scope="col">paperi</th>
                <th scope="col">alumiini</th>
                <th scope="col">lyijy</th>
              </tr>
            </thead>
            <tbody>
              {(['a', 'b', 'g', 'x'] as const).map((r) => (
                <tr key={r}>
                  <th scope="row">{r === 'x' ? 'X' : SIGN[r]}</th>
                  {PLATES.map((w) => (
                    <td key={w}>{s.got.includes(`${r}-${w}`) || solved ? fi(100 * through((r === 'x' ? s.x : r) as Ray, w)) : '–'}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  )
}
const pass = step<Pass>({
  text: '[[ionisoiva säteily|Ionisoiva säteily]] irrottaa elektroneja atomeista. α-, β- ja γ-säteily ovat ionisoivia. Näkyvän valon ja puhelimen fotoneilla on siihen liian vähän energiaa. Tutki, mikä pysäyttää säteilyn.',
  start: { src: 'a', wall: 'none', got: [], guess: '', x: 'b', xs: '', why: '' },
  tasks: [
    {
      text: 'Ennusta: mikä säteily pysähtyy jo paperiin?',
      key: 'guess',
      options: [
        ['a', 'α'],
        ['b', 'β'],
        ['g', 'γ'],
      ],
      lock: (s) => six(s.got) >= 6,
    },
    { text: 'Mittaa α, β ja γ paperin ja alumiinin läpi.', done: (s) => six(s.got) >= 6 },
    {
      text: 'Lähde X on tuntematon. Testaa sitä samoilla levyillä. Mitä säteilyä se lähettää?',
      key: 'xs',
      options: [
        ['a', 'α'],
        ['b', 'β'],
        ['g', 'γ'],
      ],
    },
    {
      text: 'Miksi α-säteily pysähtyy niin nopeasti?',
      key: 'why',
      options: [
        ['ion', 'Se ionisoi paljon ja menettää energiansa lyhyellä matkalla.'],
        ['light', 'Se on kevyin hiukkanen.'],
        ['weak', 'Sillä ei ole energiaa.'],
      ],
    },
  ],
  Scene: PassScene,
  hint: 'Vertaa lähteen X lukuja taulukon riveihin. Mikä rivi on samanlainen?',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (six(s.got) < 6) return { ok: false, say: `Kuudesta mittauksesta on tehty ${six(s.got)}. Mittaa α, β ja γ paperilla ja alumiinilla.` }
    if (!s.got.includes('x-paper') && !s.got.includes('x-alu')) return { ok: false, at: 'xs', say: 'Valitse lähde X ja mittaa se paperilla ja alumiinilla.' }
    if (!s.got.includes('x-paper') || !s.got.includes('x-alu')) return { ok: false, at: 'xs', say: `Mittaa lähde X vielä ${s.got.includes('x-paper') ? 'alumiinilla' : 'paperilla'}.` }
    return (
      first(
        wrongChoice(s.xs, s.x, { at: 'xs', empty: 'Vertaa riviä X muihin riveihin.', wrong: { a: 'Meneekö α-säteily paperin läpi? Entä X?', b: 'Meneekö β-säteily alumiinin läpi? Entä X?', g: 'Meneekö γ-säteily alumiinin läpi? Entä X?' } }),
        wrongChoice(s.why, 'ion', { at: 'why', empty: 'Mihin hiukkasen energia kuluu matkalla?', wrong: { light: 'α on heliumydin. Onko se kevyt vai raskas verrattuna elektroniin?', weak: 'α-hiukkasella on paljon energiaa, noin 5 MeV. Mihin se kuluu?' } }),
      ) ?? { ok: true, say: `Lähde X lähettää ${SIGN[s.x as Ray]}-säteilyä. α pysähtyy paperiin, β alumiiniin, ja γ vain vaimenee.${s.guess === 'a' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, src: 'x', wall: 'alu', guess: s.guess || 'a', got: [...RAYS, 'x'].flatMap((r) => ['paper', 'alu'].map((w) => `${r}-${w}`)), xs: s.x, why: 'ion' }),
  vary: (n) => [{ x: 'g' }, { x: 'a' }, { x: 'g', src: 'b' }][(n - 1) % 3],
  after:
    '- **α** ionisoi eniten. Paperi tai iho pysäyttää sen.\n- **β** ionisoi vähemmän. Muutama millimetri metallia pysäyttää sen.\n- **γ** ionisoi vähiten. Se ei pysähdy kokonaan, vaan vaimenee.\n\nα-hiukkanen on raskas ja sen varaus on suuri. Se repii elektroneja irti jokaisesta atomista, jonka ohi se kulkee. Siksi sen energia loppuu nopeasti.\n\nγ-fotonilla ei ole varausta. Se voi kulkea pitkään ennen kuin se osuu mihinkään.',
})

// ------------------------------------------------------------------ 2 · the same energy, not the same harm
type Dose = { ray: string; seen: string[]; guess: string; E: number; m: number; D: string; H: string; when: string }
function DoseScene({ s, set, solved }: SceneProps<Dose>) {
  const ray = s.ray as Ray
  const run = useRun({ end: 1, rate: 0.4, onEnd: () => set({ seen: s.seen.includes(ray) ? s.seen : [...s.seen, ray] }) })
  return (
    <>
      <TissueView ray={ray} t={run.t} label={`Soluja. ${SIGN[ray]}-säteily on irrottanut ${Math.round(72 * run.t)} elektronia. ${ray === 'a' ? 'Ne ovat kaikki muutaman solun alueella.' : 'Ne ovat levällään.'}`} />
      <RunBar run={{ ...run, rate: run.rate / 0.4, setRate: (r) => run.setRate(r * 0.4) }} digits={1} scale={2.5} step={0.02} disabled={!s.guess} />
      <div className="sim-row spread">
        <Toggle
          label="Säteily"
          value={ray}
          options={RAYS.map((r) => [r, `${SIGN[r]}-säteily`] as [string, string])}
          disabled={!s.guess || solved}
          onPick={(r) => {
            run.seek(0)
            set({ ray: r })
          }}
        />
        <span className="muted small">{Math.round(72 * run.t)} elektronia irti</span>
      </div>
      <Fixed items={[`keuhkot ${fi(s.m, 2)} kg`, `α-säteilystä ${fi(s.E, 2)} mJ`, 'painotuskerroin: α 20, β 1, γ 1']} />
    </>
  )
}
const dose = step<Dose>({
  text: 'Punainen piste on irrotettu elektroni. Kaikki kolme säteilyä antavat kudokselle saman energian. [[absorboitunut annos|Absorboitunut annos]] on energia kilogrammaa kohti: $D=\\frac{E}{m}$. Sen yksikkö on gray (Gy).',
  start: { ray: 'a', seen: [], guess: '', E: 0.9, m: 1.2, D: '', H: '', when: '' },
  tasks: [
    {
      text: 'Ennusta: energia on sama. Kumpi vahingoittaa kudosta enemmän?',
      key: 'guess',
      options: [
        ['a', 'α-säteily'],
        ['g', 'γ-säteily'],
        ['same', 'yhtä paljon'],
      ],
      lock: (s) => s.seen.includes('a') && s.seen.includes('g'),
    },
    { text: 'Aja koe α-säteilyllä ja γ-säteilyllä. Vertaa pisteitä.', done: (s) => s.seen.includes('a') && s.seen.includes('g') },
    { text: 'Keuhkot saavat α-säteilyä. Arvot ovat kuvan alla. Laske absorboitunut annos.', key: 'D', unit: 'mGy' },
    { text: 'Laske ekvivalenttiannos.', key: 'H', unit: 'mSv' },
    {
      text: 'Milloin α-lähde on erityisen vaarallinen?',
      key: 'when',
      options: [
        ['in', 'kun ainetta on keuhkoissa'],
        ['table', 'kun lähde on pöydällä metrin päässä'],
        ['never', 'ei koskaan, koska paperi pysäyttää sen'],
      ],
    },
  ],
  Scene: DoseScene,
  hint: 'D = E : m. Ekvivalenttiannos on H = painotuskerroin · D. α-säteilyn kerroin on 20.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!(s.seen.includes('a') && s.seen.includes('g'))) return { ok: false, say: `Aja koe loppuun myös ${s.seen.includes('a') ? 'γ' : 'α'}-säteilyllä.` }
    const D = s.E / s.m
    const H = WEIGHT.a * D
    return (
      first(
        wrongNumber(s.D, D, D * 0.02, { at: 'D', unit: 'mGy', empty: 'Jaa energia massalla.', far: `Laske ${fi(s.E, 2)} mJ : ${fi(s.m, 2)} kg.`, usual: [[s.m / s.E, 'Jaoit väärin päin.', 0.02], [s.E * s.m, 'Annos on energia **kilogrammaa kohti**.', 0.02], [D / 1000, 'Tämä on grayna. Kysytään milligraynä.', D / 5e4]] }),
        wrongNumber(s.H, H, H * 0.02, { at: 'H', unit: 'mSv', empty: 'Kerro annos α-säteilyn painotuskertoimella.', far: `Laske 20 · ${fi(D, 2)} mGy.`, usual: [[D, 'Kerroin 1 on β- ja γ-säteilylle. Mikä säteily keuhkoihin osui?', D * 0.02], [D / 20, 'Kerro, älä jaa.', D / 1000]] }),
        wrongChoice(s.when, 'in', { at: 'when', empty: 'Miten α-hiukkanen pääsee elävien solujen luo?', wrong: { table: 'Kuinka pitkälle α-hiukkanen pääsee ilmassa ja ihossa?', never: 'Paperi pysäyttää sen kehon ulkopuolella. Entä jos lähde on kehon sisällä?' } }),
      ) ?? { ok: true, say: `Absorboitunut annos on ${fi(D, 2)} mGy ja ekvivalenttiannos ${fi(H)} mSv.${s.guess === 'a' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, ray: 'a', guess: s.guess || 'a', seen: ['a', 'g'], D: fi(s.E / s.m, 2), H: fi((20 * s.E) / s.m, 1), when: 'in' }),
  vary: (n) => [{ E: 1.2, m: 1 }, { E: 0.66, m: 1.1 }, { E: 1, m: 1.25 }][(n - 1) % 3],
  after: (s) =>
    `$$D=\\frac{E}{m}=\\frac{${tex(s.E, 2)}\\ \\mathrm{mJ}}{${tex(s.m, 2)}\\ \\mathrm{kg}}\\approx${tex(s.E / s.m, 2)}\\ \\mathrm{mGy}$$\n\n[[ekvivalenttiannos|Ekvivalenttiannos]] ottaa huomioon säteilylajin. Sen yksikkö on sievert (Sv):\n\n$$H=20\\cdot${tex(s.E / s.m, 2)}\\ \\mathrm{mGy}\\approx${tex((20 * s.E) / s.m)}\\ \\mathrm{mSv}$$\n\nα-hiukkasen vauriot ovat lähellä toisiaan. DNA voi silloin katketa kokonaan. Solu kuolee tai muuttuu, ja muuttunut solu voi myöhemmin tehdä syövän.\n\nHampaan röntgenkuva antaa noin 0,01 mSv. Suomalaisen annos vuodessa on keskimäärin noin 6 mSv, ja suurin osa siitä tulee radonista.`,
  limits: { E: [0.1, 5], m: [0.5, 5] },
})

// ------------------------------------------------------------------ 3 · half, and half again, in concrete
type Conc = { x: number; half: number; guess: string; pts: { x: number; p: number }[]; found: number; mu: string; share: number; need: string; tested: boolean; stop: string }
function ConcScene({ s, set, solved }: SceneProps<Conc>) {
  const p = 100 * behind(s.x, s.half)
  const right = thickness(s.share / 100, s.half)
  const run = useRun({ end: 60, rate: 1 })
  return (
    <>
      <BeamView ray="g" name="γ" share={behind(s.x, s.half)} thick={s.x * 4} look="concrete" t={run.t} shown={s.guess ? `${fi(p, p < 10 ? 1 : 0)} %` : '?'} plate={s.x ? `betoni ${fi(s.x, 1)} cm` : ''} inside={0.45} label={`γ-lähde ja betoniseinä, jonka paksuus on ${fi(s.x, 1)} senttimetriä. ${s.guess ? `Säteilystä ${fi(p, 1)} prosenttia tulee läpi.` : ''}`} />
      <RunBar run={run} digits={0} disabled={!s.guess} />
      <Slider
        label="Seinän paksuus"
        sym="x"
        unit="cm"
        value={s.x}
        min={0}
        max={35}
        step={0.1}
        nudge={0.5}
        digits={1}
        disabled={!s.guess || solved}
        onLive={(x) => set({ x }, true)}
        onDone={(x) => set({ x, found: Math.abs(100 * behind(x, s.half) - 50) < 1.3 ? x : s.found, tested: s.tested || (!!s.need && Math.abs(x - right) < right * 0.03) })}
      />
      <Record list={s.pts} now={{ x: s.x, p }} by="x" signed set={(pts) => set({ pts })} disabled={!s.guess || solved} />
      <MeasurePlot x={{ max: 36, sym: 'x', unit: 'cm', ticks: [0, 5, 10, 15, 20, 25, 30, 35] }} y={{ max: 105, sym: 'I/I₀', unit: '%', ticks: [0, 25, 50, 75, 100] }} points={s.pts.map((q) => [q.x, q.p] as [number, number])} cursor={s.guess ? [s.x, p] : undefined} height={230} label={`Kuvaaja: läpi tulevan säteilyn osuus seinän paksuuden funktiona. Mittauksia on ${s.pts.length}.`}>
        {(X, Y) => (solved || s.tested) && <path className="line fit" d={curve((x) => 100 * behind(x, s.half), 0, 35.5, X, Y)} />}
      </MeasurePlot>
      <Fixed items={['γ-lähde ja betoni', `läpi saa tulla ${fi(s.share)} %`, `puoliintumispaksuus: ${s.found ? `${fi(s.found, 1)} cm` : 'ei vielä mitattu'}`]} />
    </>
  )
}
const conc = step<Conc>({
  text: 'γ-säteily ei pysähdy kerralla. Jokainen kerros ainetta ottaa siitä osan. [[puoliintumispaksuus|Puoliintumispaksuus]] $d_{1/2}$ on kerros, joka päästää läpi puolet.',
  start: { x: 0, half: CONCRETE, guess: '', pts: [], found: 0, mu: '', share: 5, need: '', tested: false, stop: '' },
  tasks: [
    {
      text: 'Yksi levy päästää läpi puolet säteilystä. Ennusta: paljonko kaksi samanlaista levyä päästää?',
      key: 'guess',
      options: [
        ['none', 'ei yhtään'],
        ['quarter', 'neljäsosan'],
        ['half', 'yhä puolet'],
      ],
      lock: (s) => s.found > 0,
    },
    { text: 'Säädä seinää, kunnes puolet säteilystä tulee läpi.', done: (s) => s.found > 0 },
    { text: 'Laske vaimennuskerroin.', key: 'mu', unit: '1/cm' },
    { text: 'Seinän takana on huone. Kuvan alla on osuus, joka saa tulla läpi. Laske seinän paksuus.', key: 'need', unit: 'cm' },
    { text: 'Kokeile laskemaasi paksuutta.', done: (s) => s.tested },
    {
      text: 'Pysäyttääkö hyvin paksu seinä kaiken γ-säteilyn?',
      key: 'stop',
      options: [
        ['no', 'Ei. Läpi tulee aina pieni osa.'],
        ['yes', 'Kyllä, kun seinä on tarpeeksi paksu.'],
      ],
    },
  ],
  Scene: ConcScene,
  hint: 'μ = ln 2 : d½. Paksuus: x = ln(1 : osuus) : μ. Osuus kirjoitetaan desimaalilukuna.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.found) return { ok: false, say: `Nyt läpi tulee ${fi(100 * behind(s.x, s.half))} %. Säädä seinää, kunnes luku on 50 %.` }
    const m = mu(s.half)
    const x = thickness(s.share / 100, s.half)
    return (
      first(
        wrongNumber(s.mu, m, m * 0.04, { at: 'mu', unit: '1/cm', empty: 'Laske μ = ln 2 : d½.', far: `Laske 0,693 : ${fi(s.found, 1)} cm.`, usual: [[1 / s.half, 'Kaavassa on ln 2, ei ykköstä.', 0.006], [Math.LN2 * s.half, 'Jaa puoliintumispaksuudella, älä kerro.', 0.1]] }),
        wrongNumber(s.need, x, x * 0.03, {
          at: 'need',
          unit: 'cm',
          empty: 'Ratkaise paksuus kaavasta I = I₀ · e^(−μx).',
          far: `Laske ln(1 : ${fi(s.share / 100, 2)}) : ${fi(m, 3)} 1/cm.`,
          usual: [
            [(50 / s.share) * s.half, 'Säteily ei vähene tasaisesti. Jokainen kerros puolittaa sen, mitä on jäljellä.', 0.8],
            [(1 - s.share / 100) * 2 * s.half, 'Säteily ei vähene tasaisesti. Jokainen kerros puolittaa sen, mitä on jäljellä.', 0.05],
            [thickness(1 - s.share / 100, s.half), 'Tämä päästää läpi liikaa. Mikä osuus saa tulla läpi?', 0.1],
            [Math.log10(100 / s.share) / m, 'Käytitkö kymmenkantaista logaritmia? Tarvitaan ln.', 0.06],
          ],
        }),
        !s.tested && { ok: false, say: 'Säädä seinän paksuudeksi laskemasi arvo.' },
        wrongChoice(s.stop, 'no', { at: 'stop', empty: 'Mitä käyrälle tapahtuu, kun paksuus kasvaa?', wrong: { yes: 'Puolet jostakin on aina jotakin. Pääseekö käyrä koskaan nollaan?' } }),
      ) ?? { ok: true, say: `Vaimennuskerroin on ${fi(m, 2)} 1/cm. Seinän pitää olla noin ${fi(x)} cm paksu.${s.guess === 'quarter' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => {
    const x = Math.round(thickness(s.share / 100, s.half) * 10) / 10
    return { ...s, x, guess: s.guess || 'quarter', pts: [0, 1, 2, 3].map((k) => ({ x: k * s.half, p: 100 * 0.5 ** k })), found: s.half, mu: fi(mu(s.half), 3), need: fi(x, 1), tested: true, stop: 'no' }
  },
  vary: (n) => [{ half: 3.9, share: 2 }, { half: 4.6, share: 8 }, { half: 5.8, share: 10 }][(n - 1) % 3],
  after: (s) =>
    `$$I=I_0\\left(\\tfrac12\\right)^{x/d_{1/2}}=I_0e^{-\\mu x}$$\n\n[[vaimennuskerroin|Vaimennuskerroin]] on\n\n$$\\mu=\\frac{\\ln2}{d_{1/2}}=\\frac{0{,}693}{${tex(s.half, 1)}\\ \\mathrm{cm}}\\approx${tex(mu(s.half), 3)}\\ \\tfrac1{\\mathrm{cm}}$$\n\n$$x=\\frac{\\ln(I_0/I)}{\\mu}=\\frac{\\ln(1/${tex(s.share / 100, 2)})}{${tex(mu(s.half), 3)}\\ \\tfrac1{\\mathrm{cm}}}\\approx${tex(thickness(s.share / 100, s.half))}\\ \\mathrm{cm}$$\n\nSama laki kuin radioaktiivisessa hajoamisessa, mutta ajan paikalla on paksuus.\n\nLyijy on tiheämpää kuin betoni. Siksi lyijyä tarvitaan paljon ohuempi kerros.`,
  limits: { x: [0, 35], half: [3, 7], share: [1, 20], found: [0, 35] },
})

// ------------------------------------------------------------------ 4 · time, distance, shield
type Work = { r: number; min: number; glass: boolean; at1: number; one: boolean; two: boolean; guess: string; qr: number; qmin: number; dose: string; plan: boolean; why: string }
const doseOf = (s: Pick<Work, 'at1'>, r: number, min: number, glass = false) => (rate(s.at1, r, glass) * min) / 60
function WorkScene({ s, set, solved }: SceneProps<Work>) {
  const now = rate(s.at1, s.r, s.glass)
  const D = doseOf(s, s.r, s.min, s.glass)
  const put = (patch: Partial<Work>) => {
    const m = { ...s, ...patch }
    set({ ...patch, one: s.one || (!m.glass && Math.abs(m.r - 1) < 0.01), two: s.two || (!!s.guess && !m.glass && Math.abs(m.r - 2) < 0.01), plan: s.plan || (s.two && m.min >= 20 && doseOf(m, m.r, m.min, m.glass) < 2) })
  }
  const told = !!s.guess
  return (
    <>
      <WorkerView r={s.r} glass={s.glass} shown={told || (s.r === 1 && !s.glass) ? `${fi(now, now < 10 ? 1 : 0)} µSv/h` : '?'} label={`Työntekijä on ${fi(s.r, 1)} metrin päässä säteilylähteestä${s.glass ? ', ja välissä on lyijylasi' : ''}. ${told ? `Annosnopeus on ${fi(now, 1)} mikrosievertiä tunnissa.` : ''}`} />
      <div className="sim-sliders">
        <Slider label="Etäisyys" sym="r" unit="m" value={s.r} min={0.5} max={4} step={0.1} digits={1} disabled={!told || solved} onLive={(r) => set({ r }, true)} onDone={(r) => put({ r })} />
        <Slider label="Työn kesto" sym="t" unit="min" value={s.min} min={1} max={60} disabled={!told || solved} onLive={(min) => set({ min }, true)} onDone={(min) => put({ min })} />
      </div>
      <div className="sim-row spread">
        <Toggle
          label="Suoja"
          value={s.glass ? 'glass' : 'none'}
          options={[
            ['none', 'ei suojaa'],
            ['glass', 'lyijylasi'],
          ]}
          disabled={!s.two || solved}
          onPick={(k) => put({ glass: k === 'glass' })}
        />
      </div>
      <Readings
        items={[
          { label: 'Annosnopeus', value: told ? `${fi(now, now < 10 ? 1 : 0)} µSv/h` : '?', tone: 'v' },
          { label: 'Annos', value: told ? `${fi(D, D < 10 ? 1 : 0)} µSv` : '?', tone: D < 2 ? 'good' : 'bad' },
        ]}
      />
      <Fixed items={[`${fi(s.at1)} µSv/h metrin päässä`, `laske: etäisyys ${fi(s.qr, 1)} m, aika ${fi(s.qmin)} min`]} />
    </>
  )
}
const work = step<Work>({
  text: 'Teknikko huoltaa laitetta, jossa on pieni γ-lähde. Säteily leviää joka suuntaan. Annosmittari näyttää, kuinka suuren annoksen työntekijä saa tunnissa.',
  start: { r: 1, min: 40, glass: false, at1: 120, one: true, two: false, guess: '', qr: 3, qmin: 45, dose: '', plan: false, why: '' },
  tasks: [
    {
      text: 'Ennusta: työntekijä menee kaksi kertaa kauemmas. Mitä annosnopeudelle tapahtuu?',
      key: 'guess',
      options: [
        ['half', 'Se puolittuu.'],
        ['quarter', 'Se on neljäsosa.'],
        ['same', 'Se ei muutu.'],
      ],
      lock: (s) => s.two,
    },
    { text: 'Mittaa annosnopeus kahden metrin päässä.', done: (s) => s.two },
    { text: 'Laske työntekijän annos kuvan alla olevilla arvoilla.', key: 'dose', unit: 'µSv' },
    { text: 'Suunnittele työ: se kestää vähintään 20 minuuttia, ja annos on alle 2 mikrosievertiä.', done: (s) => s.plan },
    {
      text: 'Miksi hammashoitaja menee seinän taakse, mutta sinä et?',
      key: 'why',
      options: [
        ['sum', 'Hän ottaa kuvia joka päivä, ja annokset lasketaan yhteen.'],
        ['weak', 'Hänen kehonsa on herkempi.'],
        ['rule', 'Säteily osuu vain häneen.'],
      ],
    },
  ],
  Scene: WorkScene,
  hint: 'Annosnopeus on kääntäen verrannollinen etäisyyden neliöön. Kerro se ajalla tunteina.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.two) return { ok: false, say: 'Siirrä työntekijä kahden metrin päähän ilman suojaa.' }
    const D = doseOf(s, s.qr, s.qmin)
    return (
      first(
        wrongNumber(s.dose, D, D * 0.03, {
          at: 'dose',
          unit: 'µSv',
          empty: 'Laske ensin annosnopeus tällä etäisyydellä.',
          far: `Annosnopeus on ${fi(s.at1)} : ${fi(s.qr, 1)}² µSv/h. Aika on ${fi(s.qmin / 60, 2)} h.`,
          usual: [
            [D * s.qr, 'Etäisyys on kaavassa neliönä.', D * 0.05],
            [rate(s.at1, s.qr), 'Tämä on annos tunnissa. Kuinka kauan työ kestää?', 0.05 * D],
            [D * 60, 'Muunna minuutit tunneiksi.', D],
            [D * s.qr * s.qr, 'Tämä sopisi yhden metrin päähän. Kuinka kaukana työntekijä on?', D * 0.1],
          ],
        }),
        !s.plan && { ok: false, say: `Nyt annos on ${fi(doseOf(s, s.r, s.min, s.glass), 1)} µSv ja työ kestää ${fi(s.min)} min. Mitä kolmesta keinosta et ole vielä käyttänyt: aika, etäisyys, suoja?` },
        wrongChoice(s.why, 'sum', { at: 'why', empty: 'Montako kuvaa sinusta otetaan vuodessa? Entä montako kuvaa hoitaja ottaa?', wrong: { weak: 'Keho on samanlainen. Kuinka usein hoitaja olisi säteilyssä?', rule: 'Säteily osuu juuri sinuun, mutta vain kerran. Entä hoitaja?' } }),
      ) ?? { ok: true, say: `Annos on ${fi(D, 1)} µSv. Aika, etäisyys ja suoja pienentävät annosta.${s.guess === 'quarter' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, r: 2, min: 20, glass: true, one: true, two: true, guess: s.guess || 'quarter', dose: fi(doseOf(s, s.qr, s.qmin), 1), plan: true, why: 'sum' }),
  vary: (n) => [{ qr: 2.5, qmin: 30 }, { qr: 4, qmin: 50 }, { qr: 1.5, qmin: 15 }][(n - 1) % 3],
  after: (s) =>
    `$$\\frac{${tex(s.at1)}\\ \\tfrac{\\mathrm{\\mu Sv}}{\\mathrm h}}{${tex(s.qr, 1)}^2}\\cdot${tex(s.qmin / 60, 2)}\\ \\mathrm h\\approx${tex(doseOf(s, s.qr, s.qmin), 1)}\\ \\mathrm{\\mu Sv}$$\n\nSäteily jakautuu pallon pinnalle. Kun etäisyys kaksinkertaistuu, pinta on nelinkertainen, ja samaan kohtaan osuu neljäsosa.\n\nKolme keinoa:\n\n1. **Aika**: ole lähellä vain vähän aikaa.\n2. **Etäisyys**: mene kauemmas.\n3. **Suoja**: laita väliin lyijyä, betonia tai vettä.\n\nLääkäri vertaa aina hyötyä ja haittaa. Yksi kuva auttaa sinua paljon enemmän kuin se haittaa.`,
  limits: { r: [0.5, 4], min: [1, 60], at1: [50, 200], qr: [1, 4], qmin: [5, 60] },
})

// ------------------------------------------------------------------ 5 · an X-ray tube
type Xray = { kV: number; guess: string; peaks: boolean; U: number; lam: string; bone: string; act: string }
function XrayScene({ s, set, solved }: SceneProps<Xray>) {
  const run = useRun({ end: 60, rate: 1 })
  const told = !!s.guess
  return (
    <>
      <XrayView kV={s.kV} t={run.t} seen={Math.min(1, s.kV / 90)} label={`Röntgenputki, jonka jännite on ${fi(s.kV)} kilovolttia. Säteily kulkee käden läpi levylle.`} />
      <RunBar run={run} digits={0} disabled={!told} />
      <Slider label="Putken jännite" sym="U" unit="kV" value={s.kV} min={30} max={120} disabled={!told || solved} onLive={(kV) => set({ kV }, true)} onDone={(kV) => set({ kV, peaks: s.peaks || kV >= 74 })} />
      <MeasurePlot x={{ max: 125, sym: 'E', unit: 'keV', ticks: [0, 20, 40, 60, 80, 100, 120] }} y={{ max: 4.8, sym: 'I', unit: '', ticks: [] }} height={230} label={`Spektri: säteilyn määrä fotonin energian funktiona. Suurin energia on ${fi(s.kV)} kiloelektronivolttia.${s.kV > TUNGSTEN.edge + 4 ? ' Spektrissä on kaksi terävää piikkiä.' : ''}`}>
        {(X, Y) => (
          <>
            <path className="line fit" d={curve((E) => tube(E, s.kV), 2, s.kV, X, Y, 420)} />
            <path className="line part" d={`M${X(s.kV)} ${Y(0)}V${Y(4.4)}`} />
          </>
        )}
      </MeasurePlot>
      <Readings items={[{ label: 'Fotonin suurin energia', value: told ? `${fi(s.kV)} keV` : '?', tone: 'v' }]} />
      <Fixed items={[`laske: jännite ${fi(s.U)} kV`, 'hc = 1240 eV·nm', '1 nm = 1000 pm']} />
    </>
  )
}
const xray = step<Xray>({
  text: 'Röntgenputkessa elektronit kiihtyvät suurella jännitteellä ja törmäävät metalliin. Hidastuva elektroni lähettää fotoneja: tämä on [[jarrutussäteily]]. Joskus elektroni antaa **kaiken** energiansa yhdelle fotonille. Silloin $eU=\\frac{hc}{\\lambda_\\text{min}}$.',
  start: { kV: 40, guess: '', peaks: false, U: 90, lam: '', bone: '', act: '' },
  tasks: [
    {
      text: 'Ennusta: nostat jännitettä. Miten lyhin aallonpituus muuttuu?',
      key: 'guess',
      options: [
        ['short', 'Se lyhenee.'],
        ['long', 'Se pitenee.'],
        ['same', 'Se ei muutu.'],
      ],
      lock: (s) => s.peaks,
    },
    { text: 'Nosta jännitettä, kunnes spektriin tulee kaksi terävää piikkiä.', done: (s) => s.peaks },
    { text: 'Kuvan alla on toinen jännite. Laske lyhin aallonpituus.', key: 'lam', unit: 'pm' },
    {
      text: 'Miksi luut erottuvat röntgenkuvassa?',
      key: 'bone',
      options: [
        ['take', 'Luu ottaa vastaan enemmän säteilyä kuin lihas.'],
        ['mirror', 'Luu heijastaa säteilyn takaisin.'],
        ['glow', 'Luu alkaa itse säteillä.'],
      ],
    },
    {
      text: 'Tuleeko potilaasta radioaktiivinen röntgenkuvauksessa?',
      key: 'act',
      options: [
        ['no', 'Ei tule.'],
        ['short', 'Tulee, mutta vain hetkeksi.'],
        ['yes', 'Tulee pysyvästi.'],
      ],
    },
  ],
  Scene: XrayScene,
  hint: 'Jännite 90 kV antaa elektronille energian 90 keV = 90 000 eV. Jaa 1240 eV·nm sillä ja muunna pikometreiksi.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.peaks) return { ok: false, say: 'Nosta jännitettä ja katso kohtaa 60 keV. Milloin piikit ilmestyvät?' }
    const lam = shortest(s.U)
    return (
      first(
        wrongNumber(s.lam, lam, lam * 0.02, {
          at: 'lam',
          unit: 'pm',
          empty: 'Fotonin suurin energia on eU.',
          far: `Laske 1240 eV·nm : ${fi(s.U)} 000 eV. Muunna pikometreiksi.`,
          usual: [
            [lam / 1000, 'Tämä on nanometreinä. Muunna pikometreiksi.', lam / 5e4],
            [lam * 1000, 'Muunna kilovoltit volteiksi. Tarkista yksiköt.', lam * 20],
            [s.U / 1240, 'Jaoit väärin päin.', 0.001],
          ],
        }),
        wrongChoice(s.bone, 'take', { at: 'bone', empty: 'Mitä levylle tapahtuu luun kohdalla?', wrong: { mirror: 'Säteily kulkee levylle kehon läpi. Mitä luu tekee säteilylle matkalla?', glow: 'Säteily tulee vain putkesta. Mitä luu tekee sille matkalla?' } }),
        wrongChoice(s.act, 'no', { at: 'act', empty: 'Muuttuvatko atomien ytimet?', wrong: { short: 'Röntgensäteily irrottaa elektroneja. Muuttaako se ytimiä?', yes: 'Röntgensäteily irrottaa elektroneja. Muuttaako se ytimiä?' } }),
      ) ?? { ok: true, say: `Lyhin aallonpituus on ${fi(lam, 1)} pm. Säteily loppuu heti, kun putki sammutetaan.${s.guess === 'short' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, kV: s.U < 74 ? 90 : s.U, guess: s.guess || 'short', peaks: true, lam: fi(shortest(s.U), 1), bone: 'take', act: 'no' }),
  vary: (n) => [{ U: 110 }, { U: 75 }, { U: 100 }][(n - 1) % 3],
  after: (s) =>
    `$$\\lambda_\\text{min}=\\frac{hc}{eU}=\\frac{1240\\ \\mathrm{eV\\cdot nm}}{${tex(s.U)}\\cdot10^3\\ \\mathrm{eV}}\\approx${tex(shortest(s.U) / 1000, 4)}\\ \\mathrm{nm}$$\n\nTerävät piikit ovat [[ominaissäteily|ominaissäteilyä]]. Elektroni lyö irti metalliatomin sisäkuoren elektronin. Ylemmän kuoren elektroni putoaa tilalle, ja atomi lähettää fotonin. Piikit kertovat, mitä metallia putkessa on.\n\n**Säteilytetty** ihminen ei säteile. Eri asia on **saastuminen**: silloin radioaktiivista ainetta on iholla tai kehossa.`,
  limits: { kV: [30, 120], U: [40, 120] },
})

// ------------------------------------------------------------------ 6 · which radiation for which job
type Jobs = { job: number; j0: string; j1: string; j2: string; j3: string; scan: string }
type Look = 'paper' | 'steel' | 'body' | 'air'
const JOBS: { name: string; task: string; look: Look; thick: number; plate: string; share: { [k in Ray]: number }; right: Ray; says: { [k in Ray]: string } }[] = [
  {
    name: 'paperi',
    task: 'Paperitehdas: mittari huomaa, jos paperi on liian paksua.',
    look: 'paper',
    thick: 5,
    plate: 'paperi',
    share: { a: 0, b: 0.7, g: 1 },
    right: 'b',
    says: { a: 'Mittari näyttää aina nollaa. Paperi pysäyttää kaiken.', b: 'Osa tulee läpi. Paksu paperi päästää läpi vähemmän, ja mittari huomaa sen.', g: 'Kaikki tulee läpi. Paperin paksuus ei näy mittarissa.' },
  },
  {
    name: 'putki',
    task: 'Paineputki: löydä reikä kahden senttimetrin teräksestä.',
    look: 'steel',
    thick: 52,
    plate: 'teräs 2 cm',
    share: { a: 0, b: 0, g: 0.43 },
    right: 'g',
    says: { a: 'Mittari näyttää nollaa. Teräs pysäyttää kaiken.', b: 'Mittari näyttää nollaa. Teräs pysäyttää kaiken.', g: 'Osa tulee läpi. Reiän kohdalla tulee enemmän.' },
  },
  {
    name: 'potilas',
    task: 'Sairaala: merkkiaine on kehon sisällä. Kamera on ulkopuolella.',
    look: 'body',
    thick: 74,
    plate: 'keho',
    share: { a: 0, b: 0, g: 0.5 },
    right: 'g',
    says: { a: 'Mitään ei tule ulos. Potilas saa vain suuren annoksen.', b: 'Mitään ei tule ulos. β pysähtyy kudokseen.', g: 'Osa pääsee ulos, ja kamera näkee, missä aine on.' },
  },
  {
    name: 'varoitin',
    task: 'Palovaroitin: säteily ionisoi ilmaa laitteen sisällä. Savu muuttaa virtaa.',
    look: 'air',
    thick: 60,
    plate: 'ilmaa 2 cm',
    share: { a: 1, b: 1, g: 1 },
    right: 'a',
    says: { a: 'α ionisoi ilmaa paljon, joten virta kulkee. Savu pienentää virtaa. Säteily ei pääse ulos laitteesta.', b: 'β ionisoi ilmaa liian vähän. Lisäksi se pääsee ulos laitteesta.', g: 'γ ionisoi ilmaa hyvin vähän. Lisäksi se pääsee huoneeseen.' },
  },
]
const chosen = (s: Jobs) => [s.j0, s.j1, s.j2, s.j3]
const allRight = (s: Jobs) => JOBS.every((j, i) => chosen(s)[i] === j.right)
function JobScene({ s, set, solved }: SceneProps<Jobs>) {
  const run = useRun({ end: 60, rate: 1 })
  const j = JOBS[s.job] ?? JOBS[0]
  const pick = chosen(s)[s.job] as Ray | ''
  const { restart } = run
  return (
    <>
      <div className="sim-row spread">
        <Toggle label="Työ" value={String(s.job)} options={JOBS.map((x, i) => [String(i), `${x.name}${chosen(s)[i] === x.right ? ' ✓' : ''}`] as [string, string])} onPick={(k) => set({ job: Number(k) })} />
      </div>
      <p className="sim-caption">{j.task}</p>
      <BeamView ray={pick || 'g'} hidden={!pick} name={pick ? SIGN[pick] : '?'} share={pick ? j.share[pick] : 0} thick={j.thick} look={j.look} t={pick ? run.t : 0} shown={pick ? `${fi(100 * j.share[pick])} %` : '–'} plate={j.plate} label={`${j.task} ${pick ? j.says[pick] : 'Säteilyä ei ole valittu.'}`} />
      <div className="sim-row spread">
        <Toggle
          label="Säteily"
          value={pick}
          options={RAYS.map((r) => [r, `${SIGN[r]}-säteily`] as [string, string])}
          disabled={solved}
          onPick={(k) => {
            restart()
            set(s.job === 0 ? { j0: k } : s.job === 1 ? { j1: k } : s.job === 2 ? { j2: k } : { j3: k })
          }}
        />
      </div>
      {pick && <p className={`sim-note${pick === j.right ? '' : ' warn'}`}>{j.says[pick]}</p>}
    </>
  )
}
const jobs = step<Jobs>({
  text: 'Säteilystä on paljon hyötyä, kun säteilylaji valitaan oikein. Mieti jokaisesta työstä: pitääkö säteilyn päästä läpi, vai pitääkö sen pysähtyä?',
  start: { job: 0, j0: '', j1: '', j2: '', j3: '', scan: '' },
  tasks: [
    { text: 'Valitse jokaiseen neljään työhön sopiva säteily.', done: allRight },
    {
      text: 'Mikä näistä kuvauksista **ei** käytä ionisoivaa säteilyä?',
      key: 'scan',
      options: [
        ['mri', 'magneettikuvaus'],
        ['ct', 'tietokonetomografia'],
        ['pet', 'PET-kuvaus'],
      ],
    },
  ],
  Scene: JobScene,
  hint: 'α pysähtyy paperiin, β muutamaan millimetriin metallia, γ kulkee kehon ja teräksen läpi.',
  check: (s) => {
    const open = JOBS.findIndex((j, i) => chosen(s)[i] !== j.right)
    if (open >= 0) {
      const j = JOBS[open]
      const pick = chosen(s)[open] as Ray | ''
      return { ok: false, say: pick ? `Työ ${j.name}: ${j.says[pick]}` : `Työ ${j.name} on vielä valitsematta.` }
    }
    return first(wrongChoice(s.scan, 'mri', { at: 'scan', empty: 'Mitä kentän ja aaltojen kuvauksissa käytetään?', wrong: { ct: 'Tietokonetomografia tehdään röntgensäteilyllä. Ionisoiko se?', pet: 'PET-kuvauksessa potilas saa radioaktiivista ainetta. Ionisoiko sen säteily?' } })) ?? { ok: true, say: 'Kaikki neljä ovat oikein. Sama ominaisuus voi olla haitta yhdessä työssä ja hyöty toisessa.' }
  },
  solve: (s) => ({ ...s, j0: 'b', j1: 'g', j2: 'g', j3: 'a', scan: 'mri' }),
  vary: (n) => ({ job: n % 4 }),
  after:
    'Sairaalassa säteilyllä on kaksi tehtävää:\n\n- **Kuvaus**: säteilyn pitää päästä ulos kehosta. Siksi käytetään γ- ja röntgensäteilyä. Aineen puoliintumisajan pitää olla lyhyt.\n- **Hoito**: säteilyn pitää pysähtyä syöpään. Siihen sopivat α ja β, kun aine viedään syövän sisään. Ulkoa hoidetaan γ-säteillä monesta suunnasta.\n\nPET-kuvauksessa β⁺-aine kerääntyy syöpään. Positroni ja elektroni häviävät, ja syntyy kaksi fotonia, jotka lentävät vastakkaisiin suuntiin.\n\nMagneettikuvaus ja ultraääni eivät ionisoi.',
  limits: { job: [0, 3] },
})

// ------------------------------------------------------------------ everything free
type Free = { inflow: number; changes: number; fan: boolean }
function FreeScene({ s, set }: SceneProps<Free>) {
  const run = useRun({ end: 60, rate: 1 })
  const level = radon(s.fan ? s.inflow / 6 : s.inflow, s.changes)
  return (
    <>
      <HouseView level={level} changes={s.changes} fan={s.fan} t={run.t} label={`Talo, jonka alta tulee radonia. Pitoisuus on ${fi(level)} becquereliä kuutiometrissä.`} />
      <RunBar run={run} digits={0} />
      <div className="sim-sliders">
        <Slider label="Radonia maasta" unit="Bq/m³ tunnissa" value={s.inflow} min={5} max={300} step={5} nudge={5} {...moves(set, 'inflow')} />
        <Slider label="Ilma vaihtuu" unit="kertaa tunnissa" value={s.changes} min={0.1} max={2} step={0.1} digits={1} {...moves(set, 'changes')} />
      </div>
      <div className="sim-row spread">
        <Toggle
          label="Radonimuri"
          value={s.fan ? 'on' : 'off'}
          options={[
            ['off', 'ei radonimuria'],
            ['on', 'radonimuri'],
          ]}
          onPick={(k) => set({ fan: k === 'on' })}
        />
      </div>
      <Readings items={[{ label: 'Radonpitoisuus', value: `${fi(level)} Bq/m³`, tone: level > 300 ? 'bad' : 'good' }, { label: 'Raja vanhassa talossa', value: '300 Bq/m³' }]} />
    </>
  )
}

export default {
  terms: TERMS['fy8-ionisoiva'],
  steps: { lapaisy: pass, annos: dose, seina: conc, etaisyys: work, rontgen: xray, kaytto: jobs },
  free: {
    text: 'Maasta nousee taloon radonia. Se on kaasu, joka lähettää α-säteilyä keuhkoissa. Saatko pitoisuuden alle rajan tuuletuksella? Mitä radonimuri tekee? Kumpi keino säästää lämpöä?',
    start: { inflow: 200, changes: 0.3, fan: false },
    Scene: FreeScene,
  },
  remember: [
    'α ionisoi eniten ja pysähtyy paperiin. γ läpäisee eniten ja vain vaimenee.',
    'Absorboitunut annos: $D=\\frac Em$, yksikkö Gy.',
    'Ekvivalenttiannos: $H=w_\\mathrm RD$, yksikkö Sv. α-säteilyn kerroin on 20.',
    'Vaimeneminen: $I=I_0e^{-\\mu x}$ ja $\\mu=\\frac{\\ln2}{d_{1/2}}$.',
    'Suojautuminen: aika, etäisyys, suoja.',
    'Röntgenputki: $eU=\\frac{hc}{\\lambda_\\text{min}}$.',
  ],
  limits: 'Kuvien prosentit ovat esimerkkejä yhdestä energiasta. Oikeasti ne riippuvat säteilyn energiasta. γ-säteily siroaa myös sivulle, joten paksun seinän takana on vähän enemmän säteilyä kuin laskussa. Radontalon malli olettaa, että ilma sekoittuu hyvin.',
} satisfies Lesson
