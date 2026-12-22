import { about, brief, fi, near, num, tex } from '../../format'
import { firstCurrent, heat, line, peakOf, rms, second, wave } from '../../physics/ac'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, moves, Readings, RunBar, Slider, Toggle } from '../../player/Controls'
import { curve, Plot, Stage } from '../../player/Svg'
import { useRun } from '../../player/useRun'
import { DynamoBike, LampPair, TransformerView } from '../../scenes/ac'
import { PowerLine } from '../../scenes/supply'
import { MotorView } from '../../scenes/wire'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

// ------------------------------------------------------------------ 1 · a coil that turns
type Turn = { N: number; B: number; A: number; f: number; guess: string; ran: boolean; peak: string; twice: string }
const top = (s: Pick<Turn, 'N' | 'B' | 'A' | 'f'>) => peakOf(s.N, s.B, s.A / 1e4, s.f)
function TurnScene({ s, set, solved }: SceneProps<Turn>) {
  const T = 1000 / s.f
  const peak = top(s)
  const known = solved || about(num(s.peak, 'V'), peak, 0.02)
  const run = useRun({ end: 1.5, rate: 0.25, onEnd: () => set({ ran: true }) })
  const w = 2 * Math.PI * run.t
  const to = s.ran ? 1.5 : run.t
  return (
    <>
      <MotorView a={Math.PI / 2 + w} turned={Math.sin(w)} label={`Kela pyörii magneetin napojen välissä. Se on kääntynyt ${fi(run.t * 360)} astetta alkuasennosta. Jännite on nyt ${fi(Math.abs(Math.sin(w)) * 100)} prosenttia suurimmasta.`} />
      <RunBar run={{ ...run, rate: run.rate / 0.25, setRate: (r) => run.setRate(r * 0.25) }} scale={T} digits={0} unit="ms" speak="millisekuntia" step={0.02} disabled={!s.guess} />
      <Stage height={230} label="Kuvaaja: yhtenäinen viiva on kelan jännite, katkoviiva magneettivuo.">
        {(wide, h) => (
          <Plot w={wide} h={h} x={{ max: 1.5 * T, sym: 't', unit: 'ms' }} y={{ min: -1.25 * peak, max: 1.25 * peak, sym: 'e', unit: 'V', ticks: known ? [-peak, 0, peak] : [0], digits: known && peak < 100 ? 1 : 0 }}>
            {(X, Y) => (
              <>
                {to > 0 && <path className="line other dashed" d={curve((t) => peak * Math.cos((2 * Math.PI * t) / T), 0, to * T, X, Y, 160)} />}
                {to > 0 && <path className="line fit" d={curve((t) => peak * Math.sin((2 * Math.PI * t) / T), 0, to * T, X, Y, 160)} />}
                <circle className="dot read" cx={X(run.t * T)} cy={Y(peak * Math.sin(w))} r={6} />
              </>
            )}
          </Plot>
        )}
      </Stage>
      <p className="sim-caption">Yhtenäinen viiva: jännite. Katkoviiva: magneettivuo (oma asteikko).</p>
      <Fixed items={[`${fi(s.N)} kierrosta`, `pinta-ala ${fi(s.A)} cm²`, `B = ${fi(s.B, 2)} T`, `${fi(s.f)} kierrosta sekunnissa`]} />
    </>
  )
}
const turnStep = step<Turn>({
  text: '[[generaattori|Generaattorissa]] kela pyörii magneettikentässä. Vuo kelan läpi muuttuu koko ajan, joten syntyy jännite. Se on [[vaihtojännite]]: sen suunta vaihtuu. Suurin arvo on [[huippujännite]] $\\hat u=NBA\\omega$, ja $\\omega=2\\pi f$.',
  start: { N: 150, B: 0.25, A: 80, f: 20, guess: '', ran: false, peak: '', twice: '' },
  tasks: [
    {
      text: 'Ennusta: missä asennossa jännite on suurin?',
      key: 'guess',
      options: [
        ['along', 'kun kela on kentän suuntainen'],
        ['across', 'kun kela on kohtisuorassa kenttää vastaan'],
        ['all', 'Jännite on koko ajan yhtä suuri.'],
      ],
      lock: (s) => s.ran,
    },
    { text: 'Aja koe loppuun. Pysäytä sitten kela siihen, missä jännite on suurin.', done: (s) => s.ran },
    { text: 'Laske huippujännite.', key: 'peak', unit: 'V' },
    {
      text: 'Kela pyörii kaksi kertaa nopeammin. Mitä muuttuu?',
      key: 'twice',
      options: [
        ['both', 'Huippujännite ja taajuus kaksinkertaistuvat.'],
        ['f', 'Vain taajuus kaksinkertaistuu.'],
        ['u', 'Vain huippujännite kaksinkertaistuu.'],
      ],
    },
  ],
  Scene: TurnScene,
  hint: 'Jännite riippuu siitä, kuinka nopeasti vuo muuttuu. Katso katkoviivaa: missä se on jyrkin? Laskussa: 1 cm² = 10⁻⁴ m².',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.ran) return { ok: false, say: 'Aja koe loppuun. Vertaa sitten viivoja ja kelan asentoa.' }
    const u = top(s)
    return (
      first(
        wrongNumber(s.peak, u, u * 0.02, {
          at: 'peak',
          unit: 'V',
          empty: 'Laske û = NBA · 2πf.',
          far: `Laske ${fi(s.N)} · ${fi(s.B, 2)} · ${fi(s.A / 1e4, 4)} · 2π · ${fi(s.f)}.`,
          usual: [
            [u / (2 * Math.PI), 'Kulmanopeus on ω = 2πf, ei f.', u * 0.01],
            [u * 1e4, 'Muunna neliösenttimetrit neliömetreiksi.', u * 300],
            [u * 100, 'Muunna: 1 cm² on 10⁻⁴ m², ei 10⁻² m².', u * 3],
            [u / s.N, 'Unohdit kierrosten määrän.', u / s.N / 20],
          ],
        }),
        wrongChoice(s.twice, 'both', { at: 'twice', empty: 'Kulmanopeus ω on huippujännitteen kaavassa. Entä jaksonaika?', wrong: { f: 'Vuo muuttuu nyt kaksi kertaa nopeammin. Mitä se tekee jännitteelle?', u: 'Kierros kestää puolet ajasta. Mitä tapahtuu taajuudelle?' } }),
      ) ?? { ok: true, say: `Huippujännite on ${fi(u, 1)} V. Jännite on suurin, kun kela on kentän suuntainen: vuo on silloin nolla, mutta se muuttuu nopeimmin.${s.guess === 'along' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'along', ran: true, peak: fi(top(s), 1), twice: 'both' }),
  vary: (n) => [{ N: 120, B: 0.3, A: 60, f: 25 }, { N: 250, B: 0.15, A: 50, f: 40 }, { N: 80, B: 0.4, A: 90, f: 30 }][(n - 1) % 3],
  after: (s) =>
    `$$\\hat u=NBA\\cdot2\\pi f=${tex(s.N)}\\cdot${tex(s.B, 2)}\\cdot${tex(s.A / 1e4, 4)}\\cdot2\\pi\\cdot${tex(s.f)}\\ \\mathrm V\\approx${tex(top(s), 1)}\\ \\mathrm V$$\n\n- Vuo suurin: se ei hetkeen muutu, ja jännite on nolla.\n- Vuo nolla: se muuttuu nopeimmin, ja jännite on suurin.\n\nJännite noudattaa sinikäyrää: $u=\\hat u\\sin(\\omega t)$.\n\nGeneraattori on moottori toisin päin. Voimalassa vesi, tuuli tai höyry pyörittää sitä. Usein magneetti pyörii ja kelat ovat paikallaan.`,
  limits: { N: [50, 300], B: [0.1, 0.5], A: [20, 100], f: [10, 60] },
})

// ------------------------------------------------------------------ 2 · reading an oscilloscope
type Scope = { u: number; T: number; a: string; b: string; c: string; d: string }
function ScopeScene({ s }: SceneProps<Scope>) {
  const max = Math.ceil((s.u * 1.15) / 5) * 5
  const long = Math.ceil((s.T * 3.1) / 5) * 5
  return (
    <>
      <Stage height={300} label={`Kuvaaja: vaihtojännite ajan funktiona. Huippuarvo on ${fi(s.u)} volttia, ja kaksi jaksoa kestää ${brief(2 * s.T)} millisekuntia.`}>
        {(w, h) => (
          <Plot w={w} h={h} x={{ max: long, sym: 't', unit: 'ms', ticks: Array.from({ length: Math.floor(long / 5) + 1 }, (_, i) => i * 5).filter((v) => long <= 50 || v % 10 === 0) }} y={{ min: -max, max, sym: 'u', unit: 'V', ticks: Array.from({ length: (2 * max) / 5 + 1 }, (_, i) => -max + i * 5) }}>
            {(X, Y) => <path className="line fit" d={curve((t) => wave(s.u, 1 / s.T, t), 0, long, X, Y, 260)} />}
          </Plot>
        )}
      </Stage>
      <Fixed items={['kuva oskilloskoopin näytöltä', 'yksi väli pystyakselilla on 5 V']} />
    </>
  )
}
const scope = step<Scope>({
  text: 'Oskilloskooppi piirtää jännitteen ajan funktiona. Tavallinen jännitemittari näyttää vaihtojännitteestä [[tehollinen arvo|tehollisen arvon]]: $U=\\frac{\\hat u}{\\sqrt2}$. Lue kuvaajasta tarkasti.',
  start: { u: 17, T: 12.5, a: '', b: '', c: '', d: '' },
  tasks: [
    { text: 'Lue huippujännite.', key: 'a', unit: 'V' },
    { text: 'Lue jaksonaika. Mittaa kaksi tai kolme jaksoa ja jaa.', key: 'b', unit: 'ms' },
    { text: 'Laske taajuus.', key: 'c', unit: 'Hz' },
    { text: 'Laske tehollinen jännite.', key: 'd', unit: 'V' },
  ],
  Scene: ScopeScene,
  hint: 'Yksi jakso on esimerkiksi huipusta seuraavaan huippuun. Taajuus: f = 1/T. Muunna millisekunnit sekunneiksi.',
  check: (s) => {
    const mineU = num(s.a, 'V')
    const u = Number.isFinite(mineU) && near(mineU, s.u, 0.8) ? mineU : s.u
    const mineT = num(s.b, 'ms')
    const T = Number.isFinite(mineT) && near(mineT, s.T, s.T * 0.05) ? mineT : s.T
    const f = 1000 / T
    return (
      first(
        wrongNumber(s.a, s.u, 0.8, { at: 'a', unit: 'V', empty: 'Kuinka korkealla huippu on nollasta?', far: 'Mittaa nollatasosta huippuun. Yksi väli on 5 V.', usual: [[2 * s.u, 'Tämä on väli alimmasta ylimpään. Mittaa nollatasosta huippuun.', 1.5]] }),
        wrongNumber(s.b, s.T, s.T * 0.05, { at: 'b', unit: 'ms', empty: 'Etsi kaksi peräkkäistä huippua. Kuinka pitkä aika niiden välissä on?', far: 'Yksi jakso on huipusta seuraavaan huippuun. Tarkin tulos tulee, kun mittaat kaksi jaksoa ja jaat kahdella.', usual: [[s.T / 2, 'Tämä on puoli jaksoa: huipusta pohjaan. Jakso päättyy, kun kuvio alkaa alusta.', s.T * 0.04], [2 * s.T, 'Tässä on kaksi jaksoa. Jaa kahdella.', s.T * 0.08]] }),
        wrongNumber(s.c, f, f * 0.03, { at: 'c', unit: 'Hz', empty: 'Laske f = 1/T.', far: `Muunna jaksonaika sekunneiksi: ${fi(T, 1)} ms = ${fi(T / 1000, 4)} s. Laske 1/T.`, usual: [[1 / T, 'Muunna millisekunnit sekunneiksi.', 0.005]] }),
        wrongNumber(s.d, rms(u), rms(u) * 0.02, { at: 'd', unit: 'V', empty: 'Jaa huippujännite luvulla √2.', far: `Laske ${fi(u, 1)} V : √2.`, usual: [[u * Math.SQRT2, 'Jaa luvulla √2, älä kerro. Tehollinen arvo on pienempi kuin huippu.', 0.5], [u / 2, 'Jaa luvulla √2, ei luvulla 2.', 0.3]] }),
      ) ?? { ok: true, say: `Huippujännite ${fi(s.u)} V, jaksonaika ${brief(s.T)} ms, taajuus ${fi(1000 / s.T, 1)} Hz ja tehollinen jännite ${fi(rms(s.u), 1)} V.` }
    )
  },
  solve: (s) => ({ ...s, a: fi(s.u), b: brief(s.T), c: fi(1000 / s.T, 1), d: fi(rms(s.u), 2) }),
  vary: (n) => [{ u: 14, T: 16 }, { u: 9, T: 25 }, { u: 22, T: 8 }][(n - 1) % 3],
  after: (s) =>
    `$$f=\\frac1T=\\frac{1}{${tex(s.T / 1000, 4)}\\ \\mathrm s}=${tex(1000 / s.T, 1)}\\ \\mathrm{Hz}$$\n\n$$U=\\frac{\\hat u}{\\sqrt2}=\\frac{${tex(s.u)}\\ \\mathrm V}{\\sqrt2}\\approx${tex(rms(s.u), 1)}\\ \\mathrm V$$\n\nSuomen sähköverkossa taajuus on 50 Hz, joten jaksonaika on 20 ms. Yhdessä jaksossa virran suunta vaihtuu kaksi kertaa.`,
  limits: { u: [5, 30], T: [5, 40] },
})

// ------------------------------------------------------------------ 3 · what the effective value means
type Same = { u: number; dc: number; big: number; guess: string; same: boolean; k: string; U: string }
const OHM = 6
const glow = (U: number, full: number) => Math.sqrt(heat(U, OHM) / heat(full, OHM))
function SameScene({ s, set, solved }: SceneProps<Same>) {
  const right = rms(s.u)
  const [a, b] = [heat(right, OHM), heat(s.dc, OHM)]
  return (
    <>
      <LampPair a={glow(right, right)} b={glow(s.dc, right)} names={['vaihtojännite', 'tasajännite']} label={`Kaksi samanlaista lamppua. Vasen on vaihtojännitteessä, oikea ${fi(s.dc, 1)} voltin tasajännitteessä.`} />
      <Slider label="Tasajännite oikealle lampulle" sym="U" unit="V" value={s.dc} min={0} max={Math.ceil(s.u * 1.1)} step={0.1} digits={1} disabled={!s.guess || solved} onLive={(dc) => set({ dc }, true)} onDone={(dc) => set({ dc, same: s.same || near(dc, right, 0.12) })} />
      <Readings items={[{ label: 'Valomittari, vasen', value: '100' }, { label: 'Valomittari, oikea', value: s.guess ? fi((100 * b) / a) : '?', tone: 'v' }]} />
      <Fixed items={[`vaihtojännitteen huippuarvo ${fi(s.u, 1)} V`, 'lamput ovat samanlaiset']} />
    </>
  )
}
const same = step<Same>({
  text: 'Vaihtojännite on välillä huipussa ja välillä nollassa. Kuinka suuri se on ”oikeasti”? Vertaa kahta samanlaista lamppua. Kun ne palavat yhtä kirkkaasti, niissä on yhtä suuri teho.',
  start: { u: 8.5, dc: 2, big: 400, guess: '', same: false, k: '', U: '' },
  tasks: [
    {
      text: 'Ennusta: kuinka suuri tasajännite antaa yhtä kirkkaan valon?',
      key: 'guess',
      options: [
        ['peak', 'yhtä suuri kuin huippujännite'],
        ['less', 'pienempi kuin huippujännite'],
        ['zero', 'nolla, koska keskiarvo on nolla'],
      ],
      lock: (s) => s.same,
    },
    { text: 'Säädä tasajännitettä, kunnes molemmat palavat yhtä kirkkaasti.', done: (s) => s.same },
    { text: 'Jaa tämä tasajännite huippujännitteellä.', key: 'k', unit: '' },
    { text: 'Saunan kiukaassa vaihtojännitteen tehollinen arvo on 400 V. Laske huippuarvo.', key: 'U', unit: 'V' },
  ],
  Scene: SameScene,
  hint: 'Seuraa valomittaria: sen pitää näyttää 100. Suhde on aina sama: U/û = 1/√2.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.same) return { ok: false, say: s.dc < rms(s.u) ? 'Oikea lamppu on himmeämpi. Lisää jännitettä.' : 'Oikea lamppu on kirkkaampi. Vähennä jännitettä.' }
    const big = s.big * Math.SQRT2
    return (
      first(
        wrongNumber(s.k, Math.SQRT1_2, 0.016, { at: 'k', empty: 'Jaa tasajännite huippujännitteellä.', far: `Laske ${fi(rms(s.u), 1)} V : ${fi(s.u, 1)} V.`, usual: [[Math.SQRT2, 'Jaoit väärin päin. Tasajännite on pienempi kuin huippujännite.', 0.03]] }),
        wrongNumber(s.U, big, big * 0.015, {
          at: 'U',
          unit: 'V',
          empty: 'Huippuarvo on suurempi kuin tehollinen arvo. Millä luvulla kerrot?',
          far: 'Kerro tehollinen arvo luvulla √2.',
          usual: [[s.big / Math.SQRT2, 'Huippuarvo on suurempi kuin tehollinen arvo. Kerro, älä jaa.', 5], [2 * s.big, 'Kerro luvulla √2, ei luvulla 2.', 5]],
        }),
      ) ?? { ok: true, say: `Yhtä kirkas valo tulee tasajännitteellä ${fi(rms(s.u), 1)} V. Se on vaihtojännitteen tehollinen arvo. Kiukaan huippujännite on noin ${fi(big)} V.${s.guess === 'less' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'less', dc: Math.round(rms(s.u) * 10) / 10, same: true, k: '0,71', U: fi(s.big * Math.SQRT2) }),
  vary: (n) => [{ u: 12.7, dc: 4 }, { u: 5.6, dc: 1.5 }, { u: 17, dc: 6 }][(n - 1) % 3],
  after: (s) =>
    `**Tehollinen arvo** on se tasajännite, joka lämmittää vastusta samalla teholla:\n\n$$U=\\frac{\\hat u}{\\sqrt2}\\approx0{,}71\\,\\hat u$$\n\n$$\\hat u=\\sqrt2\\cdot${tex(s.big)}\\ \\mathrm V\\approx${tex(s.big * Math.SQRT2)}\\ \\mathrm V$$\n\nPistorasian 230 V on tehollinen arvo. Mittarit ja laitteiden kyltit näyttävät aina tehollisen arvon. Kun käytät tehollisia arvoja, tuttu kaava $P=UI$ toimii vastukselle.\n\nKeskiarvo on nolla, mutta teho ei ole: vastus lämpenee, vaikka virta kulkisi kumpaan suuntaan tahansa.`,
  limits: { u: [4, 20], dc: [0, 22], big: [100, 500] },
})

// ------------------------------------------------------------------ 4 · a transformer
type Trafo = { U1: number; N1: number; U2: number; I2: number; n: number; steady: boolean; N2: string; ok: boolean; I1: string; guess: string; dc: boolean }
const turns2 = (s: Pick<Trafo, 'U1' | 'N1' | 'U2'>) => (s.U2 * s.N1) / s.U1
function TrafoScene({ s, set, solved }: SceneProps<Trafo>) {
  const right = turns2(s)
  const known = solved || about(num(s.N2, 'kierrosta'), right, 0.02)
  const run = useRun({ end: 2, at: 0.25, rate: 0.5 })
  const out = second(s.U1, s.N1, s.n, s.steady)
  const flow = s.steady ? 0.85 : Math.sin(2 * Math.PI * run.t)
  return (
    <>
      <TransformerView n1={9} n2={Math.max(1, Math.min(9, Math.round((s.n / right) * 3)))} flow={flow} steady={s.steady} U1={`${fi(s.U1)} V`} U2={known ? `${fi(out, 1)} V` : '? V'} label={`Muuntaja. Ensiössä on ${fi(s.N1)} kierrosta ja ${fi(s.U1)} voltin ${s.steady ? 'tasajännite' : 'vaihtojännite'}. Toisiossa on ${fi(s.n)} kierrosta.${known ? ` Toision jännite on ${fi(out, 1)} volttia.` : ''}`} />
      <RunBar run={{ ...run, rate: run.rate * 2, setRate: (r) => run.setRate(r / 2) }} scale={20} digits={0} unit="ms" speak="millisekuntia" step={0.02} disabled={s.steady} />
      <Slider label="Toision kierrokset" sym="N₂" value={s.n} min={10} max={300} step={5} nudge={5} disabled={!known || solved} onLive={(n) => set({ n }, true)} onDone={(n) => set({ n, ok: s.ok || near(n, right, 2.6) })} />
      <div className="sim-row spread">
        <Toggle
          label="Ensiön jännite"
          value={s.steady ? 'dc' : 'ac'}
          options={[
            ['ac', 'vaihtojännite'],
            ['dc', 'tasajännite'],
          ]}
          disabled={!s.guess || solved}
          onPick={(v) => set({ steady: v === 'dc', dc: s.dc || v === 'dc' })}
        />
      </div>
      <Fixed items={[`ensiö: ${fi(s.U1)} V, ${fi(s.N1)} kierrosta`, `tavoite: ${fi(s.U2)} V`, `kannettavan laturi ottaa toisiosta ${fi(s.I2, 1)} A`, 'häviöitä ei oteta huomioon']} />
    </>
  )
}
const trafo = step<Trafo>({
  text: '[[muuntaja|Muuntajassa]] on kaksi kelaa saman rautasydämen ympärillä: [[ensiö]] ja [[toisio]]. Ensiön vaihtovirta tekee rautaan muuttuvan vuon, ja vuo tekee toisioon jännitteen. Jännitteet ovat kuin kierrosten määrät: $\\frac{U_1}{U_2}=\\frac{N_1}{N_2}$.',
  start: { U1: 230, N1: 920, U2: 20, I2: 3, n: 200, steady: false, N2: '', ok: false, I1: '', guess: '', dc: false },
  tasks: [
    { text: 'Laske, montako kierrosta toisioon tarvitaan.', key: 'N2', unit: 'kierrosta' },
    { text: 'Säädä kierrokset ja tarkista mittarista.', done: (s) => s.ok },
    { text: 'Laske ensiön virta. Teho on molemmilla puolilla sama.', key: 'I1', unit: 'mA' },
    {
      text: 'Ennusta: vaihdat ensiöön yhtä suuren tasajännitteen. Mitä toision mittari näyttää?',
      key: 'guess',
      options: [
        ['same', 'saman kuin ennen'],
        ['zero', 'nollan'],
        ['more', 'suuremman jännitteen'],
      ],
      lock: (s) => s.dc,
    },
    { text: 'Vaihda tasajännite ja katso.', done: (s) => s.dc },
  ],
  Scene: TrafoScene,
  hint: 'Pienempi jännite tarvitsee vähemmän kierroksia. Teho: U₁I₁ = U₂I₂. Muista induktiolaki: vuon pitää muuttua.',
  check: (s) => {
    const N = turns2(s)
    const I = firstCurrent(s.U1, s.U2, s.I2) * 1000
    return (
      first(
        wrongNumber(s.N2, N, N * 0.02, {
          at: 'N2',
          unit: 'kierrosta',
          empty: 'Ratkaise N₂ verrannosta.',
          far: `Jännitteen pitää pienentyä ${fi(s.U1 / s.U2, 1)}-osaan. Pienennä kierrosten määrää samassa suhteessa.`,
          usual: [[(s.U1 * s.N1) / s.U2, 'Tämä nostaisi jännitettä. Toisiossa pitää olla vähemmän kierroksia kuin ensiössä.', N * 5]],
        }),
        !s.ok && { ok: false, say: 'Laskit oikein. Säädä nyt toision kierrokset ja lue mittari.' },
        wrongNumber(s.I1, I, I * 0.02, {
          at: 'I1',
          unit: 'mA',
          empty: 'Laske ensin toision teho U₂I₂. Ensiön teho on yhtä suuri.',
          far: `Teho on ${fi(s.U2)} V · ${fi(s.I2, 1)} A = ${fi(s.U2 * s.I2)} W. Jaa se ensiön jännitteellä ja muunna milliampeereiksi.`,
          usual: [
            [I / 1000, 'Tämä on ampeereina. Muunna milliampeereiksi.', I / 30000],
            [((s.U1 * s.I2) / s.U2) * 1000, 'Kerroit väärin päin. Kun jännite on suuri, virta on pieni.', I * 5],
            [s.I2 * 1000, 'Virta ei ole sama molemmilla puolilla. Teho on.', 50],
          ],
        }),
        !s.guess && { ok: false, at: 'guess', say: 'Ennusta vielä, mitä tasajännite tekee.' },
        !s.dc && { ok: false, say: 'Vaihda nyt tasajännite ja katso mittaria.' },
      ) ?? { ok: true, say: `Toisiossa on ${fi(N)} kierrosta, ja ensiön virta on ${fi(I)} mA. Tasajännitteellä vuo ei muutu, joten toision jännite on nolla.${s.guess === 'zero' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, N2: fi(turns2(s)), n: Math.round(turns2(s) / 5) * 5, ok: true, I1: fi(firstCurrent(s.U1, s.U2, s.I2) * 1000), guess: s.guess || 'zero', dc: true, steady: false }),
  vary: (n) => [{ N1: 1380, U2: 15, I2: 2, n: 250 }, { N1: 1150, U2: 24, I2: 2.5, n: 40 }, { N1: 1840, U2: 10, I2: 4, n: 200 }][(n - 1) % 3],
  after: (s) =>
    `$$N_2=\\frac{U_2}{U_1}N_1=\\frac{${tex(s.U2)}}{${tex(s.U1)}}\\cdot${tex(s.N1)}=${tex(turns2(s))}$$\n\n$$I_1=\\frac{U_2I_2}{U_1}=\\frac{${tex(s.U2)}\\ \\mathrm V\\cdot${tex(s.I2, 1)}\\ \\mathrm A}{${tex(s.U1)}\\ \\mathrm V}\\approx${tex(firstCurrent(s.U1, s.U2, s.I2) * 1000)}\\ \\mathrm{mA}$$\n\nMuuntaja ei lisää energiaa: kun jännite pienenee, virta kasvaa.\n\nTasajännite tekee vuon, joka ei muutu. Silloin toisioon ei synny jännitettä, ja ensiö kuumenee. Siksi muuntajaa ei saa kytkeä paristoon.\n\nRautasydän tehdään ohuista levyistä, joiden välissä on eriste. Muuten pyörrevirrat kuumentaisivat sitä.`,
  limits: { U1: [100, 400], N1: [400, 2000], U2: [5, 60], I2: [0.5, 6], n: [10, 300] },
})

// ------------------------------------------------------------------ 5 · power to a far village
type Far = { P: number; R: number; kV: number; at: number; guess: string; I: string; lost: string; seen: number[]; best: boolean }
const LEVELS = [5, 10, 20, 110]
const go = (s: Pick<Far, 'P' | 'R'>, kV: number) => line(s.P * 1e6, kV * 1000, s.R)
function FarScene({ s, set, solved }: SceneProps<Far>) {
  const goal = go(s, s.at)
  const known = solved || (!!s.guess && about(num(s.I, 'A'), goal.I, 0.02) && about(num(s.lost, 'kW'), goal.lost / 1000, 0.03))
  const now = go(s, s.kV)
  const secret = !known && s.kV === s.at
  return (
    <>
      <PowerLine kV={s.kV} share={secret ? 0 : now.lost / (s.P * 1e6 + now.lost)} sent={secret ? '?' : `${fi(s.P + now.lost / 1e6, 2)} MW`} got={`${fi(s.P, 2)} MW`} town="kylä" label={`Voimajohto voimalasta kylään. Jännite on ${fi(s.kV)} kilovolttia.${secret ? '' : ` Johto lämpenee teholla ${fi(now.lost / 1000, 1)} kilowattia.`}`} />
      <div className="sim-row spread">
        <Toggle label="Johdon jännite" value={String(s.kV)} options={LEVELS.map((k) => [String(k), `${fi(k)} kV`] as [string, string])} disabled={!known || solved} onPick={(k) => set({ kV: Number(k), seen: [...new Set([...s.seen, Number(k)])], best: s.best || Number(k) === 110 })} />
      </div>
      <Readings items={[{ label: 'Virta', value: secret ? '?' : `${fi(now.I, now.I < 100 ? 1 : 0)} A`, tone: 'i' }, { label: 'Häviö johdossa', value: secret ? '?' : `${fi(now.lost / 1000, now.lost < 1e5 ? 1 : 0)} kW`, tone: 'bad' }, { label: 'Osuus kylän tehosta', value: secret ? '?' : `${fi(100 * now.share, 2)} %` }]} />
      <Fixed items={[`kylä tarvitsee aina ${fi(s.P, 1)} MW`, `johdon resistanssi ${fi(s.R, 1)} Ω`, `laske jännitteellä ${fi(s.at)} kV`]} />
    </>
  )
}
const far = step<Far>({
  text: 'Voimala on kaukana kylästä. Kylä tarvitsee aina saman tehon. Muuntajalla voit valita johdon jännitteen. Virta on $I=\\frac PU$, ja se lämmittää johtoa teholla $P_h=RI^2$.',
  start: { P: 2, R: 4, kV: 20, at: 20, guess: '', I: '', lost: '', seen: [], best: false },
  tasks: [
    {
      text: 'Ennusta: johdon jännite kaksinkertaistuu, mutta kylän teho on sama. Mitä häviölle tapahtuu?',
      key: 'guess',
      options: [
        ['half', 'Se puolittuu.'],
        ['quarter', 'Se pienenee neljäsosaan.'],
        ['double', 'Se kaksinkertaistuu.'],
      ],
      lock: (s) => s.seen.length > 1,
    },
    { text: 'Laske johdon virta jännitteellä, joka on kuvan alla.', key: 'I', unit: 'A' },
    { text: 'Laske häviöteho.', key: 'lost', unit: 'kW' },
    { text: 'Vertaa jännitteitä 5 kV, 10 kV ja 20 kV.', done: (s) => [5, 10, 20].every((k) => s.seen.includes(k)) },
    { text: 'Valitse jännite, jolla häviö on alle 0,1 % kylän tehosta.', done: (s) => s.best },
  ],
  Scene: FarScene,
  hint: 'Muunna: 1 MW = 10⁶ W ja 1 kV = 10³ V. Virta on häviön kaavassa toisessa potenssissa.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    const g = go(s, s.at)
    const lost = g.lost / 1000
    return (
      first(
        wrongNumber(s.I, g.I, g.I * 0.02, { at: 'I', unit: 'A', empty: 'Laske I = P/U.', far: `Jaa ${fi(s.P * 1e6)} W jännitteellä ${fi(s.at * 1000)} V.`, usual: [[(s.at * 1000) / s.R, 'Kylän jännite ei ole johdon yli. Laske virta tehosta: I = P/U.', 50], [g.I / 1000, 'Tarkista etuliitteet: mega ja kilo.', g.I / 20000]] }),
        wrongNumber(s.lost, lost, lost * 0.03, {
          at: 'lost',
          unit: 'kW',
          empty: 'Laske P = RI² ja muunna kilowateiksi.',
          far: `Laske ${fi(s.R, 1)} Ω · (${fi(g.I)} A)². Muunna kilowateiksi.`,
          usual: [
            [lost * 1000, 'Tämä on watteina. Muunna kilowateiksi.', lost * 40],
            [(s.R * g.I) / 1000, 'Virta on kaavassa toisessa potenssissa.', 0.02],
          ],
        }),
        ![5, 10, 20].every((k) => s.seen.includes(k)) && { ok: false, say: 'Laskit oikein. Kokeile nyt kaikkia jännitteitä: 5 kV, 10 kV ja 20 kV.' },
        !s.best && { ok: false, say: 'Etsi vielä jännite, jolla häviö on alle 0,1 % kylän tehosta.' },
      ) ?? { ok: true, say: `Virta on ${fi(g.I)} A ja häviö ${fi(lost)} kW. Kaksinkertainen jännite pienentää häviön neljäsosaan.${s.guess === 'quarter' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'quarter', I: fi(go(s, s.at).I), lost: fi(go(s, s.at).lost / 1000, 1), seen: [5, 10, 20, 110], best: true, kV: 110 }),
  vary: (n) => [{ P: 1.5, R: 5, at: 10, kV: 10 }, { P: 2.4, R: 3, at: 20, kV: 20 }, { P: 1.2, R: 6, at: 10, kV: 10 }][(n - 1) % 3],
  after: (s) => {
    const g = go(s, s.at)
    const h = go(s, 110)
    return `$$I=\\frac PU=\\frac{${tex(s.P, 1)}\\cdot10^6\\ \\mathrm W}{${tex(s.at)}\\cdot10^3\\ \\mathrm V}=${tex(g.I)}\\ \\mathrm A$$\n\n$$P_h=RI^2=${tex(s.R, 1)}\\ \\Omega\\cdot(${tex(g.I)}\\ \\mathrm A)^2\\approx${tex(g.lost / 1000)}\\ \\mathrm{kW}$$\n\nJännitteellä 110 kV häviö on vain ${fi(h.lost / 1000, 1)} kW.\n\n- Kaksinkertainen jännite: puolet virrasta, neljäsosa häviöstä.\n- Voimalan luona muuntaja **nostaa** jännitteen, kotien lähellä muuntajat **pienentävät** sen.\n\nTämän takia verkossa on vaihtovirta: sen jännitettä on helppo muuttaa muuntajalla. Hyvin pitkissä johdoissa ja merikaapeleissa käytetään nykyään myös tasavirtaa.`
  },
  limits: { P: [0.5, 4], R: [1, 10], kV: [5, 110], at: [5, 110] },
})

// ------------------------------------------------------------------ everything free
type Free = { v: number; R: number; burnt: boolean }
const VOLT = 6
const dynamo = (v: number) => (VOLT * v) / 18
function FreeScene({ s, set }: SceneProps<Free>) {
  const run = useRun({ end: 60, rate: 1 })
  const U = dynamo(s.v)
  const P = s.burnt ? 0 : heat(U, s.R)
  const f = s.v * 1.6
  const put = (patch: Partial<Free>, live?: boolean) => {
    const n = { ...s, ...patch }
    set({ ...patch, burnt: !live && heat(dynamo(n.v), n.R) > 9 }, live)
  }
  return (
    <>
      <DynamoBike x={(run.t * s.v) / 3.6} light={P / 3} burnt={s.burnt} label={`Polkupyörä yöllä. Nopeus on ${fi(s.v)} kilometriä tunnissa. Lampun teho on ${fi(P, 1)} wattia.`} />
      <RunBar run={run} digits={0} />
      <Stage height={190} label="Kuvaaja: dynamon jännite ajan funktiona.">
        {(w, h) => (
          <Plot w={w} h={h} x={{ max: 120, sym: 't', unit: 'ms' }} y={{ min: -22, max: 22, sym: 'u', unit: 'V', ticks: [-20, -10, 0, 10, 20] }}>
            {(X, Y) => <path className="line fit" d={curve((t) => wave(U * Math.SQRT2, f / 1000, t), 0, 120, X, Y, 300)} />}
          </Plot>
        )}
      </Stage>
      <Readings items={[{ label: 'Tehollinen jännite', value: `${fi(U, 1)} V` }, { label: 'Taajuus', value: `${fi(f)} Hz` }, { label: 'Lampun teho', value: s.burnt ? 'rikki' : `${fi(P, 1)} W`, tone: s.burnt ? 'bad' : 'v' }]} />
      <div className="sim-sliders">
        <Slider label="Pyörän nopeus" sym="v" unit="km/h" value={s.v} min={0} max={45} onLive={(v) => put({ v }, true)} onDone={(v) => put({ v })} />
        <Slider label="Lampun resistanssi" sym="R" unit="Ω" value={s.R} min={8} max={30} {...moves(set, 'R')} />
      </div>
    </>
  )
}

export default {
  terms: TERMS['fy7-generaattori'],
  steps: { kela: turnStep, kuvaaja: scope, tehollinen: same, muuntaja: trafo, siirto: far },
  free: {
    text: 'Vanhan pyörän dynamo on pieni generaattori. Lamppu on tehty 6 voltille ja 3 watille. Kuinka lujaa voit ajaa alamäkeen, ennen kuin lamppu palaa rikki? Miten teho muuttuu, kun nopeus kaksinkertaistuu?',
    start: { v: 15, R: 12, burnt: false },
    Scene: FreeScene,
  },
  remember: [
    'Pyörivä kela tekee sinimuotoisen jännitteen: $\\hat u=NBA\\omega$.',
    'Jännite on suurin, kun vuo muuttuu nopeimmin.',
    'Tehollinen arvo: $U=\\frac{\\hat u}{\\sqrt2}$. Pistorasian 230 V on tehollinen arvo.',
    'Muuntaja: $\\frac{U_1}{U_2}=\\frac{N_1}{N_2}$ ja $U_1I_1=U_2I_2$. Se toimii vain vaihtojännitteellä.',
    'Suuri jännite johdossa: pieni virta ja pieni häviö $RI^2$.',
  ],
  limits: 'Muuntaja on häviötön, ja lampun resistanssi ei muutu. Oikeassa voimajohdossa on kolme vaihetta ja kolme johdinta. Dynamon jännite kasvaa oikeasti hitaammin suurilla nopeuksilla.',
} satisfies Lesson
