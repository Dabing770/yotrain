import { about, fi, near, num, tex } from '../../format'
import { G } from '../../physics/swing'
import { deep, energyRatio, kelvin, P0, sealed, soup, standing, type Pot } from '../../physics/state'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, moves, Readings, RunBar, Slider, Toggle } from '../../player/Controls'
import { useRun } from '../../player/useRun'
import { MeasurePlot, Record } from '../../scenes/bench'
import { GasBox, JarView, OnSnow, Vessels } from '../../scenes/state'
import { Deep, Tanks, type Tank } from '../../scenes/water'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

// ------------------------------------------------------------------ 1 · what gets over the boundary?
type Border = { ran: boolean; pot: string; jar: string; flask: string }
const NAMES: { kind: Pot; name: string; note: string; matter: string; energy: string }[] = [
  { kind: 'pot', name: 'kattila', note: 'ei kantta', matter: 'kulkee', energy: 'kulkee' },
  { kind: 'jar', name: 'lasipurkki', note: 'kansi kiinni', matter: 'ei kulje', energy: 'kulkee' },
  { kind: 'flask', name: 'termospullo', note: 'kansi kiinni', matter: 'ei kulje', energy: 'ei kulje' },
]
function BorderScene({ s, set, solved }: SceneProps<Border>) {
  const run = useRun({ end: 60, at: s.ran ? 60 : 0, rate: 12, onEnd: () => set({ ran: true }) })
  const list = NAMES.map((v) => ({ ...v, ...soup(v.kind, run.t) }))
  return (
    <>
      <Vessels list={list} show={solved} label={`Kolme astiaa vaa’an päällä. Aikaa on kulunut ${fi(run.t)} minuuttia. ${list.map((v) => `${v.name}: ${fi(v.m)} grammaa, ${fi(v.T)} astetta`).join('. ')}.`} />
      <RunBar run={{ ...run, rate: run.rate / 12, setRate: (r) => run.setRate(r * 12) }} step={5} digits={0} unit="min" speak="minuuttia" />
      <Fixed items={['keittoa alussa 500 g ja 90 °C', 'huone 20 °C']} />
    </>
  )
}
const KINDS: [string, string][] = [
  ['open', 'avoin'],
  ['closed', 'suljettu'],
  ['isolated', 'lähes eristetty'],
]
const border = step<Border>({
  text: 'Astiassa on kuumaa keittoa. Astia ja keitto ovat yhdessä [[systeemi]]. Kaikki muu on [[ympäristö|ympäristöä]]. Odota tunti ja vertaa: mikä muuttuu, massa vai lämpötila?',
  start: { ran: false, pot: '', jar: '', flask: '' },
  tasks: [
    { text: 'Anna tunnin kulua.', done: (s) => s.ran },
    { text: 'Millainen systeemi on kattila, jossa ei ole kantta?', key: 'pot', options: KINDS },
    { text: 'Entä lasipurkki, jonka kansi on kiinni?', key: 'jar', options: KINDS },
    { text: 'Entä termospullo?', key: 'flask', options: KINDS },
  ],
  Scene: BorderScene,
  hint: 'Jos massa pienenee, ainetta pääsee ulos. Jos lämpötila laskee, energiaa pääsee ulos.',
  check: (s) => {
    if (!s.ran) return { ok: false, say: 'Käynnistä koe ja odota, kunnes 60 minuuttia on kulunut.' }
    return (
      first(
        wrongChoice(s.pot, 'open', { at: 'pot', empty: 'Vertaa kattilan massaa alussa ja lopussa. Mihin osa keitosta meni?', wrong: { closed: 'Kattilan massa pieneni. Pysyikö kaikki aine kattilassa?', isolated: 'Kattilan massa pieneni ja lämpötila laski. Pysyikö mikään paikallaan?' } }),
        wrongChoice(s.jar, 'closed', { at: 'jar', empty: 'Mitä purkin massalle tapahtui? Entä lämpötilalle?', wrong: { open: 'Purkin massa ei muuttunut. Pääseekö ainetta kannen läpi?', isolated: 'Purkin keitto jäähtyi selvästi. Mitä purkista siis pääsi ulos?' } }),
        wrongChoice(s.flask, 'isolated', { at: 'flask', empty: 'Kuinka paljon termospullon lämpötila laski tunnissa?', wrong: { open: 'Termospullon massa ei muuttunut. Pääseekö ainetta ulos?', closed: 'Vertaa termospulloa ja purkkia. Kuinka paljon energiaa termospullosta pääsi ulos?' } }),
      ) ?? { ok: true, say: 'Kattila on avoin, purkki on suljettu ja termospullo on lähes eristetty.' }
    )
  },
  solve: (s) => ({ ...s, ran: true, pot: 'open', jar: 'closed', flask: 'isolated' }),
  after:
    '- **Avoin** systeemi: ainetta ja energiaa pääsee rajan yli.\n- **Suljettu** systeemi: vain energiaa pääsee rajan yli.\n- **Eristetty** systeemi: mitään ei pääse rajan yli.\n\nTäysin eristettyä systeemiä ei ole. Myös termospullo jäähtyy hitaasti.\n\nSysteemin tilaa kuvataan [[tilanmuuttuja|tilanmuuttujilla]]. Niitä ovat lämpötila $T$, paine $p$, tilavuus $V$ ja ainemäärä $n$.',
})

// ------------------------------------------------------------------ 2 · two scales for the temperature
type Cold = { t: number; stood: boolean; ice: string; rise: string; twice: string }
const ICE = -78
const FROM = 27
function ColdScene({ s, set, solved }: SceneProps<Cold>) {
  const T = Math.max(0, kelvin(s.t))
  const known = solved || about(num(s.ice, 'K'), kelvin(ICE), 0.004)
  return (
    <>
      <GasBox T={T} label={`Kaasua laatikossa. Lämpötila on ${fi(s.t)} celsiusastetta.${T < 1 ? ' Hiukkaset ovat paikallaan.' : ''}`} />
      <Slider label="Lämpötila" sym="t" unit="°C" value={s.t} min={-273} max={427} step={1} nudge={25} disabled={solved} onLive={(t) => set({ t }, true)} onDone={(t) => set({ t, stood: s.stood || t <= -272 })} />
      <Readings
        items={[
          { label: 'Lämpötila kelvineinä', value: known ? `${fi(T)} K` : '? K' },
          { label: `Liike-energia verrattuna lämpötilaan ${FROM} °C`, value: `${fi(energyRatio(T, kelvin(FROM)), 2)}-kertainen` },
        ]}
      />
    </>
  )
}
const cold = step<Cold>({
  text: 'Kaasun hiukkaset liikkuvat koko ajan. [[lämpötila|Lämpötila]] kertoo, kuinka suuri hiukkasten keskimääräinen liike-energia on. Lämpömittarissa on kaksi asteikkoa: celsius (°C) ja [[kelvin]] (K).',
  start: { t: 27, stood: false, ice: '', rise: '', twice: '' },
  tasks: [
    { text: 'Jäähdytä kaasua, kunnes hiukkaset pysähtyvät.', done: (s) => s.stood },
    { text: 'Hiilidioksidijään lämpötila on −78 °C. Kuinka monta kelviniä se on?', key: 'ice', unit: 'K' },
    { text: 'Uuni lämpenee: 27 °C → 127 °C. Kuinka monta kelviniä lämpötila nousee?', key: 'rise', unit: 'K' },
    {
      text: 'Missä lämpötilassa hiukkasten keskimääräinen liike-energia on kaksi kertaa niin suuri kuin lämpötilassa 27 °C? Voit kokeilla.',
      key: 'twice',
      options: [
        ['54', '54 °C'],
        ['127', '127 °C'],
        ['327', '327 °C'],
      ],
    },
  ],
  Scene: ColdScene,
  hint: 'Kelvinasteikko alkaa siitä, missä hiukkaset pysähtyvät: −273 °C on 0 K. Asteet ovat molemmissa asteikoissa yhtä suuria.',
  check: (s) => {
    if (!s.stood) return { ok: false, say: 'Laske lämpötilaa liukusäätimellä niin alas kuin pääset. Mitä hiukkaset tekevät?' }
    return (
      first(
        wrongNumber(s.ice, kelvin(ICE), 0.6, {
          at: 'ice',
          unit: 'K',
          empty: 'Kuinka monta astetta −78 °C on yläpuolella lämpötilaa −273 °C?',
          far: 'Lisää celsiusasteisiin 273,15. Muista miinusmerkki.',
          usual: [
            [kelvin(-ICE), 'Unohditko miinusmerkin? Hiilidioksidijää on kylmempää kuin 0 °C, eli alle 273 K.'],
            [ICE - 273.15, 'Kelvinit eivät voi olla negatiivisia. Lisää 273,15, älä vähennä.'],
          ],
        }),
        wrongNumber(s.rise, 100, 0.5, {
          at: 'rise',
          unit: 'K',
          empty: 'Muunna molemmat lämpötilat kelvineiksi ja laske erotus.',
          far: 'Laske muutos: loppulämpötila miinus alkulämpötila. Tee se kelvineinä.',
          usual: [
            [kelvin(100), 'Tässä kysytään **muutosta**. Onko yhden kelvinin muutos eri kuin yhden asteen muutos?', 1],
            [kelvin(127), 'Tämä on loppulämpötila kelvineinä. Kuinka paljon lämpötila nousi?', 1],
          ],
        }),
        wrongChoice(s.twice, '327', { at: 'twice', empty: 'Säädä lämpötilaa ja lue, kuinka moninkertainen liike-energia on.', wrong: { 54: 'Celsiusluku on kaksinkertainen. Mutta mitä liike-energian lukema näyttää? Kokeile.', 127: 'Kokeile tätä lämpötilaa. Onko lukema 2,00?' } }),
      ) ?? { ok: true, say: 'Lämpötila 327 °C on 600 K. Se on kaksi kertaa 300 K, joten liike-energiakin on kaksinkertainen.' }
    )
  },
  solve: (s) => ({ ...s, t: 327, stood: true, ice: '195', rise: '100', twice: '327' }),
  after:
    '$$T=(t+273{,}15)\\ \\mathrm K$$\n\n$$T=(-78+273{,}15)\\ \\mathrm K\\approx195\\ \\mathrm K$$\n\nKylmin mahdollinen lämpötila on [[absoluuttinen nollapiste]]: $0\\ \\mathrm K=-273{,}15\\ ^\\circ\\mathrm C$. Silloin hiukkaset eivät voi enää luovuttaa energiaa.\n\nMuutos on sama luku molemmissa asteikoissa: $\\Delta T=100\\ \\mathrm K$ tarkoittaa samaa kuin $\\Delta t=100\\ ^\\circ\\mathrm C$.\n\nHiukkasten keskimääräinen liike-energia on suoraan verrannollinen lämpötilaan **kelvineinä**. Siksi 54 °C ei ole ”kaksi kertaa kuumempi” kuin 27 °C.',
  limits: { t: [-273, 427] },
})

// ------------------------------------------------------------------ 3 · force on an area
type Snow = { m: number; boots: number; hold: number; A: number; p: string; need: string }
const wanted = (s: Snow) => (s.m * G) / s.hold
const floats = (s: Snow) => s.A >= wanted(s) - 1e-6
function SnowScene({ s, set, solved }: SceneProps<Snow>) {
  const own = standing(s.m, s.boots)
  const p = standing(s.m, s.A)
  const known = solved || about(num(s.p, 'kPa') * 1000, own, 0.02)
  const typed = solved || (known && !!s.need.trim())
  return (
    <>
      <OnSnow m={s.m} A={s.A} hold={s.hold} label={`Ihminen seisoo lumella. Kenkien pinta-ala on ${fi(s.A * 1e4)} neliösenttimetriä. ${floats(s) ? 'Lumi kestää.' : 'Ihminen uppoaa lumeen.'}`} />
      <Slider label="Kenkien pinta-ala yhteensä" sym="A" unit="m²" value={s.A} min={0.02} max={0.4} step={0.005} nudge={0.005} digits={3} disabled={solved || !typed} {...moves(set, 'A')} />
      <Readings
        items={[
          { label: 'Paine kenkien alla', value: known ? `${fi(p / 1000, 1)} kPa` : '? kPa', tone: known ? (floats(s) ? 'good' : 'bad') : undefined },
          { label: 'Lumi kestää', value: `${fi(s.hold / 1000, 1)} kPa` },
        ]}
      />
      <Fixed items={[`massa ${fi(s.m)} kg`, `saappaiden ala ${fi(s.boots * 1e4)} cm²`]} />
      {!typed && <p className="muted small">Laske ensin. Sitten voit vaihtaa kengät.</p>}
    </>
  )
}
const snow = step<Snow>({
  text: '[[paine|Paine]] kertoo, kuinka suuri voima vaikuttaa yhteen neliömetriin: $p=\\frac FA$. Kävelijä uppoaa lumeen saappailla. Kuinka suuret lumikengät hän tarvitsee?',
  start: { m: 70, boots: 0.04, hold: 5000, A: 0.04, p: '', need: '' },
  tasks: [
    { text: 'Kuinka suuri paine saappaiden alla on?', key: 'p', unit: 'kPa' },
    { text: 'Kuinka suuri pinta-ala vähintään tarvitaan, jotta lumi kestää?', key: 'need', unit: 'm²' },
    { text: 'Säädä pinta-ala niin, että kävelijä juuri pysyy pinnalla.', done: (s) => floats(s) && s.A <= wanted(s) * 1.12 },
  ],
  Scene: SnowScene,
  hint: 'Voima on kävelijän paino mg. Muista yksiköt: 1 m² = 10 000 cm² ja 1 kPa = 1000 Pa.',
  check: (s) => {
    const [p, A, F] = [standing(s.m, s.boots) / 1000, wanted(s), s.m * G]
    return (
      first(
        wrongNumber(s.p, p, p * 0.02, {
          at: 'p',
          unit: 'kPa',
          empty: `Laske ensin voima: kuinka suuri on ${fi(s.m)} kg:n kävelijän paino? Jaa se sitten saappaiden alalla.`,
          far: `Paino on ${fi(F)} N. Jaa se alalla, jonka yksikkö on m².`,
          usual: [
            [p / G, 'Käytit massaa. Voima on paino: massa kertaa g.', 0.05],
            [p * 1000, 'Tämä on paine pascaleina. Muunna se kilopascaleiksi.', 400],
            [F / (s.boots * 1e4), 'Tämä on newtoneja neliösenttimetrille. Muunna ala ensin neliömetreiksi.', 0.05],
            [F * s.boots, 'Kerroit voiman alalla. Paine on voima **jaettuna** alalla.', 0.8],
            [p / 10, 'Tarkista ala: 1 m² on 10 000 cm², ei 1000 cm².', 0.06],
          ],
        }),
        wrongNumber(s.need, A, A * 0.025, {
          at: 'need',
          unit: 'm²',
          empty: `Lumi kestää paineen ${fi(s.hold / 1000)} kPa. Ratkaise kaavasta p = F : A pinta-ala.`,
          far: `Pinta-ala on voima ${fi(F)} N jaettuna suurimmalla paineella pascaleina.`,
          usual: [
            [A * 1000, 'Muunna paine ensin pascaleiksi: 1 kPa = 1000 Pa.', 4],
            [A * 1e4, 'Tämä on ala neliösenttimetreinä. Kirjoita se neliömetreinä.', 40],
            [s.hold / F, 'Jaoit väärin päin. Pinta-ala on voima jaettuna paineella.', 0.2],
            [A / G, 'Käytit massaa. Voima on paino mg.', 0.0004],
          ],
        }),
        !floats(s) && { ok: false, say: 'Laskit oikein, mutta kävelijä uppoaa vielä. Suurenna pinta-alaa.' },
        s.A > wanted(s) * 1.12 && { ok: false, say: 'Kävelijä pysyy pinnalla, mutta kengät ovat turhan suuret. Etsi pienin ala, joka riittää.' },
      ) ?? { ok: true, say: `Saappaiden alla paine on ${fi(p, 1)} kPa. Kun ala on noin ${fi(A, 2)} m², paine on enää ${fi(s.hold / 1000)} kPa.` }
    )
  },
  solve: (s) => ({ ...s, p: fi(standing(s.m, s.boots) / 1000, 1), need: fi(wanted(s), 3), A: Math.ceil(wanted(s) / 0.005 - 1e-6) * 0.005 }),
  vary: (n) => [{ m: 55, boots: 0.035, hold: 4000, A: 0.035 }, { m: 85, boots: 0.045, hold: 6000, A: 0.045 }, { m: 60, boots: 0.038, hold: 3000, A: 0.038 }][(n - 1) % 3],
  after: (s) => {
    const F = s.m * G
    return `$$p=\\frac FA=\\frac{mg}{A}=\\frac{${tex(F)}\\ \\mathrm N}{${tex(s.boots, 3)}\\ \\mathrm{m^2}}\\approx${tex(F / s.boots / 1000, 1)}\\ \\mathrm{kPa}$$\n\n$$A=\\frac Fp=\\frac{${tex(F)}\\ \\mathrm N}{${tex(s.hold)}\\ \\mathrm{Pa}}\\approx${tex(F / s.hold, 2)}\\ \\mathrm{m^2}$$\n\nPaineen yksikkö on pascal: $1\\ \\mathrm{Pa}=1\\ \\mathrm{N/m^2}$. Voima on molemmissa sama. Suuri ala jakaa sen, joten paine on pieni.\n\nVeitsi ja neula toimivat päinvastoin: pieni ala, suuri paine.`
  },
  limits: { m: [20, 200], boots: [0.01, 0.4], hold: [1000, 20000], A: [0.02, 0.4] },
})

// ------------------------------------------------------------------ 4 · why does the lid sit so tight?
type Jar = { from: number; A: number; t: number; guess: string; why: string; F: string }
const COLD = 5
const inside = (s: Jar, t = COLD) => sealed(P0, kelvin(s.from), kelvin(t))
const net = (s: Jar) => (P0 - inside(s)) * s.A
function JarScene({ s, set, solved }: SceneProps<Jar>) {
  const p = inside(s, s.t)
  return (
    <>
      <JarView T={kelvin(s.t)} Tsealed={kelvin(s.from)} p={p} p0={P0} show={s.t <= COLD + 0.1} label={`Suljettu purkki, jossa on kaasua. Lämpötila on ${fi(s.t)} astetta ja paine purkissa ${fi(p / 1000)} kilopascalia. Ulkoilman paine on ${fi(P0 / 1000)} kilopascalia.`} />
      <Slider label="Purkin lämpötila" sym="t" unit="°C" value={s.t} min={COLD} max={s.from} step={1} nudge={5} disabled={solved || !s.guess} {...moves(set, 't')} />
      <Fixed items={[`kansi suljettiin, kun lämpötila oli ${fi(s.from)} °C`, `kannen ala ${fi(s.A * 1e4)} cm²`]} />
    </>
  )
}
const jar = step<Jar>({
  text: 'Kaasun paine syntyy, kun hiukkaset törmäävät seiniin. Hillopurkki suljetaan kuumana. Sitten se viedään jääkaappiin. Miksi kansi on sen jälkeen niin tiukassa?',
  start: { from: 90, A: 0.0038, t: 90, guess: '', why: '', F: '' },
  tasks: [
    {
      text: 'Ennusta: mitä kaasun paineelle tapahtuu, kun purkki jäähtyy?',
      key: 'guess',
      options: [
        ['up', 'Se kasvaa.'],
        ['down', 'Se pienenee.'],
        ['same', 'Se pysyy samana.'],
      ],
      lock: (s) => s.t < s.from - 0.5,
    },
    { text: 'Jäähdytä purkki lämpötilaan 5 °C ja lue painemittari.', done: (s) => s.t <= COLD + 0.1 },
    {
      text: 'Miksi paine muuttui?',
      key: 'why',
      options: [
        ['fewer', 'Hiukkasia pääsi ulos.'],
        ['slow', 'Hiukkaset törmäävät seiniin harvemmin ja heikommin.'],
        ['small', 'Hiukkaset kutistuivat.'],
      ],
    },
    { text: 'Kuinka suurella kokonaisvoimalla ilma painaa kantta kiinni?', key: 'F', unit: 'N' },
  ],
  Scene: JarScene,
  hint: 'Ulkoilma painaa kantta alaspäin, ja kaasu purkissa painaa sitä ylöspäin. Laske ensin paineiden erotus.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (s.t > COLD + 0.1) return { ok: false, say: 'Jäähdytä purkki liukusäätimellä lämpötilaan 5 °C.' }
    const [F, p] = [net(s), inside(s)]
    // the gauge shows whole kilopascals
    const slack = F * 0.02 + 500 * s.A
    return (
      first(
        wrongChoice(s.why, 'slow', { at: 'why', empty: 'Katso hiukkasia: miten niiden liike muuttui, kun purkki jäähtyi?', wrong: { fewer: 'Kansi on kiinni koko ajan. Pääseekö hiukkasia ulos?', small: 'Hiukkaset ovat samoja kuin ennen. Mikä niiden liikkeessä muuttui?' } }),
        wrongNumber(s.F, F, slack, {
          at: 'F',
          unit: 'N',
          empty: 'Laske, kuinka paljon suurempi paine on ulkona kuin purkissa. Kerro erotus kannen alalla.',
          far: `Ulkona paine on ${fi(P0 / 1000)} kPa ja purkissa noin ${fi(p / 1000)} kPa. Kerro erotus pascaleina alalla ${fi(s.A, 4)} m².`,
          usual: [
            [P0 * s.A, 'Tämä on ulkoilman voima. Kaasu purkissa painaa kantta toiseen suuntaan.', 8],
            [p * s.A, 'Tämä on purkin kaasun voima. Ulkoilma painaa kantta toiseen suuntaan.', 8],
            [F / 1000, 'Muunna kilopascalit pascaleiksi ennen kuin kerrot.', 0.01],
            [(F * 1e4) / 1000, 'Muunna kannen ala neliömetreiksi: 1 m² = 10 000 cm².', 30],
            [(P0 + p) * s.A, 'Laskit paineet yhteen. Ne painavat kantta vastakkaisiin suuntiin.', 10],
          ],
        }),
      ) ?? { ok: true, say: `Paine laski arvoon ${fi(p / 1000)} kPa. Ulkoilma painaa kantta noin ${fi(F)} N:n voimalla.${s.guess === 'down' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, t: COLD, guess: s.guess || 'down', why: 'slow', F: fi(net(s)) }),
  vary: (n) => [{ from: 85, A: 0.003, t: 85 }, { from: 95, A: 0.005, t: 95 }, { from: 80, A: 0.0042, t: 80 }][(n - 1) % 3],
  after: (s) => {
    const p = inside(s) / 1000
    return `Kun kaasu jäähtyy, hiukkaset liikkuvat hitaammin. Ne törmäävät seiniin harvemmin ja heikommin, joten paine pienenee. Ulkona paine on edelleen ${tex(P0 / 1000)} kPa.\n\n$$\\Delta p=${tex(P0 / 1000)}\\ \\mathrm{kPa}-${tex(p, 1)}\\ \\mathrm{kPa}=${tex(P0 / 1000 - p, 1)}\\ \\mathrm{kPa}$$\n\n$$F=\\Delta p\\,A=${tex(P0 - p * 1000)}\\ \\mathrm{Pa}\\cdot${tex(s.A, 4)}\\ \\mathrm{m^2}\\approx${tex(net(s))}\\ \\mathrm N$$\n\nTämä on yhtä suuri kuin ${tex(net(s) / G, 0)} kg:n massan paino. Imukuppi ja pilli toimivat samalla tavalla: ”imu” ei vedä mitään, vaan ulkoilma työntää.`
  },
  limits: { from: [60, 98], A: [0.001, 0.01], t: [5, 98] },
})

// ------------------------------------------------------------------ 5 · does the shape of the tank matter?
type Shapes = { tank: Tank; h: number; seen: Tank[]; guess: string; why: string; p: string }
const FULL = 0.4
const RHO = 1000
const MORE = 0.65
function ShapesScene({ s, set, solved }: SceneProps<Shapes>) {
  const p = deep(RHO, s.h) / 1000
  const bottom = near(s.h, FULL, 0.001)
  const said = `${fi(deep(RHO, FULL) / 1000, 1)} kPa`
  return (
    <>
      <Tanks tank={s.tank} share={s.h / FULL} seen={Object.fromEntries(s.seen.map((k) => [k, said]))} label={`Kolme astiaa, joissa vesi on yhtä korkealla. A on leveä, B on kapea ja C levenee ylöspäin. Anturi on astiassa ${s.tank} ${fi(s.h * 100)} senttimetrin syvyydessä.`} />
      <div className="sim-row spread">
        <Toggle label="Astia" value={s.tank} options={[['A', 'A'], ['B', 'B'], ['C', 'C']]} disabled={!s.guess && !solved} onPick={(tank) => set({ tank: tank as Tank, seen: bottom ? [...new Set([...s.seen, tank as Tank])] : s.seen })} />
      </div>
      <Slider label="Anturin syvyys" sym="h" unit="cm" value={Math.round(s.h * 100)} min={0} max={40} step={5} disabled={!s.guess && !solved} onLive={(x) => set({ h: x / 100 }, true)} onDone={(x) => set({ h: x / 100, seen: x >= 40 ? [...new Set([...s.seen, s.tank])] : s.seen })} />
      <Readings items={[{ label: 'Veden aiheuttama paine', value: `${fi(p, 1)} kPa` }]} />
    </>
  )
}
const shapes = step<Shapes>({
  text: 'Kolmessa astiassa on vettä yhtä korkealle, mutta astiat ovat erilaisia. Vesi painaa astian pohjaa. Tämä on [[hydrostaattinen paine]]. Missä se on suurin?',
  start: { tank: 'A', h: 0, seen: [], guess: '', why: '', p: '' },
  tasks: [
    {
      text: 'Ennusta: minkä astian pohjalla paine on suurin?',
      key: 'guess',
      options: [
        ['A', 'A'],
        ['B', 'B'],
        ['C', 'C'],
        ['same', 'Se on kaikissa yhtä suuri.'],
      ],
      lock: (s) => s.seen.length > 0,
    },
    { text: 'Laske anturi jokaisen astian pohjalle ja lue paine.', done: (s) => s.seen.length === 3 },
    {
      text: 'Mistä veden paine riippuu?',
      key: 'why',
      options: [
        ['amount', 'veden määrästä'],
        ['depth', 'syvyydestä'],
        ['area', 'pohjan pinta-alasta'],
      ],
    },
    { text: 'Kapeaan astiaan B kaadetaan lisää vettä. Nyt syvyys on 65 cm. Laske veden paine pohjalla.', key: 'p', unit: 'kPa' },
  ],
  Scene: ShapesScene,
  hint: 'Veden paine on ρgh. Tiheys on 1000 kg/m³, ja syvyys pitää muuntaa metreiksi.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (s.seen.length < 3) return { ok: false, say: `Laske anturi vielä pohjalle: ${(['A', 'B', 'C'] as const).filter((k) => !s.seen.includes(k)).join(' ja ')}.` }
    const p = deep(RHO, MORE) / 1000
    return (
      first(
        wrongChoice(s.why, 'depth', { at: 'why', empty: 'Mikä kaikissa kolmessa astiassa on samaa?', wrong: { amount: 'Astiassa B on paljon vähemmän vettä kuin astiassa A. Oliko paine siellä pienempi?', area: 'Pohjat ovat erikokoiset. Olivatko paineet erilaiset?' } }),
        wrongNumber(s.p, p, p * 0.02, {
          at: 'p',
          unit: 'kPa',
          empty: 'Käytä kaavaa p = ρgh. Veden tiheys on 1000 kg/m³.',
          far: `Laske 1000 kg/m³ · 9,81 m/s² · 0,65 m ja muunna tulos kilopascaleiksi.`,
          usual: [
            [p * 1000, 'Tämä on paine pascaleina. Muunna se kilopascaleiksi.', 150],
            [p * 100, 'Muunna syvyys ensin metreiksi: 65 cm = 0,65 m.', 15],
            [deep(RHO, FULL) / 1000, 'Tämä on paine 40 cm:n syvyydessä. Nyt vettä on enemmän.', 0.1],
            [p / G, 'Kaavassa on myös g = 9,81 m/s².', 0.02],
            [p + P0 / 1000, 'Lisäsit ilmanpaineen. Tässä kysytään vain veden painetta.', 1.5],
          ],
        }),
      ) ?? { ok: true, say: `Paine on kaikissa pohjissa sama. Vain syvyys ratkaisee. Kun syvyys on 65 cm, veden paine on ${fi(p, 1)} kPa.${s.guess === 'same' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, h: FULL, seen: ['A', 'B', 'C'], guess: s.guess || 'same', why: 'depth', p: fi(deep(RHO, MORE) / 1000, 1) }),
  after:
    '$$p=\\rho gh=1000\\ \\frac{\\mathrm{kg}}{\\mathrm{m^3}}\\cdot9{,}81\\ \\frac{\\mathrm m}{\\mathrm{s^2}}\\cdot0{,}65\\ \\mathrm m\\approx6{,}4\\ \\mathrm{kPa}$$\n\nMiksi muoto ei vaikuta? Ajattele suoraa vesipylvästä pohjan yläpuolella. Sen massa on $\\rho Ah$ ja paino $\\rho Ahg$. Kun paino jaetaan alalla $A$, ala häviää kaavasta.\n\nSiksi pato pitää rakentaa alhaalta paksuksi, vaikka järvi olisi pieni: syvyys ratkaisee, ei veden määrä.',
  limits: { h: [0, 0.4] },
})

// ------------------------------------------------------------------ 6 · down into the sea
type Dive = { rho: number; h: number; list: { h: number; p: number }[]; k: string; rhoIs: string; what: string; p: string }
const DOWN = 45
const total = (s: Pick<Dive, 'rho'>, h: number) => (P0 + deep(s.rho, h)) / 1000
function DiveScene({ s, set, solved }: SceneProps<Dive>) {
  const p = total(s, s.h)
  return (
    <>
      <div className="sim-two even">
        <Deep h={s.h} max={20} arrow={p / 5.6} label={`Sukeltaja on meressä ${fi(s.h)} metrin syvyydessä. Paine on ${fi(p)} kilopascalia, ja se vaikuttaa joka suunnasta.`} />
        <MeasurePlot x={{ max: 22, sym: 'h', unit: 'm', ticks: [0, 5, 10, 15, 20] }} y={{ max: 340, sym: 'p', unit: 'kPa', ticks: [0, 100, 200, 300] }} points={s.list.map((q) => [q.h, q.p])} cursor={[s.h, p]} height={300} label={`Kuvaaja: paine syvyyden funktiona. Mittauksia on ${s.list.length}.`}>
          {(X, Y) => solved && <path className="line fit" d={`M${X(0)} ${Y(total(s, 0))}L${X(20)} ${Y(total(s, 20))}`} />}
        </MeasurePlot>
      </div>
      <Slider label="Syvyys" sym="h" unit="m" value={s.h} min={0} max={20} step={1} nudge={2} {...moves(set, 'h')} />
      <Readings items={[{ label: 'Paine mittarissa', value: `${fi(p)} kPa` }]} />
      <Record list={s.list} now={{ h: s.h, p }} by="h" set={(list) => set({ list })} disabled={solved} />
    </>
  )
}
const dive = step<Dive>({
  text: 'Sukeltaja menee meressä yhä syvemmälle. Painemittari näyttää kokonaispaineen: siinä on mukana myös ilman paine.',
  start: { rho: 1030, h: 0, list: [], k: '', rhoIs: '', what: '', p: '' },
  tasks: [
    { text: 'Tallenna paine ainakin neljässä eri syvyydessä.', done: (s) => s.list.length >= 4 },
    {
      text: 'Kuvaaja ei ala nollasta. Mitä paine syvyydessä 0 m kertoo?',
      key: 'what',
      options: [
        ['air', 'ilman paineen'],
        ['water', 'veden paineen'],
        ['error', 'mittausvirheen'],
      ],
    },
    { text: 'Kuinka paljon paine kasvaa yhden metrin matkalla?', key: 'k', unit: 'kPa' },
    { text: 'Laske tästä meriveden tiheys.', key: 'rhoIs', unit: 'kg/m³' },
    { text: 'Kuinka suuri kokonaispaine on 45 metrin syvyydessä?', key: 'p', unit: 'kPa' },
  ],
  Scene: DiveScene,
  hint: 'Kuvaaja on suora. Sen kulmakerroin on ρg: kuinka monta pascalia paine kasvaa metrillä.',
  check: (s) => {
    if (s.list.length < 4) return { ok: false, say: `${s.list.length ? `Mittauksia on ${s.list.length}.` : 'Mittauksia ei ole vielä.'} Vaihda syvyyttä ja tallenna paine.` }
    const k = (s.rho * G) / 1000
    const p = total(s, DOWN)
    return (
      first(
        wrongChoice(s.what, 'air', { at: 'what', empty: 'Mikä painaa sukeltajaa, kun hän on aivan pinnalla?', wrong: { water: 'Pinnalla syvyys on 0 m. Onko sukeltajan yläpuolella vettä?', error: 'Mittari toimii oikein. Mikä painaa veden pintaa ylhäältä?' } }),
        wrongNumber(s.k, k, k * 0.025, {
          at: 'k',
          unit: 'kPa',
          empty: 'Valitse kaksi mittausta. Jaa paineiden erotus syvyyksien erotuksella.',
          far: 'Laske kulmakerroin: paineen muutos jaettuna syvyyden muutoksella.',
          usual: [
            [k * 10, 'Tämä on muutos kymmenen metrin matkalla. Kuinka paljon se on yhdellä metrillä?', 2.5],
            [1 / k, 'Jaoit väärin päin. Jaa paineen muutos syvyyden muutoksella.', 0.004],
            [total(s, 1), 'Tämä on paine yhden metrin syvyydessä. Kuinka paljon se on **enemmän** kuin pinnalla?', 1],
            [total(s, 20) / 20, 'Jaoit koko paineen syvyydellä. Ilman paine pitää vähentää ensin.', 0.3],
            [total(s, 10) / 10, 'Jaoit koko paineen syvyydellä. Ilman paine pitää vähentää ensin.', 0.3],
          ],
        }),
        wrongNumber(s.rhoIs, s.rho, s.rho * 0.03, {
          at: 'rhoIs',
          unit: 'kg/m³',
          empty: 'Kulmakerroin on ρg. Ratkaise tiheys: jaa kulmakerroin luvulla g.',
          far: `Kulmakerroin on noin ${fi(k * 1000)} Pa/m. Jaa se luvulla 9,81 m/s².`,
          usual: [
            [s.rho / 1000, 'Muunna kilopascalit pascaleiksi ennen kuin jaat.', 0.04],
            [k * 1000 * G, 'Kerroit luvulla g. Tiheys on kulmakerroin **jaettuna** luvulla g.', 3000],
            [k * 1000, 'Tämä on ρg. Jaa se vielä luvulla g.', 200],
          ],
        }),
        wrongNumber(s.p, p, p * 0.015, {
          at: 'p',
          unit: 'kPa',
          empty: 'Laske ensin veden paine 45 metrin syvyydessä. Lisää sitten ilman paine.',
          far: `Kerro kulmakerroin ${fi(k, 1)} kPa/m syvyydellä ja lisää ilman paine ${fi(P0 / 1000)} kPa.`,
          usual: [
            [p - P0 / 1000, 'Tämä on vain veden paine. Mikä muu painaa sukeltajaa?', 6],
            [p * 1000, 'Tämä on paine pascaleina. Muunna se kilopascaleiksi.', 9000],
          ],
        }),
      ) ?? { ok: true, say: `Paine kasvaa ${fi(k, 1)} kPa metriä kohti. Meriveden tiheys on noin ${fi(s.rho)} kg/m³, ja 45 metrin syvyydessä paine on ${fi(p)} kPa.` }
    )
  },
  solve: (s) => ({ ...s, h: 20, list: [2, 8, 14, 20].map((h) => ({ h, p: total(s, h) })), what: 'air', k: fi((s.rho * G) / 1000, 1), rhoIs: fi(s.rho), p: fi(total(s, DOWN)) }),
  after: (s) => {
    const k = s.rho * G
    return `Kuvaaja on suora $p=p_0+\\rho gh$. Se alkaa ilman paineesta $p_0$, ja sen kulmakerroin on $\\rho g$:\n\n$$\\rho=\\frac{\\rho g}{g}=\\frac{${tex(k)}\\ \\mathrm{Pa/m}}{9{,}81\\ \\mathrm{m/s^2}}\\approx${tex(s.rho)}\\ \\frac{\\mathrm{kg}}{\\mathrm{m^3}}$$\n\n$$p=101\\ \\mathrm{kPa}+${tex(deep(s.rho, DOWN) / 1000)}\\ \\mathrm{kPa}\\approx${tex(total(s, DOWN))}\\ \\mathrm{kPa}$$\n\nPaine vaikuttaa joka suuntaan, ei vain alaspäin. Nyrkkisääntö: joka 10 metriä lisää noin 100 kPa, siis yhden ilmakehän verran.\n\nMerivesi on tiheämpää kuin järvivesi, koska siinä on suolaa.`
  },
  limits: { h: [0, 20] },
})

// ------------------------------------------------------------------ everything free
type Free = { liquid: string; place: string; h: number }
const LIQUIDS: { [k: string]: { name: string; rho: number } } = { oil: { name: 'öljy', rho: 900 }, water: { name: 'vesi', rho: 1000 }, sea: { name: 'merivesi', rho: 1030 }, mercury: { name: 'elohopea', rho: 13600 } }
const PLACES: { [k: string]: { name: string; g: number; p0: number } } = { earth: { name: 'Maa', g: G, p0: P0 }, mars: { name: 'Mars', g: 3.71, p0: 600 }, moon: { name: 'Kuu', g: 1.62, p0: 0 } }
function FreeScene({ s, set }: SceneProps<Free>) {
  const { name, rho } = LIQUIDS[s.liquid]
  const { g, p0 } = PLACES[s.place]
  const p = (p0 + deep(rho, s.h, g)) / 1000
  const top = [100, 200, 500, 1000, 3000].find((x) => (p0 + deep(rho, 20, g)) / 1000 <= x) ?? 3000
  return (
    <>
      <div className="sim-two even">
        <Deep h={s.h} max={20} arrow={6 + (p / top) * 50} liquid={s.liquid} label={`${name}, syvyys ${fi(s.h)} metriä. Paine on ${fi(p)} kilopascalia.`} />
        <MeasurePlot x={{ max: 22, sym: 'h', unit: 'm', ticks: [0, 5, 10, 15, 20] }} y={{ max: top, sym: 'p', unit: 'kPa' }} cursor={[s.h, p]} height={300} label="Kuvaaja: paine syvyyden funktiona.">
          {(X, Y) => <path className="line fit" d={`M${X(0)} ${Y(p0 / 1000)}L${X(20)} ${Y((p0 + deep(rho, 20, g)) / 1000)}`} />}
        </MeasurePlot>
      </div>
      <div className="sim-row spread">
        <Toggle label="Neste" value={s.liquid} options={Object.entries(LIQUIDS).map(([k, x]) => [k, x.name])} onPick={(liquid) => set({ liquid })} />
        <Toggle label="Paikka" value={s.place} options={Object.entries(PLACES).map(([k, x]) => [k, x.name])} onPick={(place) => set({ place })} />
      </div>
      <Slider label="Syvyys" sym="h" unit="m" value={s.h} min={0} max={20} step={0.5} nudge={1} digits={1} {...moves(set, 'h')} />
      <Readings
        items={[
          { label: 'Kokonaispaine', value: `${fi(p)} kPa` },
          { label: 'Nesteen tiheys', value: `${fi(rho)} kg/m³` },
          { label: 'Putoamiskiihtyvyys', value: `${fi(g, 2)} m/s²` },
        ]}
      />
    </>
  )
}

export default {
  terms: TERMS['fy3-paine'],
  steps: { systeemi: border, lampotila: cold, paine: snow, purkki: jar, astiat: shapes, syvyys: dive },
  free: {
    text: 'Vaihda nestettä ja paikkaa. Kokeile: kuinka syvällä vedessä paine on kaksinkertainen? Entä elohopeassa? Mitä tapahtuu Kuussa?',
    start: { liquid: 'water', place: 'earth', h: 10 },
    Scene: FreeScene,
  },
  remember: [
    'Avoin systeemi: aine ja energia kulkevat rajan yli. Suljettu: vain energia. Eristetty: ei kumpikaan.',
    'Lämpötila kertoo hiukkasten keskimääräisestä liike-energiasta. $T=(t+273{,}15)\\ \\mathrm K$.',
    'Paine on voima jaettuna pinta-alalla: $p=\\frac FA$. Muunna ala neliömetreiksi.',
    'Kaasun paine syntyy, kun hiukkaset törmäävät seiniin.',
    'Nesteessä $p=p_0+\\rho gh$. Astian muoto ei vaikuta.',
  ],
  limits: 'Hiukkaset on piirretty suuriksi ja hitaiksi. Todellisuudessa ilman hiukkaset liikkuvat noin 500 m/s, ja ne törmäävät myös toisiinsa. Purkissa ei ole mukana vesihöyryä, joka pienentää painetta vielä enemmän. Kuussa neste kiehuisi heti, koska siellä ei ole ilmaa.',
} satisfies Lesson
