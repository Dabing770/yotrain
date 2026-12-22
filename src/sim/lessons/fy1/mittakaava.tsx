import { clamp, fi, near, tex } from '../../format'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, moves, Readings, RunBar, Slider, Toggle } from '../../player/Controls'
import { Stage, Sym } from '../../player/Svg'
import { useRun } from '../../player/useRun'
import { RoadStrip } from '../../scenes/motion'
import { metres, Zoom } from '../../scenes/zoom'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

// ------------------------------------------------------------------ 1 · from the nucleus to the galaxy
type Size = { E: number; atom: string; ratio: string; leap: string }
const Scale = ({ E, set }: { E: number; set: SceneProps<{ E: number }>['set'] }) => (
  <Slider label="Kuvan leveys" value={E} min={-15} max={21} step={0.1} nudge={1} show={`noin ${metres(E)}`} {...moves(set, 'E')} />
)
const size = step<Size>({
  text: 'Fysiikka tutkii hyvin pieniä ja hyvin suuria asioita. Kun kokoja verrataan, usein riittää [[suuruusluokka]] eli lähin kymmenen potenssi. Zoomaa kuvaa: napit − ja + tekevät kuvasta kymmenen kertaa kapeamman tai leveämmän.',
  start: { E: 0, atom: '', ratio: '', leap: '' },
  tasks: [
    { text: 'Zoomaa, kunnes atomi täyttää kuvan. Mikä on atomin suuruusluokka?', key: 'atom', options: [['-7', '$10^{-7}$ m'], ['-10', '$10^{-10}$ m'], ['-15', '$10^{-15}$ m']] },
    { text: 'Zoomaa atomin ytimeen. Kuinka monta kertaa leveämpi atomi on kuin sen ydin?', key: 'ratio', unit: '' },
    { text: 'Kummassa välissä on enemmän kymmenkertaisia askelia?', key: 'leap', options: [['atom', 'ihmisestä atomiin'], ['earth', 'ihmisestä Maahan']] },
  ],
  Scene: ({ s, set, solved }) => (
    <>
      <Zoom E={s.E} marks={solved} />
      <Scale E={s.E} set={set} />
    </>
  ),
  hint: 'Kun kohde täyttää kuvan, sen leveys on sama kuin kuvan leveys. Laske, kuinka monta kertaa painat nappia, kun siirryt atomista ytimeen.',
  check: (s) =>
    first(
      wrongChoice(s.atom, '-10', {
        at: 'atom',
        empty: 'Paina nappia −, kunnes atomi täyttää kuvan. Lue sitten kuvan leveys.',
        wrong: { '-7': 'Tämän kokoinen on virus. Virus on tehty hyvin monesta atomista. Zoomaa vielä lähemmäs.', '-15': 'Tämän kokoinen on atomin ydin. Itse atomi on paljon leveämpi.' },
      }),
      wrongNumber(s.ratio, 1e5, 0.5, {
        at: 'ratio',
        empty: 'Atomi on oikein. Laske askeleet atomista ytimeen: jokainen askel on kymmenkertainen.',
        far: 'Atomin leveys on noin 10⁻¹⁰ m ja ytimen noin 10⁻¹⁵ m. Kuinka monta kertaa kerrot kymmenellä?',
        usual: [
          [5, 'Askelia on viisi. Mutta jokainen askel on **kymmenkertainen**: kerro 10 · 10 · 10 · 10 · 10.'],
          [50, 'Askelia ei lasketa yhteen. Jokainen askel kertoo leveyden kymmenellä.'],
          [1e4, 'Yksi askel jäi pois. Laske vielä kerran: −10, −11, …, −15.'],
          [1e6, 'Yksi askel on liikaa. Laske vielä kerran: −10, −11, …, −15.'],
        ],
      }),
      wrongChoice(s.leap, 'atom', { at: 'leap', empty: 'Laske askeleet: ihmisestä atomiin ja ihmisestä Maahan.', wrong: { earth: 'Ihmisen suuruusluokka on 10⁰ m eli 1 m. Kuinka monta askelta on Maahan ja kuinka monta atomiin?' } }),
    ) ?? { ok: true, say: 'Ihmisestä atomiin on kymmenen askelta, ihmisestä Maahan vain seitsemän.' },
  solve: (s) => ({ ...s, E: -10, atom: '-10', ratio: '100 000', leap: 'atom' }),
  after:
    'Kymmenen potensseja verrataan vähentämällä eksponentit:\n\n$$\\frac{10^{-10}\\ \\mathrm m}{10^{-15}\\ \\mathrm m}=10^{-10-(-15)}=10^5=100\\,000$$\n\nJos ydin olisi herneen kokoinen, atomi olisi noin 500 metriä leveä. Atomi on siis melkein tyhjä.',
  limits: { E: [-15, 21] },
})

// ------------------------------------------------------------------ 2 · the comma and the prefix
type Comma = { v: number; k: number; nano: string; giga: string }
const PREFIX: [number, string, string][] = [
  [9, 'giga', 'G'],
  [6, 'mega', 'M'],
  [3, 'kilo', 'k'],
  [0, '', ''],
  [-3, 'milli', 'm'],
  [-6, 'mikro', 'µ'],
  [-9, 'nano', 'n'],
  [-12, 'piko', 'p'],
]
const front = (s: { v: number; k: number }) => Number((s.v / 10 ** s.k).toPrecision(6))
const digitsOf = (x: number) => (x >= 1e6 ? 0 : (x.toFixed(12).replace(/0+$/, '').split('.')[1] ?? '').length)
/** also the decimals in groups of three */
const long = (x: number) => fi(x, digitsOf(x)).replace(/,(\d+)$/, (_, d: string) => `,${d.replace(/(\d{3})(?=\d)/g, '$1\u202f')}`)
const handy = (s: Comma) => front(s) >= 1 && front(s) < 1000 && s.k % 3 === 0

function CommaScene({ s, set, solved }: SceneProps<Comma>) {
  const now = PREFIX.find(([e]) => e === s.k)
  return (
    <>
      <div className="sim-big" role="group" aria-label={`Viruksen leveys: ${long(front(s))} kertaa kymmenen potenssiin ${s.k} metriä`}>
        <p className="muted small">Viruksen leveys</p>
        <p className="number">
          {long(front(s))}
          {s.k !== 0 && (
            <>
              {' '}
              · 10<sup>{fi(s.k)}</sup>
            </>
          )}{' '}
          m
        </p>
        <p className="muted">{!now ? 'Tällä potenssilla ei ole nimeä.' : now[1] ? `${now[1]} = ${now[2]}` : 'Ilman potenssia.'}</p>
      </div>
      <div className="sim-row center">
        <button type="button" className="btn small" disabled={s.k >= 3} onClick={() => set({ k: s.k + 1 })}>
          ← Pilkku vasemmalle
        </button>
        <button type="button" className="btn small" disabled={s.k <= -12} onClick={() => set({ k: s.k - 1 })}>
          Pilkku oikealle →
        </button>
      </div>
      <ul className="sim-prefixes" aria-label="Etuliitteet">
        {PREFIX.map(([e, name, sign]) => (
          <li key={e} className={e === s.k ? 'on' : ''}>
            <b>{sign || '–'}</b>
            <span>{name || 'ilman'}</span>
            <small>
              10<sup>{fi(e)}</sup>
            </small>
          </li>
        ))}
      </ul>
      {solved && <Readings items={[{ label: 'Viruksen leveys', value: `${fi(s.v * 1e9)} nm` }]} />}
    </>
  )
}
const comma = step<Comma>({
  text: 'Virus on hyvin pieni. Sen leveys on alla metreinä, mutta lukua on vaikea lukea. Kun siirrät pilkkua, kymmenen potenssi muuttuu, ja leveys pysyy samana. Joillakin potensseilla on nimi: [[etuliite]].',
  start: { v: 1.2e-7, k: 0, nano: '', giga: '' },
  tasks: [
    { text: 'Siirrä pilkkua, kunnes luku on välillä 1–1000 **ja** potenssilla on etuliite.', done: handy },
    { text: 'Kirjoita viruksen leveys nanometreinä.', key: 'nano', unit: 'nm' },
    { text: 'Voimalan teho on 1 600 000 000 W. Kuinka monta gigawattia se on?', key: 'giga', unit: 'GW' },
  ],
  Scene: CommaScene,
  hint: 'Kun pilkku siirtyy yhden numeron oikealle, luku kasvaa kymmenkertaiseksi ja eksponentti pienenee yhdellä. Etuliitteet ovat kolmen välein.',
  check: (s) => {
    if (!handy(s)) {
      const x = front(s)
      return { ok: false, say: x < 1 ? 'Luku on vielä alle yhden. Kumpaan suuntaan pilkun pitää siirtyä, jotta luku kasvaa?' : x >= 1000 ? 'Luku on nyt liian suuri. Siirrä pilkkua takaisin vasemmalle.' : 'Luku on helppo lukea, mutta tällä potenssilla ei ole etuliitettä. Siirrä pilkkua vielä.' }
    }
    const nm = s.v * 1e9
    return (
      first(
        wrongNumber(s.nano, nm, nm * 0.001, {
          at: 'nano',
          unit: 'nm',
          empty: 'Nano on 10⁻⁹. Mikä luku on nyt potenssin edessä?',
          far: 'Siirrä pilkkua, kunnes potenssi on 10⁻⁹. Lue sitten luku sen edestä.',
          usual: [
            [nm / 1000, 'Tämä on mikrometreinä. Nano on vielä tuhat kertaa pienempi, joten nanometrejä on enemmän.'],
            [nm * 1000, 'Tämä on pikometreinä. Nano on 10⁻⁹.'],
            [nm / 100, 'Potenssi on nyt 10⁻⁷. Sillä ei ole etuliitettä.'],
          ],
        }),
        wrongNumber(s.giga, 1.6, 0.001, {
          at: 'giga',
          unit: 'GW',
          empty: 'Virus on oikein. Käytä samaa keinoa isolle luvulle: giga on 10⁹.',
          far: 'Giga on 10⁹ eli miljardi. Kuinka monta miljardia wattia tässä on?',
          usual: [
            [1600, 'Tämä on megawatteina. Giga on tuhat kertaa suurempi kuin mega.'],
            [16, 'Laske nollat: luvussa on kahdeksan nollaa ja numerot 1 ja 6.'],
            [0.16, 'Pilkku meni yhden numeron liian pitkälle.'],
          ],
        }),
      ) ?? { ok: true, say: `${long(s.v)} m = ${fi(nm)} nm ja 1 600 000 000 W = 1,6 GW.` }
    )
  },
  solve: (s) => ({ ...s, k: -9, nano: fi(s.v * 1e9), giga: '1,6' }),
  vary: (n) => ({ v: [9e-8, 3e-7, 2.5e-8][(n - 1) % 3], k: 0 }),
  after: (s) =>
    `Etuliitteen tilalle voi aina kirjoittaa sen kertoimen:\n\n$$${tex(s.v * 1e9)}\\ \\mathrm{nm}=${tex(s.v * 1e9)}\\cdot10^{-9}\\ \\mathrm m$$\n\nNiin teet myös laskuissa: vaihda ensin etuliite potenssiksi ja laske sitten. Varo virhettä: pieni **m** on milli, mutta iso **M** on mega. Ne eroavat miljardikertaisesti.`,
  limits: { v: [1e-9, 1e-6], k: [-12, 3] },
})

// ------------------------------------------------------------------ 3 · km/h
type Second = { v: number; ran: boolean; far: string; sm: string; kaava: string }
function SecondScene({ s, set, solved }: SceneProps<Second>) {
  const m = { v0: s.v / 3.6, legs: [{ a: 0, T: 1 }] }
  const run = useRun({ end: 1, at: s.ran ? 1 : 0, rate: 0.25, onEnd: () => set({ ran: true }) })
  return (
    <>
      <RoadStrip m={m} t={run.t} max={32} step={4} every={1} label={`Auto ajaa ${fi(s.v)} kilometriä tunnissa. Kuvassa on tie, jossa on merkki neljän metrin välein.`} />
      <RunBar run={run} digits={2} step={0.1} />
      <Readings items={[{ label: 'Nopeusmittari', value: `${fi(s.v)} km/h` }, { label: 'Sama nopeus', value: solved ? `${fi(s.v / 3.6)} m/s` : '? m/s', tone: 'v' }]} />
    </>
  )
}
const second = step<Second>({
  text: 'Nopeusmittari näyttää kilometrejä tunnissa. Laskuissa tarvitaan metrejä sekunnissa. Kuinka monta metriä auto kulkee yhdessä sekunnissa?',
  start: { v: 72, ran: false, far: '', sm: '', kaava: '' },
  tasks: [
    { text: 'Aja koe: se kestää yhden sekunnin.', done: (s) => s.ran },
    { text: 'Kuinka pitkälle auto pääsi?', key: 'far', unit: 'm' },
    { text: 'Muunna 90 km/h yksikköön m/s.', key: 'sm', unit: 'm/s' },
    { text: 'Tee [[yksikkötarkastelu]]: nopeuden $v$ yksikkö on m/s ja ajan $t$ yksikkö s. Mikä kaava voi antaa matkan $s$?', key: 'kaava', options: [['jako', '$s=\\frac vt$'], ['tulo', '$s=vt$'], ['toisin', '$s=\\frac tv$']] },
  ],
  Scene: SecondScene,
  hint: 'Kilometri on 1000 metriä ja tunti 3600 sekuntia. Jaa siis luvulla 3600 : 1000 = 3,6.',
  check: (s) => {
    if (!s.ran) return { ok: false, say: 'Käynnistä koe ja odota, että sekunti on kulunut.' }
    const x = s.v / 3.6
    return (
      first(
        wrongNumber(s.far, x, 0.5, { at: 'far', unit: 'm', empty: 'Lue auton paikka tien reunasta.', far: 'Auton keskikohdan alla on viiva. Minkä luvun kohdalla se on?', usual: [[s.v, 'Tämä on kilometrejä tunnissa. Lue tieltä, kuinka monta metriä auto kulki.']] }),
        wrongNumber(s.sm, 25, 0.05, {
          at: 'sm',
          unit: 'm/s',
          empty: `Auto kulki ${fi(x)} metriä sekunnissa, kun mittari näytti ${fi(s.v)} km/h. Laske samalla tavalla nopeus 90 km/h.`,
          far: '90 km/h on 90 000 metriä 3600 sekunnissa.',
          usual: [
            [324, 'Kerroit luvulla 3,6. Voiko auto kulkea 324 metriä sekunnissa?', 1],
            [1500, 'Jaoit minuuteilla. Tunnissa on 3600 sekuntia.', 1],
            [0.025, 'Tämä on kilometrejä sekunnissa. Muunna vielä metreiksi.', 0.001],
          ],
        }),
        wrongChoice(s.kaava, 'tulo', { at: 'kaava', empty: 'Laske yksiköillä: minkä kaavan tulos on metrejä?', wrong: { jako: 'Yksikkö olisi (m/s)/s eli m/s². Se ei ole matkan yksikkö.', toisin: 'Yksikkö olisi s/(m/s) eli s²/m. Se ei ole matkan yksikkö.' } }),
      ) ?? { ok: true, say: `${fi(s.v)} km/h = ${fi(x)} m/s ja 90 km/h = 25 m/s.` }
    )
  },
  solve: (s) => ({ ...s, ran: true, far: fi(s.v / 3.6), sm: '25', kaava: 'tulo' }),
  vary: (n) => ({ v: [54, 108, 36][(n - 1) % 3] }),
  after: (s) =>
    `Vaihda yksiköiden tilalle niiden arvot:\n\n$$${tex(s.v)}\\ \\frac{\\mathrm{km}}{\\mathrm h}=${tex(s.v)}\\cdot\\frac{1000\\ \\mathrm m}{3600\\ \\mathrm s}=\\frac{${tex(s.v)}}{3{,}6}\\ \\frac{\\mathrm m}{\\mathrm s}=${tex(s.v / 3.6)}\\ \\frac{\\mathrm m}{\\mathrm s}$$\n\nKun muunnat km/h → m/s, **jaa** luvulla 3,6. Toiseen suuntaan kerro.\n\nYksiköillä voi laskea kuten luvuilla: $\\frac{\\mathrm m}{\\mathrm s}\\cdot\\mathrm s=\\mathrm m$. Yksikkötarkastelu paljastaa väärän kaavan, mutta se ei todista, että kaava on oikein.`,
  limits: { v: [18, 115] },
})

// ------------------------------------------------------------------ 4 · squares and cubes
type Pieces = { n: number; solid: 'square' | 'cube'; guess: string; cube: string; area: string }
function PiecesScene({ s, set, solved }: SceneProps<Pieces>) {
  const free = solved || !!s.guess
  const n = s.n
  const cube = s.solid === 'cube'
  const count = cube ? n ** 3 : n ** 2
  const side = fi(10 / n, 10 % n ? 1 : 0)
  return (
    <>
      <div className="sim-row">
        <Toggle label="Kuvio" value={s.solid} options={[['square', 'neliö'], ['cube', 'kuutio']]} onPick={(solid) => set({ solid })} disabled={!free} />
      </div>
      <Stage height={284} label={`${cube ? 'Kuutio' : 'Neliö'}, jonka reuna on 1 desimetri. Reuna on jaettu ${n} osaan, joten paloja on ${free ? count : 'tuntematon määrä'}.`}>
        {(w, h) => {
          const a = Math.min(200, w - 120, (h - 44) / (cube ? 1.36 : 1))
          const d = cube ? a * 0.36 : 0
          const [x, y] = [(w - a - d) / 2, (h - 26 - a - d) / 2 + d]
          const lines = Array.from({ length: n - 1 }, (_, i) => ((i + 1) * a) / n)
          return (
            <>
              <rect x={x} y={y} width={a} height={a} fill="color-mix(in srgb, var(--c-v) 16%, var(--surface))" stroke="var(--c-v)" strokeWidth={2} />
              {cube && (
                <>
                  <path d={`M${x} ${y}l${d} ${-d}h${a}l${-d} ${d}z`} fill="color-mix(in srgb, var(--c-v) 28%, var(--surface))" stroke="var(--c-v)" strokeWidth={2} strokeLinejoin="round" />
                  <path d={`M${x + a} ${y}l${d} ${-d}v${a}l${-d} ${d}z`} fill="color-mix(in srgb, var(--c-v) 40%, var(--surface))" stroke="var(--c-v)" strokeWidth={2} strokeLinejoin="round" />
                </>
              )}
              <path d={lines.map((u) => `M${x + u} ${y}v${a}M${x} ${y + u}h${a}${cube ? `M${x + u} ${y}l${d} ${-d}M${x + a} ${y + u}l${d} ${-d}M${x + (u * d) / a} ${y - (u * d) / a}h${a}v0M${x + a + (u * d) / a} ${y - (u * d) / a}v${a}` : ''}`).join('')} stroke="var(--c-v)" strokeWidth={1} opacity={0.75} fill="none" />
              {n > 1 && <rect x={x} y={y + a - a / n} width={a / n} height={a / n} fill="var(--c-mu)" opacity={0.85} />}
              <text className="sim-small strong" x={x + a / 2} y={y + a + 20} textAnchor="middle">
                1 dm = 10 cm
              </text>
            </>
          )
        }}
      </Stage>
      <Slider label="Reuna jaettu osiin" value={n} min={1} max={10} disabled={!free} {...moves(set, 'n')} />
      <Readings
        items={[
          { label: 'Yhden palan reuna', value: `${side} cm` },
          { label: 'Paloja', value: !free ? '?' : cube ? (solved || n < 10 ? `${n} · ${n} · ${n} = ${fi(count)}` : `${n} · ${n} · ${n}`) : `${n} · ${n} = ${count}` },
        ]}
      />
      {!free && <p className="muted small">Ennusta ensin. Sitten voit jakaa neliön paloiksi.</p>}
    </>
  )
}
const pieces = step<Pieces>({
  text: 'Yksi desimetri on kymmenen senttimetriä. Mutta kuinka monta pientä neliötä mahtuu isoon neliöön, jonka reuna on yksi desimetri?',
  start: { n: 1, solid: 'square', guess: '', cube: '', area: '' },
  tasks: [
    { text: 'Ennusta: kuinka monta neliösenttimetriä (cm²) on yhdessä neliödesimetrissä (dm²)?', key: 'guess', options: [['10', '10'], ['100', '100'], ['1000', '1000']], lock: (s) => s.n > 1 },
    { text: 'Jaa neliön reuna kymmeneen osaan ja tarkista.', done: (s) => s.n === 10 },
    { text: 'Vaihda kuutio. Kuinka monta kuutiosenttimetriä (cm³) on yhdessä kuutiodesimetrissä (dm³)?', key: 'cube', unit: 'cm³' },
    { text: 'Muunna 350 cm² neliömetreiksi.', key: 'area', unit: 'm²' },
  ],
  Scene: PiecesScene,
  hint: 'Metri on 100 cm. Neliömetrissä on siis 100 riviä, ja jokaisella rivillä on 100 pientä neliötä.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (s.n !== 10) return { ok: false, say: 'Jaa reuna kymmeneen osaan. Silloin yhden palan reuna on tasan 1 cm.' }
    return (
      first(
        wrongNumber(s.cube, 1000, 0.5, {
          at: 'cube',
          unit: 'cm³',
          empty: 'Neliössä on 10 · 10 = 100 palaa. Kuutiossa on kymmenen tällaista kerrosta.',
          far: 'Kuutiossa on kymmenen kerrosta, ja yhdessä kerroksessa on 100 palaa.',
          usual: [[100, 'Tämä on vain yksi kerros. Kuinka monta kerrosta kuutiossa on?'], [30, 'Pituus, leveys ja korkeus kerrotaan keskenään, niitä ei lasketa yhteen.']],
        }),
        wrongNumber(s.area, 0.035, 0.00002, {
          at: 'area',
          unit: 'm²',
          empty: 'Kuutio on oikein. Mieti sitten: kuinka monta neliösenttimetriä on yhdessä neliömetrissä?',
          far: 'Yhdessä neliömetrissä on 100 · 100 = 10 000 cm².',
          usual: [
            [3.5, 'Jaoit luvulla 100. Se on pituuden kerroin. Pinta-alassa kerroin korotetaan toiseen.', 0.001],
            [0.35, 'Jaoit luvulla 1000. Pinta-alan kerroin on 100 · 100.', 0.001],
            [3500000, 'Kerroit. Neliömetri on suurempi kuin neliösenttimetri, joten niitä mahtuu vähemmän.', 1],
          ],
        }),
      ) ?? { ok: true, say: `Neliössä on 100 palaa ja kuutiossa 1000.${s.guess === '100' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, n: 10, solid: 'cube', guess: s.guess || '100', cube: '1000', area: '0,035' }),
  after:
    'Myös kerroin korotetaan potenssiin:\n\n$$1\\ \\mathrm{dm^2}=(10\\ \\mathrm{cm})^2=100\\ \\mathrm{cm^2}$$\n\n$$1\\ \\mathrm{dm^3}=(10\\ \\mathrm{cm})^3=1000\\ \\mathrm{cm^3}$$\n\n$$350\\ \\mathrm{cm^2}=350\\cdot(10^{-2}\\ \\mathrm m)^2=350\\cdot10^{-4}\\ \\mathrm{m^2}=0{,}035\\ \\mathrm{m^2}$$\n\nVaro virhettä: 1 cm² ei ole 0,01 m². Se on 0,0001 m². Kuutiodesimetrillä on arjessa toinen nimi: litra.',
  limits: { n: [1, 10] },
})

// ------------------------------------------------------------------ 5 · density
type Stone = { m: number; V: number; wet: boolean; vol: string; rho: string; what: string }
const WATER = 50
const STUFF: [string, string, number, string][] = [
  ['lasi', 'lasi (2,5 g/cm³)', 2.5, 'lasia'],
  ['graniitti', 'graniitti (2,7 g/cm³)', 2.7, 'graniittia'],
  ['rauta', 'rauta (7,9 g/cm³)', 7.9, 'rautaa'],
  ['lyijy', 'lyijy (11,3 g/cm³)', 11.3, 'lyijyä'],
]
const stuffOf = (s: Stone) => STUFF.reduce((a, b) => (Math.abs(b[2] - s.m / s.V) < Math.abs(a[2] - s.m / s.V) ? b : a))

function StoneScene({ s, set, solved }: SceneProps<Stone>) {
  const level = WATER + (s.wet ? s.V : 0)
  return (
    <>
      <Stage height={286} label={`Vaaka näyttää, että palan massa on ${fi(s.m)} grammaa. Mittalasissa on vettä ${level} millilitran kohtaan asti.${s.wet ? ' Pala on vedessä.' : ' Pala on vaa’alla.'}`}>
        {(w, h) => {
          const cx = w * 0.7
          const [bottom, top] = [h - 34, 26]
          const Y = (ml: number) => bottom - (ml / 100) * (bottom - top)
          const half = 36
          const r = 9 + 5.2 * Math.cbrt(s.V)
          const sx = w * 0.27
          const pan = h - 92
          const [px, py] = s.wet ? [cx, bottom - r * 0.72] : [sx, pan - r * 0.72 - 4]
          return (
            <>
              <path className="sim-lab-glass" d={`M${cx - half} ${top - 10}V${bottom}h${half * 2}V${top - 10}`} />
              <rect x={cx - half + 1.5} y={Y(level)} width={half * 2 - 3} height={bottom - Y(level) - 1.5} fill="var(--c-v)" opacity={0.28} />
              <path d={`M${cx - half + 1.5} ${Y(level)}h${half * 2 - 3}`} stroke="var(--c-v)" strokeWidth={2.4} />
              {Array.from({ length: 51 }, (_, i) => i * 2).map((ml) => (
                <path key={ml} d={`M${cx + half} ${Y(ml)}h${ml % 10 ? -8 : -16}`} stroke="var(--sim-ink)" strokeWidth={ml % 10 ? 1 : 1.8} />
              ))}
              {[0, 20, 40, 60, 80, 100].map((ml) => (
                <text key={ml} className="sim-small" x={cx + half + 6} y={Y(ml) + 4}>
                  {ml}
                  {ml === 100 ? ' ml' : ''}
                </text>
              ))}
              <path d={`M${sx - 58} ${pan}h116M${sx - 40} ${pan}l-10 16h100l-10-16`} stroke="var(--text-2)" strokeWidth={3} fill="var(--surface)" strokeLinejoin="round" />
              <rect x={sx - 56} y={pan + 16} width={112} height={40} rx={6} fill="var(--surface)" stroke="var(--text-2)" strokeWidth={2} />
              <text className="sim-small strong" x={sx} y={pan + 42} textAnchor="middle" fontSize={17}>
                {s.wet ? '0' : fi(s.m)} g
              </text>
              <g transform={`translate(${px.toFixed(1)} ${py.toFixed(1)}) scale(${r.toFixed(2)})`}>
                <path d="M-.95 .1L-.7-.5 -.1-.72 .6-.55 .97 .05 .7 .62 -.1 .72 -.7 .6z" fill="#8b8f97" stroke="#565b64" strokeWidth={0.08} strokeLinejoin="round" />
                <path d="M-.7-.5L-.15-.1 .6-.55M-.15-.1L-.1 .72" stroke="#565b64" strokeWidth={0.05} fill="none" />
              </g>
            </>
          )
        }}
      </Stage>
      <div className="sim-row">
        <button type="button" className="btn small" onClick={() => set({ wet: !s.wet })}>
          {s.wet ? 'Nosta pala takaisin vaa’alle' : 'Upota pala veteen'}
        </button>
      </div>
      <Fixed items={[`palan massa ${fi(s.m)} g`, `vettä alussa ${WATER} ml`, '1 ml = 1 cm³']} />
      {solved && <Readings items={[{ label: 'Tiheys', value: `${fi(s.m)} g : ${fi(s.V)} cm³ = ${fi(s.m / s.V, 1)} g/cm³` }]} />}
    </>
  )
}
const stone = step<Stone>({
  text: 'Rauta tuntuu raskaalta ja puu kevyeltä, vaikka palat ovat yhtä suuria. Syy on [[tiheys]]: kuinka paljon massaa on yhdessä tilavuuden yksikössä. Tämä pala on epäsäännöllinen, joten sen tilavuutta ei voi mitata viivaimella.',
  start: { m: 65, V: 24, wet: false, vol: '', rho: '', what: '' },
  tasks: [
    { text: 'Upota pala veteen ja katso vedenpintaa.', done: (s) => s.wet || !!s.vol.trim() },
    { text: 'Kuinka suuri palan tilavuus on?', key: 'vol', unit: 'cm³' },
    { text: 'Laske palan tiheys: massa jaettuna tilavuudella.', key: 'rho', unit: 'g/cm³' },
    { text: 'Mitä ainetta pala on?', key: 'what', options: STUFF.map(([v, label]) => [v, label]) },
  ],
  Scene: StoneScene,
  hint: 'Pala vie veden paikan. Vedenpinta nousee juuri niin monta millilitraa, kuin palan tilavuus on.',
  check: (s) => {
    const rho = s.m / s.V
    const [what, , right, some] = stuffOf(s)
    return (
      first(
        !s.wet && !s.vol.trim() && { ok: false, say: 'Upota pala veteen. Kuinka paljon vedenpinta nousee?' },
        wrongNumber(s.vol, s.V, 1, {
          at: 'vol',
          unit: 'cm³',
          empty: 'Vertaa vedenpintaa ennen ja nyt. Yhden pienen välin koko on 2 ml.',
          far: `Vesi oli alussa ${WATER} ml:n kohdalla. Mihin se nousi?`,
          usual: [[WATER + s.V, 'Tämä on veden ja palan tilavuus yhteensä. Kuinka paljon pinta **nousi**?', 1.2], [WATER, 'Tämä on veden tilavuus. Kuinka paljon pinta nousi?']],
        }),
        wrongNumber(s.rho, rho, rho * 0.05, {
          at: 'rho',
          unit: 'g/cm³',
          empty: `Tilavuus on oikein. Jaa massa ${fi(s.m)} g tilavuudella.`,
          far: `Massa on ${fi(s.m)} g ja tilavuus ${fi(s.V)} cm³. Kuinka monta grammaa on yhdessä kuutiosenttimetrissä?`,
          usual: [
            [s.V / s.m, 'Jaoit väärin päin. Tiheys on massa jaettuna tilavuudella.', (s.V / s.m) * 0.05],
            [s.m / (WATER + s.V), 'Käytit veden ja palan yhteistä tilavuutta. Tarvitset vain palan tilavuuden.', 0.04],
            [s.m * s.V, 'Kerroit massan ja tilavuuden. Tiheys on massa **jaettuna** tilavuudella.', 5],
          ],
        }),
        wrongChoice(s.what, what, { at: 'what', empty: 'Vertaa tulostasi aineiden tiheyksiin.', wrong: Object.fromEntries(STUFF.map(([v]) => [v, `Tuloksesi on noin ${fi(rho, 1)} g/cm³. Minkä aineen tiheys on lähimpänä?`])) }),
      ) ?? { ok: true, say: `Palan tiheys on ${fi(rho, 1)} g/cm³. Taulukon arvo on ${fi(right, 1)} g/cm³, joten pala on luultavasti ${some}.` }
    )
  },
  solve: (s) => ({ ...s, wet: true, vol: fi(s.V), rho: fi(s.m / s.V, 1), what: stuffOf(s)[0] }),
  vary: (n) => [{ m: 158, V: 20 }, { m: 55, V: 22 }, { m: 181, V: 16 }][(n - 1) % 3],
  after: (s) =>
    `Tiheyden tunnus on $\\rho$ (roo):\n\n$$\\rho=\\frac mV=\\frac{${tex(s.m)}\\ \\mathrm g}{${tex(s.V)}\\ \\mathrm{cm^3}}\\approx${tex(s.m / s.V, 1)}\\ \\frac{\\mathrm g}{\\mathrm{cm^3}}=${Math.round(Number((s.m / s.V).toFixed(1)) * 1000)}\\ \\frac{\\mathrm{kg}}{\\mathrm{m^3}}$$\n\nTiheys ei riipu palan koosta. Siksi siitä tunnistaa aineen.\n\nVeden tiheys on 1,0 g/cm³ eli 1000 kg/m³. Jos aineen tiheys on suurempi, pala uppoaa. Jos se on pienempi, pala kelluu.`,
  limits: { m: [10, 400], V: [4, 48] },
})

// ------------------------------------------------------------------ 6 · a model of the Earth and the Moon
type Moon = { ball: number; x: number; put: boolean; n: string; d: string }
const [EARTH, MOON, FAR] = [12800, 3500, 384000]
const modelFar = (s: { ball: number }) => ((FAR / EARTH) * s.ball) / 100
const strip = (s: { ball: number }) => modelFar(s) * 1.25

function MoonScene({ s, set, solved }: SceneProps<Moon>) {
  const long = strip(s)
  const right = modelFar(s)
  return (
    <>
      <Stage height={150} label={`Pienoismalli: Maa on ${fi(s.ball)} senttimetrin pallo. Kuu on nyt ${fi(s.x, 2)} metrin päässä.`}>
        {(w) => {
          const x0 = 26
          const px = (w - x0 - 26) / long
          const X = (m: number) => x0 + m * px
          const [re, rm] = [Math.max(4, (s.ball / 200) * px), Math.max(2.2, ((s.ball / 200) * MOON * px) / EARTH)]
          const by = long > 6 ? 2 : long > 3 ? 1 : 0.5
          return (
            <>
              <path d={`M${X(0)} 112H${X(long)}`} stroke="var(--text-2)" strokeWidth={1.6} />
              {Array.from({ length: Math.floor(long / by + 1e-6) + 1 }, (_, i) => i * by).map((m) => (
                <g key={m}>
                  <path d={`M${X(m)} 107v10`} stroke="var(--text-2)" strokeWidth={1.6} />
                  <text className="sim-small" x={X(m)} y={134} textAnchor="middle">
                    {fi(m, by < 1 ? 1 : 0)}
                    {m + by > long ? ' m' : ''}
                  </text>
                </g>
              ))}
              <path d={`M${X(0)} 62H${X(s.x)}`} stroke="var(--text-2)" strokeDasharray="3 5" />
              <circle cx={X(0)} cy={62} r={re} fill="#2f7fd1" />
              <text className="sim-small strong" x={X(0)} y={62 - re - 8} textAnchor="middle">
                Maa
              </text>
              {solved && (
                <g opacity={near(s.x, right, right * 0.03) ? 0 : 1}>
                  <circle cx={X(right)} cy={62} r={rm + 4} fill="none" stroke="var(--c-n)" strokeWidth={2} />
                </g>
              )}
              <circle cx={X(s.x)} cy={62} r={rm} fill="#b9b4a5" stroke="var(--text-2)" />
              <text className="sim-small strong" x={X(s.x)} y={62 - re - 8} textAnchor="middle">
                Kuu
              </text>
              <Sym x={X(s.x / 2)} y={94} s="d" anchor="middle" size={16}>
                = {fi(s.x, 2)} m
              </Sym>
            </>
          )
        }}
      </Stage>
      <Slider label="Kuun etäisyys mallissa" unit="m" value={s.x} min={0.1} max={Number(long.toFixed(1))} step={0.05} digits={2} onLive={(x) => set({ x, put: true }, true)} onDone={(x) => set({ x, put: true })} />
      <Readings items={[{ label: 'Maan halkaisija', value: `noin ${fi(EARTH)} km` }, { label: 'Kuun halkaisija', value: `noin ${fi(MOON)} km` }, { label: 'Kuun etäisyys Maasta', value: `${fi(FAR)} km` }]} />
      <Fixed items={[`mallissa Maa on ${fi(s.ball)} cm:n pallo`]} />
    </>
  )
}
const moon = step<Moon>({
  text: 'Avaruuden etäisyyksiä on vaikea kuvitella. Siksi tehdään [[pienoismalli]]: kaikki pituudet pienennetään samassa suhteessa. Mallissa Maa on pieni pallo. Kuinka kaukana Kuu silloin on?',
  start: { ball: 10, x: 0.5, put: false, n: '', d: '' },
  tasks: [
    { text: 'Arvaa ensin: siirrä Kuu paikkaan, joka näyttää oikealta.', done: (s) => s.put },
    { text: 'Kuinka monta Maan halkaisijaa mahtuu Maan ja Kuun väliin?', key: 'n', unit: '' },
    { text: 'Laske Kuun etäisyys mallissa.', key: 'd', unit: 'm' },
    { text: 'Siirrä Kuu oikeaan paikkaan.', done: (s) => near(s.x, modelFar(s), modelFar(s) * 0.03) },
  ],
  Scene: MoonScene,
  hint: 'Jaa Kuun etäisyys Maan halkaisijalla. Sama määrä palloja mahtuu väliin myös mallissa.',
  check: (s) => {
    if (!s.put) return { ok: false, say: 'Siirrä Kuuta liukusäätimellä. Arvaus saa olla väärä.' }
    const [n, d] = [FAR / EARTH, modelFar(s)]
    const v = first(
      wrongNumber(s.n, n, 0.6, { at: 'n', empty: `Jaa etäisyys ${fi(FAR)} km Maan halkaisijalla.`, far: `Etäisyys on ${fi(FAR)} km ja Maan halkaisija ${fi(EARTH)} km. Kuinka monta kertaa halkaisija mahtuu etäisyyteen?`, usual: [[FAR / MOON, 'Jaoit Kuun halkaisijalla. Tässä kysytään Maan halkaisijoita.', 1]] }),
      wrongNumber(s.d, d, d * 0.02, {
        at: 'd',
        unit: 'm',
        empty: `Väliin mahtuu ${fi(n)} Maata. Mallissa yksi Maa on ${fi(s.ball)} cm.`,
        far: `Mallissa väliin mahtuu ${fi(n)} palloa, ja yhden pallon halkaisija on ${fi(s.ball)} cm.`,
        usual: [[d * 100, 'Tämä on senttimetreinä. Kirjoita vastaus metreinä.', 1], [n, 'Tämä on pallojen määrä. Kerro se vielä yhden pallon halkaisijalla.', 0.1]],
      }),
    )
    if (v) return v
    if (!near(s.x, d, d * 0.03)) return { ok: false, say: `Lasku on oikein: ${fi(d, 1)} m. Siirrä Kuu sinne.` }
    return { ok: true, say: `Väliin mahtuu ${fi(n)} Maata. Mallissa Kuu on ${fi(d, 1)} metrin päässä.` }
  },
  solve: (s) => ({ ...s, x: Number(modelFar(s).toFixed(2)), put: true, n: '30', d: fi(modelFar(s), 1) }),
  vary: (n) => ({ ball: [20, 25, 5][(n - 1) % 3] }),
  after: (s) =>
    `Suhde säilyy mallissa samana:\n\n$$\\frac{${tex(FAR)}\\ \\mathrm{km}}{${tex(EARTH)}\\ \\mathrm{km}}=30$$\n\n$$d=30\\cdot${tex(s.ball / 100, s.ball % 10 ? 2 : 1)}\\ \\mathrm m=${tex(modelFar(s), 1)}\\ \\mathrm m$$\n\nUseimmat arvaavat Kuun liian lähelle, koska kirjojen kuvissa etäisyys ja koko on piirretty eri [[mittakaava|mittakaavassa]].`,
  limits: { ball: [1, 40], x: [0, 20] },
})

// ------------------------------------------------------------------ the end
const lesson: Lesson = {
  terms: TERMS['fy1-mittakaava'],
  steps: { koot: size, pilkku: comma, nopeus: second, neliot: pieces, tiheys: stone, kuu: moon },
  free: {
    text: 'Zoomaa atomin ytimestä Linnunrataan. Kokeile: missä kohdissa on pitkään tyhjää?',
    start: { E: 7 },
    Scene: ({ s, set }: SceneProps<{ E: number }>) => (
      <>
        <Zoom E={clamp(s.E, -15, 21)} marks height={360} />
        <Scale E={s.E} set={set} />
      </>
    ),
  },
  remember: [
    'Mittaustulos on lukuarvo kertaa yksikkö. Ilman yksikköä vastaus ei kerro mitään.',
    'Etuliite on kymmenen potenssi: kilo on $10^3$, milli $10^{-3}$, mikro $10^{-6}$ ja nano $10^{-9}$.',
    'km/h → m/s: jaa luvulla 3,6.',
    'Pinta-alassa kerroin korotetaan toiseen ja tilavuudessa kolmanteen potenssiin.',
    'Tiheys on massa jaettuna tilavuudella: $\\rho=\\frac mV$.',
  ],
  limits: 'Koot ovat suuruusluokkia: esimerkiksi virusten leveys vaihtelee noin 20 nanometristä yli 300 nanometriin. Kuun etäisyys on keskiarvo.',
}
export default lesson
