import { about, fi, num, tex } from '../../format'
import { capacity, chargeOf, emptying, filling, potential, sparks, speedAfter, stored, STUFF, type Stuff } from '../../physics/capacitor'
import { E0, ELECTRON } from '../../physics/electro'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, moves, Readings, RunBar, Slider, Toggle } from '../../player/Controls'
import { curve, Plot, Stage } from '../../player/Svg'
import { useRun } from '../../player/useRun'
import { CapacitorView, EmptyingView, FlashView, GunView, PotentialView, SparkView } from '../../scenes/capacitor'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

// ------------------------------------------------------------------ 1 · as high as a hill
type Hill = { U: number; d: number; at: number; x: number; y: number; along: boolean; across: boolean; way: string; V: string; e: string }
function HillScene({ s, set, solved }: SceneProps<Hill>) {
  const right = potential(s.U, s.d, s.at)
  const known = solved || about(num(s.V, 'V'), right, 0.02)
  const most = known ? s.d : s.at - 1
  const put = (p: { x?: number; y?: number }, live?: boolean) => {
    const x = Math.round(Math.max(0, Math.min(most, p.x ?? s.x)) * 10) / 10
    const y = p.y ?? s.y
    set({ x, y, ...(live ? {} : { along: s.along || Math.abs(y - 0.5) > 0.2, across: s.across || Math.abs(x - 2) >= 1.4 }) }, live)
  }
  const V = potential(s.U, s.d, s.x)
  return (
    <>
      <PotentialView U={s.U} d={s.d} x={s.x} y={s.y} V={V} mark={s.at} told={solved} onProbe={solved ? undefined : put} label={`Kaksi levyä. Vasen levy on positiivinen. Mittapää on ${fi(s.x, 1)} senttimetrin päässä siitä. Mittari näyttää ${fi(V)} volttia.`} />
      <div className="sim-sliders">
        <Slider label="Etäisyys pluslevystä" sym="x" unit="cm" value={s.x} min={0} max={most} step={0.1} nudge={0.5} digits={1} disabled={solved} onLive={(x) => put({ x }, true)} onDone={(x) => put({ x })} />
        <Slider label="Paikka ylös ja alas" value={Math.round((1 - s.y) * 100)} unit="%" min={5} max={95} step={5} disabled={solved} onLive={(y) => put({ y: 1 - y / 100 }, true)} onDone={(y) => put({ y: 1 - y / 100 })} />
      </div>
      <Stage height={180} label="Kuvaaja: potentiaali etäisyyden funktiona.">
        {(w, h) => (
          <Plot w={w} h={h} x={{ max: s.d, sym: 'x', unit: 'cm' }} y={{ max: s.U * 1.1, sym: 'V', unit: 'V' }}>
            {(X, Y) => (
              <>
                <path className="line fit" d={`M${X(0)} ${Y(s.U)}L${X(known ? s.d : Math.max(s.x, 0.05))} ${Y(potential(s.U, s.d, known ? s.d : Math.max(s.x, 0.05)))}`} />
                <path className="line part" d={`M${X(0)} ${Y(V)}H${X(s.x)}V${Y(0)}`} />
                <circle className="dot read" cx={X(s.x)} cy={Y(V)} r={6} />
              </>
            )}
          </Plot>
        )}
      </Stage>
      <Fixed items={[`piste P: ${fi(s.at, 1)} cm pluslevystä`, `levyjen väli ${fi(s.d, 1)} cm`]} />
    </>
  )
}
const hill = step<Hill>({
  text: '[[potentiaali|Potentiaali]] $V$ kertoo, kuinka paljon potentiaalienergiaa varauksella on coulombia kohti. Se on kuin korkeus mäessä. Siirrä mittapäätä: ensin ylös ja alas, sitten levyltä poispäin.',
  start: { U: 240, d: 8, at: 5, x: 2, y: 0.5, along: false, across: false, way: '', V: '', e: '' },
  tasks: [
    { text: 'Siirrä mittapäätä ylös tai alas. Siirrä sitä sitten sivulle.', done: (s) => s.along && s.across },
    {
      text: 'Miten potentiaali muuttuu, kun kuljet kentän suuntaan?',
      key: 'way',
      options: [
        ['same', 'Se ei muutu.'],
        ['down', 'Se pienenee tasaisesti.'],
        ['up', 'Se kasvaa tasaisesti.'],
      ],
    },
    { text: 'Laske potentiaali pisteessä P. Mittapäätä ei voi vielä siirtää sinne.', key: 'V', unit: 'V' },
    {
      text: 'Elektroni pääsee liikkumaan vapaasti kohti pluslevyä. Mitä sen potentiaalienergialle tapahtuu?',
      key: 'e',
      options: [
        ['less', 'Se pienenee.'],
        ['same', 'Se ei muutu.'],
        ['more', 'Se kasvaa.'],
      ],
    },
  ],
  Scene: HillScene,
  hint: 'Kuinka paljon potentiaali muuttuu yhden senttimetrin matkalla? Elektroni: kun kappale liikkuu voiman suuntaan, potentiaalienergia muuttuu liike-energiaksi.',
  check: (s) => {
    if (!s.along || !s.across) return { ok: false, say: s.along ? 'Siirrä mittapäätä myös sivulle, lähemmäs tai kauemmas levystä.' : 'Siirrä mittapäätä ylös tai alas. Muuttuuko lukema?' }
    const V = potential(s.U, s.d, s.at)
    return (
      first(
        wrongChoice(s.way, 'down', { at: 'way', empty: 'Kenttä osoittaa plussasta miinukseen. Lue mittaria, kun kuljet siihen suuntaan.', wrong: { same: 'Näin on, kun kuljet ylös tai alas. Mitä tapahtuu kentän suunnassa?', up: 'Kentän suunta on plussasta miinukseen. Kasvaako lukema siihen suuntaan?' } }),
        wrongNumber(s.V, V, 2.5, {
          at: 'V',
          unit: 'V',
          empty: `Koko välissä ${fi(s.d, 1)} cm potentiaali pienenee ${fi(s.U)} V. Paljonko se pienenee matkalla ${fi(s.at, 1)} cm?`,
          far: `Yhden senttimetrin matkalla potentiaali pienenee ${fi(s.U / s.d, 1)} V. Aloita pluslevystä: ${fi(s.U)} V.`,
          usual: [
            [s.U - V, 'Tämä on potentiaalin muutos pluslevystä. Vähennä se pluslevyn potentiaalista.', 2.5],
            [s.U / 2, 'Tämä on potentiaali puolivälissä. P on vähän kauempana.', 2],
          ],
        }),
        wrongChoice(s.e, 'less', { at: 'e', empty: 'Mihin suuntaan sähköinen voima vetää elektronia?', wrong: { more: 'Elektronin varaus on negatiivinen, joten se vierii mäkeä ylös. Mistä se saa liike-energian?', same: 'Elektronin nopeus kasvaa. Mistä liike-energia tulee?' } }),
      ) ?? { ok: true, say: `Pisteessä P potentiaali on ${fi(V)} V. Elektronin potentiaalienergia pienenee ja liike-energia kasvaa yhtä paljon.` }
    )
  },
  solve: (s) => ({ ...s, along: true, across: true, x: s.at, y: 0.76, way: 'down', V: fi(potential(s.U, s.d, s.at)), e: 'less' }),
  vary: (n) => [{ U: 320, d: 8, at: 6 }, { U: 180, d: 6, at: 4 }, { U: 400, d: 8, at: 5 }][(n - 1) % 3],
  after: (s) =>
    `Kenttä on homogeeninen, joten potentiaali pienenee tasaisesti:\n\n$$E=\\frac Ud=\\frac{${tex(s.U)}\\ \\mathrm V}{${tex(s.d, 1)}\\ \\mathrm{cm}}=${tex(s.U / s.d, 1)}\\ \\mathrm{\\frac{V}{cm}}$$\n\n$$V_P=${tex(s.U)}\\ \\mathrm V-${tex(s.U / s.d, 1)}\\ \\mathrm{\\tfrac V{cm}}\\cdot${tex(s.at, 1)}\\ \\mathrm{cm}=${tex(potential(s.U, s.d, s.at))}\\ \\mathrm V$$\n\n- Katkoviivat ovat **tasapotentiaaliviivoja**. Niillä potentiaali on sama. Ne ovat kohtisuorassa kenttäviivoja vastaan.\n- Jännite on kahden pisteen potentiaaliero: $U=V_A-V_B$.\n- Positiivinen varaus vierii mäkeä alas, elektroni ylös: $E_p=QV$, ja elektronin $Q$ on negatiivinen.`,
  limits: { U: [100, 500], d: [5, 9], at: [3, 7], x: [0, 9], y: [0.05, 0.95] },
})

// ------------------------------------------------------------------ 2 · as fast as a rocket cannot be
type Gun = { U: number; now: number; ran: boolean; more: boolean; guess: string; W: string; v: string }
const joules = (U: number) => E0 * U * 1e17
const speed = (U: number) => speedAfter(U) / 1e6
const [GAP, FLIGHT] = [0.02, 0.12]
function GunScene({ s, set, solved }: SceneProps<Gun>) {
  const known = solved || (!!s.guess && about(num(s.v, '10⁶ m/s'), speed(s.U), 0.02) && about(num(s.W, '10⁻¹⁷ J'), joules(s.U), 0.03))
  const v = speedAfter(s.now)
  const [t1, end] = [(2 * GAP) / v, (2 * GAP) / v + FLIGHT / v]
  const run = useRun({ end, rate: end / 3, onEnd: () => set({ ran: s.ran || s.now === s.U, more: s.more || s.now === 4 * s.U }) })
  const at = run.t <= t1 ? (run.t / t1) ** 2 : 1 + (run.t - t1) / (end - t1)
  const past = run.t > t1
  return (
    <>
      <GunView U={s.now} s={at} v={Math.sqrt(s.now / (4 * s.U))} label={`Elektronitykki. Kiihdytysjännite on ${fi(s.now)} volttia. Elektroni on ${run.t === 0 ? 'lähdössä' : past ? 'levyjen takana' : 'levyjen välissä'}.`} />
      <RunBar run={{ ...run, rate: (run.rate * 3) / end, setRate: (r) => run.setRate((r * end) / 3) }} scale={1e9} step={end / 200} digits={1} unit="ns" speak="nanosekuntia" disabled={!known} />
      <div className="sim-row spread">
        <Toggle
          label="Jännite"
          value={String(s.now)}
          options={[s.U, 4 * s.U].map((U) => [String(U), `${fi(U)} V`] as [string, string])}
          disabled={!known || (!s.ran && !solved)}
          onPick={(U) => {
            run.seek(0)
            set({ now: Number(U) })
          }}
        />
      </div>
      <Readings items={[{ label: 'Loppunopeus', value: known && (past || solved) ? `${fi(v / 1e6, 1)} · 10⁶ m/s` : '?', tone: 'v' }]} />
      <Fixed items={[`kiihdytysjännite ${fi(s.U)} V`, 'e = 1,602 · 10⁻¹⁹ C', 'elektronin massa 9,109 · 10⁻³¹ kg']} />
    </>
  )
}
const gun = step<Gun>({
  text: 'Elektroni lähtee levosta miinuslevyltä. Kenttä tekee työn $W=QU$, ja se muuttuu liike-energiaksi: $QU=\\frac12mv^2$. Pluslevyssä on reikä, josta elektroni lentää kuvaruutuun.',
  start: { U: 350, now: 350, ran: false, more: false, guess: '', W: '', v: '' },
  tasks: [
    {
      text: 'Ennusta: jännite nelinkertaistuu. Mitä loppunopeudelle tapahtuu?',
      key: 'guess',
      options: [
        ['same', 'Se ei muutu.'],
        ['double', 'Se kaksinkertaistuu.'],
        ['four', 'Se nelinkertaistuu.'],
      ],
      lock: (s) => s.more,
    },
    { text: 'Laske kentän tekemä työ. Kirjoita vain luku ennen kymmenpotenssia $10^{-17}$.', key: 'W', unit: '· 10⁻¹⁷ J' },
    { text: 'Laske loppunopeus. Kirjoita vain luku ennen kymmenpotenssia $10^6$.', key: 'v', unit: '· 10⁶ m/s' },
    { text: 'Ammu elektroni ja tarkista nopeus.', done: (s) => s.ran },
    { text: 'Vaihda nelinkertainen jännite ja ammu uudelleen.', done: (s) => s.more },
  ],
  Scene: GunScene,
  hint: 'Työ on W = eU. Nopeus on v = √(2W/m).',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    const [W, v] = [joules(s.U), speed(s.U)]
    return (
      first(
        wrongNumber(s.W, W, W * 0.03, {
          at: 'W',
          unit: '10⁻¹⁷ J',
          empty: 'Laske W = eU.',
          far: `Laske 1,602 · 10⁻¹⁹ C · ${fi(s.U)} V. Kirjoita tulos muodossa … · 10⁻¹⁷ J.`,
          usual: [
            [s.U, 'Tämä on energia elektronivoltteina. Muunna se jouleiksi.', 2],
            [W * 10, 'Tarkista kymmenpotenssi.', W / 4],
            [W / 10, 'Tarkista kymmenpotenssi.', W / 200],
          ],
        }),
        wrongNumber(s.v, v, v * 0.03, {
          at: 'v',
          unit: '10⁶ m/s',
          empty: 'Ratkaise v kaavasta W = ½mv².',
          far: `Laske √(2 · ${fi(W, 2)} · 10⁻¹⁷ J : 9,109 · 10⁻³¹ kg).`,
          usual: [
            [v / Math.SQRT2, 'Unohdit luvun 2: v² = 2W/m.', v * 0.03],
            [v ** 2, 'Unohdit neliöjuuren.', v],
            [v / 10, 'Tarkista kymmenpotenssi.', v / 100],
          ],
        }),
        !s.ran && { ok: false, say: 'Laskit oikein. Ammu nyt elektroni ja tarkista.' },
        !s.more && { ok: false, say: 'Vaihda jännite nelinkertaiseksi. Pitikö ennusteesi paikkansa?' },
      ) ?? { ok: true, say: `Nopeus on ${fi(v, 1)} · 10⁶ m/s. Nelinkertainen jännite antaa kaksinkertaisen nopeuden: ${fi(2 * v, 1)} · 10⁶ m/s.${s.guess === 'double' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'double', W: fi(joules(s.U), 2), v: fi(speed(s.U), 2), ran: true, more: true, now: 4 * s.U }),
  vary: (n) => [{ U: 280, now: 280 }, { U: 450, now: 450 }, { U: 600, now: 600 }][(n - 1) % 3],
  after: (s) =>
    `$$W=eU=1{,}602\\cdot10^{-19}\\ \\mathrm C\\cdot${tex(s.U)}\\ \\mathrm V\\approx${tex(joules(s.U), 2)}\\cdot10^{-17}\\ \\mathrm J$$\n\n$$v=\\sqrt{\\frac{2W}{m}}\\approx${tex(speed(s.U), 1)}\\cdot10^6\\ \\mathrm{\\frac ms}$$\n\nTällaisia energioita mitataan **elektronivoltteina**: elektroni saa yhden voltin jännitteessä energian $1\\ \\mathrm{eV}=1{,}602\\cdot10^{-19}\\ \\mathrm J$. Tässä energia on suoraan ${fi(s.U)} eV.\n\nNopeus on jo ${fi((speedAfter(s.U) / 3e8) * 100, 1)} % valon nopeudesta. Hyvin suurilla jännitteillä tämä kaava ei enää toimi.`,
  limits: { U: [200, 700], now: [200, 2800] },
})

// ------------------------------------------------------------------ 3 · what makes it hold more
type Build = { U: number; A: number; d: number; stuff: string; seen: string[]; A1: number; d1: number; set: boolean; guess: string; C: string }
const BASE = { A: 200, d: 2, stuff: 'air' }
const pF = (A: number, d: number, stuff: string) => capacity(A / 1e4, d / 1e3, STUFF[stuff as Stuff]?.er ?? 1) * 1e12
const kinds = (s: Pick<Build, 'A' | 'd' | 'stuff'>) => {
  const list = [...(s.A !== BASE.A ? ['A'] : []), ...(s.d !== BASE.d ? ['d'] : []), ...(s.stuff !== BASE.stuff ? ['stuff'] : [])]
  return list.length === 1 ? list : []
}
const STUFFS = (Object.keys(STUFF) as Stuff[]).map((k) => [k, STUFF[k].name] as [string, string])
function BuildScene({ s, set, solved }: SceneProps<Build>) {
  const want = pF(s.A1, s.d1, 'air')
  const known = solved || about(num(s.C, 'pF'), want, 0.03)
  const C = pF(s.A, s.d, s.stuff)
  const secret = !known && s.stuff === 'air' && s.A === s.A1 && Math.abs(s.d - s.d1) < 0.01
  const put = (patch: Partial<Build>) => {
    const next = { ...s, ...patch }
    set({ ...patch, seen: [...new Set([...s.seen, ...kinds(next)])], set: s.set || (known && next.stuff === 'air' && next.A === s.A1 && Math.abs(next.d - s.d1) < 0.01) })
  }
  const free = !!s.guess && !solved
  return (
    <>
      <CapacitorView A={s.A} d={s.d} stuff={s.stuff as Stuff} Q={(C * s.U) / 1000} label={`Levykondensaattori. Levyjen pinta-ala on ${fi(s.A)} neliösenttiä, väli ${fi(s.d, 1)} millimetriä ja välissä on ${STUFF[s.stuff as Stuff]?.name}.`} />
      <div className="sim-sliders">
        <Slider label="Levyn pinta-ala" sym="A" unit="cm²" value={s.A} min={100} max={400} step={50} disabled={!free} onLive={(A) => set({ A }, true)} onDone={(A) => put({ A })} />
        <Slider label="Levyjen väli" sym="d" unit="mm" value={s.d} min={1} max={5} step={0.5} digits={1} disabled={!free} onLive={(d) => set({ d }, true)} onDone={(d) => put({ d })} />
      </div>
      <div className="sim-row spread">
        <Toggle label="Eriste" value={s.stuff} options={STUFFS} disabled={!free} onPick={(stuff) => put({ stuff })} />
        <button type="button" className="btn ghost small" disabled={!free} onClick={() => set(BASE)}>
          Palauta vertailu
        </button>
      </div>
      <Readings
        items={[
          { label: 'Varaus', value: secret ? '?' : `${fi((C * s.U) / 1000, 2)} nC` },
          { label: 'C = Q/U', value: secret ? 'laske ensin' : `${fi(C, 1)} pF`, tone: 'v' },
          { label: 'Muutos', value: secret ? '?' : `${fi(C / pF(BASE.A, BASE.d, 'air'), 2)}-kertainen` },
        ]}
      />
      <Fixed items={[`paristo ${fi(s.U)} V`, 'vertailu: 200 cm², 2,0 mm, ilma', `laske C: ${fi(s.A1)} cm², ${fi(s.d1, 1)} mm, ilma`, 'ε₀ = 8,85 · 10⁻¹² F/m']} />
    </>
  )
}
const build = step<Build>({
  text: '[[kondensaattori|Kondensaattorissa]] on kaksi metallilevyä ja niiden välissä [[eriste]]. [[kapasitanssi|Kapasitanssi]] $C=\\frac QU$ kertoo, kuinka paljon varausta levyille mahtuu yhtä volttia kohti. Muuta kerralla vain **yhtä** asiaa.',
  start: { U: 50, ...BASE, seen: [], A1: 300, d1: 1.5, set: false, guess: '', C: '' },
  tasks: [
    {
      text: 'Ennusta: levyjen väli kaksinkertaistuu. Mitä kapasitanssille tapahtuu?',
      key: 'guess',
      options: [
        ['half', 'Se puolittuu.'],
        ['same', 'Se ei muutu.'],
        ['double', 'Se kaksinkertaistuu.'],
      ],
      lock: (s) => s.seen.includes('d'),
    },
    { text: 'Tee kolme koetta. Muuta yhdessä vain pinta-alaa, toisessa vain väliä ja kolmannessa vain eristettä.', done: (s) => s.seen.length >= 3 },
    { text: 'Laske kapasitanssi levyille, jotka on annettu kuvan alla.', key: 'C', unit: 'pF' },
    { text: 'Rakenna tämä kondensaattori ja tarkista.', done: (s) => s.set },
  ],
  Scene: BuildScene,
  hint: 'C = εᵣε₀A/d. Muunna: 1 cm² = 10⁻⁴ m² ja 1 mm = 10⁻³ m. Voit myös verrata vertailukondensaattoriin.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (s.seen.length < 3) {
      const left = (['A', 'd', 'stuff'] as const).find((k) => !s.seen.includes(k))
      return { ok: false, say: `Paina ”Palauta vertailu” ja muuta sitten vain ${left === 'A' ? 'pinta-alaa' : left === 'd' ? 'levyjen väliä' : 'eristettä'}.` }
    }
    const C = pF(s.A1, s.d1, 'air')
    return (
      first(
        wrongNumber(s.C, C, C * 0.03, {
          at: 'C',
          unit: 'pF',
          empty: 'Laske C = ε₀A/d. Ilmalle εᵣ = 1.',
          far: `Laske 8,85 · 10⁻¹² · ${fi(s.A1 / 1e4, 3)} : ${fi(s.d1 / 1e3, 4)}. Tulos on faradeina: piko on 10⁻¹².`,
          usual: [
            [C * 100, 'Muunna pinta-ala: 1 cm² on 10⁻⁴ m², ei 10⁻² m².', C * 4],
            [pF(BASE.A * (BASE.A / s.A1), BASE.d * (BASE.d / s.d1), 'air'), 'Suuri pinta-ala ja pieni väli tekevät kapasitanssista suuremman.', C * 0.04],
            [C / 1000, 'Tämä on nanofaradeina. Muunna pikofaradeiksi.', C / 30000],
          ],
        }),
        !s.set && { ok: false, say: 'Laskit oikein. Rakenna nyt kondensaattori ja vertaa lukemaan.' },
      ) ?? { ok: true, say: `Kapasitanssi on ${fi(C)} pF. Suuri pinta-ala, pieni väli ja hyvä eriste kasvattavat sitä.${s.guess === 'half' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'half', seen: ['A', 'd', 'stuff'], A: s.A1, d: s.d1, stuff: 'air', set: true, C: fi(pF(s.A1, s.d1, 'air')) }),
  vary: (n) => [{ A1: 400, d1: 2.5 }, { A1: 150, d1: 1 }, { A1: 350, d1: 3 }][(n - 1) % 3],
  after: (s) =>
    `$$C=\\varepsilon_r\\varepsilon_0\\frac Ad$$\n\n$$C=8{,}85\\cdot10^{-12}\\ \\mathrm{\\tfrac Fm}\\cdot\\frac{${tex(s.A1 / 1e4, 3)}\\ \\mathrm{m^2}}{${tex(s.d1 / 1e3, 4)}\\ \\mathrm m}\\approx${tex(pF(s.A1, s.d1, 'air'))}\\ \\mathrm{pF}$$\n\n$\\varepsilon_r$ kertoo eristeestä: ilma 1, paperi noin 3,5 ja lasi noin 6. Eriste heikentää kenttää levyjen välissä, joten levyille mahtuu lisää varausta.\n\nPuhelimen kosketusnäyttö toimii näin. Sormi muuttaa pienten kondensaattorien kapasitanssia, ja puhelin huomaa sen.`,
  limits: { A: [100, 400], d: [1, 5], A1: [100, 400], d1: [1, 5], U: [20, 100] },
})

// ------------------------------------------------------------------ 4 · with the battery and without it
type Apart = { U: number; d: number; joined: boolean; Q: number; off: boolean; on: boolean; guess: string; from: string; kept: string }
const nC = (U: number, d: number) => (pF(BASE.A, d, 'air') * U) / 1000
function ApartScene({ s, set, solved }: SceneProps<Apart>) {
  const Q = s.joined ? nC(s.U, s.d) : s.Q
  const U = (Q / nC(1, s.d)) * 1
  const E = (Q * U) / 2
  const [Q0, E0_] = [nC(s.U, BASE.d), (nC(s.U, BASE.d) * s.U) / 2]
  const free = !!s.guess && !solved
  const bar = (label: string, value: string, share: number, kind: string) => (
    <div className={`sim-share ${kind}`}>
      <span>{label}</span>
      <span className="track">
        <i style={{ width: `${Math.min(100, share * 33.3)}%` }} />
      </span>
      <b>{value}</b>
    </div>
  )
  return (
    <>
      <CapacitorView A={BASE.A} d={s.d} Q={Q} joined={s.joined} label={`Kondensaattori. Paristo on ${s.joined ? 'kytketty' : 'irrotettu'}. Levyjen väli on ${fi(s.d, 1)} millimetriä.`} />
      <div className="sim-row spread">
        <Toggle
          label="Paristo"
          value={s.joined ? 'on' : 'off'}
          options={[
            ['on', 'kytketty'],
            ['off', 'irrotettu'],
          ]}
          disabled={!free}
          // a new battery starts from the beginning
          onPick={(v) => set(v === 'off' ? { joined: false, Q: nC(s.U, s.d) } : { joined: true, d: BASE.d })}
        />
      </div>
      <Slider label="Levyjen väli" sym="d" unit="mm" value={s.d} min={2} max={6} step={0.5} digits={1} disabled={!free} onLive={(d) => set({ d }, true)} onDone={(d) => set({ d, off: s.off || (!s.joined && d >= 4 && Math.abs(s.Q - Q0) < 0.05), on: s.on || (s.joined && d >= 4) })} />
      <div className="sim-shares">
        {bar('Varaus Q', `${fi(Q, 2)} nC`, Q / Q0, 'f')}
        {bar('Jännite U', s.guess || solved ? `${fi(U)} V` : '? V', U / s.U, 'k')}
        {bar('Energia E', s.guess || solved ? `${fi(E)} nJ` : '? nJ', E / E0_, 'p')}
      </div>
      <Fixed items={[`paristo ${fi(s.U)} V`, 'levyjen väli alussa 2,0 mm']} />
    </>
  )
}
const apart = step<Apart>({
  text: 'Lataat kondensaattorin paristolla. Sitten irrotat pariston ja vedät levyjä kauemmas. Levyillä oleva varaus ei pääse pois. Kapasitanssi pienenee. Mitä muuta tapahtuu?',
  start: { U: 60, d: 2, joined: true, Q: 0, off: false, on: false, guess: '', from: '', kept: '' },
  tasks: [
    {
      text: 'Ennusta: paristo on irrotettu ja vedät levyjä kauemmas. Mitä jännitteelle tapahtuu?',
      key: 'guess',
      options: [
        ['down', 'Se pienenee.'],
        ['same', 'Se ei muutu.'],
        ['up', 'Se kasvaa.'],
      ],
      lock: (s) => s.off,
    },
    { text: 'Irrota paristo. Kaksinkertaista sitten levyjen väli.', done: (s) => s.off },
    {
      text: 'Energia kasvoi. Mistä se tuli?',
      key: 'from',
      options: [
        ['battery', 'paristosta'],
        ['hand', 'kädestä, joka veti levyjä'],
        ['nothing', 'ei mistään'],
      ],
    },
    { text: 'Kytke paristo takaisin. Kaksinkertaista taas levyjen väli.', done: (s) => s.on },
    {
      text: 'Mikä pysyi samana, kun paristo oli kytketty?',
      key: 'kept',
      options: [
        ['Q', 'varaus'],
        ['U', 'jännite'],
        ['E', 'energia'],
      ],
    },
  ],
  Scene: ApartScene,
  hint: 'Paristo irrotettu: Q pysyy samana. Paristo kytketty: U pysyy samana. Käytä kaavaa Q = CU.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.off) return { ok: false, say: 'Irrota ensin paristo, kun väli on 2,0 mm. Vedä sitten levyt 4,0 mm:n päähän toisistaan.' }
    return (
      first(
        wrongChoice(s.from, 'hand', { at: 'from', empty: 'Levyt vetävät toisiaan. Kuka tekee työtä, kun väli kasvaa?', wrong: { battery: 'Paristo oli irrotettu. Mitä voimaa vastaan levyjä vedettiin?', nothing: 'Energia säilyy. Levyillä on erimerkkiset varaukset. Mitä voimaa vastaan niitä vedettiin?' } }),
        !s.on && { ok: false, say: 'Kytke nyt paristo takaisin ja kaksinkertaista väli uudelleen. Vertaa palkkeja.' },
        wrongChoice(s.kept, 'U', { at: 'kept', empty: 'Mikä palkki ei muuttunut, kun paristo oli kytketty?', wrong: { Q: 'Levyiltä siirtyi varausta takaisin paristoon. Katso palkkia Q.', E: 'Kun varaus pienenee ja jännite pysyy, mitä energialle ½QU tapahtuu?' } }),
      ) ?? { ok: true, say: `Paristo irti: varaus pysyi ja jännite kasvoi ${fi(2 * s.U)} volttiin. Paristo kiinni: jännite pysyi ja varaus puolittui.${s.guess === 'up' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'up', joined: false, Q: nC(s.U, BASE.d), d: 4, off: true, on: true, from: 'hand', kept: 'U' }),
  vary: (n) => [{ U: 80 }, { U: 40 }, { U: 90 }][(n - 1) % 3],
  after: (s) =>
    `**Paristo irrotettu:** $Q$ pysyy samana. $C$ puolittuu, joten jännite kaksinkertaistuu:\n\n$$U=\\frac QC=2\\cdot${tex(s.U)}\\ \\mathrm V=${tex(2 * s.U)}\\ \\mathrm V$$\n\nEnergia $\\frac12QU$ kaksinkertaistuu. Käsi tekee työn, kun se vetää erimerkkisiä levyjä erilleen.\n\n**Paristo kytketty:** $U$ pysyy samana. $C$ puolittuu, joten varaus puolittuu: $Q=CU$. Toinen puoli varauksesta siirtyy takaisin paristoon.\n\nEnnen kuin lasket, kysy aina: pysyykö varaus vai jännite?`,
  limits: { U: [20, 120], d: [2, 6], Q: [0, 40] },
})

// ------------------------------------------------------------------ 5 · slowly in, quickly out
type Flash = { C: number; U: number; ms: number; ran: boolean; E: string; P: string; half: string }
const [LOAD, HOLD, BURN] = [4, 0.7, 1.1]
function FlashScene({ s, set, solved }: SceneProps<Flash>) {
  const E = stored(s.C * 1e-6, s.U)
  const known = solved || (about(num(s.E, 'J'), E, 0.03) && about(num(s.P, 'kW'), E / s.ms, 0.04))
  const run = useRun({ end: LOAD + HOLD + BURN, rate: 1, onEnd: () => set({ ran: true }) })
  const t = run.t
  const full = t <= LOAD ? filling(1, t, LOAD / 4.6) / 0.99 : t < LOAD + HOLD ? 1 : Math.max(0, 1 - (t - LOAD - HOLD) / 0.25)
  const flash = t < LOAD + HOLD ? 0 : Math.max(0, 1 - (t - LOAD - HOLD) / BURN)
  const u = Math.min(1, full) * s.U
  return (
    <>
      <FlashView full={Math.min(1, full)} flash={flash} label={`Kameran salama. Kondensaattorin lataus on ${fi(Math.min(1, full) * 100)} prosenttia.${flash > 0.02 ? ' Salama välähtää.' : ''}`} />
      <RunBar run={run} digits={1} disabled={!known} />
      <Stage height={210} label={`Kuvaaja: jännite varauksen funktiona. Suoran alla oleva kolmio on energia, nyt ${fi(stored(s.C * 1e-6, u), 1)} joulea.`}>
        {(w, h) => (
          <Plot w={w} h={h} x={{ max: Math.ceil((s.C * s.U) / 1000 / 5) * 5, sym: 'Q', unit: 'mC' }} y={{ max: s.U * 1.15, sym: 'U', unit: 'V' }}>
            {(X, Y) => (
              <>
                <g className="sim-energy-area">
                  <path d={`M${X(0)} ${Y(0)}L${X((s.C * u) / 1000)} ${Y(u)}V${Y(0)}z`} />
                </g>
                <path className="line fit" d={`M${X(0)} ${Y(0)}L${X((s.C * s.U) / 1000)} ${Y(s.U)}`} />
                <circle className="dot read" cx={X((s.C * u) / 1000)} cy={Y(u)} r={6} />
              </>
            )}
          </Plot>
        )}
      </Stage>
      <Fixed items={[`C = ${fi(s.C)} µF`, `U = ${fi(s.U)} V`, `välähdys kestää ${fi(s.ms, 1)} ms`]} />
    </>
  )
}
const flash = step<Flash>({
  text: 'Pieni paristo ei voi antaa suurta tehoa. Kondensaattori kerää energiaa sekunteja ja antaa sen salamalle tuhannesosasekunneissa. Energia on kuvaajan kolmion pinta-ala: $E=\\frac12QU=\\frac12CU^2$.',
  start: { C: 120, U: 320, ms: 1.6, ran: false, E: '', P: '', half: '' },
  tasks: [
    { text: 'Laske täyden kondensaattorin energia.', key: 'E', unit: 'J' },
    { text: 'Laske salaman keskimääräinen teho välähdyksen aikana.', key: 'P', unit: 'kW' },
    { text: 'Ota kuva: aja koe loppuun.', done: (s) => s.ran },
    {
      text: 'Miksi kaavassa on kerroin ½?',
      key: 'half',
      options: [
        ['plates', 'Puolet energiasta on kummallakin levyllä.'],
        ['grows', 'Jännite kasvaa latauksen aikana nollasta.'],
        ['lost', 'Puolet energiasta katoaa.'],
      ],
    },
  ],
  Scene: FlashScene,
  hint: 'Muunna mikrofaradit faradeiksi: 1 µF = 10⁻⁶ F. Teho on energia jaettuna ajalla.',
  check: (s) => {
    const E = stored(s.C * 1e-6, s.U)
    const P = E / s.ms
    return (
      first(
        wrongNumber(s.E, E, E * 0.03, {
          at: 'E',
          unit: 'J',
          empty: 'Laske E = ½CU².',
          far: `Laske ½ · ${fi(s.C)} · 10⁻⁶ F · (${fi(s.U)} V)².`,
          usual: [
            [2 * E, 'Unohdit kertoimen ½. Kuvaajassa energia on kolmio, ei suorakulmio.', E * 0.05],
            [(s.C * 1e-6 * s.U) / 2, 'Jännite on kaavassa toisessa potenssissa.', 0.002],
            [E * 1000, 'Tarkista etuliite: mikro on 10⁻⁶.', E * 60],
          ],
        }),
        wrongNumber(s.P, P, P * 0.04, {
          at: 'P',
          unit: 'kW',
          empty: 'Laske P = E/t.',
          far: `Jaa energia ${fi(E, 1)} J ajalla ${fi(s.ms / 1000, 4)} s. Muunna kilowateiksi.`,
          usual: [
            [P * 1000, 'Tämä on watteina. Muunna kilowateiksi.', P * 50],
            [E * s.ms, 'Jaa ajalla, älä kerro.', 0.4],
            [P / 1000, 'Muunna millisekunnit sekunneiksi.', P / 20000],
          ],
        }),
        !s.ran && { ok: false, say: 'Laskit oikein. Ota nyt kuva.' },
        wrongChoice(s.half, 'grows', { at: 'half', empty: 'Katso kuvaajaa: kuinka suuri jännite on, kun ensimmäinen varaus siirtyy?', wrong: { plates: 'Energia ei jakaudu levyille. Katso, miten jännite muuttuu latauksen aikana.', lost: 'Kaava kertoo, kuinka paljon energiaa on varastossa. Katso kuvaajan kolmiota.' } }),
      ) ?? { ok: true, say: `Energia on vain ${fi(E, 1)} J, mutta teho on hetken ${fi(P, 1)} kW. Se on yhtä paljon kuin pienen saunan kiukaassa.` }
    )
  },
  solve: (s) => {
    const E = stored(s.C * 1e-6, s.U)
    return { ...s, E: fi(E, 2), P: fi(E / s.ms, 2), ran: true, half: 'grows' }
  },
  vary: (n) => [{ C: 150, U: 300, ms: 2 }, { C: 90, U: 340, ms: 1.2 }, { C: 200, U: 280, ms: 2.4 }][(n - 1) % 3],
  after: (s) => {
    const E = stored(s.C * 1e-6, s.U)
    return `$$E=\\tfrac12CU^2=\\tfrac12\\cdot${tex(s.C)}\\cdot10^{-6}\\ \\mathrm F\\cdot(${tex(s.U)}\\ \\mathrm V)^2\\approx${tex(E, 1)}\\ \\mathrm J$$\n\n$$P=\\frac Et=\\frac{${tex(E, 2)}\\ \\mathrm J}{${tex(s.ms / 1000, 4)}\\ \\mathrm s}\\approx${tex(E / s.ms, 1)}\\ \\mathrm{kW}$$\n\nEnsimmäinen varaus siirtyy melkein ilman työtä, koska jännite on vielä nolla. Viimeinen siirtyy täyttä jännitettä vastaan. Keskimäärin jännite on $\\frac U2$.\n\nLadattu kondensaattori on vaarallinen, vaikka laite on irti pistorasiasta.`
  },
  limits: { C: [60, 300], U: [200, 400], ms: [1, 4] },
})

// ------------------------------------------------------------------ 6 · time to empty
type Drain = { U0: number; R: number; C: number; ran: boolean; guess: string; tau: string; cap: string }
const tauOf = (s: Pick<Drain, 'R' | 'C'>) => s.R * s.C * 1e-3
function DrainScene({ s, set }: SceneProps<Drain>) {
  const tau = tauOf(s)
  const end = Math.ceil((tau * 4) / 5) * 5
  const run = useRun({ end, rate: end / 6, onEnd: () => set({ ran: true }) })
  const U = emptying(s.U0, run.t, tau)
  const seen = s.ran ? end : run.t
  return (
    <>
      <EmptyingView u={U / s.U0} R={`${fi(s.R, 1)} kΩ`} open={run.t === 0} label={`Kondensaattori purkautuu vastuksen läpi. Jännite on ${fi(U, 1)} volttia.`} />
      <RunBar run={{ ...run, rate: (run.rate * 6) / end, setRate: (r) => run.setRate((r * end) / 6) }} digits={1} step={0.1} disabled={!s.guess} />
      <Stage height={230} label="Kuvaaja: kondensaattorin jännite ajan funktiona.">
        {(w, h) => (
          <Plot w={w} h={h} x={{ max: end, sym: 't', unit: 's' }} y={{ max: Math.ceil(s.U0 / 2) * 2, sym: 'U', unit: 'V' }}>
            {(X, Y) => (
              <>
                {seen > 0 && <path className="line fit" d={curve((t) => emptying(s.U0, t, tau), 0, seen, X, Y, 160)} />}
                <path className="line part" d={`M${X(0)} ${Y(U)}H${X(run.t)}V${Y(0)}`} />
                <circle className="dot read" cx={X(run.t)} cy={Y(U)} r={6} />
              </>
            )}
          </Plot>
        )}
      </Stage>
      <Readings
        items={[
          { label: 'Aika', value: `${fi(run.t, 1)} s` },
          { label: 'Jännite', value: `${fi(U, 1)} V`, tone: 'v' },
          { label: 'Alkujännitteestä', value: `${fi((100 * U) / s.U0)} %` },
        ]}
      />
      <Fixed items={[`vastus ${fi(s.R, 1)} kΩ`, `alkujännite ${fi(s.U0, 1)} V`]} />
    </>
  )
}
const drain = step<Drain>({
  text: 'Et tiedä kondensaattorin kapasitanssia. Pura se vastuksen läpi ja seuraa jännitettä. Kun jännitteestä on jäljellä 37 %, on kulunut yksi [[aikavakio]]: $\\tau=RC$.',
  start: { U0: 9, R: 15, C: 330, ran: false, guess: '', tau: '', cap: '' },
  tasks: [
    {
      text: 'Ennusta: milloin jännite pienenee nopeimmin?',
      key: 'guess',
      options: [
        ['start', 'alussa'],
        ['same', 'koko ajan yhtä nopeasti'],
        ['end', 'lopussa'],
      ],
      lock: (s) => s.ran,
    },
    { text: 'Sulje kytkin: aja koe loppuun.', done: (s) => s.ran },
    { text: 'Siirrä aikaa. Milloin jäljellä on 37 %? Tämä on aikavakio.', key: 'tau', unit: 's' },
    { text: 'Laske kapasitanssi.', key: 'cap', unit: 'µF' },
  ],
  Scene: DrainScene,
  hint: 'Kapasitanssi on C = τ/R. Muunna kilo-ohmit ohmeiksi. Tulos on faradeina.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.ran) return { ok: false, say: 'Sulje kytkin ja aja koe loppuun.' }
    const tau = tauOf(s)
    const mine = num(s.tau, 's')
    return (
      first(
        wrongNumber(s.tau, tau, tau * 0.05, {
          at: 'tau',
          unit: 's',
          empty: 'Siirrä aikaa, kunnes jäljellä on 37 %.',
          far: `37 % jännitteestä ${fi(s.U0, 1)} V on ${fi(0.37 * s.U0, 1)} V. Milloin jännite on tämä?`,
          usual: [
            [tau * Math.log(1 / 0.63), 'Tällöin jännitteestä on kadonnut 37 %. Etsi hetki, jolloin siitä on jäljellä 37 %.', tau * 0.05],
            [tau * Math.LN2, 'Tämä on puoliintumisaika. Etsi 37 %, ei 50 %.', tau * 0.04],
          ],
        }),
        // their own time counts
        !(mine > 0 && about(num(s.cap, 'µF'), (mine / s.R) * 1000, 0.03)) &&
          wrongNumber(s.cap, s.C, s.C * 0.05, {
            at: 'cap',
            unit: 'µF',
            empty: 'Laske C = τ/R.',
            far: `Jaa aikavakio ${fi(tau, 1)} s resistanssilla ${fi(s.R * 1000)} Ω. Muunna mikrofaradeiksi.`,
            usual: [
              [s.C / 1000, 'Muunna kilo-ohmit ohmeiksi ja tulos mikrofaradeiksi.', s.C / 15000],
              [tau * s.R, 'Jaa resistanssilla, älä kerro.', 4],
            ],
          }),
      ) ?? { ok: true, say: `Aikavakio on noin ${fi(tau, 1)} s ja kapasitanssi noin ${fi(s.C)} µF. Alussa jännite ja virta ovat suurimmat, joten kondensaattori tyhjenee silloin nopeimmin.${s.guess === 'start' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'start', ran: true, tau: fi(tauOf(s), 2), cap: fi(s.C) }),
  vary: (n) => [{ U0: 12, R: 22, C: 220 }, { U0: 6, R: 10, C: 680 }, { U0: 10, R: 33, C: 150 }][(n - 1) % 3],
  after: (s) =>
    `$$\\tau=RC\\quad\\Rightarrow\\quad C=\\frac\\tau R=\\frac{${tex(tauOf(s), 2)}\\ \\mathrm s}{${tex(s.R * 1000)}\\ \\Omega}\\approx${tex(s.C)}\\ \\mathrm{\\mu F}$$\n\nVirta alussa on suurin: $I_0=\\frac{U_0}{R}=${tex(s.U0 / s.R, 2)}\\ \\mathrm{mA}$. Kun jännite pienenee, myös virta pienenee, ja purkautuminen hidastuu.\n\n- ajan $\\tau$ jälkeen jäljellä on 37 %\n- ajan $3\\tau$ jälkeen noin 5 %\n- ajan $5\\tau$ jälkeen alle 1 %\n\n**Lisätieto:** $U=U_0e^{-t/RC}$. Radioaktiivinen aine hajoaa samanlaisen lain mukaan.`,
  limits: { U0: [5, 15], R: [5, 50], C: [100, 1000] },
})

// ------------------------------------------------------------------ everything free
type Free = { U: number; d: number; stuff: string }
function FreeScene({ s, set }: SceneProps<Free>) {
  const stuff = (s.stuff in STUFF ? s.stuff : 'air') as Stuff
  const field = (s.U * 1000) / (s.d / 1000)
  const spark = sparks(s.U * 1000, s.d / 1000, stuff)
  const run = useRun({ end: 60, rate: 1 })
  const C = capacity(0.02, s.d / 1000, STUFF[stuff].er)
  return (
    <>
      <SparkView d={s.d} stuff={stuff} spark={spark} t={run.t} label={`Kaksi levyä, välissä ${STUFF[stuff].name}. Jännite on ${fi(s.U, 1)} kilovolttia. ${spark ? 'Kipinä syntyy.' : 'Eriste kestää.'}`} />
      <RunBar run={run} digits={1} />
      <div className="sim-row spread">
        <Toggle label="Eriste" value={stuff} options={STUFFS} onPick={(v) => set({ stuff: v })} />
      </div>
      <Readings
        items={[
          { label: 'Kenttä levyjen välissä', value: `${fi(field / 1e6, 1)} MV/m`, tone: spark ? 'bad' : undefined },
          { label: `Raja: ${STUFF[stuff].name}`, value: `${fi(STUFF[stuff].most / 1e6)} MV/m` },
          { label: 'Energia', value: spark ? '–' : `${fi(stored(C, s.U * 1000) * 1000, 1)} mJ` },
        ]}
      />
      <div className="sim-sliders">
        <Slider label="Jännite" sym="U" unit="kV" value={s.U} min={0} max={30} step={0.5} digits={1} {...moves(set, 'U')} />
        <Slider label="Levyjen väli" sym="d" unit="mm" value={s.d} min={1} max={10} step={0.5} digits={1} {...moves(set, 'd')} />
      </div>
    </>
  )
}

export default {
  terms: TERMS['fy6-kondensaattori'],
  steps: { potentiaali: hill, kiihdytys: gun, rakenne: build, irti: apart, salama: flash, purku: drain },
  free: {
    text: 'Jokainen eriste kestää vain tietyn kentän. Tämä raja on sen [[läpilyöntilujuus]]. Nosta jännitettä, kunnes kipinä syntyy. Kävelet matolla, ja sormesta lähtee 6 mm:n kipinä. Kuinka suuri jännite siihen tarvitaan?',
    start: { U: 5, d: 6, stuff: 'air' },
    Scene: FreeScene,
  },
  remember: [
    'Potentiaali pienenee kentän suuntaan. Jännite on kahden pisteen potentiaaliero.',
    '$W=QU$. Levosta lähtevälle hiukkaselle $QU=\\frac12mv^2$.',
    '$C=\\frac QU$ ja $C=\\varepsilon_r\\varepsilon_0\\frac Ad$: suuri pinta-ala ja pieni väli.',
    'Energia on $\\frac12CU^2$: kaksinkertainen jännite, nelinkertainen energia.',
    'Paristo kytketty: $U$ pysyy. Paristo irrotettu: $Q$ pysyy.',
    'Aikavakio on $\\tau=RC$: silloin jäljellä on 37 %.',
  ],
  limits: 'Kenttä levyjen reunoilla jätetään pois. Kondensaattori ei vuoda, ja johtojen resistanssi on nolla. Eristeiden arvot ovat tavallisia arvoja: oikeasti ne riippuvat aineesta, kosteudesta ja paksuudesta.',
} satisfies Lesson
