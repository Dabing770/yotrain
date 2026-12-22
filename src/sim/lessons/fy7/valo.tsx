import { about, clamp, fi, near, num, tex } from '../../format'
import { bundle, critical, heavyGlass, reflected, refract, speedIn } from '../../physics/optics'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, moves, Readings, RunBar, Slider, Toggle } from '../../player/Controls'
import { useRun } from '../../player/useRun'
import { MeasurePlot } from '../../scenes/bench'
import { BorderView, CrestView, FibreView, MirrorView, PoolView, PrismView } from '../../scenes/optics'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

const sin = (a: number) => Math.sin((a * Math.PI) / 180)
const Aim = ({ a, put, max = 85, disabled, label = 'Tulokulma' }: { a: number; put: (a: number, live?: boolean) => void; max?: number; disabled?: boolean; label?: string }) => (
  <Slider label={label} sym="α₁" unit="°" value={a} min={0} max={max} step={0.5} nudge={1} digits={1} disabled={disabled} onLive={(v) => put(v, true)} onDone={(v) => put(v)} />
)
const half = (a: number) => Math.round(a * 2) / 2

// ------------------------------------------------------------------ 1 · from where an angle is measured
type Mirror = { target: number; surface: number; a: number; t: string; hit: boolean; al: string; sum: string }
function MirrorScene({ s, set, solved }: SceneProps<Mirror>) {
  const known = solved || near(num(s.t, '°'), s.target, 2.1)
  const put = (a: number, live?: boolean) => {
    const v = clamp(half(a), 0, 84)
    set({ a: v, ...(live ? {} : { hit: s.hit || (known && near(v, s.target, 1.6)) }) }, live)
  }
  return (
    <>
      <MirrorView a={s.a} target={s.target} hidden={!known} onAim={known && !solved ? put : undefined} label={`Peili ja laser. Laser on ${fi(s.a, 1)} asteen kulmassa normaaliin. Juusto on ${fi(s.target)} asteen kohdalla toisella puolella.`} />
      <Aim a={s.a} put={put} disabled={!known || solved} />
      <Fixed items={['yksi väli asteikolla on 10°, normaali on 0°', `toinen säde: ${fi(s.surface)}° peilin pintaan nähden`]} />
    </>
  )
}
const mirrorStep = step<Mirror>({
  text: 'Valo osuu peiliin ja heijastuu. Fysiikassa kulmat mitataan aina **normaalista**, ei pinnasta. Heijastuslaki: [[tulokulma]] = heijastuskulma. Käytä tätä ja osu laserilla juustoon.',
  start: { target: 50, surface: 28, a: 15, t: '', hit: false, al: '', sum: '' },
  tasks: [
    { text: 'Lue asteikolta: missä kulmassa juusto on normaaliin nähden?', key: 't', unit: '°' },
    { text: 'Käännä laser niin, että heijastunut säde osuu juustoon.', done: (s) => s.hit },
    { text: 'Kuvan alla on toisen säteen kulma peilin pintaan. Kuinka suuri on sen tulokulma?', key: 'al', unit: '°' },
    { text: 'Kuinka suuri kulma on tämän säteen ja sen heijastuneen säteen välissä?', key: 'sum', unit: '°' },
  ],
  Scene: MirrorScene,
  hint: 'Pinnan ja normaalin välillä on 90°. Tuleva ja heijastunut säde ovat normaalin eri puolilla.',
  check: (s) => {
    const a = 90 - s.surface
    return (
      first(
        wrongNumber(s.t, s.target, 2.1, { at: 't', unit: '°', empty: 'Laske välit normaalista juustoon. Yksi väli on 10°.', far: 'Normaali on 0° ja peilin pinta 90°. Laske välit normaalista.', usual: [[90 - s.target, 'Mittasit peilin pinnasta. Mittaa normaalista.', 3]] }),
        !s.hit && { ok: false, say: 'Luit kulman oikein. Mihin kulmaan laser pitää laittaa, jotta säde heijastuu sinne?' },
        wrongNumber(s.al, a, 0.6, { at: 'al', unit: '°', empty: 'Pinnan ja normaalin välillä on 90°.', far: `Laske 90° − ${fi(s.surface)}°.`, usual: [[s.surface, 'Tämä on kulma pintaan. Tulokulma mitataan normaalista.', 0.6]] }),
        wrongNumber(s.sum, 2 * a, 1, { at: 'sum', unit: '°', empty: 'Laske tulokulma ja heijastuskulma yhteen.', far: 'Molemmat kulmat ovat yhtä suuret. Laske ne yhteen.', usual: [[2 * s.surface, 'Laskit pinnasta mitatut kulmat yhteen. Käytä tulokulmaa.', 1], [a, 'Tämä on vain toinen kulma. Laske molemmat yhteen.', 1]] }),
      ) ?? { ok: true, say: `Tulokulma on ${fi(a)}°, ja säteiden välinen kulma on ${fi(2 * a)}°.` }
    )
  },
  solve: (s) => ({ ...s, t: fi(s.target), a: s.target, hit: true, al: fi(90 - s.surface), sum: fi(180 - 2 * s.surface) }),
  vary: (n) => [{ target: 40, surface: 22, a: 65 }, { target: 65, surface: 41, a: 20 }, { target: 35, surface: 17, a: 60 }][(n - 1) % 3],
  after: (s) =>
    `$$\\alpha=90^\\circ-${tex(s.surface)}^\\circ=${tex(90 - s.surface)}^\\circ$$\n\nPeili on sileä: kaikki säteet heijastuvat järjestyksessä. Paperin pinta on epätasainen. Siinäkin heijastuslaki toimii jokaisessa kohdassa, mutta säteet lähtevät eri suuntiin. Siksi paperista ei näe kuvaansa.`,
  limits: { target: [25, 75], surface: [10, 60], a: [0, 84] },
})

// ------------------------------------------------------------------ 2 · the index from measurements
type Pair = { a: number; b: number }
type Snell = { n: number; name: string; a: number; list: Pair[]; line: number; guess: string; fit: boolean; v: string }
const enough = (list: Pair[]) => list.length >= 4 && list[list.length - 1].a - list[0].a >= 35
function SnellScene({ s, set, solved }: SceneProps<Snell>) {
  const b = refract(s.a, 1, s.n)
  const put = (a: number, live?: boolean) => set({ a: clamp(half(a), 0, 85) }, live)
  const add = () => set({ list: [...s.list.filter((p) => Math.abs(p.a - s.a) > 0.6), { a: s.a, b: Math.round(b * 10) / 10 }].sort((p, q) => p.a - q.a).slice(-8) })
  const free = !!s.guess && !solved
  return (
    <>
      <BorderView a={s.a} n1={1} n2={s.n} name1="ilma" name2={s.name} secret={!s.guess} onAim={free ? put : undefined} height={280} label={`Valo tulee ilmasta aineeseen ${s.name}. Tulokulma on ${fi(s.a, 1)} astetta.${s.guess ? ` Taitekulma on ${fi(b, 1)} astetta.` : ''}`} />
      <Aim a={s.a} put={put} disabled={!free} />
      <div className="sim-row spread">
        <button type="button" className="btn small" disabled={!free || s.a < 5} onClick={add}>
          Tallenna kulmat
        </button>
        <span className="muted small">{s.list.length} mittausta</span>
      </div>
      <Readings items={[{ label: 'Tulokulma α₁', value: `${fi(s.a, 1)}°` }, { label: 'Taitekulma α₂', value: s.guess ? `${fi(b, 1)}°` : '?' }, { label: 'Suoran kulmakerroin', value: fi(s.line, 2), tone: 'v' }]} />
      <MeasurePlot
        x={{ max: 0.8, sym: 'sin α₂', unit: '', digits: 1, ticks: [0, 0.2, 0.4, 0.6, 0.8] }}
        y={{ max: 1.05, sym: 'sin α₁', unit: '', digits: 1, ticks: [0, 0.2, 0.4, 0.6, 0.8, 1] }}
        points={s.list.map((p) => [sin(p.b), sin(p.a)] as [number, number])}
        line={s.line}
        onLine={free ? (k, live) => set({ line: clamp(k, 0.8, 3), ...(live ? {} : { fit: s.fit || (enough(s.list) && about(k, s.n, 0.025)) }) }, live) : undefined}
        height={236}
        label={`Kuvaaja: tulokulman sini taitekulman sinin funktiona. Suoran kulmakerroin on ${fi(s.line, 2)}.`}
      />
      <Slider label="Suoran kulmakerroin" value={Math.round(clamp(s.line, 0.8, 3) * 100) / 100} min={0.8} max={3} step={0.01} digits={2} disabled={!free} onLive={(k) => set({ line: k }, true)} onDone={(k) => set({ line: k, fit: s.fit || (enough(s.list) && about(k, s.n, 0.025)) })} />
    </>
  )
}
const snell = step<Snell>({
  text: 'Valo tulee ilmasta toiseen aineeseen. Suunta muuttuu rajalla: tämä on [[taittuminen]]. Taittumislaki: $n_1\\sin\\alpha_1=n_2\\sin\\alpha_2$. Ilman [[taitekerroin]] on 1,00. Kun piirrät $\\sin\\alpha_1$ suureen $\\sin\\alpha_2$ funktiona, kulmakerroin on aineen taitekerroin.',
  start: { n: 1.59, name: 'muovi', a: 30, list: [], line: 1, guess: '', fit: false, v: '' },
  tasks: [
    {
      text: 'Ennusta: valo tulee ilmasta tiheämpään aineeseen. Mihin suuntaan se taittuu?',
      key: 'guess',
      options: [
        ['to', 'kohti normaalia'],
        ['from', 'poispäin normaalista'],
        ['on', 'Se jatkaa suoraan.'],
      ],
      lock: (s) => s.list.length > 1,
    },
    { text: 'Vedä laseria. Tallenna ainakin neljä kulmaparia, pieniä ja suuria kulmia.', done: (s) => enough(s.list) },
    { text: 'Käännä suora pisteiden läpi. Mikä on aineen taitekerroin?', done: (s) => s.fit },
    { text: 'Laske valon nopeus aineessa. Kirjoita vain luku ennen kymmenpotenssia $10^8$.', key: 'v', unit: '· 10⁸ m/s' },
  ],
  Scene: SnellScene,
  hint: 'Taitekerroin kertoo, kuinka paljon hitaammin valo kulkee: n = c/v. Valonnopeus on 3,00 · 10⁸ m/s.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!enough(s.list)) return { ok: false, say: s.list.length < 4 ? `Mittauksia on ${s.list.length}. Tallenna ainakin neljä.` : 'Mittaa myös pienellä ja suurella tulokulmalla.' }
    if (!s.fit) return { ok: false, say: s.line < s.n ? 'Suora on pisteiden alapuolella. Tee siitä jyrkempi.' : 'Suora on pisteiden yläpuolella. Tee siitä loivempi.' }
    const v = speedIn(s.n) / 1e8
    return (
      first(
        wrongNumber(s.v, v, v * 0.03, {
          at: 'v',
          unit: '10⁸ m/s',
          empty: 'Laske v = c/n.',
          far: `Jaa 3,00 · 10⁸ m/s taitekertoimella ${fi(s.n, 2)}.`,
          usual: [[3 * s.n, 'Valo kulkee aineessa hitaammin kuin tyhjiössä. Jaa, älä kerro.', 0.1]],
        }),
      ) ?? { ok: true, say: `Taitekerroin on noin ${fi(s.n, 2)}, ja valon nopeus aineessa on ${fi(v, 2)} · 10⁸ m/s.${s.guess === 'to' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'to', list: [15, 30, 50, 70].map((a) => ({ a, b: Math.round(refract(a, 1, s.n) * 10) / 10 })), a: 50, line: s.n, fit: true, v: fi(speedIn(s.n) / 1e8, 2) }),
  vary: (n) => [{ n: 1.77, name: 'safiiri' }, { n: 1.46, name: 'kvartsi' }, { n: 1.36, name: 'etanoli', a: 40 }][(n - 1) % 3],
  after: (s) =>
    `$$\\frac{\\sin\\alpha_1}{\\sin\\alpha_2}=n\\approx${tex(s.n, 2)}$$\n\n$$v=\\frac cn=\\frac{3{,}00\\cdot10^8\\ \\mathrm{\\frac ms}}{${tex(s.n, 2)}}\\approx${tex(speedIn(s.n) / 1e8, 2)}\\cdot10^8\\ \\mathrm{\\frac ms}$$\n\n- Tiheämpään aineeseen (suurempi $n$): kohti normaalia.\n- Harvempaan aineeseen (pienempi $n$): poispäin normaalista.\n\nJos valo tulee kohtisuorasti pintaan ($\\alpha_1=0$), se ei käänny ollenkaan. Nopeus muuttuu silloinkin.\n\nSiksi kynä näyttää vesilasissa katkenneelta: valo kääntyy, kun se tulee vedestä silmään.`,
  limits: { n: [1.2, 2.5], a: [0, 85], line: [0.8, 3] },
})

// ------------------------------------------------------------------ 3 · what stays and what changes
type Slow = { n: number; name: string; a: number; nm: number; guess: string; ran: boolean; b: string; lam: string }
function SlowScene({ s, set }: SceneProps<Slow>) {
  const run = useRun({ end: 6, rate: 1, onEnd: () => set({ ran: true }) })
  return (
    <>
      <CrestView a={s.a} n={s.n} t={run.t} name={s.name} label={`Valoaalto tulee ilmasta aineeseen ${s.name}. Aineessa aallonharjat ovat lähempänä toisiaan.`} />
      <RunBar run={run} digits={1} unit="jaksoa" speak="jaksoa" disabled={!s.guess} />
      <p className="sim-caption">Viivat ovat aallonharjoja. Katsot aaltoa sivulta.</p>
      <Fixed items={[`tulokulma ${fi(s.a)}°`, `${s.name}: n = ${fi(s.n, 2)}`, `aallonpituus ilmassa ${fi(s.nm)} nm (${s.nm > 600 ? 'punainen' : s.nm > 500 ? 'vihreä' : 'sininen'})`]} />
    </>
  )
}
const slow = step<Slow>({
  text: 'Miksi valo kääntyy? Seuraa aallonharjoja. Harjan toinen pää tulee aineeseen ensin ja hidastuu. Toinen pää kulkee vielä ilmassa nopeasti. Siksi koko aalto kääntyy, kuin auto, jonka toinen pyörä menee hiekalle.',
  start: { n: 1.33, name: 'vesi', a: 55, nm: 650, guess: '', ran: false, b: '', lam: '' },
  tasks: [
    {
      text: 'Ennusta: mikä valossa ei muutu, kun se menee aineeseen?',
      key: 'guess',
      options: [
        ['v', 'nopeus'],
        ['lam', 'aallonpituus'],
        ['f', 'taajuus'],
      ],
      lock: (s) => s.ran,
    },
    { text: 'Aja koe loppuun. Laske, montako harjaa tulee rajalle ja montako lähtee.', done: (s) => s.ran },
    { text: 'Laske taitekulma.', key: 'b', unit: '°' },
    { text: 'Laske aallonpituus aineessa.', key: 'lam', unit: 'nm' },
  ],
  Scene: SlowScene,
  hint: 'Taittumislaki: sin α₂ = sin α₁ : n, kun valo tulee ilmasta. Aallonpituus aineessa on λ : n.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.ran) return { ok: false, say: 'Aja koe loppuun ja seuraa yhtä aallonharjaa rajan yli.' }
    const b = refract(s.a, 1, s.n)
    const lam = s.nm / s.n
    return (
      first(
        wrongNumber(s.b, b, 0.6, {
          at: 'b',
          unit: '°',
          empty: 'Ratkaise sin α₂ taittumislaista.',
          far: `sin α₂ = sin ${fi(s.a)}° : ${fi(s.n, 2)} = ${fi(sin(b), 3)}. Käytä sitten käänteistä siniä.`,
          usual: [
            [s.a / s.n, 'Kulmat eivät ole verrannollisia. Käytä sinejä.', 0.7],
            [90 - b, 'Tämä on kulma pintaan. Taitekulma mitataan normaalista.', 0.6],
            [sin(b), 'Tämä on sin α₂. Laske vielä kulma.', 0.01],
          ],
        }),
        wrongNumber(s.lam, lam, lam * 0.015, { at: 'lam', unit: 'nm', empty: 'Nopeus pienenee, mutta taajuus ei muutu. Mitä tapahtuu aallonpituudelle?', far: `Jaa ${fi(s.nm)} nm taitekertoimella ${fi(s.n, 2)}.`, usual: [[s.nm * s.n, 'Aallonpituus lyhenee aineessa. Jaa, älä kerro.', 8]] }),
      ) ?? { ok: true, say: `Taitekulma on ${fi(b, 1)}° ja aallonpituus ${fi(lam)} nm. Taajuus ei muutu: yhtä monta harjaa tulee ja lähtee.${s.guess === 'f' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'f', ran: true, b: fi(refract(s.a, 1, s.n), 1), lam: fi(s.nm / s.n) }),
  vary: (n) => [{ n: 1.52, name: 'lasi', a: 48, nm: 532 }, { n: 1.33, name: 'vesi', a: 68, nm: 470 }, { n: 1.59, name: 'muovi', a: 60, nm: 650 }][(n - 1) % 3],
  after: (s) =>
    `$$\\sin\\alpha_2=\\frac{\\sin${tex(s.a)}^\\circ}{${tex(s.n, 2)}}\\approx${tex(sin(refract(s.a, 1, s.n)), 3)}\\quad\\Rightarrow\\quad\\alpha_2\\approx${tex(refract(s.a, 1, s.n), 1)}^\\circ$$\n\n$$\\lambda_2=\\frac{\\lambda}{n}=\\frac{${tex(s.nm)}\\ \\mathrm{nm}}{${tex(s.n, 2)}}\\approx${tex(s.nm / s.n)}\\ \\mathrm{nm}$$\n\nMuuttuuko valon **väri**? Ei muutu. Silmä tunnistaa värin taajuudesta, ja taajuus on sama. Sukeltaja näkee punaisen laserin punaisena myös veden alla.`,
  limits: { n: [1.2, 1.8], a: [30, 75], nm: [400, 700] },
})

// ------------------------------------------------------------------ 4 · light that cannot get out
type Limit = { n1: number; name: string; a: number; out: string; guess: string; over: boolean; crit: string; water: string; tried: boolean }
const OUT: { [k: string]: number } = { ilma: 1, vesi: 1.33 }
const limitOf = (s: Pick<Limit, 'n1' | 'out'>) => critical(s.n1, OUT[s.out] ?? 1)
function LimitScene({ s, set, solved }: SceneProps<Limit>) {
  const n2 = OUT[s.out] ?? 1
  const b = refract(s.a, s.n1, n2)
  const free = !!s.guess && !solved
  const known = solved || about(num(s.crit, '°'), critical(s.n1, 1), 0.015)
  const put = (a: number, live?: boolean) => {
    const v = clamp(half(a), 0, 85)
    set({ a: v, ...(live ? {} : { over: s.over || (s.out === 'ilma' && v > critical(s.n1, 1)), tried: s.tried || (s.out === 'vesi' && v > critical(s.n1, 1)) }) }, live)
  }
  return (
    <>
      <BorderView a={s.a} n1={s.n1} n2={n2} name1={s.name} name2={s.out} under secret={!s.guess} onAim={free ? put : undefined} label={`Valo tulee ${s.name === 'lasi' ? 'lasista' : 'aineesta'} alhaalta rajalle. Tulokulma on ${fi(s.a, 1)} astetta. ${Number.isNaN(b) ? 'Kaikki valo heijastuu takaisin.' : `Taitekulma on ${fi(b, 1)} astetta.`}`} />
      <Aim a={s.a} put={put} disabled={!free} label={`Kulma aineessa`} />
      <div className="sim-row spread">
        <Toggle
          label="Ulkopuolella"
          value={s.out}
          options={[
            ['ilma', 'ilma'],
            ['vesi', 'vesi'],
          ]}
          disabled={!known || !s.water || solved}
          onPick={(v) => set({ out: v })}
        />
      </div>
      <Readings items={[{ label: 'Taitekulma', value: !s.guess ? '?' : Number.isNaN(b) ? 'ei taitu' : `${fi(b, 1)}°` }, { label: 'Valosta heijastuu', value: s.guess ? `${fi(100 * reflected(s.a, s.n1, n2))} %` : '?', tone: 'v' }]} />
      <Fixed items={[`${s.name}: n = ${fi(s.n1, 2)}`, 'ilma: n = 1,00', 'vesi: n = 1,33']} />
    </>
  )
}
const limit = step<Limit>({
  text: 'Nyt valo tulee tiheämmästä aineesta harvempaan. Se taittuu poispäin normaalista. Suurenna kulmaa vähitellen ja katso, mitä taittuneelle säteelle tapahtuu.',
  start: { n1: 1.62, name: 'lasi', a: 15, out: 'ilma', guess: '', over: false, crit: '', water: '', tried: false },
  tasks: [
    {
      text: 'Ennusta: tulokulma kasvaa koko ajan. Mitä lopulta tapahtuu?',
      key: 'guess',
      options: [
        ['out', 'Valo pääsee aina ulos.'],
        ['back', 'Kaikki valo heijastuu takaisin.'],
        ['stop', 'Valo pysähtyy rajalle.'],
      ],
      lock: (s) => s.over,
    },
    { text: 'Suurenna kulmaa, kunnes valo ei enää pääse ulos.', done: (s) => s.over },
    { text: 'Laske [[rajakulma]]: silloin taitekulma on 90°.', key: 'crit', unit: '°' },
    {
      text: 'Päättele: ilman tilalle tulee vettä. Mitä rajakulmalle tapahtuu?',
      key: 'water',
      options: [
        ['more', 'Se kasvaa.'],
        ['less', 'Se pienenee.'],
        ['same', 'Se ei muutu.'],
      ],
      lock: (s) => s.tried,
    },
    { text: 'Vaihda ulkopuolelle vesi. Kokeile kulmaa, joka on vähän suurempi kuin laskemasi rajakulma.', done: (s) => s.tried },
  ],
  Scene: LimitScene,
  hint: 'Rajakulmassa n₁ sin α = n₂ sin 90° = n₂. Siis sin α = n₂ : n₁.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.over) return { ok: false, say: 'Suurenna kulmaa, kunnes taittunut säde katoaa.' }
    const c = critical(s.n1, 1)
    return (
      first(
        wrongNumber(s.crit, c, c * 0.015, {
          at: 'crit',
          unit: '°',
          empty: 'Laske sin α = n₂ : n₁.',
          far: `sin α = 1,00 : ${fi(s.n1, 2)} = ${fi(1 / s.n1, 3)}. Käytä käänteistä siniä.`,
          usual: [
            [1 / s.n1, 'Tämä on rajakulman sini. Laske vielä kulma.', 0.01],
            [90 - c, 'Tämä on kulma pintaan. Rajakulma mitataan normaalista.', 0.6],
          ],
        }),
        wrongChoice(s.water, 'more', { at: 'water', empty: 'sin α = n₂ : n₁. Mitä tapahtuu, kun n₂ kasvaa?', wrong: { less: 'sin α = n₂ : n₁. Veden taitekerroin on suurempi kuin ilman. Kasvaako vai pieneneekö sini?', same: 'Rajakulma riippuu molemmista aineista. sin α = n₂ : n₁.' } }),
        !s.tried && { ok: false, say: `Vaihda ulkopuolelle vesi ja kokeile kulmaa, joka on vähän suurempi kuin ${fi(c)}°.` },
      ) ?? { ok: true, say: `Rajakulma ilmaan on ${fi(c, 1)}° ja veteen ${fi(critical(s.n1, 1.33), 1)}°. Sen yli tapahtuu kokonaisheijastus.${s.guess === 'back' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'back', over: true, crit: fi(critical(s.n1, 1), 1), water: 'more', tried: true, out: 'ilma', a: Math.ceil(critical(s.n1, 1)) + 4 }),
  vary: (n) => [{ n1: 1.77, name: 'safiiri' }, { n1: 1.59, name: 'muovi', a: 20 }, { n1: 2.42, name: 'timantti', a: 10 }][(n - 1) % 3],
  after: (s) =>
    `$$\\sin\\alpha_r=\\frac{n_2}{n_1}=\\frac{1{,}00}{${tex(s.n1, 2)}}\\quad\\Rightarrow\\quad\\alpha_r\\approx${tex(critical(s.n1, 1), 1)}^\\circ$$\n\n[[kokonaisheijastus|Kokonaisheijastus]] tapahtuu, kun\n\n1. valo tulee **suuremman** taitekertoimen aineesta ja\n2. tulokulma on suurempi kuin rajakulma.\n\nIlmasta veteen se ei ole koskaan mahdollinen.\n\nTimantin rajakulma on vain noin 24°. Siksi valo heijastuu sen sisällä monta kertaa, ja timantti kimaltaa.`,
  limits: { n1: [1.45, 2.5], a: [0, 85] },
})

// ------------------------------------------------------------------ 5 · light in a fibre
type Fibre = { n1: number; n2: number; a: number; turn: number; crit: string; leak: boolean; guess: string; bent: boolean; kept: boolean }
const lim = (s: Pick<Fibre, 'n1' | 'n2'>) => critical(s.n1, s.n2)
function FibreScene({ s, set, solved }: SceneProps<Fibre>) {
  const L = lim(s)
  const known = solved || near(num(s.crit, '°'), L, 0.7)
  const run = bundle(s.a, s.turn, L)
  const settle = (patch: Partial<Fibre>) => {
    const n = { ...s, ...patch }
    const r = bundle(n.a, n.turn, L)
    set({ ...patch, leak: s.leak || (n.turn === 0 && !r.through), kept: s.kept || (n.turn >= 20 && r.through), bent: s.bent || (!!s.guess && n.turn > 0 && !r.through && bundle(n.a, 0, L).through) })
  }
  return (
    <>
      <FibreView a={s.a} turn={s.turn} limit={L} label={`Valokuitu, jossa on ${fi(s.turn)} asteen mutka. Säde on ${fi(s.a)} asteen kulmassa akseliin. ${run.through ? 'Valo pääsee läpi.' : 'Valo karkaa kuidusta.'}`} />
      <div className="sim-sliders">
        <Slider label="Säteen kulma kuidun akseliin" unit="°" value={s.a} min={2} max={50} disabled={!known || solved} onLive={(a) => set({ a }, true)} onDone={(a) => settle({ a })} />
        <Slider label="Mutkan jyrkkyys" unit="°" value={s.turn} min={0} max={170} step={5} disabled={!known || !s.guess || solved} onLive={(turn) => set({ turn }, true)} onDone={(turn) => settle({ turn })} />
      </div>
      <Readings items={[{ label: 'Valo', value: run.through ? 'pääsee läpi' : 'karkaa', tone: run.through ? 'good' : 'bad' }, { label: 'Pienin kulma seinän normaaliin', value: known ? `${fi(run.least)}°` : '?' }]} />
      <Fixed items={[`ydin: n = ${fi(s.n1, 2)}`, `kuori: n = ${fi(s.n2, 2)}`, 'kuva on suurennettu paljon']} />
    </>
  )
}
const fibreStep = step<Fibre>({
  text: '[[valokuitu|Valokuitu]] on ohut lanka. Sen **ytimen** taitekerroin on suurempi kuin **kuoren**. Valo heijastuu kokonaan seinästä seinään, jos se tulee seinään tarpeeksi loivasti. Näin internet kulkee merten pohjassa.',
  start: { n1: 1.5, n2: 1.35, a: 10, turn: 0, crit: '', leak: false, guess: '', bent: false, kept: false },
  tasks: [
    { text: 'Laske ytimen ja kuoren rajakulma.', key: 'crit', unit: '°' },
    { text: 'Suurenna säteen kulmaa akseliin nähden, kunnes valo karkaa suorasta kuidusta.', done: (s) => s.leak },
    {
      text: 'Ennusta: kuituun tulee mutka. Milloin valo karkaa?',
      key: 'guess',
      options: [
        ['sharp', 'jyrkässä mutkassa'],
        ['any', 'jokaisessa mutkassa'],
        ['never', 'ei koskaan'],
      ],
      lock: (s) => s.bent && s.kept,
    },
    { text: 'Laita säde 5 asteen kulmaan. Etsi mutka, jossa valo pysyy (yli 20°), ja mutka, jossa se karkaa.', done: (s) => s.bent && s.kept },
  ],
  Scene: FibreScene,
  hint: 'Rajakulma: sin α = n(kuori) : n(ydin). Säteen kulma akseliin ja kulma seinän normaaliin ovat yhteensä 90°.',
  check: (s) => {
    const L = lim(s)
    return (
      first(
        wrongNumber(s.crit, L, 0.7, {
          at: 'crit',
          unit: '°',
          empty: 'Laske sin α = n(kuori) : n(ydin).',
          far: `sin α = ${fi(s.n2, 2)} : ${fi(s.n1, 2)} = ${fi(s.n2 / s.n1, 3)}. Käytä käänteistä siniä.`,
          usual: [[critical(s.n1, 1), 'Ytimen ympärillä ei ole ilmaa vaan kuori. Käytä kuoren taitekerrointa.', 0.8], [90 - L, 'Tämä on kulma akseliin. Rajakulma mitataan seinän normaalista.', 0.8]],
        }),
        !s.leak && { ok: false, say: 'Laskit oikein. Suurenna nyt säteen kulmaa suorassa kuidussa, kunnes valo karkaa.' },
        !s.guess && { ok: false, at: 'guess', say: 'Ennusta vielä, mitä mutkassa tapahtuu.' },
        !(s.bent && s.kept) && { ok: false, say: s.kept ? 'Tee nyt mutkasta jyrkempi, kunnes valo karkaa.' : 'Laita säde 5 asteen kulmaan ja kokeile pientä mutkaa, esimerkiksi 25°.' },
      ) ?? { ok: true, say: `Rajakulma on ${fi(L)}°. Suorassa kuidussa valo pysyy, jos sen kulma akseliin on alle ${fi(90 - L)}°. Jyrkässä mutkassa se karkaa.${s.guess === 'sharp' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, crit: fi(lim(s), 1), leak: true, guess: s.guess || 'sharp', bent: true, kept: true, a: 5, turn: 25 }),
  vary: (n) => [{ n1: 1.52, n2: 1.38 }, { n1: 1.6, n2: 1.42 }, { n1: 1.5, n2: 1.33, a: 15 }][(n - 1) % 3],
  after: (s) =>
    `$$\\sin\\alpha_r=\\frac{${tex(s.n2, 2)}}{${tex(s.n1, 2)}}\\quad\\Rightarrow\\quad\\alpha_r\\approx${tex(lim(s))}^\\circ$$\n\nMutkassa säde tulee ulkoseinään jyrkemmin kuin suorassa kuidussa. Jos kulma normaaliin on pienempi kuin rajakulma, osa valosta pääsee kuoreen.\n\nOikeassa kuidussa ytimen ja kuoren taitekertoimet ovat melkein samat, ja ydin on ohuempi kuin hius. Siksi tavalliset mutkat eivät haittaa.\n\nTieto kulkee välähdyksinä: laser välähtää miljardeja kertoja sekunnissa, ja valodiodi muuttaa valon taas sähköksi.`,
  limits: { n1: [1.45, 1.7], n2: [1.3, 1.45], a: [2, 50], turn: [0, 170] },
})

// ------------------------------------------------------------------ 6 · colours out of white light
type Prism = { a: number; light: string; guess: string; seen: string[]; r: string; v: string }
const NM: { [k: string]: number } = { red: 650, violet: 400 }
const index = (k: string) => Math.round(heavyGlass(NM[k]) * 100) / 100
function PrismScene({ s, set, solved }: SceneProps<Prism>) {
  const only = NM[s.light]
  return (
    <>
      <PrismView a={s.a} only={only} hidden={!s.guess} label={`Prisma. ${only ? (s.light === 'red' ? 'Punainen' : 'Violetti') : 'Valkoinen'} valo tulee vasemmalta. ${s.guess && !only ? 'Oikealle lähtee värejä punaisesta violettiin.' : ''}`} />
      <div className="sim-row spread">
        <Toggle
          label="Valo"
          value={s.light}
          options={[
            ['white', 'valkoinen'],
            ['red', 'punainen'],
            ['violet', 'violetti'],
          ]}
          disabled={!s.guess}
          onPick={(v) => set({ light: v, seen: [...new Set([...s.seen, v])] })}
        />
      </div>
      <Slider label="Tulokulma" sym="α₁" unit="°" value={s.a} min={54} max={75} disabled={!s.guess || solved} {...moves(set, 'a')} />
      <Fixed items={['raskas lasi', `punainen: n = ${fi(index('red'), 2)}`, `violetti: n = ${fi(index('violet'), 2)}`]} />
    </>
  )
}
const prismStep = step<Prism>({
  text: 'Valkoinen valo on monen värin seos. Lasin taitekerroin on eri väreille vähän erilainen. Siksi värit taittuvat eri suuntiin: tämä on [[dispersio]]. Kuvassa on prisma, joka on tehty raskaasta lasista.',
  start: { a: 60, light: 'white', guess: '', seen: [], r: '', v: '' },
  tasks: [
    {
      text: 'Ennusta: kumpi väri kääntyy enemmän?',
      key: 'guess',
      options: [
        ['red', 'punainen'],
        ['violet', 'violetti'],
        ['same', 'Molemmat yhtä paljon.'],
      ],
      lock: (s) => s.seen.includes('red') && s.seen.includes('violet'),
    },
    { text: 'Katso valkoista valoa. Vaihda sitten punainen ja violetti ja vertaa.', done: (s) => s.seen.includes('red') && s.seen.includes('violet') },
    { text: 'Laske punaisen valon taitekulma ensimmäisessä pinnassa.', key: 'r', unit: '°' },
    { text: 'Laske violetin valon taitekulma ensimmäisessä pinnassa.', key: 'v', unit: '°' },
  ],
  Scene: PrismScene,
  hint: 'Käytä taittumislakia kummallekin värille erikseen. Laske kulmat yhden desimaalin tarkkuudella, sillä ero on pieni.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!(s.seen.includes('red') && s.seen.includes('violet'))) return { ok: false, say: 'Vaihda valo punaiseksi ja sitten violetiksi. Kumpi kääntyy enemmän?' }
    const [r, v] = [refract(s.a, 1, index('red')), refract(s.a, 1, index('violet'))]
    const o = (k: string, b: number, other: number) => ({
      at: k,
      unit: '°',
      empty: `Laske sin α₂ = sin ${fi(s.a)}° : n.`,
      far: `sin α₂ = ${fi(sin(s.a), 3)} : ${fi(sin(s.a) / sin(b), 2)}. Käytä käänteistä siniä.`,
      usual: [[other, 'Tämä on toisen värin kulma. Tarkista taitekerroin.', 0.2]] as [number, string, number?][],
    })
    return (
      first(wrongNumber(s.r, r, 0.3, o('r', r, v)), wrongNumber(s.v, v, 0.3, o('v', v, r))) ?? {
        ok: true,
        say: `Punainen: ${fi(r, 1)}°, violetti: ${fi(v, 1)}°. Violetti kääntyy enemmän. Toinen pinta kasvattaa eroa vielä.${s.guess === 'violet' ? ' Ennusteesi piti paikkansa.' : ''}`,
      }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'violet', seen: ['red', 'violet'], light: 'white', r: fi(refract(s.a, 1, index('red')), 1), v: fi(refract(s.a, 1, index('violet')), 1) }),
  vary: (n) => [{ a: 57 }, { a: 64 }, { a: 68 }][(n - 1) % 3],
  after: (s) =>
    `$$\\sin\\alpha_{\\text{pun.}}=\\frac{\\sin${tex(s.a)}^\\circ}{${tex(index('red'), 2)}}\\Rightarrow${tex(refract(s.a, 1, index('red')), 1)}^\\circ$$\n\n$$\\sin\\alpha_{\\text{viol.}}=\\frac{\\sin${tex(s.a)}^\\circ}{${tex(index('violet'), 2)}}\\Rightarrow${tex(refract(s.a, 1, index('violet')), 1)}^\\circ$$\n\nLyhyt aallonpituus taittuu enemmän.\n\nSateenkaari syntyy samalla tavalla: vesipisara taittaa valon, heijastaa sen takaseinästä ja taittaa uudelleen. Tavallisessa lasissa ja vedessä erot ovat paljon pienempiä kuin tässä.`,
  limits: { a: [54, 75] },
})

// ------------------------------------------------------------------ everything free
type Free = { d: number; n: number }
function FreeScene({ s, set }: SceneProps<Free>) {
  const c = critical(s.n, 1)
  const r = s.d * Math.tan((c * Math.PI) / 180)
  return (
    <>
      <PoolView d={s.d} r={r} n={s.n} told label={`Lamppu altaan pohjalla ${fi(s.d, 1)} metrin syvyydessä. Pinnalla on valoisa ympyrä, jonka säde on ${fi(r, 1)} metriä.`} />
      <Readings items={[{ label: 'Rajakulma', value: `${fi(c, 1)}°` }, { label: 'Ympyrän säde', value: `${fi(r, 1)} m`, tone: 'v' }]} />
      <div className="sim-sliders">
        <Slider label="Lampun syvyys" sym="d" unit="m" value={s.d} min={0.5} max={5} step={0.1} digits={1} {...moves(set, 'd')} />
        <Slider label="Nesteen taitekerroin" sym="n" value={s.n} min={1.2} max={2} step={0.01} digits={2} {...moves(set, 'n')} />
      </div>
    </>
  )
}

export default {
  terms: TERMS['fy7-valo'],
  steps: { peili: mirrorStep, taite: snell, hidas: slow, raja: limit, kuitu: fibreStep, prisma: prismStep },
  free: {
    text: 'Uima-altaan pohjassa on lamppu. Pinnalla näkyy valoisa ympyrä. Miksi valo ei tule ulos kauempaa? Miten syvyys muuttaa ympyrää?',
    start: { d: 3, n: 1.33 },
    Scene: FreeScene,
  },
  remember: [
    'Kulmat mitataan normaalista. Heijastuskulma = tulokulma.',
    '$n=\\frac cv$ ja $n_1\\sin\\alpha_1=n_2\\sin\\alpha_2$.',
    'Tiheämpään aineeseen: kohti normaalia.',
    'Taajuus ja väri eivät muutu. Aallonpituus on $\\frac\\lambda n$.',
    'Rajakulma: $\\sin\\alpha_r=\\frac{n_2}{n_1}$. Sen yli: kokonaisheijastus.',
    'Violetti taittuu enemmän kuin punainen.',
  ],
  limits: 'Säteet ovat ohuita viivoja. Prisman lasi hajottaa värejä enemmän kuin tavallinen lasi. Kuidun ydin on piirretty hyvin paksuksi, ja taitekertoimien ero on suurempi kuin oikeassa tietoliikennekuidussa.',
} satisfies Lesson
