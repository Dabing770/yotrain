import { fi, tex } from '../../format'
import { bound, BOUND, defect, fusions, MASS, MEV, MH, MN, multiply, nucleusAt, power, released } from '../../physics/binding'
import { nuclide, symbol } from '../../physics/nucleus'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, moves, Readings, RunBar, Slider, Toggle } from '../../player/Controls'
import { curve } from '../../player/Svg'
import { useRun } from '../../player/useRun'
import { MeasurePlot } from '../../scenes/bench'
import { BindingCurve, MassBars, MassView, PlasmaView, Reaction, ReactorView, type Piece } from '../../scenes/reactions'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

const clip = <R extends { rate: number; setRate: (r: number) => void }>(run: R, k: number) => ({ ...run, rate: run.rate * k, setRate: (r: number) => run.setRate(r / k) })
const EV = 1.6e-19

// ------------------------------------------------------------------ 1 · a nucleus is lighter than its parts
type Weigh = { Z: number; A: number; parts: boolean; seen: string[]; guess: string; dm: string; E: string; per: string }
const nameOf = (Z: number, A: number) => `${symbol(Z)}-${A}`
const partsOf = (s: Pick<Weigh, 'Z' | 'A'>) => s.Z * MH + (s.A - s.Z) * MN
const wholeOf = (s: Pick<Weigh, 'Z' | 'A'>) => MASS[nameOf(s.Z, s.A)] ?? s.A
function WeighScene({ s, set, solved }: SceneProps<Weigh>) {
  const key = s.parts ? 'parts' : 'whole'
  const seen = s.seen.includes(key)
  const m = s.parts ? partsOf(s) : wholeOf(s)
  return (
    <>
      <MassView Z={s.Z} N={s.A - s.Z} parts={s.parts} shown={seen ? fi(m, 6) : undefined} label={`Vaa'alla ${s.parts ? `on ${s.A} erillistä nukleonia` : `on valmis ydin ${nuclide(s.Z, s.A)}`}. ${seen ? `Massa on ${fi(m, 6)} u.` : ''}`} />
      <div className="sim-row spread">
        <Toggle
          label="Vaa'alla"
          value={key}
          options={[
            ['parts', 'osat erikseen'],
            ['whole', 'valmis ydin'],
          ]}
          disabled={!s.guess}
          onPick={(k) => set({ parts: k === 'parts' })}
        />
        <button type="button" className="btn small" disabled={!s.guess || seen || solved} onClick={() => set({ seen: [...s.seen, key] })}>
          Punnitse
        </button>
      </div>
      <Readings
        items={[
          { label: `${s.Z} vetyä + ${s.A - s.Z} neutronia`, value: s.seen.includes('parts') ? `${fi(partsOf(s), 6)} u` : '–' },
          { label: nuclide(s.Z, s.A), value: s.seen.includes('whole') ? `${fi(wholeOf(s), 6)} u` : '–' },
        ]}
      />
      <Fixed items={['1 u vastaa 931,5 MeV', 'elektronit ovat mukana molemmissa massoissa']} />
    </>
  )
}
const weigh = step<Weigh>({
  text: 'Otetaan ytimen osat erikseen: protonit ja neutronit. Punnitaan ne. Sitten punnitaan sama määrä nukleoneja valmiina ytimenä. Vaaka näyttää massan atomimassayksikköinä (u).',
  start: { Z: 8, A: 16, parts: true, seen: [], guess: '', dm: '', E: '', per: '' },
  tasks: [
    {
      text: 'Ennusta: kumpi painaa enemmän?',
      key: 'guess',
      options: [
        ['parts', 'osat erikseen'],
        ['whole', 'valmis ydin'],
        ['same', 'yhtä paljon'],
      ],
      lock: (s) => s.seen.length > 1,
    },
    { text: 'Punnitse molemmat.', done: (s) => s.seen.length > 1 },
    { text: 'Kuinka paljon massaa puuttuu? Älä pyöristä.', key: 'dm', unit: 'u' },
    { text: 'Muuta puuttuva massa energiaksi.', key: 'E', unit: 'MeV' },
    { text: 'Laske energia yhtä nukleonia kohti.', key: 'per', unit: 'MeV' },
  ],
  Scene: WeighScene,
  hint: 'Vähennä massat. Kerro erotus luvulla 931,5. Jaa lopuksi massaluvulla.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (s.seen.length < 2) return { ok: false, say: `Punnitse vielä ${s.seen.includes('parts') ? 'valmis ydin' : 'osat erikseen'}.` }
    const dm = defect(s.Z, s.A, wholeOf(s))
    const E = dm * MEV
    return (
      first(
        wrongNumber(s.dm, dm, dm * 0.002, { at: 'dm', unit: 'u', empty: 'Vähennä ytimen massa osien massasta.', far: `Laske ${fi(partsOf(s), 6)} − ${fi(wholeOf(s), 6)}.`, usual: [[-dm, 'Kumpi massa on suurempi? Anna erotus positiivisena.', dm * 0.01], [Math.round(dm * 100) / 100, 'Pyöristit liian aikaisin. Kirjoita kaikki desimaalit.', 0.0002]] }),
        wrongNumber(s.E, E, E * 0.006, { at: 'E', unit: 'MeV', empty: '1 u vastaa 931,5 MeV.', far: `Laske ${fi(dm, 6)} · 931,5 MeV.`, usual: [[dm / MEV, 'Kerro, älä jaa.', dm / 9000]] }),
        wrongNumber(s.per, E / s.A, 0.06, { at: 'per', unit: 'MeV', empty: 'Montako nukleonia ytimessä on?', far: `Nukleoneja on ${s.A}. Jaa energia niillä.`, usual: [[E / s.Z, 'Jaa kaikilla nukleoneilla, älä vain protoneilla.', 0.1]] }),
      ) ?? { ok: true, say: `Massaa puuttuu ${fi(dm, 6)} u. Sidosenergia on ${fi(E, 1)} MeV eli ${fi(E / s.A, 2)} MeV nukleonia kohti.${s.guess === 'parts' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => {
    const dm = defect(s.Z, s.A, wholeOf(s))
    return { ...s, guess: s.guess || 'parts', seen: ['parts', 'whole'], dm: fi(dm, 6), E: fi(dm * MEV, 1), per: fi((dm * MEV) / s.A, 2) }
  },
  vary: (n) => [{ Z: 3, A: 7 }, { Z: 7, A: 14 }, { Z: 26, A: 56 }][(n - 1) % 3],
  after: (s) => {
    const dm = defect(s.Z, s.A, wholeOf(s))
    return `Puuttuva massa on [[massavaje]]:\n\n$$\\Delta m=${tex(partsOf(s), 6)}\\ \\mathrm u-${tex(wholeOf(s), 6)}\\ \\mathrm u$$\n\n$$\\Delta m=${tex(dm, 6)}\\ \\mathrm u$$\n\nMassa on energiaa: $E=mc^2$. Kun ydin syntyi, tämä energia lähti pois. Sama energia tarvitaan, jos ydin hajotetaan osiin. Se on [[sidosenergia]]:\n\n$$E_B=${tex(dm, 6)}\\cdot931{,}5\\ \\mathrm{MeV}\\approx${tex(dm * MEV, 1)}\\ \\mathrm{MeV}$$\n\n$$\\frac{E_B}{A}=\\frac{${tex(dm * MEV, 1)}\\ \\mathrm{MeV}}{${s.A}}\\approx${tex((dm * MEV) / s.A, 2)}\\ \\mathrm{MeV}$$\n\nSidosenergia ei ole ytimen varasto. Se on energiaa, joka **puuttuu** ytimestä.`
  },
  limits: { Z: [1, 30], A: [2, 60] },
})

// ------------------------------------------------------------------ 2 · towards the top of the curve
type Hill = { A: number; top: boolean; react: string; seen: string[]; guess: string; b0: number; b1: number; n: number; E: string; why: string }
type Way = [from: [number, number], to: [number, number]]
const p = (name: string): [number, number] => [bound(name)[1], bound(name)[2]]
const REACTIONS: { [k: string]: { name: string; moves: Way[]; out: boolean } } = {
  h: { name: 'H-2 + H-3 → He-4 + n', moves: [[p('H-2'), p('He-4')], [p('H-3'), p('He-4')]], out: true },
  u: { name: 'U-235 → Xe-140 + Sr-94', moves: [[p('U-235'), p('Xe-140')], [p('U-235'), p('Sr-94')]], out: true },
  fe: { name: 'Fe-56 + Fe-56 → raskas ydin', moves: [[p('Fe-56'), [112, 8.54]]], out: false },
}
function HillScene({ s, set, solved }: SceneProps<Hill>) {
  const [name, A, E] = nucleusAt(s.A)
  const r = REACTIONS[s.react]
  return (
    <>
      <BindingCurve mark={[A, E]} moves={r?.moves} label={`Kuvaaja: sidosenergia nukleonia kohti. Merkki on ytimen ${name} kohdalla: ${fi(E, 2)} megaelektronivolttia.${r ? ` Reaktio ${r.name}: nukleonit siirtyvät ${r.out ? 'ylöspäin' : 'alaspäin'}.` : ''}`} />
      <Slider label="Massaluku" sym="A" value={A} min={2} max={238} disabled={!s.guess || solved} onLive={(a) => set({ A: a }, true)} onDone={(a) => set({ A: a, top: s.top || nucleusAt(a)[2] >= 8.789 })} />
      <div className="sim-row spread">
        <Toggle
          label="Reaktio"
          value={s.react}
          options={[
            ['h', 'vety'],
            ['u', 'uraani'],
            ['fe', 'rauta'],
          ]}
          disabled={!s.guess || solved}
          onPick={(k) => set({ react: k, seen: s.seen.includes(k) ? s.seen : [...s.seen, k] })}
        />
      </div>
      <Readings
        items={[
          { label: 'Ydin', value: name },
          { label: 'E/A', value: `${fi(E, 2)} MeV`, tone: 'v' },
          { label: r ? r.name : 'Reaktio', value: r ? (r.out ? 'energiaa vapautuu' : 'energiaa kuluu') : '–', tone: r ? (r.out ? 'good' : 'bad') : undefined },
        ]}
      />
      <Fixed items={[`laske: ${s.n} nukleonia`, `ennen ${fi(s.b0, 1)} MeV nukleonia kohti`, `jälkeen ${fi(s.b1, 1)} MeV`]} />
    </>
  )
}
const hill = step<Hill>({
  text: 'Kuvaaja näyttää sidosenergian yhtä nukleonia kohti. Mitä ylempänä ydin on, sitä tiukemmin nukleonit ovat kiinni. [[fuusio|Fuusiossa]] kevyet ytimet yhdistyvät. [[fissio|Fissiossa]] raskas ydin halkeaa.',
  start: { A: 120, top: false, react: '', seen: [], guess: '', b0: 7.6, b1: 8.4, n: 235, E: '', why: '' },
  tasks: [
    {
      text: 'Ennusta: kaksi rautaydintä yhdistyy. Vapautuuko energiaa?',
      key: 'guess',
      options: [
        ['yes', 'Kyllä. Fuusio vapauttaa aina energiaa.'],
        ['no', 'Ei. Siihen kuluu energiaa.'],
        ['zero', 'Energia ei muutu.'],
      ],
      lock: (s) => s.seen.includes('fe'),
    },
    { text: 'Etsi käyrän huippu: siirrä merkki pysyvimmän ytimen kohdalle.', done: (s) => s.top },
    { text: 'Kokeile kaikki kolme reaktiota. Mihin suuntaan nukleonit siirtyvät?', done: (s) => s.seen.length >= 3 },
    { text: 'Raskas ydin halkeaa. Arvot ovat kuvan alla. Kuinka paljon energiaa vapautuu yhteensä?', key: 'E', unit: 'MeV' },
    {
      text: 'Mistä fissiossa vapautuva energia tulee?',
      key: 'why',
      options: [
        ['tight', 'Uusissa ytimissä nukleonit ovat tiukemmin kiinni.'],
        ['lost', 'Osa nukleoneista häviää.'],
        ['shell', 'Atomin elektronit luovuttavat sen.'],
      ],
    },
  ],
  Scene: HillScene,
  hint: 'Energiaa vapautuu, kun nukleonit siirtyvät käyrällä ylöspäin. Laske ensin muutos yhtä nukleonia kohti.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.top) return { ok: false, say: `Nyt merkki on ytimen ${nucleusAt(s.A)[0]} kohdalla. Missä käyrä on korkeimmillaan?` }
    if (s.seen.length < 3) return { ok: false, say: 'Kokeile kaikki kolme reaktiota.' }
    const E = (s.b1 - s.b0) * s.n
    return (
      first(
        wrongNumber(s.E, E, E * 0.03, { at: 'E', unit: 'MeV', empty: 'Paljonko energia nukleonia kohti muuttuu? Montako nukleonia on?', far: `Laske (${fi(s.b1, 1)} − ${fi(s.b0, 1)}) MeV · ${s.n}.`, usual: [[s.b1 - s.b0, 'Tämä on yhtä nukleonia kohti. Montako nukleonia ytimessä on?', 0.03], [s.b1 * s.n, 'Tämä on kaikkien nukleonien sidosenergia lopussa. Kysytään muutosta.', 30]] }),
        wrongChoice(s.why, 'tight', { at: 'why', empty: 'Mitä nukleoneille tapahtui käyrällä?', wrong: { lost: 'Laske yläluvut ennen ja jälkeen. Hävisikö nukleoneja?', shell: 'Elektronien energiat ovat miljoona kertaa pienempiä. Mitä nukleoneille tapahtui käyrällä?' } }),
      ) ?? { ok: true, say: `Yhdestä fissiosta saadaan noin ${fi(E)} MeV. Energiaa vapautuu, kun mennään kohti käyrän huippua.${s.guess === 'no' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, A: 62, top: true, react: 'u', guess: s.guess || 'no', seen: ['h', 'u', 'fe'], E: fi((s.b1 - s.b0) * s.n), why: 'tight' }),
  vary: (n) => [{ n: 239, b1: 8.4 }, { n: 233, b1: 8.5 }, { n: 235, b1: 8.5 }][(n - 1) % 3],
  after: (s) =>
    `$$E=(${tex(s.b1, 1)}-${tex(s.b0, 1)})\\ \\mathrm{MeV}\\cdot${s.n}\\approx${tex((s.b1 - s.b0) * s.n)}\\ \\mathrm{MeV}$$\n\n- **Kevyet ytimet**: fuusio vie ylöspäin, energiaa vapautuu.\n- **Raskaat ytimet**: fissio vie ylöspäin, energiaa vapautuu.\n- **Rauta ja nikkeli** ovat huipulla. Niistä ei saa energiaa kummallakaan tavalla.\n\nHiilen palaessa yksi atomi antaa noin 4 eV. Yksi fissio antaa noin 50 miljoonaa kertaa enemmän.`,
  limits: { A: [2, 238], n: [200, 260], b0: [7, 8], b1: [8, 9] },
})

// ------------------------------------------------------------------ 3 · which particle is missing
type Cards = { card: number; p0: string; p1: string; p2: string; xz: number; xa: number; sz: number; sa: number; n: string; keep: string }
const BITS: { [k: string]: Piece } = { n: { Z: 0, A: 1 }, p: { Z: 1, A: 1 }, a: { Z: 2, A: 4 }, e: { Z: -1, A: 0 } }
const CARDS: { name: string; before: Piece[]; after: Piece[]; miss: string }[] = [
  { name: 'boori', before: [{ Z: 0, A: 1 }, { Z: 5, A: 10 }], after: [{ Z: 3, A: 7 }], miss: 'a' },
  { name: 'beryllium', before: [{ Z: 2, A: 4 }, { Z: 4, A: 9 }], after: [{ Z: 6, A: 12 }], miss: 'n' },
  { name: 'typpi', before: [{ Z: 0, A: 1 }, { Z: 7, A: 14 }], after: [{ Z: 6, A: 14 }], miss: 'p' },
]
const picks = (s: Cards) => [s.p0, s.p1, s.p2]
const ready = (s: Cards) => CARDS.every((c, i) => picks(s)[i] === c.miss)
const spare = (s: Pick<Cards, 'xa' | 'sa'>) => 236 - s.xa - s.sa
const say = (q: Piece) => (q.A === 1 && q.Z === 0 ? 'neutroni' : q.A === 1 ? 'protoni' : q.A === 0 ? 'elektroni' : nuclide(q.Z, q.A))
function CardScene({ s, set, solved }: SceneProps<Cards>) {
  const c = CARDS[s.card] ?? CARDS[0]
  const pick = picks(s)[s.card]
  return (
    <>
      <div className="sim-row spread">
        <Toggle label="Kortti" value={String(s.card)} options={CARDS.map((x, i) => [String(i), `${x.name}${picks(s)[i] === x.miss ? ' ✓' : ''}`] as [string, string])} onPick={(k) => set({ card: Number(k) })} />
      </div>
      <Reaction before={c.before} after={c.after} pick={BITS[pick]} label={`Reaktio: ${c.before.map(say).join(' ja ')} muuttuvat. Syntyy ${c.after.map(say).join(' ja ')} ja ${pick ? say(BITS[pick]) : 'puuttuva hiukkanen'}.`} />
      <div className="sim-row spread">
        <Toggle
          label="Puuttuva hiukkanen"
          value={pick}
          options={[
            ['n', 'neutroni'],
            ['p', 'protoni'],
            ['a', 'α'],
            ['e', 'e⁻'],
          ]}
          disabled={solved}
          onPick={(k) => set(s.card === 0 ? { p0: k } : s.card === 1 ? { p1: k } : { p2: k })}
        />
      </div>
      <p className="sim-caption">Fissio reaktorissa</p>
      <Reaction before={[{ Z: 0, A: 1 }, { Z: 92, A: 235 }]} after={[{ Z: s.xz, A: s.xa }, { Z: s.sz, A: s.sa }]} pick={solved ? { Z: 0, A: 1, many: spare(s) } : undefined} label={`Fissio: neutroni ja uraani-235. Syntyy ${symbol(s.xz)}-${s.xa}, ${symbol(s.sz)}-${s.sa} ja neutroneja.`} />
    </>
  )
}
const cards = step<Cards>({
  text: 'Ydinreaktiossa ytimet vaihtavat nukleoneja. Kaksi asiaa säilyy aina: nukleonien määrä (yläluvut) ja sähkövaraus (alaluvut). Ne ovat samat ennen ja jälkeen.',
  start: { card: 0, p0: '', p1: '', p2: '', xz: 54, xa: 140, sz: 38, sa: 94, n: '', keep: '' },
  tasks: [
    { text: 'Täydennä kaikki kolme korttia. Valitse puuttuva hiukkanen.', done: ready },
    { text: 'Alempana on fissio. Montako neutronia vapautuu?', key: 'n', unit: 'neutronia' },
    {
      text: 'Mikä näistä **ei** säily tarkasti ydinreaktiossa?',
      key: 'keep',
      options: [
        ['m', 'massa'],
        ['A', 'nukleonien määrä'],
        ['Q', 'sähkövaraus'],
      ],
    },
  ],
  Scene: CardScene,
  hint: 'Laske yläluvut vasemmalta ja vähennä oikean puolen luvut. Tee sama alaluvuille. Mikä hiukkanen sopii molempiin?',
  check: (s) => {
    const open = CARDS.findIndex((c, i) => picks(s)[i] !== c.miss)
    if (open >= 0) {
      const c = CARDS[open]
      const pick = picks(s)[open]
      const [A, Z] = [c.before.reduce((n, q) => n + q.A, 0) - c.after.reduce((n, q) => n + q.A, 0), c.before.reduce((n, q) => n + q.Z, 0) - c.after.reduce((n, q) => n + q.Z, 0)]
      if (!pick) return { ok: false, say: `Kortti ${c.name} on vielä tyhjä.` }
      return { ok: false, say: BITS[pick].A !== A ? `Kortti ${c.name}: yläluvut eivät täsmää. Montako nukleonia puuttuu?` : `Kortti ${c.name}: yläluvut täsmäävät. Entä varaus${Z === 1 ? ', kun yksi protoni puuttuu' : ''}?` }
    }
    const n = spare(s)
    return (
      first(
        wrongNumber(s.n, n, 0.1, { at: 'n', unit: '', empty: 'Laske yläluvut ennen ja jälkeen.', far: `Ennen: 1 + 235. Jälkeen: ${s.xa} + ${s.sa} + neutronit.`, usual: [[n - 1, 'Muista myös neutroni, joka osui uraaniin.', 0.1]] }),
        wrongChoice(s.keep, 'm', { at: 'keep', empty: 'Mitä opit punnituksesta?', wrong: { A: 'Tarkista kortit: ovatko yläluvut samat ennen ja jälkeen?', Q: 'Tarkista kortit: ovatko alaluvut samat ennen ja jälkeen?' } }),
      ) ?? { ok: true, say: `Fissiossa vapautuu ${n} neutronia. Nukleonit ja varaus säilyvät, mutta massa muuttuu vähän.` }
    )
  },
  solve: (s) => ({ ...s, p0: 'a', p1: 'n', p2: 'p', n: String(spare(s)), keep: 'm' }),
  vary: (n) => [{ xz: 56, xa: 144, sz: 36, sa: 89 }, { xz: 55, xa: 140, sz: 37, sa: 93 }, { xz: 53, xa: 139, sz: 39, sa: 95 }][(n - 1) % 3],
  after: (s) =>
    `$$n+{}^{235}_{92}\\mathrm U\\rightarrow{}^{${s.xa}}_{${s.xz}}\\mathrm{${symbol(s.xz)}}+{}^{${s.sa}}_{${s.sz}}\\mathrm{${symbol(s.sz)}}+${spare(s)}\\,n$$\n\n$$1+235=${s.xa}+${s.sa}+${spare(s)}$$\n\nKorttien reaktioilla on tarina:\n\n- **Boori** ottaa neutronin. Reaktiolla hoidetaan syöpää.\n- **Beryllium**: tällä reaktiolla James Chadwick löysi neutronin vuonna 1932.\n- **Typpi**: avaruudesta tuleva säteily tekee ilmassa näin hiili-14:ää. Sitä käytetään ajoituksessa.`,
  limits: { card: [0, 2], xz: [50, 60], xa: [130, 150], sz: [30, 42], sa: [80, 105] },
})

// ------------------------------------------------------------------ 4 · energy out or energy in
type Give = { rx: string; which: string; seen: string[]; guess: string; Q: string; need: string; from: string }
const RX: { [k: string]: { before: string[]; after: string[]; name: string } } = {
  B: { before: ['n', 'B-10'], after: ['Li-7', 'He-4'], name: 'n + B-10 → Li-7 + He-4' },
  Be: { before: ['He-4', 'Be-9'], after: ['C-12', 'n'], name: 'He-4 + Be-9 → C-12 + n' },
  N: { before: ['n', 'N-14'], after: ['C-14', 'H-1'], name: 'n + N-14 → C-14 + H-1' },
  Al: { before: ['He-4', 'Al-27'], after: ['P-30', 'n'], name: 'He-4 + Al-27 → P-30 + n' },
}
const total = (list: string[]) => list.reduce((n, k) => n + MASS[k], 0)
const Qof = (k: string) => released(RX[k].before, RX[k].after)
function GiveScene({ s, set, solved }: SceneProps<Give>) {
  const k = s.which === 'b' ? 'Al' : s.rx in RX ? s.rx : 'B'
  const r = RX[k]
  const seen = s.seen.includes(s.which)
  return (
    <>
      <MassBars before={total(r.before)} after={total(r.after)} parts={[r.before.map((x) => [x, MASS[x]] as [string, number]), r.after.map((x) => [x, MASS[x]] as [string, number])]} told={seen} name={r.name} label={`Reaktio ${s.which === 'b' ? 'B' : 'A'}: ${r.name}. ${seen ? `Massa ennen ${fi(total(r.before), 6)} u ja jälkeen ${fi(total(r.after), 6)} u.` : ''}`} />
      <div className="sim-row spread">
        <Toggle
          label="Reaktio"
          value={s.which}
          options={[
            ['a', 'reaktio A'],
            ['b', 'reaktio B'],
          ]}
          onPick={(w) => set({ which: w })}
        />
        <button type="button" className="btn small" disabled={!s.guess || seen || solved} onClick={() => set({ seen: [...s.seen, s.which] })}>
          Laske massat yhteen
        </button>
      </div>
      <Fixed items={['1 u vastaa 931,5 MeV']} />
    </>
  )
}
const give = step<Give>({
  text: 'Vertaa massaa ennen reaktiota ja sen jälkeen. Kummassakin on yhtä monta nukleonia. Silti massa voi muuttua. Muutos antaa [[reaktioenergia|reaktioenergian]]: $Q=(m_\\text{ennen}-m_\\text{jälkeen})c^2$.',
  start: { rx: 'B', which: 'a', seen: [], guess: '', Q: '', need: '', from: '' },
  tasks: [
    {
      text: 'Ennusta: reaktiossa massa **pienenee**. Mitä se tarkoittaa?',
      key: 'guess',
      options: [
        ['out', 'Energiaa vapautuu.'],
        ['in', 'Energiaa kuluu.'],
        ['lost', 'Nukleoneja häviää.'],
      ],
      lock: (s) => s.seen.length > 1,
    },
    { text: 'Laske massat yhteen molemmissa reaktioissa.', done: (s) => s.seen.length > 1 },
    { text: 'Laske reaktion A reaktioenergia.', key: 'Q', unit: 'MeV' },
    { text: 'Reaktiossa B massa kasvaa. Kuinka paljon energiaa siihen kuluu?', key: 'need', unit: 'MeV' },
    {
      text: 'Mistä reaktio B saa tämän energian?',
      key: 'from',
      options: [
        ['fast', 'nopean α-hiukkasen liike-energiasta'],
        ['none', 'Se ei tarvitse energiaa.'],
        ['heat', 'alumiinin elektroneista'],
      ],
    },
  ],
  Scene: GiveScene,
  hint: 'Laske massojen erotus kaikilla desimaaleilla. Kerro se luvulla 931,5.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (s.seen.length < 2) return { ok: false, say: `Laske massat yhteen myös reaktiossa ${s.seen.includes('a') ? 'B' : 'A'}.` }
    const Q = Qof(s.rx)
    const need = -Qof('Al')
    const r = RX[s.rx]
    return (
      first(
        wrongNumber(s.Q, Q, Math.max(0.02, Q * 0.015), { at: 'Q', unit: 'MeV', empty: 'Laske massojen erotus ja kerro se luvulla 931,5.', far: `Laske (${fi(total(r.before), 6)} − ${fi(total(r.after), 6)}) · 931,5 MeV.`, usual: [[-Q, 'Vähennä jälkeen-massa ennen-massasta.', 0.02], [total(r.before) - total(r.after), 'Tämä on massan muutos. Muuta se energiaksi.', 0.0001]] }),
        wrongNumber(s.need, need, 0.04, { at: 'need', unit: 'MeV', empty: 'Laske samalla tavalla kuin reaktiossa A.', far: `Massa kasvaa ${fi(total(RX.Al.after) - total(RX.Al.before), 6)} u.`, usual: [[-need, 'Miinusmerkki kertoo, että energiaa kuluu. Kirjoita kulunut määrä positiivisena.', 0.04]] }),
        wrongChoice(s.from, 'fast', { at: 'from', empty: 'Mikä hiukkanen lentää kohti alumiinia?', wrong: { none: 'Massa kasvoi. Massa on energiaa, joten jostakin sitä tarvitaan.', heat: 'Elektronien energiat ovat hyvin pieniä. Mikä osuu ytimeen suurella nopeudella?' } }),
      ) ?? { ok: true, say: `Reaktio A vapauttaa ${fi(Q, 2)} MeV. Reaktio B tarvitsee ${fi(need, 2)} MeV.${s.guess === 'out' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'out', seen: ['a', 'b'], Q: fi(Qof(s.rx), 2), need: fi(-Qof('Al'), 2), from: 'fast' }),
  vary: (n) => [{ rx: 'Be' }, { rx: 'N' }, { rx: 'Be', which: 'b' }][(n - 1) % 3],
  after: (s) => {
    const r = RX[s.rx]
    return `Reaktio A:\n\n$$\\Delta m=${tex(total(r.before), 6)}\\ \\mathrm u-${tex(total(r.after), 6)}\\ \\mathrm u=${tex(total(r.before) - total(r.after), 6)}\\ \\mathrm u$$\n\n$$Q=${tex(total(r.before) - total(r.after), 6)}\\cdot931{,}5\\ \\mathrm{MeV}\\approx${tex(Qof(s.rx), 2)}\\ \\mathrm{MeV}$$\n\n- $Q>0$: massa pienenee ja energiaa vapautuu.\n- $Q<0$: massa kasvaa ja energiaa kuluu.\n\nReaktiolla B Irène ja Frédéric Joliot-Curie tekivät vuonna 1934 ensimmäisen keinotekoisen radioaktiivisen aineen, fosfori-30:n.\n\nÄlä pyöristä massoja kesken laskun. Ero näkyy vasta kolmannessa desimaalissa.`
  },
})

// ------------------------------------------------------------------ 5 · a chain that runs steadily
type Chain = { rods: number; water: boolean; down: boolean; steady: boolean; dry: boolean; guess: string; P: number; n: string; role: string }
const CLIP = 8
const perSec = (MW: number) => (MW * 1e6) / (200e6 * EV) / 1e19
function ChainScene({ s, set, solved }: SceneProps<Chain>) {
  const run = useRun({
    end: CLIP,
    rate: 1,
    onEnd: () => {
      const last = power(s.rods, s.water, CLIP)
      set({ down: s.down || (s.water && s.rods >= 60), steady: s.steady || (s.water && Math.abs(last - 100) < 7), dry: s.dry || !s.water })
    },
  })
  const level = power(s.rods, s.water, run.t)
  const change = (patch: Partial<Chain>, live?: boolean) => {
    run.seek(0)
    set(patch, live)
  }
  return (
    <>
      <ReactorView rods={s.rods} water={s.water} level={level} t={run.t} label={`Reaktori: säätösauvat ovat ${s.rods} prosenttia sisällä${s.water ? '' : ', vettä ei ole'}. Teho on ${fi(level)} prosenttia alkutehosta.`} />
      <RunBar run={run} digits={1} disabled={!s.guess} />
      <Slider label="Säätösauvat sisällä" unit="%" value={s.rods} min={20} max={90} disabled={!s.guess || solved} onLive={(rods) => change({ rods }, true)} onDone={(rods) => change({ rods })} />
      <div className="sim-row spread">
        <Toggle
          label="Vesi"
          value={s.water ? 'on' : 'off'}
          options={[
            ['on', 'vettä reaktorissa'],
            ['off', 'ei vettä'],
          ]}
          disabled={!s.steady || solved}
          onPick={(k) => change({ water: k === 'on' })}
        />
      </div>
      <MeasurePlot x={{ max: CLIP, sym: 't', unit: 's', ticks: [0, 2, 4, 6, 8] }} y={{ max: 220, sym: 'teho', unit: '%', ticks: [0, 50, 100, 150, 200] }} height={210} label={`Kuvaaja: teho ajan funktiona. Nyt teho on ${fi(level)} prosenttia.`}>
        {(X, Y) => run.t > 0 && <path className="line fit" d={curve((t) => power(s.rods, s.water, t), 0, run.t, X, Y)} />}
      </MeasurePlot>
      <Fixed items={[`laske: lämpöteho ${fi(s.P)} MW`, 'yksi fissio 200 MeV', '1 eV = 1,60 · 10⁻¹⁹ J']} />
    </>
  )
}
const reactor = step<Chain>({
  text: 'Neutroni halkaisee uraaniytimen. Siitä lähtee 2–3 uutta neutronia, jotka voivat halkaista uusia ytimiä. Tämä on [[ketjureaktio]]. [[säätösauva|Säätösauvat]] ottavat neutroneja pois.',
  start: { rods: 40, water: true, down: false, steady: false, dry: false, guess: '', P: 1500, n: '', role: '' },
  tasks: [
    {
      text: 'Ennusta: työnnät säätösauvat syvemmälle. Mitä teholle tapahtuu?',
      key: 'guess',
      options: [
        ['down', 'Se pienenee koko ajan.'],
        ['step', 'Se pienenee vähän ja pysyy sitten samana.'],
        ['up', 'Se kasvaa.'],
      ],
      lock: (s) => s.down,
    },
    { text: 'Työnnä sauvat yli 60 prosenttia sisään ja aja koe.', done: (s) => s.down },
    { text: 'Etsi asento, jossa teho pysyy tasaisena koko ajan.', done: (s) => s.steady },
    { text: 'Poista vesi ja aja koe.', done: (s) => s.dry },
    { text: 'Katso reaktorin lämpöteho kuvan alta. Montako fissiota tapahtuu sekunnissa? Kirjoita vain luku ennen kymmenpotenssia $10^{19}$.', key: 'n', unit: '· 10¹⁹' },
    {
      text: 'Mitä vesi tekee reaktorissa?',
      key: 'role',
      options: [
        ['both', 'Se hidastaa neutroneja ja vie lämpöä pois.'],
        ['stop', 'Se pysäyttää kaikki neutronit.'],
        ['fuel', 'Se on polttoainetta.'],
      ],
    },
  ],
  Scene: ChainScene,
  hint: 'Teho on tasainen, kun jokaisesta fissiosta seuraa tasan yksi uusi. Fissioita sekunnissa = teho : yhden fission energia jouleina.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.down) return { ok: false, say: 'Työnnä sauvat syvälle, yli 60 prosenttia, ja aja koe loppuun.' }
    if (!s.steady) return { ok: false, say: `Yhdestä fissiosta seuraa nyt ${fi(multiply(s.rods, s.water), 3)} uutta. Mikä luvun pitäisi olla, jotta teho pysyy samana?` }
    if (!s.dry) return { ok: false, say: 'Valitse: ei vettä. Aja koe loppuun.' }
    const n = perSec(s.P)
    return (
      first(
        wrongNumber(s.n, n, n * 0.03, {
          at: 'n',
          unit: '10¹⁹',
          empty: 'Muunna yhden fission energia jouleiksi.',
          far: `Yksi fissio antaa 200 · 10⁶ · 1,60 · 10⁻¹⁹ J. Jaa teho ${fi(s.P)} · 10⁶ J/s sillä.`,
          usual: [
            [n / 1e6, 'Muunna megawatit wateiksi.', n / 5e7],
            [n * 1e6, 'Muunna megaelektronivoltit elektronivolteiksi.', n * 3e4],
            [n * 10, 'Tarkista kymmenpotenssi.', n * 0.2],
            [n / 10, 'Tarkista kymmenpotenssi.', n * 0.002],
          ],
        }),
        wrongChoice(s.role, 'both', { at: 'role', empty: 'Mitä teholle tapahtui ilman vettä?', wrong: { stop: 'Jos vesi pysäyttäisi neutronit, teho kasvaisi ilman vettä. Kasvoiko se?', fuel: 'Polttoaine on uraania. Mitä teholle tapahtui ilman vettä?' } }),
      ) ?? { ok: true, say: `Fissioita on noin ${fi(n, 1)} · 10¹⁹ sekunnissa. Tasaisessa reaktorissa jokaisesta fissiosta seuraa tasan yksi uusi.${s.guess === 'down' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, rods: 50, water: true, down: true, steady: true, dry: true, guess: s.guess || 'down', n: fi(perSec(s.P), 2), role: 'both' }),
  vary: (n) => [{ P: 2500 }, { P: 4300 }, { P: 900 }][(n - 1) % 3],
  after: (s) =>
    `$$\\frac{n}{t}=\\frac{P}{E}=\\frac{${tex(s.P)}\\cdot10^6\\ \\mathrm W}{200\\cdot10^6\\cdot1{,}60\\cdot10^{-19}\\ \\mathrm J}\\approx${tex(perSec(s.P), 1)}\\cdot10^{19}\\ \\tfrac1{\\mathrm s}$$\n\n- [[hidastin|Hidastin]]: vesi hidastaa neutroneja. Hidas neutroni halkaisee uraani-235:n helpommin.\n- **Säätösauvat** ottavat neutroneja pois.\n- **Jäähdytys**: vesi vie lämmön. Siitä tehdään höyryä, joka pyörittää turbiinia.\n\nIlman vettä neutronit ovat liian nopeita, ja ketjureaktio sammuu itsestään. Polttoaine on kuitenkin vielä kuumaa, joten sitä pitää jäähdyttää.\n\nSuomessa reaktoreita on Loviisassa ja Olkiluodossa.`,
  limits: { rods: [20, 90], P: [500, 5000] },
})

// ------------------------------------------------------------------ 6 · why fusion has to be hot
type Fuse = { T: number; sun: boolean; hot: boolean; guess: string; kWh: number; n: string; wall: string }
const DT = 17.6
const needed = (kWh: number) => (kWh * 3.6e6) / (DT * 1e6 * EV) / 1e18
function FuseScene({ s, set, solved }: SceneProps<Fuse>) {
  const n = fusions(s.T)
  const run = useRun({ end: 1, rate: 0.14, onEnd: () => set({ sun: s.sun || s.T <= 20, hot: s.hot || n >= 5 }) })
  const seen = Array.from({ length: n }, (_, i) => (i + 0.5) / (n + 0.3)).filter((x) => x <= run.t).length
  return (
    <>
      <PlasmaView T={s.T} n={n} t={run.t} label={`Kuuma kaasu, jossa on deuterium- ja tritiumytimiä. Lämpötila on ${fi(s.T)} miljoonaa astetta. Fuusioita on tapahtunut ${seen}.`} />
      <RunBar run={clip(run, 1 / 0.14)} digits={1} scale={1 / 0.14} step={0.01} disabled={!s.guess} />
      <Slider
        label="Lämpötila"
        sym="T"
        unit="milj. °C"
        value={s.T}
        min={15}
        max={300}
        step={5}
        nudge={5}
        disabled={!s.guess || solved}
        onLive={(T) => {
          run.seek(0)
          set({ T }, true)
        }}
        onDone={(T) => {
          run.seek(0)
          set({ T })
        }}
      />
      <Readings items={[{ label: 'Fuusioita', value: s.guess ? fi(run.t >= 1 ? n : seen) : '?', tone: 'v' }]} />
      <Fixed items={['H-2 + H-3 → He-4 + n', 'yksi fuusio 17,6 MeV', `laske: ${fi(s.kWh)} kWh energiaa`]} />
    </>
  )
}
const fuse = step<Fuse>({
  text: 'Deuterium ja tritium ovat vedyn isotooppeja. Kun ne yhdistyvät, syntyy heliumia ja neutroni. Molemmat ytimet ovat positiivisia. Kuuma kaasu on [[plasma|plasmaa]]: elektronit ovat irronneet ytimistä.',
  start: { T: 15, sun: false, hot: false, guess: '', kWh: 1, n: '', wall: '' },
  tasks: [
    {
      text: 'Auringon keskusta on 15 miljoonaa astetta. Ennusta: riittääkö sama lämpötila koelaitoksessa?',
      key: 'guess',
      options: [
        ['no', 'Ei riitä. Tarvitaan paljon enemmän.'],
        ['yes', 'Riittää.'],
        ['less', 'Vähempikin riittää.'],
      ],
      lock: (s) => s.sun,
    },
    { text: 'Aja koe Auringon lämpötilassa.', done: (s) => s.sun },
    { text: 'Nosta lämpötilaa, kunnes fuusioita tapahtuu ainakin viisi.', done: (s) => s.hot },
    { text: 'Yhden fuusion energia on kuvan alla. Montako fuusiota tarvitaan kysyttyyn energiaan? Kirjoita vain luku ennen kymmenpotenssia $10^{18}$.', key: 'n', unit: '· 10¹⁸' },
    {
      text: 'Mikä pitää plasman irti laitteen seinistä?',
      key: 'wall',
      options: [
        ['B', 'voimakas magneettikenttä'],
        ['steel', 'paksu teräs'],
        ['cold', 'jäähdytetty lasi'],
      ],
    },
  ],
  Scene: FuseScene,
  hint: 'Muunna kilowattitunnit jouleiksi: 1 kWh = 3,6 · 10⁶ J. Muunna myös 17,6 MeV jouleiksi.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.sun) return { ok: false, say: 'Aja koe ensin lämpötilassa 15 miljoonaa astetta.' }
    if (!s.hot) return { ok: false, say: `Lämpötila on ${fi(s.T)} miljoonaa astetta. Fuusioita on liian vähän. Mitä ytimet tarvitsevat, jotta ne pääsevät lähelle toisiaan?` }
    const n = needed(s.kWh)
    return (
      first(
        wrongNumber(s.n, n, n * 0.03, {
          at: 'n',
          unit: '10¹⁸',
          empty: 'Montako joulea yksi fuusio antaa?',
          far: `Yksi fuusio antaa 17,6 · 10⁶ · 1,60 · 10⁻¹⁹ J. Jaa ${fi(s.kWh)} · 3,6 · 10⁶ J sillä.`,
          usual: [
            [n / 3600, 'Kilowattitunti on 3,6 miljoonaa joulea.', n / 1e5],
            [n * 10, 'Tarkista kymmenpotenssi.', n * 0.2],
            [n / 10, 'Tarkista kymmenpotenssi.', n * 0.002],
          ],
        }),
        wrongChoice(s.wall, 'B', { at: 'wall', empty: 'Plasma on varattuja hiukkasia. Mikä taivuttaa niiden radan?', wrong: { steel: 'Mikään aine ei kestä sataa miljoonaa astetta. Mikä vaikuttaa varattuihin hiukkasiin koskematta?', cold: 'Mikään aine ei kestä sataa miljoonaa astetta. Mikä vaikuttaa varattuihin hiukkasiin koskematta?' } }),
      ) ?? { ok: true, say: `Fuusioita tarvitaan noin ${fi(n, 1)} · 10¹⁸. Polttoainetta kuluu silti vain noin ${fi(n * 1e18 * 5 * 1.66e-27 * 1e9, 0)} mikrogrammaa.${s.guess === 'no' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, T: 150, sun: true, hot: true, guess: s.guess || 'no', n: fi(needed(s.kWh), 2), wall: 'B' }),
  vary: (n) => [{ kWh: 2 }, { kWh: 5 }, { kWh: 3 }][(n - 1) % 3],
  after: (s) =>
    `$$n=\\frac{${s.kWh}\\cdot3{,}6\\cdot10^6\\ \\mathrm J}{17{,}6\\cdot10^6\\cdot1{,}60\\cdot10^{-19}\\ \\mathrm J}\\approx${tex(needed(s.kWh), 1)}\\cdot10^{18}$$\n\nYtimet hylkivät toisiaan. Vain hyvin nopeat pääsevät niin lähelle, että vahva vuorovaikutus vetää ne yhteen. Kuumassa kaasussa on nopeita ytimiä.\n\nAuringossa fuusio toimii matalammassa lämpötilassa, koska aine on siellä hyvin tiheää ja aikaa on miljardeja vuosia.\n\nFuusiovoimaa ei vielä myydä. Kokeissa plasma pysyy koossa vasta lyhyen aikaa.`,
  limits: { T: [15, 300], kWh: [1, 10] },
})

// ------------------------------------------------------------------ everything free
type Free = { a: number; b: number }
/** MeV for one nucleon at any mass number, between the nuclei of the list */
const between = (A: number) => {
  const i = BOUND.findIndex((x) => x[1] >= A)
  if (i <= 0) return BOUND[0][2]
  const [p0, p1] = [BOUND[i - 1], BOUND[i]]
  return p0[2] + ((A - p0[1]) / (p1[1] - p0[1])) * (p1[2] - p0[2])
}
function FreeScene({ s, set }: SceneProps<Free>) {
  const [a, b] = [nucleusAt(s.a), nucleusAt(s.b)]
  const A = Math.min(238, a[1] + b[1])
  const E = between(A)
  const Q = A * E - a[1] * a[2] - b[1] * b[2]
  return (
    <>
      <BindingCurve moves={[[[a[1], a[2]], [A, E]], [[b[1], b[2]], [A, E]]]} label={`Ytimet ${a[0]} ja ${b[0]} yhdistyvät. Uuden ytimen massaluku on ${A}. Energiaa ${Q > 0 ? 'vapautuu' : 'kuluu'} ${fi(Math.abs(Q))} megaelektronivolttia.`} />
      <div className="sim-sliders">
        <Slider label="Ensimmäinen ydin" value={a[1]} min={2} max={119} show={a[0]} {...moves(set, 'a')} />
        <Slider label="Toinen ydin" value={b[1]} min={2} max={119} show={b[0]} {...moves(set, 'b')} />
      </div>
      <Readings items={[{ label: 'Uusi massaluku', value: fi(A) }, { label: Q > 0 ? 'Energiaa vapautuu' : 'Energiaa kuluu', value: `${fi(Math.abs(Q), Math.abs(Q) < 10 ? 1 : 0)} MeV`, tone: Q > 0 ? 'good' : 'bad' }, { label: 'Nukleonia kohti', value: `${fi(Q / A, 2)} MeV` }]} />
    </>
  )
}

export default {
  terms: TERMS['fy8-reaktiot'],
  steps: { massavaje: weigh, kayra: hill, kortit: cards, energia: give, ketju: reactor, fuusio: fuse },
  free: {
    text: 'Yhdistä kaksi ydintä. Milloin energiaa vapautuu? Etsi pari, joka antaa eniten energiaa nukleonia kohti. Kuinka raskaita ytimet voivat olla, ennen kuin fuusio alkaa kuluttaa energiaa?',
    start: { a: 12, b: 16 },
    Scene: FreeScene,
  },
  remember: [
    '$E=mc^2$, ja 1 u vastaa 931,5 MeV.',
    'Ydin on kevyempi kuin osansa. Massavaje antaa sidosenergian.',
    'Energiaa vapautuu, kun nukleonit siirtyvät kohti käyrän huippua: kevyet yhdistyvät, raskaat halkeavat.',
    'Reaktiossa nukleonien määrä ja varaus säilyvät.',
    '$Q=(m_\\text{ennen}-m_\\text{jälkeen})c^2$. Jos $Q>0$, energiaa vapautuu.',
    'Tasaisessa reaktorissa jokaisesta fissiosta seuraa tasan yksi uusi.',
  ],
  limits: 'Reaktorin malli on hyvin yksinkertainen: neutronien sukupolvia on oikeasti paljon enemmän sekunnissa. Fissiossa syntyy monia eri ydinpareja. Fuusiokuvan lämpötilat perustuvat mitattuihin arvoihin, mutta hiukkasia on vain muutama.',
} satisfies Lesson
