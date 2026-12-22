import { about, fi, num, tex } from '../../format'
import { heard, levelAt, placeOf, safeFor, strengthOf, together } from '../../physics/sound'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, moves, Readings, RunBar, Slider, Toggle } from '../../player/Controls'
import { curve } from '../../player/Svg'
import { useRun } from '../../player/useRun'
import { Listen, useTone } from '../../player/useTone'
import { MeasurePlot, Record } from '../../scenes/bench'
import { AirView, Cleaners, ConcertView, DopplerView, LevelBar, MicsView, Scope, Spectrum } from '../../scenes/sound'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

const V = 343

// ------------------------------------------------------------------ 1 · high and loud
type Tone = { f0: number; A0: number; f: number; A: number; byF: boolean; byA: boolean; guess: string; pitch: string; loud: string }
function ToneScene({ s, set, solved }: SceneProps<Tone>) {
  const run = useRun({ end: 0.05, rate: 0.0022 })
  const tone = useTone(s.f, s.A)
  const free = !!s.guess && !solved
  const put = (patch: Partial<Tone>) => {
    const next = { ...s, ...patch }
    set({ ...patch, byF: s.byF || (Math.abs(next.A - s.A0) < 0.01 && Math.abs(next.f - s.f0) >= 150), byA: s.byA || (Math.abs(next.f - s.f0) < 1 && Math.abs(next.A - s.A0) >= 0.2) })
  }
  return (
    <>
      <AirView lambda={V / s.f} A={s.A} phase={s.f * run.t} wide={3} label="Kaiutin värähtelee. Ilmaan syntyy tihentymiä ja harventumia, jotka kulkevat oikealle." />
      <RunBar run={{ ...run, rate: run.rate / 0.0022, setRate: (r) => run.setRate(r * 0.0022) }} scale={1000} step={0.0005} digits={1} unit="ms" speak="millisekuntia" />
      <Scope f={s.f} A={s.A} end={10} old={{ f: s.f0, A: s.A0 }} label={`Mikrofonin piirtämä käyrä. Taajuus on ${fi(s.f)} hertsiä.`} />
      <div className="sim-sliders">
        <Slider label="Taajuus" sym="f" unit="Hz" value={s.f} min={200} max={1200} step={50} disabled={!free} onLive={(f) => set({ f }, true)} onDone={(f) => put({ f })} />
        <Slider label="Amplitudi" sym="A" value={s.A} min={0.1} max={1} step={0.1} digits={1} disabled={!free} onLive={(A) => set({ A }, true)} onDone={(A) => put({ A })} />
      </div>
      <div className="sim-row spread">
        <Listen tone={tone} />
        <button type="button" className="btn ghost small" disabled={!free} onClick={() => set({ f: s.f0, A: s.A0 })}>
          Palauta alkuarvot
        </button>
      </div>
      <Fixed items={['katkoviiva: ääni alussa', 'p on ilman paineen muutos']} />
    </>
  )
}
const tone = step<Tone>({
  text: 'Kaiutin työntää ja vetää ilmaa. Ilmaan syntyy tihentymiä ja harventumia. Ne kulkevat eteenpäin: ääni on pitkittäinen aalto. Mikrofoni piirtää siitä käyrän.',
  start: { f0: 400, A0: 0.5, f: 400, A: 0.5, byF: false, byA: false, guess: '', pitch: '', loud: '' },
  tasks: [
    {
      text: 'Ennusta: taajuus kasvaa. Miten ääni muuttuu?',
      key: 'guess',
      options: [
        ['loud', 'Se on voimakkaampi.'],
        ['high', 'Se on korkeampi.'],
        ['fast', 'Se kulkee nopeammin.'],
      ],
      lock: (s) => s.byF,
    },
    { text: 'Muuta ensin vain taajuutta. Palauta sitten alkuarvot ja muuta vain amplitudia. Vertaa käyriä. Voit myös kuunnella.', done: (s) => s.byF && s.byA },
    {
      text: 'Mikä määrää äänen [[korkeus|korkeuden]]?',
      key: 'pitch',
      options: [
        ['f', 'taajuus'],
        ['A', 'amplitudi'],
        ['v', 'äänen nopeus'],
      ],
    },
    {
      text: 'Mikä määrää äänen [[voimakkuus|voimakkuuden]]?',
      key: 'loud',
      options: [
        ['f', 'taajuus'],
        ['A', 'amplitudi'],
        ['v', 'äänen nopeus'],
      ],
    },
  ],
  Scene: ToneScene,
  hint: 'Katso käyrää: tiheämpi käyrä tarkoittaa enemmän värähdyksiä sekunnissa. Korkeampi huippu tarkoittaa suurempaa paineen muutosta.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.byF) return { ok: false, say: 'Muuta taajuutta ainakin 150 Hz. Pidä amplitudi samana.' }
    if (!s.byA) return { ok: false, say: 'Palauta alkuarvot. Muuta sitten vain amplitudia.' }
    return (
      first(
        wrongChoice(s.pitch, 'f', { at: 'pitch', empty: 'Kumpi säädin muutti sitä, kuinka tiheä käyrä on?', wrong: { A: 'Amplitudi muuttaa huippujen kokoa. Kuulitko korkeamman vai voimakkaamman äänen?', v: 'Kaikki äänet kulkevat ilmassa yhtä nopeasti.' } }),
        wrongChoice(s.loud, 'A', { at: 'loud', empty: 'Kumpi säädin muutti huippujen kokoa?', wrong: { f: 'Taajuus muuttaa sitä, kuinka monta värähdystä mahtuu sekuntiin.', v: 'Kaikki äänet kulkevat ilmassa yhtä nopeasti.' } }),
      ) ?? { ok: true, say: `Suuri taajuus on korkea ääni. Suuri amplitudi on voimakas ääni.${s.guess === 'high' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'high', byF: true, byA: true, f: s.f0, A: 0.9, pitch: 'f', loud: 'A' }),
  vary: (n) => [{ f0: 300, f: 300 }, { f0: 600, f: 600 }, { f0: 500, f: 500 }][(n - 1) % 3],
  after:
    'Ihminen kuulee taajuudet 20 Hz – 20 000 Hz.\n\n- Alle 20 Hz: **infraääni**\n- Yli 20 kHz: [[ultraääni]]. Lepakko suunnistaa sillä, ja lääkäri tekee sillä kuvia.\n\nÄäni tarvitsee väliaineen. Tyhjiössä on aivan hiljaista. Ääni kulkee vedessä nopeammin kuin ilmassa ja teräksessä vielä nopeammin.',
  limits: { f0: [200, 1000], A0: [0.2, 0.9], f: [200, 1200], A: [0.1, 1] },
})

// ------------------------------------------------------------------ 2 · how fast?
type Clap = { gap: number; v: number; wait: number; ran: boolean; guess: string; speed: string; km: string }
const NEAR = 0.6
function ClapScene({ s, set, solved }: SceneProps<Clap>) {
  const end = (NEAR + s.gap + 0.35) / s.v
  const run = useRun({ end, rate: end / 3.2, onEnd: () => set({ ran: true }) })
  const [t1, t2] = [NEAR / s.v, (NEAR + s.gap) / s.v]
  const show = (t: number) => (s.ran || solved || run.t >= t ? `${fi(t * 1000, 2)} ms` : '? ms')
  return (
    <>
      <MicsView first={NEAR} gap={s.gap} r={run.t * s.v} wide={NEAR + s.gap + 0.3} label={`Kädet taputtavat. Kaksi mikrofonia on ${fi(s.gap, 2)} metrin päässä toisistaan.`} />
      <RunBar run={{ ...run, rate: (run.rate * 3.2) / end, setRate: (r) => run.setRate((r * end) / 3.2) }} scale={1000} step={0.0002} digits={2} unit="ms" speak="millisekuntia" disabled={!s.guess && !solved} />
      <Readings
        items={[
          { label: 'Ääni mikrofonissa 1', value: show(t1) },
          { label: 'Ääni mikrofonissa 2', value: show(t2) },
        ]}
      />
      <Fixed items={[`mikrofonien väli ${fi(s.gap, 2)} m`, `jyrinä kuuluu ${fi(s.wait, 1)} s salaman jälkeen`]} />
    </>
  )
}
const clap = step<Clap>({
  text: 'Taputus kuuluu ensin lähemmässä mikrofonissa ja vähän myöhemmin kauemmassa. Aikaerosta saat äänen nopeuden. Sen avulla voit laskea, kuinka kaukana salama iski.',
  start: { gap: 1.5, v: V, wait: 5, ran: false, guess: '', speed: '', km: '' },
  tasks: [
    {
      text: 'Ennusta: näet salaman heti, mutta jyrinä kuuluu myöhemmin. Miksi?',
      key: 'guess',
      options: [
        ['late', 'Jyrinä syntyy vasta salaman jälkeen.'],
        ['slow', 'Ääni on paljon hitaampi kuin valo.'],
        ['long', 'Ääni kulkee pidemmän matkan kuin valo.'],
      ],
      lock: (s) => s.ran,
    },
    { text: 'Taputa: aja koe loppuun.', done: (s) => s.ran },
    { text: 'Laske äänen nopeus.', key: 'speed', unit: 'm/s' },
    { text: 'Laske salaman etäisyys. Aika on annettu kuvan alla.', key: 'km', unit: 'km' },
  ],
  Scene: ClapScene,
  hint: 'Nopeus on mikrofonien väli jaettuna aikaerolla. Muunna millisekunnit sekunneiksi.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.ran) return { ok: false, say: 'Aja koe loppuun ja lue molemmat ajat.' }
    const dt = s.gap / s.v
    const km = (s.v * s.wait) / 1000
    return (
      first(
        wrongNumber(s.speed, s.v, s.v * 0.02, {
          at: 'speed',
          unit: 'm/s',
          empty: 'Vähennä ajat toisistaan. Jaa mikrofonien väli erotuksella.',
          far: `Aikaero on ${fi(dt * 1000, 2)} ms. Kuinka monta sekuntia se on? Jaa matka ajalla.`,
          usual: [
            [s.gap / (dt * 1000), 'Muunna millisekunnit sekunneiksi.', 0.01],
            [s.gap / ((NEAR + s.gap) / s.v), 'Käytit vain toisen mikrofonin aikaa. Tarvitset aikaeron.', 6],
            [1000 * dt, 'Tämä on aikaero. Jaa matka sillä.', 0.1],
          ],
        }),
        wrongNumber(s.km, km, km * 0.03, {
          at: 'km',
          unit: 'km',
          empty: 'Kerro äänen nopeus ajalla.',
          far: `Ääni kulkee joka sekunti noin ${fi(s.v)} m. Kuinka pitkälle se kulkee ajassa ${fi(s.wait, 1)} s?`,
          usual: [
            [km * 1000, 'Tämä on metreinä. Muunna se kilometreiksi.', 40],
            [km / 2, 'Salama ei ole kaiku. Ääni kulkee matkan vain kerran.', 0.04],
          ],
        }),
      ) ?? { ok: true, say: `Äänen nopeus on ${fi(s.v)} m/s. Salama iski noin ${fi(km, 1)} km:n päässä.${s.guess === 'slow' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'slow', ran: true, speed: fi(s.v), km: fi((s.v * s.wait) / 1000, 2) }),
  vary: (n) => [{ gap: 1.2, v: 331, wait: 7 }, { gap: 1.8, v: 349, wait: 3 }, { gap: 1, v: 337, wait: 6 }][(n - 1) % 3],
  after: (s) =>
    `$$v=\\frac{s}{\\Delta t}=\\frac{${tex(s.gap, 2)}\\ \\mathrm m}{${tex(s.gap / s.v, 5)}\\ \\mathrm s}\\approx${tex(s.v)}\\ \\mathrm{\\frac ms}$$\n\n$$s=vt=${tex(s.v)}\\ \\mathrm{\\tfrac ms}\\cdot${tex(s.wait, 1)}\\ \\mathrm s\\approx${tex((s.v * s.wait) / 1000, 1)}\\ \\mathrm{km}$$\n\nMuistisääntö: kolme sekuntia on noin yksi kilometri.\n\nLämpimässä ilmassa ääni on nopeampi: 0 °C:ssa 331 m/s ja 20 °C:ssa 343 m/s.`,
  limits: { gap: [0.5, 3], v: [320, 355], wait: [1, 12] },
})

// ------------------------------------------------------------------ 3 · decibels do not add
type Noise = { L1: number; n: number; ask: number; seen: number[]; guess: string; L: string; I: string }
function NoiseScene({ s, set, solved }: SceneProps<Noise>) {
  const L = together(s.L1, s.n)
  const known = solved || about(num(s.L, 'dB'), together(s.L1, s.ask), 0.006)
  const hidden = (s.n === s.ask && !known) || (!s.guess && s.n > 1)
  return (
    <>
      <Cleaners n={s.n} label={`${s.n} pölynimuria käy yhtä aikaa.`} />
      <LevelBar L={L} hidden={hidden} label={hidden ? 'Mittari ei näytä vielä lukemaa.' : `Mittari näyttää ${fi(L, 1)} desibeliä.`} />
      <div className="sim-row spread">
        <Toggle label="Koneita" value={String(s.n)} options={[1, 2, s.ask, 10].map((n) => [String(n), String(n)] as [string, string])} onPick={(n) => set({ n: Number(n), seen: [...new Set([...s.seen, Number(n)])] })} disabled={!s.guess && !solved} />
      </div>
      <Fixed items={[`yksi pölynimuri: ${fi(s.L1)} dB`, 'I₀ = 10⁻¹² W/m²', `laske taso, kun koneita on ${s.ask}`]} />
    </>
  )
}
const noise = step<Noise>({
  text: '[[intensiteetti|Intensiteetti]] $I$ on äänen teho neliömetriä kohti. Korva kuulee valtavan alueen, joten käytetään desibelejä. [[intensiteettitaso|Intensiteettitaso]] on $L=10\\lg\\frac{I}{I_0}$ dB.',
  start: { L1: 68, n: 1, ask: 5, seen: [], guess: '', L: '', I: '' },
  tasks: [
    {
      text: 'Ennusta: yksi pölynimuri tekee 68 dB. Mikä on kahden taso?',
      key: 'guess',
      options: [
        ['same', '68 dB'],
        ['three', '71 dB'],
        ['double', '136 dB'],
      ],
      lock: (s) => s.seen.includes(2),
      when: (s) => s.L1 === 68,
    },
    {
      text: 'Ennusta: toinen samanlainen kone käynnistyy. Mitä tasolle tapahtuu?',
      key: 'guess',
      options: [
        ['same', 'Se ei muutu.'],
        ['three', 'Se kasvaa 3 dB.'],
        ['double', 'Se kaksinkertaistuu.'],
      ],
      lock: (s) => s.seen.includes(2),
      when: (s) => s.L1 !== 68,
    },
    { text: 'Mittaa taso, kun koneita on 2 ja kun niitä on 10.', done: (s) => s.seen.includes(2) && s.seen.includes(10) },
    { text: 'Laske taso, kun koneita on yhtä monta kuin kuvan alla sanotaan.', key: 'L', unit: 'dB' },
    { text: 'Laske yhden koneen intensiteetti.', key: 'I', unit: 'µW/m²' },
  ],
  Scene: NoiseScene,
  hint: 'Intensiteetit lasketaan yhteen, desibelit eivät. Jos koneita on n, taso kasvaa 10 · lg n desibeliä.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.seen.includes(2) || !s.seen.includes(10)) return { ok: false, say: `Mittaa taso myös, kun koneita on ${s.seen.includes(2) ? 10 : 2}.` }
    const L = together(s.L1, s.ask)
    const I = strengthOf(s.L1) * 1e6
    return (
      first(
        wrongNumber(s.L, L, 0.35, {
          at: 'L',
          unit: 'dB',
          empty: `Intensiteetti on ${s.ask}-kertainen. Montako desibeliä se lisää?`,
          far: `Laske ${fi(s.L1)} dB + 10 · lg ${s.ask} dB.`,
          usual: [
            [s.L1 * s.ask, 'Desibelejä ei kerrota. Intensiteetti on moninkertainen, ei taso.', 5],
            [s.L1 + 3 * (s.ask - 1), 'Kolme desibeliä tulee vain, kun määrä kaksinkertaistuu.', 0.35],
            [s.L1 + s.ask, 'Laske ensin luvun logaritmi: 10 · lg n.', 0.35],
            [s.L1 + 10 * Math.log(s.ask), 'Käytit luonnollista logaritmia. Käytä 10-kantaista: lg.', 0.4],
          ],
        }),
        wrongNumber(s.I, I, I * 0.04, {
          at: 'I',
          unit: 'µW/m²',
          empty: 'Ratkaise I: I = I₀ · 10^(L/10).',
          far: `Laske 10⁻¹² · 10^${fi(s.L1 / 10, 1)} W/m². Mikrowatti on 10⁻⁶ W.`,
          usual: [
            [I / 1e6, 'Tämä on yksikössä W/m². Muunna mikrowateiksi.', I / 1e7],
            [I * 1000, 'Tarkista etuliite: mikro on 10⁻⁶.', I * 40],
          ],
        }),
      ) ?? { ok: true, say: `Yhdessä koneiden taso on ${fi(L, 1)} dB. Yhden koneen intensiteetti on ${fi(I, 1)} µW/m². Kaksi konetta lisää vain 3 dB.${s.guess === 'three' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'three', seen: [2, 10], n: s.ask, L: fi(together(s.L1, s.ask), 1), I: fi(strengthOf(s.L1) * 1e6, 2) }),
  vary: (n) => [{ L1: 65, ask: 4 }, { L1: 72, ask: 3 }, { L1: 63, ask: 8 }][(n - 1) % 3],
  after: (s) =>
    `$$L=${tex(s.L1)}\\ \\mathrm{dB}+10\\lg${s.ask}\\ \\mathrm{dB}\\approx${tex(together(s.L1, s.ask), 1)}\\ \\mathrm{dB}$$\n\n$$I=I_0\\cdot10^{\\frac L{10}}=10^{-12}\\cdot10^{${tex(s.L1 / 10, 1)}}\\ \\mathrm{\\tfrac{W}{m^2}}\\approx${tex(strengthOf(s.L1) * 1e6, 1)}\\ \\mathrm{\\tfrac{\\mu W}{m^2}}$$\n\nKaksi sääntöä kannattaa muistaa:\n\n- Intensiteetti 10-kertaistuu: taso kasvaa 10 dB.\n- Intensiteetti kaksinkertaistuu: taso kasvaa noin 3 dB.`,
  limits: { L1: [50, 80], n: [1, 10], ask: [2, 9] },
})

// ------------------------------------------------------------------ 4 · far enough from the loudspeaker
type Concert = { L0: number; r0: number; r: number; list: { r: number; L: number }[]; guess: string; place: string }
const has = (s: Pick<Concert, 'list'>, r: number) => s.list.some((p) => Math.abs(p.r - r) < 0.06)
const pair = (s: Concert) => s.list.length >= 3 && has(s, s.r0) && has(s, 2 * s.r0)
const spell = (h: number) => (h >= 1 ? `${fi(h, h < 10 ? 1 : 0)} h` : h * 60 >= 1 ? `${fi(h * 60)} min` : `${fi(h * 3600)} s`)
function ConcertScene({ s, set, solved }: SceneProps<Concert>) {
  const L = levelAt(s.L0, s.r0, s.r)
  const far = placeOf(s.L0, s.r0, 85)
  const known = solved || about(num(s.place, 'm'), far, 0.03)
  const run = useRun({ end: 60, rate: 1 })
  const free = !!s.guess && !solved
  return (
    <>
      <ConcertView r={s.r} wide={36} safe={known ? far : undefined} t={run.t * 1.4} label={`Kuuntelija on ${fi(s.r, 1)} metrin päässä kaiuttimesta.`} />
      <RunBar run={run} digits={1} />
      <Slider label="Etäisyys kaiuttimesta" sym="r" unit="m" value={s.r} min={1} max={known ? 34 : 12} step={0.5} digits={1} disabled={!s.guess && !solved} {...moves(set, 'r')} />
      <Readings
        items={[
          { label: 'Taso täällä', value: s.guess || solved ? `${fi(L, 1)} dB` : '? dB', tone: L > 85 && (s.guess || solved) ? 'bad' : undefined },
          { label: 'Turvallinen aika', value: s.guess || solved ? (L > 80 ? spell(safeFor(L)) : 'ei rajaa') : '?' },
        ]}
      />
      <MeasurePlot x={{ max: 36, sym: 'r', unit: 'm' }} y={{ min: 70, max: 115, sym: 'L', unit: 'dB' }} points={s.list.map((p) => [p.r, p.L])} height={200} label={`Kuvaaja: taso etäisyyden funktiona, ${s.list.length} mittausta.`}>
        {(X, Y) => (
          <>
            <path className="line dashed" d={`M${X(0)} ${Y(85)}H${X(36)}`} />
            {known && <path className="line fit" d={curve((r) => Math.min(115, levelAt(s.L0, s.r0, r)), 1, 36, X, Y, 120)} />}
          </>
        )}
      </MeasurePlot>
      <Record list={s.list} now={{ r: s.r, L }} by="r" set={(list) => set({ list })} disabled={!free} />
      <Fixed items={[`${fi(s.L0)} dB, kun r = ${fi(s.r0, 1)} m`, 'kuulo voi vaurioitua, kun taso on yli 85 dB']} />
    </>
  )
}
const concert = step<Concert>({
  text: 'Kaiutin lähettää ääntä joka suuntaan. Teho jakautuu pallon pinnalle, joten $I=\\frac{P}{4\\pi r^2}$. Kun etäisyys kaksinkertaistuu, intensiteetti pienenee neljäsosaan. Mitä desibeleille tapahtuu?',
  start: { L0: 102, r0: 3, r: 3, list: [], guess: '', place: '' },
  tasks: [
    {
      text: 'Ennusta: etäisyys kaksinkertaistuu. Mitä tasolle tapahtuu?',
      key: 'guess',
      options: [
        ['half', 'Se puolittuu.'],
        ['three', 'Se pienenee 3 dB.'],
        ['six', 'Se pienenee 6 dB.'],
      ],
      lock: pair,
    },
    { text: 'Mittaa taso kolmessa paikassa. Mittaa ainakin annetulla etäisyydellä ja kaksi kertaa niin kaukana.', done: pair },
    { text: 'Kuinka kaukana taso on enää 85 dB?', key: 'place', unit: 'm' },
  ],
  Scene: ConcertScene,
  hint: 'Montako desibeliä pitää saada pois? Kun etäisyys 10-kertaistuu, taso pienenee 20 dB.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!pair(s)) return { ok: false, say: s.list.length < 3 ? `Tallenna ainakin kolme mittausta. Mukana pitää olla ${fi(s.r0, 1)} m ja ${fi(2 * s.r0, 1)} m.` : `Mittaa taso myös etäisyyksillä ${fi(s.r0, 1)} m ja ${fi(2 * s.r0, 1)} m.` }
    const r = placeOf(s.L0, s.r0, 85)
    const d = s.L0 - 85
    return (
      wrongNumber(s.place, r, r * 0.03, {
        at: 'place',
        unit: 'm',
        empty: `Tason pitää pienentyä ${fi(d)} dB. Kuinka moninkertainen etäisyys tarvitaan?`,
        far: `Laske r = ${fi(s.r0, 1)} m · 10^(${fi(d)}/20).`,
        usual: [
          [s.r0 * 10 ** (d / 10), 'Intensiteetti pienenee etäisyyden neliössä. Jaa desibelit luvulla 20, ei 10.', 4],
          [10 ** (d / 20), 'Tämä on kerroin. Kerro sillä alkuperäinen etäisyys.', 0.3],
          [(s.r0 * s.L0) / 85, 'Desibelit eivät ole suoraan verrannollisia etäisyyteen.', 0.1],
        ],
      }) ?? { ok: true, say: `Turvallinen raja on noin ${fi(r)} metrin päässä. Kun etäisyys kaksinkertaistuu, taso pienenee 6 dB.${s.guess === 'six' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'six', list: [s.r0, 2 * s.r0, 3 * s.r0].map((r) => ({ r, L: levelAt(s.L0, s.r0, r) })), place: fi(placeOf(s.L0, s.r0, 85), 1), r: Math.round(2 * placeOf(s.L0, s.r0, 85)) / 2 }),
  vary: (n) => [{ L0: 98, r0: 4, r: 4 }, { L0: 107, r0: 2, r: 2 }, { L0: 100, r0: 5, r: 5 }][(n - 1) % 3],
  after: (s) =>
    `$$${tex(s.L0)}\\ \\mathrm{dB}-85\\ \\mathrm{dB}=${tex(s.L0 - 85)}\\ \\mathrm{dB}=20\\lg\\frac{r}{r_0}$$\n\n$$r=${tex(s.r0, 1)}\\ \\mathrm m\\cdot10^{\\frac{${tex(s.L0 - 85)}}{20}}\\approx${tex(placeOf(s.L0, s.r0, 85))}\\ \\mathrm m$$\n\nKun taso nousee 3 dB, turvallinen aika puolittuu. 85 dB:ssä voit olla noin 8 tuntia, mutta 94 dB:ssä vain yhden tunnin.\n\nKuulovaurio ei parane. Mene kauemmas, pidä taukoja tai käytä kuulosuojaimia.`,
  limits: { L0: [92, 110], r0: [2, 5], r: [1, 34] },
})

// ------------------------------------------------------------------ 5 · what makes a clarinet a clarinet
type Colour = { f: number; who: string; two: number; three: number; four: number; five: number; guess: string; third: string }
const GOAL: { [k: string]: { name: string; parts: number[] } } = {
  clarinet: { name: 'klarinetti', parts: [1, 0.05, 0.6, 0.05, 0.4] },
  violin: { name: 'viulu', parts: [1, 0.7, 0.55, 0.35, 0.3] },
  flute: { name: 'huilu', parts: [1, 0.35, 0.1, 0.05, 0] },
  trumpet: { name: 'trumpetti', parts: [1, 0.9, 0.8, 0.6, 0.45] },
}
const goalOf = (s: Pick<Colour, 'who'>) => GOAL[s.who] ?? GOAL.clarinet
const partsOf = (s: Colour) => [1, s.two, s.three, s.four, s.five]
const alike = (s: Colour) => partsOf(s).every((a, i) => Math.abs(a - goalOf(s).parts[i]) <= 0.056)
function ColourScene({ s, set, solved }: SceneProps<Colour>) {
  const parts = partsOf(s)
  const goal = goalOf(s)
  const tone = useTone(s.f, 0.7, parts)
  const free = !!s.guess && !solved
  const KEYS = ['two', 'three', 'four', 'five'] as const
  return (
    <>
      <div className="sim-two even">
        <Spectrum f={s.f} parts={parts} goal={goal.parts} name={goal.name} label={`Äänen spektri. Katkoviivat näyttävät, millainen soittimen ${goal.name} spektri on.`} />
        <Scope f={s.f} A={1} parts={parts} end={2500 / s.f} height={210} label="Saman äänen käyrä mikrofonissa." />
      </div>
      <div className="sim-sliders">
        {KEYS.map((k, i) => (
          <Slider key={k} label={`Yliaalto ${i + 2}f`} value={s[k]} min={0} max={1} step={0.05} digits={2} disabled={!free} {...moves(set, k)} />
        ))}
      </div>
      <div className="sim-row spread">
        <Listen tone={tone} />
      </div>
      <Fixed items={[`perustaajuus ${fi(s.f)} Hz`, 'katkoviiva: soittimen oikea spektri']} />
    </>
  )
}
const colour = step<Colour>({
  text: 'Kun soitin soi, siinä värähtelee perustaajuus $f$ ja yhtä aikaa [[yliaalto|yliaaltoja]] $2f$, $3f$, $4f$ … [[spektri|Spektri]] näyttää, kuinka voimakkaita ne ovat. Rakenna soittimen ääni.',
  start: { f: 262, who: 'clarinet', two: 0, three: 0, four: 0, five: 0, guess: '', third: '' },
  tasks: [
    {
      text: 'Ennusta: huilu ja klarinetti soittavat saman sävelen yhtä voimakkaasti. Miksi ne kuulostavat erilaisilta?',
      key: 'guess',
      options: [
        ['base', 'Perustaajuus on eri.'],
        ['over', 'Yliaallot ovat eri vahvuisia.'],
        ['speed', 'Ääni kulkee eri nopeudella.'],
      ],
      lock: alike,
    },
    { text: 'Säädä yliaallot niin, että palkit täyttävät katkoviivat. Kuuntele, jos haluat.', done: alike },
    { text: 'Kuvassa ovat palkit $f$, $2f$, $3f$ … Laske taajuus $3f$.', key: 'third', unit: 'Hz' },
  ],
  Scene: ColourScene,
  hint: 'Jokainen palkki on yksi taajuus. Yliaaltojen taajuudet ovat perustaajuuden monikertoja.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!alike(s)) {
      const i = partsOf(s).findIndex((a, k) => Math.abs(a - goalOf(s).parts[k]) > 0.056)
      return { ok: false, say: `Katso palkkia ${i + 1}f. Pitääkö sen olla ${partsOf(s)[i] < goalOf(s).parts[i] ? 'korkeampi' : 'matalampi'}?` }
    }
    return (
      wrongNumber(s.third, 3 * s.f, 2, {
        at: 'third',
        unit: 'Hz',
        empty: 'Kerro perustaajuus kolmella.',
        far: `Perustaajuus on ${fi(s.f)} Hz. Mikä on sen kolminkertainen taajuus?`,
        usual: [
          [2 * s.f, 'Tämä on 2f.', 2],
          [s.f / 3, 'Yliaallon taajuus on suurempi kuin perustaajuus.', 2],
          [s.f ** 3, 'Kerro kolmella. Älä korota potenssiin.', 100],
        ],
      }) ?? { ok: true, say: `3f on ${fi(3 * s.f)} Hz. Sävel on sama, mutta yliaaltojen vahvuudet tekevät sointivärin.${s.guess === 'over' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => {
    const [, two, three, four, five] = goalOf(s).parts
    return { ...s, guess: s.guess || 'over', two, three, four, five, third: fi(3 * s.f) }
  },
  vary: (n) => [{ f: 294, who: 'violin' }, { f: 330, who: 'flute' }, { f: 233, who: 'trumpet' }][(n - 1) % 3],
  after:
    'Sama perustaajuus antaa saman sävelkorkeuden. Yliaaltojen vahvuudet antavat [[sointiväri|sointivärin]].\n\nKlarinetissa toinen pää on suljettu. Siksi parittomat $f$, $3f$, $5f$ ovat vahvoja ja parilliset heikkoja.\n\nTietokone voi mitata spektrin nauhoitetusta äänestä. Tämä on taajuusanalyysi. Samalla tavalla puhelin tunnistaa puhetta.',
  limits: { f: [200, 400], two: [0, 1], three: [0, 1], four: [0, 1], five: [0, 1] },
})

// ------------------------------------------------------------------ everything free
type Free = { f: number; kmh: number; where: string }
function FreeScene({ s, set }: SceneProps<Free>) {
  const v = s.kmh / 3.6
  const [front, back] = [heard(s.f, V, v), heard(s.f, V, -v)]
  const run = useRun({ end: 60, rate: 1 })
  const tone = useTone(s.where === 'front' ? front : back, 0.7)
  return (
    <>
      <DopplerView speed={v / V} u={run.t * 1.2} label={`Ambulanssi ajaa ${fi(s.kmh)} kilometriä tunnissa oikealle. Aallot ovat edessä tiheämmässä kuin takana.`} />
      <RunBar run={run} digits={1} />
      <Readings
        items={[
          { label: 'Kuuluu edessä', value: `${fi(front)} Hz`, tone: 'v' },
          { label: 'Kuuluu takana', value: `${fi(back)} Hz`, tone: 'i' },
        ]}
      />
      <div className="sim-row spread">
        <Toggle
          label="Seison"
          value={s.where}
          options={[
            ['front', 'edessä'],
            ['back', 'takana'],
          ]}
          onPick={(where) => set({ where })}
        />
        <Listen tone={tone} />
      </div>
      <div className="sim-sliders">
        <Slider label="Auton nopeus" sym="v" unit="km/h" value={s.kmh} min={0} max={300} step={10} {...moves(set, 'kmh')} />
        <Slider label="Sireenin taajuus" sym="f" unit="Hz" value={s.f} min={300} max={1000} step={10} {...moves(set, 'f')} />
      </div>
    </>
  )
}

export default {
  terms: TERMS['fy5-aani'],
  steps: { aalto: tone, nopeus: clap, desibeli: noise, etaisyys: concert, sointi: colour },
  free: {
    text: 'Lisätieto: Doppler-ilmiö. Ambulanssi ajaa ohi, ja sireenin ääni muuttuu. Missä aallot ovat tiheässä? Milloin ääni on korkeampi?',
    start: { f: 600, kmh: 100, where: 'front' },
    Scene: FreeScene,
  },
  remember: [
    'Ääni on pitkittäinen aalto ja tarvitsee väliaineen.',
    'Taajuus määrää korkeuden, amplitudi voimakkuuden ja yliaallot sointivärin.',
    'Äänen nopeus ilmassa on noin 340 m/s: kolmessa sekunnissa noin kilometri.',
    'Desibelejä ei lasketa yhteen. Kaksi samanlaista konetta: +3 dB. Kymmenen: +10 dB.',
    'Kun etäisyys kaksinkertaistuu, taso pienenee 6 dB.',
    'Yli 85 dB on vaarallinen kuulolle, jos se kestää kauan.',
  ],
  limits: 'Ääni leviää tasaisesti joka suuntaan. Seinät eivät heijasta sitä, eikä ilma vaimenna sitä. Soittimien spektrit ovat esimerkkejä: oikea spektri muuttuu soittotavan mukana.',
} satisfies Lesson
