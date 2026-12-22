import { fi, tex } from '../../format'
import { C_KM, epochAt, GALAXIES, H0, heatAt, helium, inside, leftover, life, MEASURED, MLY, offBy, orbit, redshift, speedOf, SUN, timeAt } from '../../physics/cosmos'
import { slopeOf } from '../../physics/fit'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, moves, Readings, RunBar, Slider, Toggle } from '../../player/Controls'
import { curve } from '../../player/Svg'
import { useRun } from '../../player/useRun'
import { LinesView } from '../../scenes/atom'
import { MeasurePlot } from '../../scenes/bench'
import { clock, EraView, ExpansionView, HeliumView, kelvin, LifeView, SpinView, StretchView } from '../../scenes/cosmos'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

const clip = <R extends { rate: number; setRate: (r: number) => void }>(run: R, k: number) => ({ ...run, rate: run.rate * k, setRate: (r: number) => run.setRate(r / k) })

// ------------------------------------------------------------------ 1 · lines that have moved
type Shift = { z: number; real: number; guess: string; fits: boolean; lab: number; seen: number; zz: string; v: string }
const HYDROGEN: [number, number][] = [[434.0, 0.7], [486.1, 0.9], [656.3, 1]]
const moved = (z: number) => HYDROGEN.map(([nm, b]) => [nm * (1 + z), b] as [number, number])
function ShiftScene({ s, set, solved }: SceneProps<Shift>) {
  return (
    <>
      <LinesView name="Galaksin valo" dark lines={moved(s.guess ? s.real : 0).filter(() => !!s.guess)} label={s.guess ? 'Galaksin spektri: kaikki värit ja kolme tummaa viivaa.' : 'Galaksin spektri. Viivat näkyvät ennusteen jälkeen.'} />
      <LinesView name="Vetylamppu laboratoriossa" lines={moved(s.z)} label={`Vedyn viivat, joita on siirretty ${fi(100 * s.z, 1)} prosenttia.`} />
      <Slider label="Siirrä vedyn viivoja" sym="z" value={s.z} min={0} max={0.075} step={0.001} digits={3} disabled={!s.guess || solved} onLive={(z) => set({ z }, true)} onDone={(z) => set({ z, fits: s.fits || Math.abs(z - s.real) < 0.0016 })} />
      <Fixed items={[`laboratoriossa ${fi(s.lab, 1)} nm`, `galaksissa ${s.guess ? `${fi(s.seen, 1)} nm` : '?'}`, 'valon nopeus 3,00 · 10⁵ km/s']} />
    </>
  )
}
const shift = step<Shift>({
  text: 'Vety ottaa valosta aina samat aallonpituudet. Kaukaisen galaksin valossa viivat ovat kuitenkin väärässä kohdassa. Siirtymä on $z=\\frac{\\Delta\\lambda}{\\lambda_0}$. Kun nopeus on paljon pienempi kuin valon nopeus, $z\\approx\\frac vc$.',
  start: { z: 0, real: 0.034, guess: '', fits: false, lab: 486.1, seen: 502.6, zz: '', v: '' },
  tasks: [
    {
      text: 'Ennusta: galaksi etääntyy meistä. Mihin suuntaan viivat siirtyvät?',
      key: 'guess',
      options: [
        ['red', 'kohti punaista'],
        ['blue', 'kohti sinistä'],
        ['none', 'Ne eivät siirry.'],
      ],
      lock: (s) => s.fits,
    },
    { text: 'Siirrä vedyn viivoja, kunnes ne ovat galaksin tummien viivojen kohdalla.', done: (s) => s.fits },
    { text: 'Yhden viivan tarkat arvot ovat kuvan alla. Laske siirtymä $z$.', key: 'zz', unit: '' },
    { text: 'Laske galaksin nopeus.', key: 'v', unit: 'km/s' },
  ],
  Scene: ShiftScene,
  hint: 'Vähennä laboratorion aallonpituus galaksin aallonpituudesta. Jaa laboratorion arvolla. Kerro sitten valon nopeudella.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.fits) return { ok: false, say: 'Kirkkaat ja tummat viivat eivät ole vielä samoissa kohdissa. Siirrä lisää.' }
    const z = redshift(s.seen, s.lab)
    const v = speedOf(z)
    return (
      first(
        wrongNumber(s.zz, z, z * 0.025, { at: 'zz', unit: '', empty: 'Laske Δλ : λ₀.', far: `Laske (${fi(s.seen, 1)} − ${fi(s.lab, 1)}) : ${fi(s.lab, 1)}.`, usual: [[s.seen / s.lab, 'Tämä on aallonpituuksien suhde. Siirtymä on **muutos** jaettuna alkuperäisellä.', 0.002], [s.seen - s.lab, 'Tämä on muutos nanometreinä. Jaa vielä alkuperäisellä aallonpituudella.', 0.2], [100 * z, 'Kirjoita desimaalilukuna, ei prosentteina.', 0.1]] }),
        wrongNumber(s.v, v, v * 0.025, { at: 'v', unit: 'km/s', empty: 'Laske v = z · c.', far: `Laske ${fi(z, 4)} · 3,00 · 10⁵ km/s.`, usual: [[v * 1000, 'Tämä on metreinä sekunnissa. Kysytään km/s.', v * 25], [C_KM / z, 'Kerro valon nopeus siirtymällä, älä jaa.', C_KM]] }),
      ) ?? { ok: true, say: `Siirtymä on ${fi(z, 3)}. Galaksi etääntyy nopeudella noin ${fi(Math.round(v / 100) * 100)} km/s.${s.guess === 'red' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, z: s.real, guess: s.guess || 'red', fits: true, zz: fi(redshift(s.seen, s.lab), 4), v: String(Math.round(speedOf(redshift(s.seen, s.lab)) / 10) * 10) }),
  vary: (n) => [{ real: 0.052, seen: 511.4 }, { real: 0.045, seen: 508.0 }, { real: 0.061, seen: 515.8 }][(n - 1) % 3],
  after: (s) =>
    `$$z=\\frac{\\Delta\\lambda}{\\lambda_0}=\\frac{${tex(s.seen, 1)}-${tex(s.lab, 1)}}{${tex(s.lab, 1)}}\\approx${tex(redshift(s.seen, s.lab), 4)}$$\n\n$$v\\approx zc=${tex(redshift(s.seen, s.lab), 4)}\\cdot3{,}00\\cdot10^5\\ \\tfrac{\\mathrm{km}}{\\mathrm s}$$\n\n$$v\\approx${tex(Math.round(speedOf(redshift(s.seen, s.lab)) / 10) * 10)}\\ \\tfrac{\\mathrm{km}}{\\mathrm s}$$\n\nTämä on [[punasiirtymä]]. Lähes kaikkien galaksien valo on siirtynyt punaiseen päin. Muutama lähin galaksi tulee kohti meitä, ja niiden viivat ovat siirtyneet siniseen päin.`,
  limits: { z: [0, 0.075], real: [0.02, 0.07], lab: [480, 490], seen: [490, 525] },
})

// ------------------------------------------------------------------ 2 · everything moves away from everything
type Hubble = { home: string; ran: string[]; guess: string; H: string; v: number; d: string }
function HubbleScene({ s, set, solved }: SceneProps<Hubble>) {
  const home = s.home === '1' ? 1 : 0
  const run = useRun({ end: 1, rate: 0.35, onEnd: () => set({ ran: s.ran.includes(s.home) ? s.ran : [...s.ran, s.home] }) })
  const both = s.ran.length >= 2
  return (
    <>
      <ExpansionView a={1 + 0.7 * run.t} home={home} label={`Galakseja, ja keskellä oma galaksi. Avaruus on laajentunut ${fi(1 + 0.7 * run.t, 1)}-kertaiseksi. ${run.t > 0.5 ? 'Kaikki muut galaksit ovat siirtyneet poispäin. Kaukaisimmat ovat siirtyneet eniten.' : ''}`} />
      <RunBar run={clip(run, 1 / 0.35)} digits={1} scale={1 / 0.35} step={0.02} disabled={!s.guess} />
      <div className="sim-row spread">
        <Toggle
          label="Katso galaksista"
          value={s.home}
          options={[
            ['0', 'galaksista A'],
            ['1', 'galaksista B'],
          ]}
          disabled={!s.ran.length || solved}
          onPick={(k) => {
            run.seek(0)
            set({ home: k })
          }}
        />
      </div>
      {both && (
        <MeasurePlot x={{ max: 200, sym: 'd', unit: 'Mpc', ticks: [0, 50, 100, 150, 200] }} y={{ max: 15000, sym: 'v', unit: 'km/s', ticks: [0, 5000, 10000, 15000] }} points={GALAXIES} height={260} label="Kuvaaja: kymmenen galaksin nopeus etäisyyden funktiona. Pisteet ovat lähellä suoraa, joka alkaa origosta.">
          {(X, Y) => <path className="line fit" d={`M${X(0)} ${Y(0)}L${X(200)} ${Y(slopeOf(GALAXIES) * 200)}`} />}
        </MeasurePlot>
      )}
      <Fixed items={[`laske: galaksi, jonka nopeus on ${fi(s.v)} km/s`, '1 Mpc = 3,26 miljoonaa valovuotta']} />
    </>
  )
}
const hubble = step<Hubble>({
  text: 'Avaruus laajenee. Galaksit eivät lennä tilan läpi, vaan tila niiden välissä kasvaa. Ajattele pullataikinaa, jossa on rusinoita: kun taikina nousee, kaikki rusinat etääntyvät toisistaan.',
  start: { home: '0', ran: [], guess: '', H: '', v: 10200, d: '' },
  tasks: [
    {
      text: 'Kaikki kaukaiset galaksit etääntyvät meistä. Ennusta: olemmeko maailmankaikkeuden keskellä?',
      key: 'guess',
      options: [
        ['no', 'Emme ole. Sama näkyy joka galaksista.'],
        ['yes', 'Olemme.'],
        ['near', 'Olemme lähellä keskustaa.'],
      ],
      lock: (s) => s.ran.length >= 2,
    },
    { text: 'Katso laajenemista galaksista A ja galaksista B.', done: (s) => s.ran.length >= 2 },
    { text: 'Kuvaajassa on nyt kymmenen galaksia. Laske suoran kulmakerroin: se on Hubblen vakio.', key: 'H', unit: 'km/s / Mpc' },
    { text: 'Kuvan alla on yhden galaksin nopeus. Laske sen etäisyys.', key: 'd', unit: 'Mpc' },
  ],
  Scene: HubbleScene,
  hint: 'Lue suoralta kaukainen piste: H₀ = v : d. Sitten d = v : H₀.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (s.ran.length < 2) return { ok: false, say: `Aja laajeneminen myös galaksista ${s.ran.includes('0') ? 'B' : 'A'} katsottuna.` }
    const k = slopeOf(GALAXIES)
    const own = Number(String(s.H).replace(',', '.'))
    const d = s.v / (Math.abs(own - k) < 4.5 ? own : H0)
    return (
      first(
        wrongNumber(s.H, k, 4.5, { at: 'H', unit: 'km/s / Mpc', empty: 'Valitse suoralta piste ja jaa nopeus etäisyydellä.', far: `Esimerkiksi suoralla: ${fi(Math.round((k * 200) / 100) * 100)} km/s kohdassa 200 Mpc.`, usual: [[1 / k, 'Jaoit väärin päin. Kulmakerroin on pystymuutos jaettuna vaakamuutoksella.', 0.002]] }),
        wrongNumber(s.d, d, Math.max(3, s.v / H0 / 40), { at: 'd', unit: 'Mpc', empty: 'Ratkaise d kaavasta v = H₀d.', far: `Laske ${fi(s.v)} km/s jaettuna Hubblen vakiolla.`, usual: [[s.v * H0, 'Jaa Hubblen vakiolla, älä kerro.', s.v], [d * MLY, 'Tämä on miljoonina valovuosina. Kysytään megaparsekeja.', 8]] }),
      ) ?? { ok: true, say: `Hubblen vakio on noin ${fi(k)} km/s megaparsekia kohti. Galaksi on noin ${fi(d)} Mpc:n päässä.${s.guess === 'no' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, home: '1', ran: ['0', '1'], guess: s.guess || 'no', H: '70', d: fi(s.v / H0) }),
  vary: (n) => [{ v: 8600 }, { v: 12300 }, { v: 4900 }][(n - 1) % 3],
  after: (s) =>
    `[[Hubblen–Lemaîtren laki]]:\n\n$$v=H_0d\\qquad H_0\\approx70\\ \\frac{\\mathrm{km/s}}{\\mathrm{Mpc}}$$\n\n$$d=\\frac{${tex(s.v)}\\ \\mathrm{km/s}}{70\\ \\frac{\\mathrm{km/s}}{\\mathrm{Mpc}}}\\approx${tex(s.v / H0)}\\ \\mathrm{Mpc}$$\n\nSe on noin ${fi(Math.round((s.v / H0) * MLY / 10) * 10)} miljoonaa valovuotta. **Valovuosi** on matka, ei aika.\n\nMaailmankaikkeudella ei ole keskipistettä. Pisteet eivät ole tarkasti suoralla, koska galaksit liikkuvat myös itse: naapurit vetävät niitä.`,
  limits: { v: [3000, 15000] },
})

// ------------------------------------------------------------------ 3 · light that has been stretched
type Stretch = { a: number; guess: string; two: boolean; lab: number; seen: number; k: string; T: string; what: string }
const MOST = 9
function StretchScene({ s, set, solved }: SceneProps<Stretch>) {
  const lam = s.lab * s.a
  return (
    <>
      <StretchView a={s.a} lam={lam} most={MOST} label={`Avaruus on venynyt ${fi(s.a, 1)}-kertaiseksi. Valoaallon pituus on ${fi(lam)} nanometriä.`} />
      <Slider label="Avaruus on venynyt" unit="× alku" value={s.a} min={1} max={MOST} step={0.1} digits={1} disabled={!s.guess || solved} onLive={(a) => set({ a }, true)} onDone={(a) => set({ a, two: s.two || a >= 2 })} />
      <Readings
        items={[
          { label: 'Aallonpituus', value: `${fi(lam)} nm`, tone: 'v' },
          { label: 'Laji', value: lam < 390 ? 'ultravioletti' : lam > 740 ? 'infrapuna' : 'näkyvä valo' },
        ]}
      />
      <Fixed items={[`galaksista lähti ${fi(s.lab, 1)} nm`, `Maahan tuli ${s.guess ? `${fi(s.seen, 1)} nm` : '?'}`, 'taustasäteily nyt 2,73 K']} />
    </>
  )
}
const stretch = step<Stretch>({
  text: 'Valo on ollut matkalla miljardeja vuosia. Sinä aikana avaruus on laajentunut. Aalto venyy avaruuden mukana. Näin voimme lukea valosta, kuinka paljon maailmankaikkeus on kasvanut.',
  start: { a: 1, guess: '', two: false, lab: 121.6, seen: 851.2, k: '', T: '', what: '' },
  tasks: [
    {
      text: 'Ennusta: avaruus venyy kaksinkertaiseksi. Mitä aallonpituudelle tapahtuu?',
      key: 'guess',
      options: [
        ['two', 'Se kaksinkertaistuu.'],
        ['half', 'Se puolittuu.'],
        ['same', 'Se ei muutu.'],
      ],
      lock: (s) => s.two,
    },
    { text: 'Venytä avaruus ainakin kaksinkertaiseksi.', done: (s) => s.two },
    { text: 'Hyvin kaukaisen galaksin arvot ovat kuvan alla. Kuinka moninkertaiseksi avaruus on venynyt?', key: 'k', unit: '-kertaiseksi' },
    { text: 'Taustasäteily jäähtyy samassa suhteessa kuin avaruus venyy. Mikä sen lämpötila oli silloin?', key: 'T', unit: 'K' },
    {
      text: 'Mistä taustasäteily on peräisin?',
      key: 'what',
      options: [
        ['old', 'ajasta, jolloin ensimmäiset atomit syntyivät'],
        ['stars', 'lähimmistä tähdistä'],
        ['earth', 'Maan ilmakehästä'],
      ],
    },
  ],
  Scene: StretchScene,
  hint: 'Jaa saapunut aallonpituus lähteneellä. Ennen avaruus oli pienempi ja kuumempi: kerro nykyinen lämpötila samalla luvulla.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.two) return { ok: false, say: 'Venytä avaruutta ainakin kaksinkertaiseksi ja lue aallonpituus.' }
    const k = s.seen / s.lab
    const T = 2.73 * k
    return (
      first(
        wrongNumber(s.k, k, k * 0.012, { at: 'k', unit: '', empty: 'Vertaa kahta aallonpituutta.', far: `Laske ${fi(s.seen, 1)} : ${fi(s.lab, 1)}.`, usual: [[k - 1, 'Tämä on siirtymä z. Venymä on aallonpituuksien suhde.', 0.03], [1 / k, 'Jaoit väärin päin. Aalto on kasvanut.', 0.01]] }),
        wrongNumber(s.T, T, T * 0.02, { at: 'T', unit: 'K', empty: 'Oliko maailmankaikkeus silloin kuumempi vai kylmempi?', far: `Laske 2,73 K · ${fi(k, 1)}.`, usual: [[2.73 / k, 'Ennen oli kuumempaa. Kerrotko vai jaatko?', 0.03]] }),
        wrongChoice(s.what, 'old', { at: 'what', empty: 'Mistä suunnista taustasäteily tulee?', wrong: { stars: 'Taustasäteily tulee tasaisesti joka suunnasta, myös tähtien välistä. Milloin koko avaruus hehkui?', earth: 'Satelliitit mittaavat sen avaruudessa. Milloin koko avaruus hehkui?' } }),
      ) ?? { ok: true, say: `Avaruus on venynyt ${fi(k, 1)}-kertaiseksi siitä, kun valo lähti. Silloin taustasäteily oli ${fi(T)} K.${s.guess === 'two' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, a: Math.round((s.seen / s.lab) * 10) / 10, guess: s.guess || 'two', two: true, k: fi(s.seen / s.lab, 2), T: fi((2.73 * s.seen) / s.lab, 1), what: 'old' }),
  vary: (n) => [{ seen: 972.8 }, { seen: 608.0 }, { seen: 729.6 }][(n - 1) % 3],
  after: (s) =>
    `$$\\frac{\\lambda}{\\lambda_0}=\\frac{${tex(s.seen, 1)}\\ \\mathrm{nm}}{${tex(s.lab, 1)}\\ \\mathrm{nm}}\\approx${tex(s.seen / s.lab, 1)}=1+z$$\n\n$$T=${tex(s.seen / s.lab, 1)}\\cdot2{,}73\\ \\mathrm K\\approx${tex((2.73 * s.seen) / s.lab)}\\ \\mathrm K$$\n\nVedyn ultraviolettiviiva näkyy meille infrapunana. Siksi James Webb -teleskooppi katsoo infrapunaa.\n\n**Taustasäteily** on vanhinta valoa. Se lähti, kun avaruus oli noin 3000 K ja oranssina hehkuva. Sen jälkeen avaruus on venynyt noin 1100-kertaiseksi, ja valosta on tullut mikroaaltoja.`,
  limits: { a: [1, MOST], lab: [100, 200], seen: [400, 1100] },
})

// ------------------------------------------------------------------ 4 · the time line
type Era = { p: number; order: string[]; most: number; hot: string; share: string; age: number }
const EVENTS: [string, string][] = [['s', 'ensimmäiset tähdet'], ['n', 'protonit ja neutronit'], ['e', 'Aurinkokunta'], ['a', 'atomit'], ['y', 'ensimmäiset ytimet']]
const RIGHT = ['n', 'y', 'a', 's', 'e']
const eventName = (k: string) => EVENTS.find(([id]) => id === k)?.[1] ?? k
const AGE = 13.8
function EraScene({ s, set, solved }: SceneProps<Era>) {
  const run = useRun({ end: 60, rate: 1 })
  const now = epochAt(s.p)
  const full = s.order.length === EVENTS.length
  return (
    <>
      <EraView p={s.p} T={heatAt(s.p)} t={run.t} label={`Aikaa alusta: ${clock(timeAt(s.p))}. Lämpötila ${kelvin(heatAt(s.p))}. ${now.says}`} />
      <RunBar run={run} digits={0} />
      <Slider label="Aika alusta" value={s.p} min={0} max={6} step={0.02} nudge={0.5} show={clock(timeAt(s.p))} disabled={!full} onLive={(p) => set({ p, most: Math.max(s.most, p) }, true)} onDone={(p) => set({ p, most: Math.max(s.most, p) })} />
      <Readings items={[{ label: 'Lämpötila', value: kelvin(heatAt(s.p)), tone: 'v' }]} />
      <p className="sim-note">{now.says}</p>
      <div className="sim-row" role="group" aria-label="Tapahtumat">
        {EVENTS.map(([id, name]) => {
          const i = s.order.indexOf(id)
          return (
            <button key={id} type="button" className={`btn small${i >= 0 ? ' primary' : ''}`} aria-pressed={i >= 0} disabled={i >= 0 || solved} onClick={() => set({ order: [...s.order, id] })}>
              {i >= 0 ? `${i + 1}. ` : ''}
              {name}
            </button>
          )
        })}
        <button type="button" className="btn ghost small" disabled={!s.order.length || solved} onClick={() => set({ order: [] })}>
          Järjestä uudelleen
        </button>
      </div>
    </>
  )
}
const era = step<Era>({
  text: 'Maailmankaikkeus oli alussa hyvin pieni, tiheä ja kuuma. [[alkuräjähdys|Alkuräjähdyksestä]] on kulunut 13,8 miljardia vuotta. Kun avaruus laajeni, se jäähtyi. Vasta silloin aineesta alkoi syntyä rakenteita.',
  start: { p: 0, order: [], most: 0, hot: '', share: '', age: 4.6 },
  tasks: [
    { text: 'Arvaa ensin: paina viittä tapahtumaa järjestyksessä vanhimmasta nuorimpaan.', done: (s) => s.order.length === EVENTS.length },
    { text: 'Vie aika alusta nykyhetkeen. Tarkista järjestys ja korjaa se tarvittaessa.', done: (s) => s.most >= 5.98 && s.order.join('') === RIGHT.join('') },
    {
      text: 'Miksi atomit eivät syntyneet heti?',
      key: 'hot',
      options: [
        ['hot', 'Oli liian kuumaa: fotonit irrottivat elektronit heti.'],
        ['cold', 'Oli liian kylmää.'],
        ['none', 'Elektroneja ei vielä ollut.'],
      ],
    },
    { text: 'Aurinkokunta on 4,6 miljardia vuotta vanha. Kuinka suuri osa se on maailmankaikkeuden iästä?', key: 'share', unit: '%' },
  ],
  Scene: EraScene,
  hint: 'Mieti: mistä atomi koostuu, ja mistä ydin koostuu? Osien pitää syntyä ensin.',
  check: (s) => {
    if (s.order.length < EVENTS.length) return { ok: false, say: `Järjestyksessä on ${s.order.length} tapahtumaa. Paina kaikkia viittä.` }
    if (s.most < 5.98) return { ok: false, say: `Nyt aika on ${clock(timeAt(s.p))}. Vie se nykyhetkeen asti.` }
    const i = s.order.findIndex((x, k) => x !== RIGHT[k])
    if (i >= 0) return { ok: false, say: `Kumpi tapahtui ensin: ${eventName(s.order[i])} vai ${eventName(RIGHT[i])}? Katso aikajanaa ja järjestä uudelleen.` }
    const share = (100 * s.age) / AGE
    return (
      first(
        wrongChoice(s.hot, 'hot', { at: 'hot', empty: 'Mikä lämpötila oli, kun atomit syntyivät?', wrong: { cold: 'Lue lämpötila aikajanan alusta. Oliko silloin kylmää?', none: 'Elektroneja oli jo ensimmäisen sekunnin aikana. Mikä esti niitä jäämästä ytimien luo?' } }),
        wrongNumber(s.share, share, 1, { at: 'share', unit: '%', empty: 'Jaa Aurinkokunnan ikä maailmankaikkeuden iällä.', far: 'Laske 4,6 : 13,8.', usual: [[100 - share, 'Tämä on aika ennen Aurinkokuntaa. Kysytään, kuinka kauan se on ollut olemassa.', 1], [share / 100, 'Kirjoita prosentteina.', 0.01], [(100 * AGE) / s.age, 'Jaoit väärin päin.', 3]] }),
      ) ?? { ok: true, say: `Järjestys on oikein. Aurinkokunta on ollut olemassa noin ${fi(share)} % maailmankaikkeuden iästä.` }
    )
  },
  solve: (s) => ({ ...s, p: 3, order: [...RIGHT], most: 6, hot: 'hot', share: fi((100 * s.age) / AGE) }),
  after:
    '1. Alle mikrosekunti: kvarkit yhdistyvät protoneiksi ja neutroneiksi.\n2. Noin 3 minuuttia: ensimmäiset ytimet, vety ja helium.\n3. 380 000 vuotta: atomit. Valo pääsee liikkumaan, ja siitä tulee taustasäteily.\n4. Noin 200 miljoonaa vuotta: ensimmäiset tähdet.\n5. 9,2 miljardia vuotta: Aurinkokunta.\n\nJokainen vaihe odotti, että lämpötila laski tarpeeksi. Suuri lämpötila rikkoo rakenteet: ensin protonit, sitten ytimet, lopuksi atomit.\n\nAlkuräjähdys ei ollut räjähdys yhdessä paikassa. Se tapahtui kaikkialla.',
  limits: { p: [0, 6], most: [0, 6], age: [4, 5] },
})

// ------------------------------------------------------------------ 5 · why a quarter is helium
type He = { n: number; p: number; ran: boolean; guess: string; share: string; iron: string }
function HeScene({ s, set, solved }: SceneProps<He>) {
  const run = useRun({ end: 1, rate: 0.45, onEnd: () => set({ ran: true }) })
  return (
    <>
      <HeliumView protons={s.p} neutrons={s.n} t={run.t} label={`${s.p} protonia ja ${s.n} neutronia. ${run.t > 0.9 ? `Niistä syntyi ${s.n / 2} heliumydintä, ja loput protonit jäivät vedyksi.` : ''}`} />
      <RunBar run={clip(run, 1 / 0.45)} digits={1} scale={1 / 0.45} step={0.02} disabled={!s.guess} />
      <Readings
        items={[
          { label: 'Heliumytimiä', value: run.t >= 1 || solved ? String(s.n / 2) : '?', tone: 'v' },
          { label: 'Vety-ytimiä', value: run.t >= 1 || solved ? String(s.p - s.n) : '?' },
        ]}
      />
      <Fixed items={[`${s.p} protonia ja ${s.n} neutronia`, 'heliumydin: 2 protonia ja 2 neutronia', 'protonin ja neutronin massa on lähes sama']} />
    </>
  )
}
const he = step<He>({
  text: 'Kolmen minuutin kohdalla avaruudessa oli paljon enemmän protoneja kuin neutroneja. Vapaa neutroni hajoaa minuuteissa. Melkein kaikki neutronit ehtivät kuitenkin heliumytimiin.',
  start: { n: 2, p: 14, ran: false, guess: '', share: '', iron: '' },
  tasks: [
    {
      text: 'Ennusta: kuinka suuri osa **massasta** muuttuu heliumiksi?',
      key: 'guess',
      options: [
        ['quarter', 'noin neljäsosa'],
        ['all', 'lähes kaikki'],
        ['eighth', 'noin kahdeksasosa'],
      ],
      lock: (s) => s.ran,
    },
    { text: 'Aja koe loppuun. Mitä jää jäljelle?', done: (s) => s.ran },
    { text: 'Laske, kuinka monta prosenttia massasta on heliumia.', key: 'share', unit: '%' },
    {
      text: 'Veressäsi on rautaa. Missä se syntyi?',
      key: 'iron',
      options: [
        ['star', 'raskaassa tähdessä ennen Aurinkoa'],
        ['bang', 'alkuräjähdyksessä ensimmäisten minuuttien aikana'],
        ['earth', 'Maan sisällä'],
      ],
    },
  ],
  Scene: HeScene,
  hint: 'Jokainen heliumydin tarvitsee kaksi neutronia ja kaksi protonia. Sen massa on neljä nukleonia. Vertaa kaikkiin nukleoneihin.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.ran) return { ok: false, say: 'Aja koe loppuun.' }
    const share = 100 * helium(s.n, s.n + s.p)
    const hes = s.n / 2
    return (
      first(
        wrongNumber(s.share, share, 0.8, { at: 'share', unit: '%', empty: 'Montako nukleonia on heliumissa? Montako niitä on yhteensä?', far: `Heliumissa on ${4 * hes} nukleonia. Yhteensä niitä on ${s.n + s.p}.`, usual: [[(100 * s.n) / (s.n + s.p), 'Heliumissa on myös protoneja. Montako nukleonia siinä on yhteensä?', 0.4], [(100 * hes) / (hes + s.p - s.n), 'Tämä on ytimien määrä. Heliumydin painaa neljä kertaa enemmän kuin vety-ydin.', 0.4], [(400 * hes) / s.p, 'Jaa kaikilla nukleoneilla, ei vain protoneilla.', 0.4]] }),
        wrongChoice(s.iron, 'star', { at: 'iron', empty: 'Mitä alkuaineita ensimmäisten minuuttien jälkeen oli?', wrong: { bang: 'Avaruus jäähtyi nopeasti. Ehtikö syntyä muuta kuin vetyä ja heliumia?', earth: 'Maan sisällä ei ole fuusiota. Missä kevyet ytimet yhdistyvät raudaksi asti?' } }),
      ) ?? { ok: true, say: `Massasta ${fi(share)} % on heliumia ja loput vetyä. Mittaukset vanhoista tähdistä antavat saman tuloksen.${s.guess === 'quarter' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, ran: true, guess: s.guess || 'quarter', share: fi(100 * helium(s.n, s.n + s.p)), iron: 'star' }),
  vary: (n) => [{ n: 4, p: 28 }, { n: 4, p: 20 }, { n: 4, p: 36 }][(n - 1) % 3],
  after: (s) =>
    `$$\\frac{${2 * s.n}\\ \\text{nukleonia heliumissa}}{${s.n + s.p}\\ \\text{nukleonia}}\\approx${tex(100 * helium(s.n, s.n + s.p))}\\ \\%$$\n\nTämä on yksi kolmesta todisteesta alkuräjähdykselle:\n\n1. **Punasiirtymä**: avaruus laajenee.\n2. **Taustasäteily**: avaruus oli ennen kuuma.\n3. **Vedyn ja heliumin määrä**: laskut ja mittaukset antavat saman.\n\nRaskaammat alkuaineet syntyvät tähdissä. Fuusio antaa energiaa vain rautaan asti. Raudan jälkeiset aineet syntyvät, kun raskas tähti räjähtää tai neutronitähdet törmäävät. Kehosi atomit ovat vanhojen tähtien tuhkaa.`,
  limits: { n: [2, 8], p: [8, 40] },
})

// ------------------------------------------------------------------ 6 · matter that nobody sees
type Dark = { d: number; guess: string; tried: boolean; fits: boolean; v: number; r: number; M: string; why: string }
const massOf = (s: Pick<Dark, 'v' | 'r'>) => inside(s.v * 1000, s.r * 1e20) / 1e41
function DarkScene({ s, set, solved }: SceneProps<Dark>) {
  const run = useRun({ end: 60, rate: 1 })
  return (
    <>
      <SpinView speed={(r) => orbit(r, s.d)} t={run.t} dark={s.d} label={`Galaksi, jonka tähdet kiertävät keskustaa. Pimeää ainetta on ${fi(s.d, 2)} yksikköä.`} />
      <RunBar run={run} digits={0} disabled={!s.guess} />
      <MeasurePlot x={{ max: 28, sym: 'r', unit: 'kpc', ticks: [0, 5, 10, 15, 20, 25] }} y={{ max: 330, sym: 'v', unit: 'km/s', ticks: [0, 100, 200, 300] }} points={s.guess ? MEASURED : []} height={240} label={s.guess ? 'Kuvaaja: tähtien mitattu ratanopeus pysyy lähes samana. Näkyvän aineen käyrä laskee.' : 'Kuvaaja: näkyvän aineen ennuste tähtien ratanopeudelle.'}>
        {(X, Y) => (
          <>
            <path className="line other dashed" d={curve((r) => orbit(r, 0), 1, 27.5, X, Y)} />
            {s.d > 0 && <path className="line fit" d={curve((r) => orbit(r, s.d), 1, 27.5, X, Y)} />}
          </>
        )}
      </MeasurePlot>
      <Slider label="Lisää pimeää ainetta" value={s.d} min={0} max={2.4} step={0.05} digits={2} disabled={!s.guess || solved} onLive={(d) => set({ d }, true)} onDone={(d) => set({ d, tried: true, fits: s.fits || offBy(d) < 7 })} />
      <Readings items={[{ label: 'Ero mittauksista', value: s.guess ? `${fi(offBy(s.d))} km/s` : '?', tone: offBy(s.d) < 7 ? 'good' : 'bad' }]} />
      <Fixed items={['katkoviiva: vain näkyvä aine', `laske: v = ${fi(s.v)} km/s, r = ${fi(s.r, 1)} · 10²⁰ m`, 'γ = 6,67 · 10⁻¹¹ N·m²/kg²']} />
    </>
  )
}
const dark = step<Dark>({
  text: 'Tähdet kiertävät galaksin keskustaa. Gravitaatio pitää ne radallaan. Suurin osa näkyvästä aineesta on keskellä. Katkoviiva on ennuste, jossa on mukana vain se aine, jonka näemme.',
  start: { d: 0, guess: '', tried: false, fits: false, v: 230, r: 3, M: '', why: '' },
  tasks: [
    {
      text: 'Ennusta: miten nopeasti galaksin reunan tähdet oikeasti kiertävät?',
      key: 'guess',
      options: [
        ['flat', 'lähes yhtä nopeasti kuin sisemmät tähdet'],
        ['slow', 'paljon hitaammin, kuten ulkoplaneetat'],
        ['stop', 'Ne eivät liiku.'],
      ],
      lock: (s) => s.tried,
    },
    { text: 'Vertaa mittauksia ennusteeseen. Lisää pimeää ainetta, kunnes käyrä kulkee pisteiden kautta.', done: (s) => s.fits },
    { text: 'Laske massa, joka on radan sisäpuolella. Arvot ovat kuvan alla. Kirjoita vain luku ennen kymmenpotenssia $10^{41}$.', key: 'M', unit: '· 10⁴¹ kg' },
    {
      text: 'Mistä tiedämme, että pimeää ainetta on?',
      key: 'why',
      options: [
        ['pull', 'Se vetää tähtiä puoleensa, vaikka sitä ei näy.'],
        ['black', 'Näemme sen mustina pilvinä.'],
        ['shine', 'Se säteilee röntgensäteilyä.'],
      ],
    },
  ],
  Scene: DarkScene,
  hint: 'Gravitaatio on keskeisvoima: γMm : r² = mv² : r. Ratkaise M = v²r : γ.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.fits) return { ok: false, say: `Käyrä eroaa mittauksista keskimäärin ${fi(offBy(s.d))} km/s. Kulkeeko se pisteiden ylä- vai alapuolella?` }
    const M = massOf(s)
    return (
      first(
        wrongNumber(s.M, M, M * 0.025, {
          at: 'M',
          unit: '10⁴¹ kg',
          empty: 'Ratkaise massa kaavasta γMm : r² = mv² : r.',
          far: `Laske (${fi(s.v)} · 10³)² · ${fi(s.r, 1)} · 10²⁰ : (6,67 · 10⁻¹¹).`,
          usual: [
            [M / 1e6, 'Muunna nopeus metreiksi sekunnissa.', M / 5e7],
            [M / (s.v * 1000), 'Nopeus on kaavassa neliönä.', M / (s.v * 4e4)],
            [M * 10, 'Tarkista kymmenpotenssi.', M * 0.2],
            [M / 10, 'Tarkista kymmenpotenssi.', M * 0.002],
          ],
        }),
        wrongChoice(s.why, 'pull', { at: 'why', empty: 'Mitä tähtien nopeus kertoo?', wrong: { black: 'Pimeä aine ei ota vastaan valoa eikä lähetä sitä. Mistä sen voi silti huomata?', shine: 'Pimeä aine ei lähetä mitään säteilyä. Mistä sen voi silti huomata?' } }),
      ) ?? { ok: true, say: `Radan sisällä on ainetta ${fi(M, 1)} · 10⁴¹ kg eli noin ${fi(Math.round((M * 1e41) / SUN / 1e10) * 10)} miljardia Auringon massaa. Näkyvää ainetta on vain osa siitä.${s.guess === 'flat' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, d: 1, guess: s.guess || 'flat', tried: true, fits: true, M: fi(massOf(s), 2), why: 'pull' }),
  vary: (n) => [{ v: 210, r: 5 }, { v: 240, r: 3.6 }, { v: 205, r: 6.2 }][(n - 1) % 3],
  after: (s) =>
    `$$\\gamma\\frac{Mm}{r^2}=m\\frac{v^2}{r}\\ \\Rightarrow\\ M=\\frac{v^2r}{\\gamma}$$\n\n$$M=\\frac{(${tex(s.v)}\\cdot10^3)^2\\cdot${tex(s.r, 1)}\\cdot10^{20}}{6{,}67\\cdot10^{-11}}\\ \\mathrm{kg}\\approx${tex(massOf(s), 1)}\\cdot10^{41}\\ \\mathrm{kg}$$\n\nJos kaikki aine olisi näkyvää, reunan tähdet kiertäisivät hitaasti. Ne eivät kierrä. Galaksissa on siis [[pimeä aine|pimeää ainetta]].\n\nKukaan ei vielä tiedä, mitä se on. Lisäksi avaruuden laajeneminen kiihtyy. Syytä kutsutaan **pimeäksi energiaksi**. Tavallista ainetta on maailmankaikkeudesta vain noin 5 %.`,
  limits: { d: [0, 2.4], v: [150, 300], r: [2, 8] },
})

// ------------------------------------------------------------------ everything free
type Free = { M: number }
const ENDS = { dwarf: 'valkoinen kääpiö', neutron: 'neutronitähti', hole: 'musta aukko' }
const years = (y: number) => (y >= 1e9 ? `${fi(y / 1e9, y < 1e10 ? 1 : 0)} mrd vuotta` : `${fi(Number((y / 1e6).toPrecision(2)))} milj. vuotta`)
function FreeScene({ s, set }: SceneProps<Free>) {
  const end = leftover(s.M)
  const run = useRun({ end: 1, rate: 0.14 })
  return (
    <>
      <LifeView M={s.M} t={run.t} end={end} label={`Tähti, jonka massa on ${fi(s.M, 1)} Auringon massaa. ${run.t < 0.7 ? 'Se loistaa tasaisesti.' : run.t < 0.88 ? 'Se paisuu punaiseksi jättiläiseksi.' : `Siitä jää ${ENDS[end]}.`}`} />
      <RunBar run={clip(run, 1 / 0.14)} digits={1} scale={1 / 0.14} step={0.01} />
      <Slider label="Tähden massa" unit="× Aurinko" value={s.M} min={0.5} max={40} step={0.5} digits={1} {...moves(set, 'M')} />
      <Readings
        items={[
          { label: 'Tähti loistaa', value: years(life(s.M)), tone: 'v' },
          { label: 'Vaihe', value: run.t < 0.7 ? 'fuusio: vety → helium' : run.t < 0.88 ? 'punainen jättiläinen' : end === 'dwarf' ? 'uloin kerros irtoaa' : 'supernova' },
          { label: 'Jäljelle jää', value: run.t > 0.88 ? ENDS[end] : '?' },
        ]}
      />
    </>
  )
}

export default {
  terms: TERMS['fy8-kosmos'],
  steps: { punasiirtyma: shift, hubble, venyminen: stretch, aikajana: era, helium: he, pimea: dark },
  free: {
    text: 'Tähti syntyy, kun kaasupilvi kutistuu. Säädä tähden massa ja aja sen elämä. Kumpi elää pidempään, raskas vai kevyt tähti? Milloin jäljelle jää musta aukko?',
    start: { M: 1 },
    Scene: FreeScene,
  },
  remember: [
    'Punasiirtymä: $z=\\frac{\\Delta\\lambda}{\\lambda_0}\\approx\\frac vc$.',
    'Hubblen–Lemaîtren laki: $v=H_0d$. Avaruus laajenee, eikä sillä ole keskipistettä.',
    'Aalto venyy avaruuden mukana: $\\frac{\\lambda}{\\lambda_0}=1+z$.',
    'Järjestys: protonit ja neutronit, ytimet, atomit, tähdet, Aurinkokunta.',
    'Kolme todistetta: punasiirtymä, taustasäteily, vedyn ja heliumin määrä.',
    'Raskaat alkuaineet syntyvät tähdissä. Pimeä aine näkyy vain gravitaation kautta.',
  ],
  limits: 'Aikajanalla jokaisella vaiheella on yhtä paljon tilaa, vaikka ajat ovat hyvin eripituisia. Kun galaksi on hyvin kaukana, kaava z = v/c ei enää päde. Galaksien nopeudet ja tähtien ratanopeudet on laskettu mallista, johon on lisätty pieni satunnainen poikkeama. Ne eivät ole oikeita mittauksia. Tähden elinikä on arvio.',
} satisfies Lesson
