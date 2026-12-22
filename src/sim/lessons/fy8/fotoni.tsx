import { fi, tex } from '../../format'
import { lineOf } from '../../physics/fit'
import { edge, EV, HE, kinetic, matterWave, passing, perSecond, photon, waveOf } from '../../physics/photon'
import { ME } from '../../physics/particle'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, moves, Readings, RunBar, Slider, Toggle } from '../../player/Controls'
import { useRun } from '../../player/useRun'
import { MeasurePlot } from '../../scenes/bench'
import { CountView, HitsView, ScopeView, TubeView, type Small } from '../../scenes/photon'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

// ------------------------------------------------------------------ 1 · light comes in packets
type Pack = { nm: number; total: number; seen: { [k: string]: number }; guess: string; lam: number; mW: number; E: string; n: string }
const LIGHTS: { [k: string]: number } = { red: 650, blue: 450 }
const countOf = (total: number, nm: number) => Math.round(total / photon(nm))
const stream = (s: Pack) => perSecond(s.mW / 1000, s.lam) / 1e15
function PackScene({ s, set, solved }: SceneProps<Pack>) {
  const n = countOf(s.total, s.nm)
  const key = s.nm === LIGHTS.blue ? 'blue' : 'red'
  const run = useRun({ end: 1, rate: 0.2, onEnd: () => set({ seen: { ...s.seen, [key]: n } }) })
  return (
    <>
      <CountView nm={s.nm} n={n} t={run.t} told={!!s.guess} label={`Valo tulee ilmaisimeen yksittäisinä fotoneina. ${s.guess ? `Laskuri näyttää ${Math.round(run.t * n)}.` : ''}`} />
      <RunBar run={{ ...run, rate: run.rate / 0.2, setRate: (r) => run.setRate(r * 0.2) }} digits={1} scale={5} step={0.02} disabled={!s.guess} />
      <div className="sim-row spread">
        <Toggle
          label="Valon väri"
          value={key}
          options={[
            ['red', 'punainen 650 nm'],
            ['blue', 'sininen 450 nm'],
          ]}
          disabled={!s.guess || solved}
          onPick={(k) => {
            run.seek(0)
            set({ nm: LIGHTS[k] })
          }}
        />
      </div>
      <Readings items={[{ label: 'Punaisia fotoneja', value: s.seen.red ? String(s.seen.red) : '–' }, { label: 'Sinisiä fotoneja', value: s.seen.blue ? String(s.seen.blue) : '–' }]} />
      <Fixed items={[`valon energia on aina ${fi(s.total)} eV`, `laser: ${fi(s.lam)} nm, ${fi(s.mW, 1)} mW`, 'hc = 1240 eV·nm', '1 eV = 1,60 · 10⁻¹⁹ J']} />
    </>
  )
}
const pack = step<Pack>({
  text: 'Valo on aalto, mutta sen energia tulee paketteina. Yksi paketti on [[fotoni]]. Sen energia on $E=hf=\\frac{hc}{\\lambda}$. Ilmaisin laskee fotonit yksi kerrallaan. Jokaisessa kokeessa valon kokonaisenergia on sama.',
  start: { nm: 650, total: 60, seen: { red: 0, blue: 0 }, guess: '', lam: 532, mW: 2, E: '', n: '' },
  tasks: [
    {
      text: 'Ennusta: punaisessa ja sinisessä valossa on yhtä paljon energiaa. Kummassa on enemmän fotoneja?',
      key: 'guess',
      options: [
        ['red', 'punaisessa'],
        ['blue', 'sinisessä'],
        ['same', 'yhtä monta'],
      ],
      lock: (s) => s.seen.red > 0 && s.seen.blue > 0,
    },
    { text: 'Laske fotonit molemmilla väreillä: aja koe loppuun kaksi kertaa.', done: (s) => s.seen.red > 0 && s.seen.blue > 0 },
    { text: 'Kuvan alla on laser. Laske sen yhden fotonin energia.', key: 'E', unit: 'eV' },
    { text: 'Montako fotonia laser lähettää sekunnissa? Kirjoita vain luku ennen kymmenpotenssia $10^{15}$.', key: 'n', unit: '· 10¹⁵' },
  ],
  Scene: PackScene,
  hint: 'Nopea lasku: E = 1240 eV·nm : λ. Laser lähettää sekunnissa energian Pt. Muunna fotonin energia jouleiksi ja jaa.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.seen.red || !s.seen.blue) return { ok: false, say: `Aja koe loppuun myös ${s.seen.red ? 'sinisellä' : 'punaisella'} valolla.` }
    const E = photon(s.lam)
    const n = stream(s)
    return (
      first(
        wrongNumber(s.E, E, E * 0.02, { at: 'E', unit: 'eV', empty: 'Laske E = hc : λ.', far: `Laske 1240 eV·nm : ${fi(s.lam)} nm.`, usual: [[s.lam / 1240, 'Jaoit väärin päin.', 0.02], [E * 1.6, 'Kysytään elektronivoltteina, ei jouleina.', 0.1]] }),
        wrongNumber(s.n, n, n * 0.03, {
          at: 'n',
          unit: '10¹⁵',
          empty: 'Laser antaa sekunnissa energian P · 1 s. Montako fotonin energiaa siihen mahtuu?',
          far: `Energia sekunnissa on ${fi(s.mW, 1)} · 10⁻³ J. Yhden fotonin energia on ${fi(E, 2)} · 1,60 · 10⁻¹⁹ J. Jaa.`,
          usual: [
            [n * 1000, 'Muunna milliwatit wateiksi.', n * 40],
            [n * 10, 'Tarkista kymmenpotenssi.', n / 4],
            [n / 10, 'Tarkista kymmenpotenssi.', n / 300],
          ],
        }),
      ) ?? { ok: true, say: `Yhden fotonin energia on ${fi(E, 2)} eV, ja laser lähettää noin ${fi(n, 1)} · 10¹⁵ fotonia sekunnissa. Punaisen fotonin energia on pienempi, joten punaisia tarvitaan enemmän.${s.guess === 'red' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'red', seen: { red: countOf(s.total, 650), blue: countOf(s.total, 450) }, E: fi(photon(s.lam), 2), n: fi(stream(s), 2) }),
  vary: (n) => [{ lam: 473, mW: 1.5 }, { lam: 635, mW: 3 }, { lam: 405, mW: 4, total: 80 }][(n - 1) % 3],
  after: (s) =>
    `$$E=\\frac{hc}{\\lambda}=\\frac{1240\\ \\mathrm{eV\\cdot nm}}{${tex(s.lam)}\\ \\mathrm{nm}}\\approx${tex(photon(s.lam), 2)}\\ \\mathrm{eV}$$\n\n$$n=\\frac{Pt}{E}=\\frac{${tex(s.mW, 1)}\\cdot10^{-3}\\ \\mathrm J}{${tex(photon(s.lam), 2)}\\cdot1{,}60\\cdot10^{-19}\\ \\mathrm J}\\approx${tex(stream(s), 1)}\\cdot10^{15}$$\n\nFotoneja on niin paljon, että valo näyttää jatkuvalta.\n\n- **Väri** kertoo yhden fotonin energian.\n- **Kirkkaus** kertoo fotonien määrän.\n\nKun jokin suure voi saada vain tiettyjä arvoja, se on **kvantittunut**.`,
  limits: { nm: [400, 700], total: [40, 100], lam: [400, 700], mW: [0.5, 10] },
})

// ------------------------------------------------------------------ 2 · when an electron gets out
type Edge = { metal: string; W: number; nm: number; level: number; guess: string; bright: boolean; found: boolean; edge: string; what: string }
const QUANTUM = 1.6
function EdgeScene({ s, set, solved }: SceneProps<Edge>) {
  const run = useRun({ end: 90, rate: 1 })
  const Ek = kinetic(photon(s.nm), s.W)
  const out = Ek > 0
  const right = edge(s.W)
  const settle = (patch: Partial<Edge>) => {
    const n = { ...s, ...patch }
    set({ ...patch, bright: s.bright || (!!s.guess && n.nm >= 640 && n.level === 5), found: s.found || (!!s.guess && n.nm <= right && n.nm > right - 11) })
  }
  const free = !!s.guess && !solved
  return (
    <>
      <TubeView nm={s.nm} rate={s.level * QUANTUM} Ek={Ek} t={run.t} metal={s.metal} label={`Valo osuu metalliin. Aallonpituus on ${fi(s.nm)} nanometriä. ${s.guess ? (out ? 'Elektroneja irtoaa.' : 'Elektroneja ei irtoa.') : ''}`} />
      <RunBar run={run} digits={0} disabled={!s.guess} />
      <div className="sim-sliders">
        <Slider label="Valon aallonpituus" sym="λ" unit="nm" value={s.nm} min={300} max={700} step={5} nudge={5} disabled={!free} onLive={(nm) => set({ nm }, true)} onDone={(nm) => settle({ nm })} />
        <Slider label="Valon kirkkaus" value={s.level} min={1} max={5} disabled={!free} onLive={(level) => set({ level }, true)} onDone={(level) => settle({ level })} />
      </div>
      <Readings
        items={[
          { label: 'Fotonin energia', value: `${fi(photon(s.nm), 2)} eV` },
          { label: 'Elektroneja sekunnissa', value: !s.guess ? '?' : out ? `${fi(s.level * 20)} miljoonaa` : 'ei yhtään', tone: 'v' },
          { label: 'Nopeimman liike-energia', value: !s.guess ? '?' : out ? `${fi(Ek, 2)} eV` : '–' },
        ]}
      />
      <Fixed items={[`${s.metal}: irrotustyö W₀ = ${fi(s.W, 2)} eV`, 'paina toistoa, niin näet elektronit']} />
    </>
  )
}
const edgeStep = step<Edge>({
  text: 'Valo voi irrottaa metallista elektroneja: tämä on [[valosähköilmiö]]. Yksi fotoni antaa kaiken energiansa **yhdelle** elektronille. Irrottaminen vaatii energian $W_0$, joka on metallin [[irrotustyö]]. Aloita punaisella valolla.',
  start: { metal: 'kalium', W: 2.29, nm: 650, level: 1, guess: '', bright: false, found: false, edge: '', what: '' },
  tasks: [
    {
      text: 'Ennusta: heikko punainen valo ei irrota elektroneja. Teet siitä paljon kirkkaampaa. Mitä tapahtuu?',
      key: 'guess',
      options: [
        ['some', 'Elektroneja alkaa irrota.'],
        ['none', 'Yhtään elektronia ei irtoa.'],
        ['late', 'Elektroneja irtoaa vähän ajan kuluttua.'],
      ],
      lock: (s) => s.bright,
    },
    { text: 'Kokeile kirkkainta punaista valoa (650 nm).', done: (s) => s.bright },
    { text: 'Lyhennä aallonpituutta. Etsi pisin aallonpituus, joka vielä irrottaa elektroneja.', done: (s) => s.found },
    { text: 'Laske tämä raja irrotustyöstä.', key: 'edge', unit: 'nm' },
    {
      text: 'Käytä nyt sinistä valoa (450 nm) ja muuta vain kirkkautta. Mikä muuttuu?',
      key: 'what',
      options: [
        ['n', 'vain elektronien määrä'],
        ['v', 'vain elektronien nopeus'],
        ['both', 'molemmat'],
      ],
    },
  ],
  Scene: EdgeScene,
  hint: 'Rajalla fotonin energia on tasan irrotustyö: hc : λ = W₀. Yksi fotoni, yksi elektroni.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.bright) return { ok: false, say: 'Säädä aallonpituudeksi 650 nm ja kirkkaus suurimmaksi.' }
    if (!s.found) return { ok: false, say: 'Lyhennä aallonpituutta viiden nanometrin askelin. Milloin ensimmäiset elektronit irtoavat?' }
    const e = edge(s.W)
    return (
      first(
        wrongNumber(s.edge, e, e * 0.015, { at: 'edge', unit: 'nm', empty: 'Laske λ = hc : W₀.', far: `Laske 1240 eV·nm : ${fi(s.W, 2)} eV.`, usual: [[s.W * 1240, 'Jaa irrotustyöllä, älä kerro.', 40]] }),
        wrongChoice(s.what, 'n', { at: 'what', empty: 'Säädä 450 nm ja muuta vain kirkkautta. Katso molempia lukemia.', wrong: { v: 'Kirkkaus lisää fotoneja. Muuttuuko yhden fotonin energia?', both: 'Katso lukemaa Nopeimman liike-energia, kun muutat kirkkautta.' } }),
      ) ?? { ok: true, say: `Raja on ${fi(e)} nm. Kirkkaus lisää elektroneja, mutta ei tee niistä nopeampia.${s.guess === 'none' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'none', bright: true, found: true, nm: 450, level: 3, edge: fi(edge(s.W)), what: 'n' }),
  vary: (n) => [{ metal: 'barium', W: 2.52 }, { metal: 'cesium', W: 1.95 }, { metal: 'litium', W: 2.93 }][(n - 1) % 3],
  after: (s) =>
    `$$\\lambda_0=\\frac{hc}{W_0}=\\frac{1240\\ \\mathrm{eV\\cdot nm}}{${tex(s.W, 2)}\\ \\mathrm{eV}}\\approx${tex(edge(s.W))}\\ \\mathrm{nm}$$\n\nTätä vastaava taajuus on [[rajataajuus]] $f_0=\\frac{W_0}{h}$.\n\nJos fotoni on liian heikko, sillä ei ole väliä, montako niitä on. Elektroni ei voi kerätä monta heikkoa fotonia yhteen.\n\nAaltomalli ei selitä tätä: aallon mukaan kirkas valo antaisi aina tarpeeksi energiaa, kun vain odotat. Einstein selitti kokeen fotoneilla vuonna 1905 ja sai siitä Nobelin palkinnon.`,
  limits: { W: [1.8, 3.6], nm: [300, 700], level: [1, 5] },
})

// ------------------------------------------------------------------ 3 · a voltage as a brake
type Brake = { f: number; U: number }
type Stop = { W: number; f: number; U: number; list: Brake[]; k: string; w: string; other: string; note: string }
/** eV for a frequency in 10¹⁴ Hz */
const EkOf = (s: Pick<Stop, 'W'>, f: number) => HE * f * 1e14 - s.W
const spreadF = (list: Brake[]) => list.length >= 4 && list[list.length - 1].f - list[0].f >= 3
function StopScene({ s, set, solved }: SceneProps<Stop>) {
  const run = useRun({ end: 90, rate: 1 })
  const Ek = EkOf(s, s.f)
  const nA = 12 * passing(s.U, Ek)
  const add = () => {
    if (s.U < Ek - 0.021) return set({ note: 'Virta kulkee vielä. Kasvata jännitettä.' })
    if (s.U > Ek + 0.05) return set({ note: 'Virta on jo kauan ollut nolla. Pienennä jännitettä, kunnes virta juuri loppuu.' })
    set({ note: '', list: [...s.list.filter((p) => Math.abs(p.f - s.f) > 0.2), { f: s.f, U: s.U }].sort((a, b) => a.f - b.f).slice(-8) })
  }
  const pts = s.list.map((p) => [p.f, p.U] as [number, number])
  const fit = pts.length > 1 ? lineOf(pts) : undefined
  return (
    <>
      <TubeView nm={waveOf(s.f * 1e14)} rate={5} Ek={Ek} U={s.U} t={run.t} amp={`${fi(nA, 1)} nA`} metal="metalli X" label={`Valosähköputki. Valon taajuus on ${fi(s.f, 1)} kertaa ${'10¹⁴'} hertsiä, vastajännite ${fi(s.U, 2)} volttia ja virta ${fi(nA, 1)} nanoampeeria.`} />
      <RunBar run={run} digits={0} />
      <div className="sim-sliders">
        <Slider label="Valon taajuus" sym="f" unit="· 10¹⁴ Hz" value={s.f} min={7} max={12} step={0.5} digits={1} disabled={solved} onLive={(f) => set({ f }, true)} onDone={(f) => set({ f, note: '' })} />
        <Slider label="Vastajännite" sym="U" unit="V" value={s.U} min={0} max={3.2} step={0.02} digits={2} disabled={solved} onLive={(U) => set({ U }, true)} onDone={(U) => set({ U, note: '' })} />
      </div>
      <div className="sim-row spread">
        <button type="button" className="btn small" disabled={solved} onClick={add}>
          Tallenna pysäytysjännite
        </button>
        <span className="muted small">{s.note || `${s.list.length} mittausta`}</span>
      </div>
      <MeasurePlot x={{ max: 13, sym: 'f', unit: '10¹⁴ Hz', ticks: [0, 2, 4, 6, 8, 10, 12] }} y={{ max: 3.4, sym: 'U₀', unit: 'V', ticks: [0, 1, 2, 3] }} points={pts} height={240} label={`Kuvaaja: pysäytysjännite taajuuden funktiona. Mittauksia on ${s.list.length}.`}>
        {(X, Y) => fit && spreadF(s.list) && <path className="line fit" d={`M${X(-fit.b / fit.k)} ${Y(0)}L${X(12.6)} ${Y(fit.k * 12.6 + fit.b)}`} />}
      </MeasurePlot>
    </>
  )
}
const stop = step<Stop>({
  text: 'Kuinka paljon energiaa elektronille jää? $E_k=hf-W_0$. Mittaa se jännitteellä, joka jarruttaa elektroneja. Kun nopeinkin elektroni juuri pysähtyy, jännite on [[pysäytysjännite]] $U_0$, ja $eU_0=E_k$. Metalli X on tuntematon.',
  start: { W: 2.6, f: 8, U: 0, list: [], k: '', w: '', other: '', note: '' },
  tasks: [
    { text: 'Kasvata vastajännitettä, kunnes virta juuri loppuu. Tallenna. Tee sama ainakin neljällä taajuudella, pienillä ja suurilla.', done: (s) => spreadF(s.list) },
    { text: 'Laske suoran kulmakerroin: se on Planckin vakio. Kirjoita vain luku ennen kymmenpotenssia $10^{-15}$.', key: 'k', unit: '· 10⁻¹⁵ eV·s' },
    { text: 'Laske metallin X irrotustyö.', key: 'w', unit: 'eV' },
    {
      text: 'Toisen metallin irrotustyö on suurempi. Miten sen suora eroaa tästä?',
      key: 'other',
      options: [
        ['steep', 'Se on jyrkempi.'],
        ['right', 'Se on yhtä jyrkkä, mutta kauempana oikealla.'],
        ['flat', 'Se on loivempi.'],
      ],
    },
  ],
  Scene: StopScene,
  hint: 'Valitse suoralta kaksi kaukaista pistettä: h = ΔU₀ : Δf. Irrotustyö: W₀ = hf − eU₀ yhdestä mittauksesta.',
  check: (s) => {
    if (!spreadF(s.list)) return { ok: false, say: s.list.length < 4 ? `Mittauksia on ${s.list.length}. Tallenna ainakin neljä eri taajuudella.` : 'Taajuudet ovat lähellä toisiaan. Mittaa myös pieni ja suuri taajuus.' }
    const p = s.list[s.list.length - 1]
    const q = s.list[0]
    return (
      first(
        wrongNumber(s.k, HE * 1e15, 0.3, {
          at: 'k',
          unit: '10⁻¹⁵ eV·s',
          empty: 'Kuinka paljon jännite kasvaa, kun taajuus kasvaa?',
          far: `Esimerkiksi: (${fi(p.U, 2)} V − ${fi(q.U, 2)} V) : (${fi(p.f, 1)} − ${fi(q.f, 1)}) · 10¹⁴ Hz.`,
          usual: [
            [HE * 1e14, 'Tarkista kymmenpotenssi: 10⁻¹⁴ = 10 · 10⁻¹⁵.', 0.03],
            [p.U / p.f, 'Suora ei kulje origon kautta. Käytä kahden pisteen erotuksia.', 0.05],
            [(10 * p.U) / p.f, 'Suora ei kulje origon kautta. Käytä kahden pisteen erotuksia.', 0.25],
          ],
        }),
        wrongNumber(s.w, s.W, 0.14, {
          at: 'w',
          unit: 'eV',
          empty: 'Ratkaise W₀ kaavasta E = hf − W₀ yhdestä mittauksesta.',
          far: `Fotonin energia taajuudella ${fi(p.f, 1)} · 10¹⁴ Hz on ${fi(HE * p.f * 1e14, 2)} eV. Elektronille jää ${fi(p.U, 2)} eV.`,
          usual: [[HE * p.f * 1e14, 'Tämä on fotonin energia. Vähennä siitä elektronin liike-energia.', 0.08]],
        }),
        wrongChoice(s.other, 'right', { at: 'other', empty: 'Mikä luku on suoran kulmakerroin? Riippuuko se metallista?', wrong: { steep: 'Kulmakerroin on h. Se on sama kaikille metalleille.', flat: 'Kulmakerroin on h. Se on sama kaikille metalleille.' } }),
      ) ?? { ok: true, say: `Planckin vakio on noin 4,1 · 10⁻¹⁵ eV·s ja irrotustyö noin ${fi(s.W, 1)} eV. Kaikilla metalleilla suora on yhtä jyrkkä.` }
    )
  },
  solve: (s) => ({ ...s, note: '', f: 12, U: Math.round(EkOf(s, 12) * 50) / 50, list: [7, 8.5, 10, 12].map((f) => ({ f, U: Math.round(EkOf(s, f) * 50) / 50 })), k: '4,14', w: fi(s.W, 2), other: 'right' }),
  vary: (n) => [{ W: 2.4 }, { W: 2.8 }, { W: 2.2, f: 9 }][(n - 1) % 3],
  after: (s) =>
    `$$eU_0=hf-W_0$$\n\n- Kulmakerroin on Planckin vakio: $h\\approx4{,}14\\cdot10^{-15}\\ \\mathrm{eV\\cdot s}$. Jouleina se on $6{,}63\\cdot10^{-34}\\ \\mathrm{J\\cdot s}$.\n- Suora leikkaa vaaka-akselin rajataajuudessa: $f_0=\\frac{W_0}{h}\\approx${tex(s.W / (HE * 1e14), 1)}\\cdot10^{14}\\ \\mathrm{Hz}$.\n- Irrotustyö on tässä $W_0\\approx${tex(s.W, 1)}\\ \\mathrm{eV}$.\n\nKäytä koko laskussa samaa yksikköä: joko kaikki elektronivoltteina tai kaikki jouleina.\n\nPysäytysjännite 1,5 V tarkoittaa: nopeimmalla elektronilla oli energia 1,5 eV.`,
  limits: { W: [2, 2.85], f: [7, 12], U: [0, 3.2] },
})

// ------------------------------------------------------------------ 4 · an electron is a wave, too
type Matter = { v: number; v0: number; ran: boolean; guess: string; lam: string; faster: string; tried: boolean }
const lamOf = (v: number) => matterWave(ME, v * 1e6) * 1e9
const TOTAL = 2600
function MatterScene({ s, set, solved }: SceneProps<Matter>) {
  const twice = s.v > s.v0 * 1.5
  const run = useRun({ end: 12, rate: 1, onEnd: () => set(twice ? { tried: true } : { ran: true }) })
  const n = Math.round(TOTAL * (run.t / 12) ** 2.4)
  return (
    <>
      <HitsView n={n} lines={2.5 * (s.v / s.v0)} label={`Varjostin kahden raon takana. Siihen on osunut ${n} elektronia yksi kerrallaan.${n > 1500 ? ' Osumat muodostavat pystysuoria viivoja.' : ''}`} />
      <RunBar run={run} digits={0} disabled={!s.guess} />
      <div className="sim-row spread">
        <Toggle
          label="Elektronien nopeus"
          value={twice ? 'fast' : 'slow'}
          options={[
            ['slow', `${fi(s.v0, 1)} · 10⁶ m/s`],
            ['fast', `${fi(2 * s.v0, 1)} · 10⁶ m/s`],
          ]}
          disabled={!s.faster || solved}
          onPick={(k) => {
            run.seek(0)
            set({ v: k === 'fast' ? 2 * s.v0 : s.v0 })
          }}
        />
      </div>
      <Readings items={[{ label: 'Elektroneja osunut', value: fi(n), tone: 'v' }]} />
      <Fixed items={['kaksi hyvin kapeaa rakoa', `nopeus aluksi ${fi(s.v0, 1)} · 10⁶ m/s`, 'elektronin massa 9,11 · 10⁻³¹ kg', 'h = 6,63 · 10⁻³⁴ J·s']} />
    </>
  )
}
const matter = step<Matter>({
  text: 'Elektronit lentävät kahden raon läpi **yksi kerrallaan**. Jokainen osuu yhteen pisteeseen kuin hiukkanen. Kukaan ei tiedä etukäteen, mihin seuraava osuu. Louis de Broglie ehdotti vuonna 1924, että myös hiukkanen on aalto: $\\lambda=\\frac{h}{p}=\\frac{h}{mv}$.',
  start: { v: 2, v0: 2, ran: false, guess: '', lam: '', faster: '', tried: false },
  tasks: [
    {
      text: 'Ennusta: tuhansia elektroneja on tullut. Millainen kuvio varjostimella on?',
      key: 'guess',
      options: [
        ['two', 'kaksi viivaa, yksi kummankin raon takana'],
        ['many', 'monta viivaa'],
        ['even', 'tasaisesti pisteitä joka paikassa'],
      ],
      lock: (s) => s.ran,
    },
    { text: 'Aja koe loppuun. Milloin kuvio alkaa näkyä?', done: (s) => s.ran },
    { text: 'Laske elektronin aallonpituus.', key: 'lam', unit: 'nm' },
    {
      text: 'Elektronit ovat kaksi kertaa nopeampia. Mitä viivoille tapahtuu?',
      key: 'faster',
      options: [
        ['closer', 'Ne tulevat lähemmäs toisiaan.'],
        ['apart', 'Ne menevät kauemmas toisistaan.'],
        ['same', 'Ne eivät muutu.'],
      ],
      lock: (s) => s.tried,
    },
    { text: 'Vaihda suurempi nopeus ja aja koe loppuun.', done: (s) => s.tried },
  ],
  Scene: MatterScene,
  hint: 'Laske liikemäärä p = mv ja sitten λ = h/p. Viivojen väli on verrannollinen aallonpituuteen, kuten valolla.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.ran) return { ok: false, say: 'Aja koe loppuun. Anna tuhansien elektronien tulla.' }
    const lam = lamOf(s.v0)
    return (
      first(
        wrongNumber(s.lam, lam, lam * 0.03, {
          at: 'lam',
          unit: 'nm',
          empty: 'Laske λ = h : (mv).',
          far: `Laske 6,63 · 10⁻³⁴ : (9,11 · 10⁻³¹ · ${fi(s.v0, 1)} · 10⁶). Muunna nanometreiksi.`,
          usual: [
            [lam * 10, 'Tarkista kymmenpotenssi: 1 nm = 10⁻⁹ m.', lam / 4],
            [lam / 10, 'Tarkista kymmenpotenssi: 1 nm = 10⁻⁹ m.', lam / 300],
            [lam * 1000, 'Tämä on pikometreinä. Muunna nanometreiksi.', lam * 40],
          ],
        }),
        wrongChoice(s.faster, 'closer', { at: 'faster', empty: 'Mitä nopeus tekee aallonpituudelle?', wrong: { apart: 'Nopeus on nimittäjässä: λ = h : (mv). Kasvaako vai pieneneekö aallonpituus?', same: 'Aallonpituus riippuu nopeudesta. Mitä se tekee viivojen välille?' } }),
        !s.tried && { ok: false, say: 'Vaihda vielä suurempi nopeus ja aja koe loppuun.' },
      ) ?? { ok: true, say: `Elektronin aallonpituus on ${fi(lam, 2)} nm. Osumat ovat yksittäisiä pisteitä, mutta yhdessä ne piirtävät aallon kuvion.${s.guess === 'many' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, v: s.v0, guess: s.guess || 'many', ran: true, lam: fi(lamOf(s.v0), 3), faster: 'closer', tried: true }),
  vary: (n) => [{ v: 1.5, v0: 1.5 }, { v: 2.5, v0: 2.5 }, { v: 3, v0: 3 }][(n - 1) % 3],
  after: (s) =>
    `$$\\lambda=\\frac{h}{mv}=\\frac{6{,}63\\cdot10^{-34}}{9{,}11\\cdot10^{-31}\\cdot${tex(s.v0, 1)}\\cdot10^6}\\ \\mathrm m\\approx${tex(lamOf(s.v0), 2)}\\ \\mathrm{nm}$$\n\nTämä on [[aalto-hiukkasdualismi]]: valo ja aine näyttävät yhdessä kokeessa aallolta ja toisessa hiukkaselta.\n\n- Interferenssi ja diffraktio: aalto\n- Valosähköilmiö ja yksittäiset osumat: hiukkanen\n\nAalto kertoo **todennäköisyyden**: missä kuvio on kirkas, sinne elektroni osuu todennäköisesti.\n\nJalkapallollakin on aallonpituus, mutta se on noin $10^{-34}$ metriä. Sitä ei voi huomata.`,
  limits: { v: [1, 6], v0: [1, 3] },
})

// ------------------------------------------------------------------ everything free
type Free = { what: string; with: string; U: number }
const SIZES: { [k in Small]: [number, string] } = { bacteria: [2000, 'bakteeri'], virus: [150, 'virus'], atoms: [2, 'atomit'] }
function FreeScene({ s, set }: SceneProps<Free>) {
  const what = (s.what in SIZES ? s.what : 'virus') as Small
  const wave = s.with === 'light' ? 550 : s.with === 'uv' ? 250 : matterWave(ME, Math.sqrt((2 * EV * s.U) / ME)) * 1e9
  return (
    <>
      <ScopeView what={what} wave={wave} size={SIZES[what][0]} label={`Mikroskoopin kuva: ${SIZES[what][1]}. ${wave > SIZES[what][0] ? 'Kuva on täysin epäselvä.' : wave > SIZES[what][0] / 12 ? 'Kuva on vähän epäselvä.' : 'Kuva on terävä.'}`} />
      <div className="sim-row spread">
        <Toggle label="Kohde" value={what} options={Object.entries(SIZES).map(([k, v]) => [k, v[1]] as [string, string])} onPick={(k) => set({ what: k })} />
        <Toggle
          label="Mikroskooppi"
          value={s.with}
          options={[
            ['light', 'valo'],
            ['uv', 'UV'],
            ['e', 'elektronit'],
          ]}
          onPick={(k) => set({ with: k })}
        />
      </div>
      {s.with === 'e' && <Slider label="Elektronien kiihdytysjännite" sym="U" unit="V" value={s.U} min={1} max={5000} step={1} nudge={10} {...moves(set, 'U')} />}
      <Readings items={[{ label: 'Aallonpituus', value: `${fi(wave, wave > 10 ? 0 : 3)} nm`, tone: 'v' }, { label: 'Kohteen koko', value: `${fi(SIZES[what][0])} nm` }]} />
    </>
  )
}
export default {
  terms: TERMS['fy8-fotoni'],
  steps: { paketit: pack, kynnys: edgeStep, pysaytys: stop, aineaalto: matter },
  free: {
    text: 'Mikroskooppi ei näe yksityiskohtia, jotka ovat paljon pienempiä kuin aallonpituus. Mitä näet valolla? Mitä näet elektroneilla? Kuinka suuri jännite tarvitaan, jotta atomit erottuvat?',
    start: { what: 'virus', with: 'light', U: 50 },
    Scene: FreeScene,
  },
  remember: [
    'Fotonin energia: $E=hf=\\frac{hc}{\\lambda}$. Nopeasti: $\\frac{1240\\ \\mathrm{eV\\cdot nm}}{\\lambda}$.',
    'Väri kertoo fotonin energian, kirkkaus fotonien määrän.',
    'Valosähköilmiö: $E_k=hf-W_0$. Yksi fotoni, yksi elektroni.',
    'Kuvaajan $E_k(f)$ kulmakerroin on aina $h$.',
    'Myös hiukkasella on aallonpituus: $\\lambda=\\frac{h}{mv}$.',
  ],
  limits: 'Kuvissa on vain vähän fotoneja ja elektroneja. Oikeassa kokeessa vain pieni osa fotoneista irrottaa elektronin. Putken metallilevyjen välistä pientä lisäjännitettä ei oteta huomioon. Elektronimikroskoopin kuvaa huonontavat oikeasti myös linssit.',
} satisfies Lesson
