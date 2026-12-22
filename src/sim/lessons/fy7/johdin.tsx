import { useMemo } from 'react'
import { about, clamp, fi, near, num, tex } from '../../format'
import { slopeOf } from '../../physics/fit'
import { error, shown } from '../../physics/noise'
import type { Vec } from '../../physics/particle'
import { coil, motor, nearWire, onWire, pair } from '../../physics/wire'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, moves, Readings, RunBar, Slider, Toggle } from '../../player/Controls'
import { useRun } from '../../player/useRun'
import { MeasurePlot, Record } from '../../scenes/bench'
import { SpaceView } from '../../scenes/particle'
import { CoilView, GapView, MagnetScale, MotorView, NeedleField, TwoWires, WireView } from '../../scenes/wire'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

const micro = (I: number, r: number) => nearWire(I, r / 100) * 1e6

// ------------------------------------------------------------------ 1 · around a straight wire
type Ring = { I: number; out: boolean; px: number; py: number; x: number; y: number; r1: number; way: string; far: string; seen: number[]; B: string }
const WAYS: [string, string][] = [
  ['up', 'ylös'],
  ['down', 'alas'],
  ['left', 'vasemmalle'],
  ['right', 'oikealle'],
]
/** Which way the field points at P: anticlockwise when the current comes nearer */
const wayAt = (s: Pick<Ring, 'out' | 'px' | 'py'>) => {
  const k = s.out ? 1 : -1
  if (Math.abs(s.py) > Math.abs(s.px)) return s.py * k > 0 ? 'left' : 'right'
  return s.px * k > 0 ? 'up' : 'down'
}
const distance = (s: Pick<Ring, 'x' | 'y'>) => Math.hypot(s.x, s.y)
function RingScene({ s, set, solved }: SceneProps<Ring>) {
  const right = micro(s.I, s.r1)
  const known = solved || about(num(s.B, 'µT'), right, 0.03)
  const r = distance(s)
  const B = micro(s.I, r)
  const secret = !known && near(r, s.r1, 0.35)
  const put = (p: { x?: number; y?: number }, live?: boolean) => {
    let [x, y] = [clamp(p.x ?? s.x, -10, 10), clamp(p.y ?? s.y, -7, 7)]
    const d = Math.hypot(x, y)
    // not on the wire, and P is for thinking first
    if (d < 2) [x, y] = d < 0.05 ? [2, 0] : [(x / d) * 2, (y / d) * 2]
    const e = Math.hypot(x - s.px, y - s.py)
    if (!s.way && e < 2) [x, y] = e < 0.05 ? [s.px + 2, s.py] : [s.px + ((x - s.px) / e) * 2, s.py + ((y - s.py) / e) * 2]
    const next = { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 }
    set({ ...next, ...(live ? {} : { seen: s.far ? [...s.seen, distance(next)].slice(-20) : s.seen }) }, live)
  }
  return (
    <>
      <WireView I={s.out ? s.I : -s.I} at={{ x: s.x, y: s.y }} onMove={put} rings={solved} P={{ x: s.px, y: s.py }} label={`Johdin päästä katsottuna. Virta kulkee ${s.out ? 'katsojaa kohti' : 'poispäin katsojasta'}. Kompassi on ${fi(r, 1)} senttimetrin päässä johtimesta.`} />
      <div className="sim-sliders">
        <Slider label="Kompassi vaakasuunnassa" unit="cm" value={s.x} min={-10} max={10} step={0.1} nudge={0.5} digits={1} onLive={(x) => put({ x }, true)} onDone={(x) => put({ x })} />
        <Slider label="Kompassi pystysuunnassa" unit="cm" value={s.y} min={-7} max={7} step={0.1} nudge={0.5} digits={1} onLive={(y) => put({ y }, true)} onDone={(y) => put({ y })} />
      </div>
      <Readings items={[{ label: 'Etäisyys johtimesta', value: `${fi(r, 1)} cm` }, { label: 'Magneettivuon tiheys', value: secret ? 'laske ensin' : s.far || solved ? `${fi(B, 1)} µT` : '?', tone: 'v' }]} />
      <Fixed items={[`virta ${fi(s.I)} A`, `laske kenttä, kun r = ${fi(s.r1, 1)} cm`, 'μ₀ = 4π · 10⁻⁷ T·m/A', 'Maan kenttä on poistettu']} />
    </>
  )
}
const ring = step<Ring>({
  text: '[[johdin|Johdin]] tulee kohti sinua tai menee sinusta poispäin. Piste • tarkoittaa virtaa kohti sinua, risti × poispäin. Oikea käsi: osoita **peukalolla virran suuntaan**. Sormet kiertävät johtimen ympäri samaan suuntaan kuin kenttä.',
  start: { I: 14, out: false, px: 0, py: 5, x: 6.5, y: -3, r1: 3.5, way: '', far: '', seen: [], B: '' },
  tasks: [
    { text: 'Ennusta: mihin suuntaan kompassin N-pää osoittaa pisteessä P?', key: 'way', options: WAYS },
    {
      text: 'Ennusta: etäisyys johtimesta kaksinkertaistuu. Mitä magneettivuon tiheydelle tapahtuu?',
      key: 'far',
      options: [
        ['same', 'Se ei muutu.'],
        ['half', 'Se puolittuu.'],
        ['quarter', 'Se pienenee neljäsosaan.'],
      ],
      lock: (s) => s.seen.length > 0,
    },
    { text: 'Vedä kompassia. Mittaa kenttä lähellä (alle 3 cm) ja kaukana (yli 6 cm).', done: (s) => s.seen.some((r) => r <= 3) && s.seen.some((r) => r >= 6) },
    { text: 'Laske magneettivuon tiheys etäisyydellä, joka on kuvan alla.', key: 'B', unit: 'µT' },
  ],
  Scene: RingScene,
  hint: 'Kaava on B = μ₀I/(2πr). Koska μ₀ = 4π · 10⁻⁷, saat B = 2 · 10⁻⁷ · I/r. Etäisyys on metreinä.',
  check: (s) => {
    if (!s.way) return { ok: false, at: 'way', say: 'Käytä oikeaa kättä ja valitse suunta. Väärä vastaus ei haittaa.' }
    if (!s.far) return { ok: false, at: 'far', say: 'Ennusta myös, miten kenttä muuttuu etäisyyden kanssa.' }
    if (!(s.seen.some((r) => r <= 3) && s.seen.some((r) => r >= 6))) return { ok: false, say: 'Vie kompassi ensin lähelle johdinta ja sitten kauas siitä. Vertaa lukemia.' }
    const w = wayAt(s)
    const against = { up: 'down', down: 'up', left: 'right', right: 'left' }[w]!
    const B = micro(s.I, s.r1)
    return (
      first(
        wrongChoice(s.way, w, {
          at: 'way',
          empty: 'Valitse suunta.',
          wrong: { ...Object.fromEntries(WAYS.map(([k]) => [k, 'Kenttäviivat ovat ympyröitä johtimen ympärillä. Voiko kenttä osoittaa johtimeen päin tai siitä poispäin?'])), [against]: 'Käytitkö oikeaa kättä? Vie kompassi pisteeseen P ja vertaa.' },
        }),
        wrongNumber(s.B, B, B * 0.03, {
          at: 'B',
          unit: 'µT',
          empty: 'Laske B = μ₀I/(2πr).',
          far: `Laske 2 · 10⁻⁷ · ${fi(s.I)} : ${fi(s.r1 / 100, 3)}. Tulos on tesloina: mikro on 10⁻⁶.`,
          usual: [
            [B / 100, 'Muunna senttimetrit metreiksi.', B / 3000],
            [B * Math.PI, 'Tarkista π: kaavassa se on sekä vakiossa μ₀ että nimittäjässä.', B * 0.05],
            [B * 2 * Math.PI, 'Tarkista π: kaavassa se on sekä vakiossa μ₀ että nimittäjässä.', B * 0.1],
            [B / 1000, 'Tarkista etuliite: mikro on 10⁻⁶.', B / 30000],
          ],
        }),
      ) ?? { ok: true, say: `Kenttä on ${fi(B)} µT. Kaksinkertainen etäisyys puolittaa sen.${s.far === 'half' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, way: wayAt(s), far: s.far || 'half', seen: [2.5, 7], B: fi(micro(s.I, s.r1), 1), x: s.r1, y: 0 }),
  vary: (n) => [{ I: 18, out: true, px: 0, py: -5, r1: 4.5 }, { I: 12, out: false, px: -6, py: 0, r1: 4, x: 5, y: 3.5 }, { I: 16, out: true, px: 0, py: 5, r1: 2.5, x: -6, y: -3 }][(n - 1) % 3],
  after: (s) =>
    `$$B=\\frac{\\mu_0I}{2\\pi r}=\\frac{4\\pi\\cdot10^{-7}\\cdot${tex(s.I)}}{2\\pi\\cdot${tex(s.r1 / 100, 3)}}\\ \\mathrm T\\approx${tex(micro(s.I, s.r1))}\\ \\mathrm{\\mu T}$$\n\nMaan kenttä on noin 50 µT. Siksi kompassi kääntyy helposti lähellä johtoa, jossa on suuri virta. Hans Christian Ørsted huomasi tämän vuonna 1820.\n\nSuoran johtimen kaavassa ei ole johtimen pituutta: johdin on hyvin pitkä.`,
  limits: { I: [5, 25], px: [-8, 8], py: [-6, 6], x: [-10, 10], y: [-7, 7], r1: [2, 6] },
})

// ------------------------------------------------------------------ 2 · a coil
type Coil = { way: number; N: number; l: number; I: number; l1: number; I1: number; core: boolean; north: string; B: string; seen: boolean; iron: boolean; squeeze: string }
const mT = (s: Pick<Coil, 'N'>, I: number, l: number) => coil(s.N, I, l / 100) * 1000
function CoilScene({ s, set, solved }: SceneProps<Coil>) {
  const right = mT(s, s.I1, s.l1)
  const known = solved || about(num(s.B, 'mT'), right, 0.03)
  const now = mT(s, s.I, s.l)
  const goal = near(s.I, s.I1, 0.01) && near(s.l, s.l1, 0.01)
  const value = s.core ? `noin ${fi((now * 50) / 1000, 1)} T` : goal && !known ? '?' : `${fi(now, 1)} mT`
  const free = !!s.north && !solved
  const put = (patch: Partial<Coil>, live?: boolean) => {
    const n = { ...s, ...patch }
    set({ ...patch, ...(live ? {} : { seen: s.seen || (known && near(n.I, s.I1, 0.01) && near(n.l, s.l1, 0.01) && !n.core) }) }, live)
  }
  return (
    <>
      <CoilView way={s.way} l={(s.l - 10) / 30} core={s.core} lines={!!s.north} told={solved} label={`Kela sivulta. Virta kulkee kelan etupuolella ${s.way > 0 ? 'ylöspäin' : 'alaspäin'}. Pituus on ${fi(s.l)} senttimetriä. Kenttä kelan sisällä: ${value}.`} />
      <div className="sim-sliders">
        <Slider label="Virta" sym="I" unit="A" value={s.I} min={0.2} max={2} step={0.1} digits={1} disabled={!free} onLive={(I) => put({ I }, true)} onDone={(I) => put({ I })} />
        <Slider label="Kelan pituus" sym="l" unit="cm" value={s.l} min={10} max={40} disabled={!free} onLive={(l) => put({ l }, true)} onDone={(l) => put({ l })} />
      </div>
      <div className="sim-row spread">
        <Toggle
          label="Kelan sisällä"
          value={s.core ? 'iron' : 'air'}
          options={[
            ['air', 'ilmaa'],
            ['iron', 'rautasydän'],
          ]}
          disabled={!s.seen || solved}
          onPick={(v) => set({ core: v === 'iron', iron: s.iron || v === 'iron' })}
        />
      </div>
      <Readings items={[{ label: 'Magneettivuon tiheys kelan sisällä', value, tone: 'v' }]} />
      <Fixed items={[`${fi(s.N)} kierrosta`, `laske: ${fi(s.I1, 1)} A, ${fi(s.l1)} cm, ilma`, 'nuolet: virta kelan etupuolella']} />
    </>
  )
}
const coilStep = step<Coil>({
  text: 'Kun johto kierretään monta kertaa, siitä tulee [[kela]]. Kenttä on sen sisällä voimakas ja tasainen: $B=\\frac{\\mu_0NI}{l}$. Ulkopuolella se näyttää sauvamagneetin kentältä. Oikea käsi: kierrä **sormet virran suuntaan**. Peukalo osoittaa N-napaan.',
  start: { way: -1, N: 600, l: 30, I: 0.5, l1: 15, I1: 1.2, core: false, north: '', B: '', seen: false, iron: false, squeeze: '' },
  tasks: [
    {
      text: 'Kumpi pää on kelan N-napa?',
      key: 'north',
      options: [
        ['A', 'A'],
        ['B', 'B'],
      ],
    },
    { text: 'Laske kelan kenttä arvoilla, jotka ovat kuvan alla.', key: 'B', unit: 'mT' },
    { text: 'Säädä nämä arvot ja tarkista.', done: (s) => s.seen },
    {
      text: 'Kelassa on yhtä monta kierrosta, mutta puristat sen puoleen pituuteen. Mitä kentälle tapahtuu?',
      key: 'squeeze',
      options: [
        ['half', 'Se puolittuu.'],
        ['same', 'Se ei muutu.'],
        ['double', 'Se kaksinkertaistuu.'],
      ],
    },
    { text: 'Laita kelaan rautasydän ja vertaa kenttää.', done: (s) => s.iron },
  ],
  Scene: CoilScene,
  hint: 'Kelan etupuolella nuolet näyttävät virran suunnan. Kierrä oikean käden sormet samaan suuntaan. Kaavassa pituus on metreinä.',
  check: (s) => {
    const north = s.way > 0 ? 'A' : 'B'
    const B = mT(s, s.I1, s.l1)
    return (
      first(
        wrongChoice(s.north, north, { at: 'north', empty: 'Kierrä oikean käden sormet kelan ympäri virran suuntaan. Mihin peukalo osoittaa?', wrong: { [north === 'A' ? 'B' : 'A']: 'Katso kenttäviivoja kelan ulkopuolella: ne lähtevät N-navasta. Käytitkö oikeaa kättä?' } }),
        wrongNumber(s.B, B, B * 0.03, {
          at: 'B',
          unit: 'mT',
          empty: 'Laske B = μ₀NI/l.',
          far: `Laske 4π · 10⁻⁷ · ${fi(s.N)} · ${fi(s.I1, 1)} : ${fi(s.l1 / 100, 2)}. Tulos on tesloina.`,
          usual: [
            [B / 100, 'Muunna senttimetrit metreiksi.', B / 3000],
            [B / 1000, 'Tämä on tesloina. Muunna milliteslaksi.', B / 30000],
            [B / s.N, 'Unohdit kierrosten määrän.', B / s.N / 20],
          ],
        }),
        !s.seen && { ok: false, say: 'Laskit oikein. Säädä virta ja pituus ja vertaa mittaria.' },
        wrongChoice(s.squeeze, 'double', { at: 'squeeze', empty: 'Pituus on kaavassa nimittäjässä. Kokeile kelalla.', wrong: { half: 'Pituus on kaavan nimittäjässä. Mitä tapahtuu, kun nimittäjä pienenee?', same: 'Muuta vain kelan pituutta ja seuraa mittaria.' } }),
        !s.iron && { ok: false, say: 'Laita vielä rautasydän kelaan.' },
      ) ?? { ok: true, say: `N-napa on ${north}, ja kenttä on ${fi(B, 1)} mT. Rautasydän vahvistaa kenttää paljon.` }
    )
  },
  solve: (s) => ({ ...s, north: s.way > 0 ? 'A' : 'B', B: fi(mT(s, s.I1, s.l1), 2), I: s.I1, l: s.l1, seen: true, squeeze: 'double', iron: true, core: false }),
  vary: (n) => [{ way: 1, N: 500, l1: 25, I1: 1.6 }, { way: 1, N: 900, l1: 30, I1: 0.8, l: 20 }, { way: -1, N: 700, l1: 35, I1: 1.4, l: 20 }][(n - 1) % 3],
  after: (s) =>
    `$$B=\\frac{\\mu_0NI}{l}=\\frac{4\\pi\\cdot10^{-7}\\cdot${tex(s.N)}\\cdot${tex(s.I1, 1)}}{${tex(s.l1 / 100, 2)}}\\ \\mathrm T\\approx${tex(mT(s, s.I1, s.l1), 1)}\\ \\mathrm{mT}$$\n\nKentän voi tehdä voimakkaammaksi kolmella tavalla:\n\n- suurempi virta\n- enemmän kierroksia yhtä metriä kohti\n- rautasydän: raudan alkeisalueet kääntyvät ja vahvistavat kenttää\n\nKela ja rautasydän ovat yhdessä [[sähkömagneetti]]. Sen voi kytkeä päälle ja pois. Niitä on ovilukoissa, kaiuttimissa ja romunostureissa.`,
  limits: { way: [-1, 1], N: [200, 1000], l: [10, 40], I: [0.2, 2], l1: [10, 40], I1: [0.2, 2] },
})

// ------------------------------------------------------------------ 3 · the push on a wire
type Jump = { out: boolean; flipped: boolean; out0: boolean; flipped0: boolean; guess: string; seen: string[]; on: boolean; both: string; turn: number }
const upward = (out: boolean, flipped: boolean) => out !== flipped
const situation = (out: boolean, flipped: boolean) => `${out ? 'o' : 'x'}${flipped ? 'f' : 'n'}`
function JumpScene({ s, set, solved }: SceneProps<Jump>) {
  const key = situation(s.out, s.flipped)
  const run = useRun({ end: 1, rate: 1.6, onEnd: () => set({ seen: [...new Set([...s.seen, key])] }) })
  const up = upward(s.out, s.flipped)
  const known = solved || s.seen.includes(key)
  const v: Vec = [0, 0, s.out ? 1 : -1]
  const B: Vec = [s.flipped ? -1 : 1, 0, 0]
  const change = (patch: Partial<Jump>) => {
    run.seek(0)
    set(patch)
  }
  return (
    <>
      <GapView I={s.out ? 1 : -1} flipped={s.flipped} lift={run.t ** 2 * (up ? 1 : -1)} force={known || run.t > 0} label={`Johdin magneetin napojen välissä. Virta kulkee ${s.out ? 'katsojaa kohti' : 'poispäin katsojasta'}. ${s.flipped ? 'N-napa on oikealla.' : 'N-napa on vasemmalla.'}${known ? ` Johdin liikkuu ${up ? 'ylös' : 'alas'}.` : ''}`} />
      <div className="sim-row spread">
        <button type="button" className="btn small" disabled={!s.guess} onClick={() => run.restart()}>
          Kytke virta
        </button>
        <Toggle
          label="Virran suunta"
          value={s.out ? 'out' : 'in'}
          options={[
            ['out', '• kohti'],
            ['in', '× poispäin'],
          ]}
          disabled={!s.seen.length || solved}
          onPick={(k) => change({ out: k === 'out' })}
        />
        <Toggle
          label="Magneetti"
          value={s.flipped ? 'sn' : 'ns'}
          options={[
            ['ns', 'N vasemmalla'],
            ['sn', 'N oikealla'],
          ]}
          disabled={!s.seen.length || solved}
          onPick={(k) => change({ flipped: k === 'sn' })}
        />
      </div>
      <SpaceView first="I" v={v} B={B} F={known ? [0, up ? 1 : -1, 0] : undefined} turn={s.turn} label={`Sama tilanne avaruudessa: virta ${s.out ? 'ulos kuvasta' : 'kuvan sisään'}, kenttä ${s.flipped ? 'vasemmalle' : 'oikealle'}.`} />
      <Slider label="Käännä kuvaa" unit="°" value={s.turn} min={-70} max={70} step={5} {...moves(set, 'turn')} />
      <p className="sim-caption">Oikea käsi: peukalo I, etusormi B, keskisormi F.</p>
    </>
  )
}
const jump = step<Jump>({
  text: 'Virta on liikkuvaa varausta. Siksi magneettikenttä työntää myös johdinta. Voima on kohtisuorassa virtaa ja kenttää vastaan. Muista: magneetin välissä kenttä kulkee N-navasta S-napaan.',
  start: { out: true, flipped: false, out0: true, flipped0: false, guess: '', seen: [], on: false, both: '', turn: -35 },
  tasks: [
    {
      text: 'Ennusta: mihin suuntaan johdin liikkuu, kun kytket virran?',
      key: 'guess',
      options: [
        ['up', 'ylös'],
        ['down', 'alas'],
        ['N', 'kohti N-napaa'],
        ['S', 'kohti S-napaa'],
      ],
      lock: (s) => s.seen.length > 0,
    },
    { text: 'Kytke virta.', done: (s) => s.seen.includes(situation(s.out0, s.flipped0)) },
    { text: 'Käännä vain virta ja kokeile. Käännä sitten vain magneetti ja kokeile.', done: (s) => s.seen.includes(situation(!s.out0, s.flipped0)) && s.seen.includes(situation(s.out0, !s.flipped0)) },
    {
      text: 'Mitä tapahtuu, jos käännät sekä virran että magneetin?',
      key: 'both',
      options: [
        ['same', 'Voima on sama kuin alussa.'],
        ['turn', 'Voima kääntyy vastakkaiseksi.'],
        ['zero', 'Voima on nolla.'],
      ],
    },
  ],
  Scene: JumpScene,
  hint: 'Peukalo virran suuntaan, etusormi N-navasta S-napaan. Keskisormi näyttää voiman. Käännä alempaa kuvaa, jos suunta on vaikea nähdä.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Käytä oikeaa kättä ja ennusta. Väärä ennuste ei haittaa.' }
    const [o, f] = [s.out0, s.flipped0]
    if (!s.seen.includes(situation(o, f))) return { ok: false, say: 'Palauta alkutilanne ja kytke virta.' }
    if (!s.seen.includes(situation(!o, f))) return { ok: false, say: 'Käännä vain virran suunta ja kytke virta. Magneetti on kuten alussa.' }
    if (!s.seen.includes(situation(o, !f))) return { ok: false, say: 'Palauta virran suunta. Käännä sitten vain magneetti ja kytke virta.' }
    const up = upward(o, f)
    return (
      first(
        wrongChoice(s.both, 'same', { at: 'both', empty: 'Yksi käännös vaihtaa voiman suunnan. Mitä kaksi käännöstä tekee?', wrong: { turn: 'Yksi käännös vaihtaa voiman suunnan. Mitä kaksi käännöstä tekee? Voit myös kokeilla.', zero: 'Virta ja kenttä ovat yhä kohtisuorassa toisiaan vastaan. Kokeile.' } }),
      ) ?? { ok: true, say: `Alussa voima osoitti ${up ? 'ylös' : 'alas'}. Se kääntyy, kun käännät virran tai magneetin. Kaksi käännöstä palauttaa suunnan.${s.guess === (up ? 'up' : 'down') ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, out: s.out0, flipped: s.flipped0, guess: s.guess || (upward(s.out0, s.flipped0) ? 'up' : 'down'), seen: ['on', 'of', 'xn', 'xf'], both: 'same' }),
  vary: (n) => [{ out: false, out0: false, flipped: true, flipped0: true }, { out: true, out0: true, flipped: true, flipped0: true }, { out: false, out0: false, turn: 30 }][(n - 1) % 3],
  after:
    '$$F=BIl\\sin\\alpha$$\n\n- $l$ on johtimen pituus **kentässä**.\n- $\\alpha$ on virran ja kentän välinen kulma. Kun ne ovat kohtisuorassa, $F=BIl$.\n- Kun johdin on kentän suuntainen, voima on nolla.\n\nVoima ei vedä johdinta kohti napaa. Se on aina kohtisuorassa kenttää vastaan.\n\nKaiuttimessa on kela magneetin raossa. Kun virran suunta vaihtelee, kela ja kartio liikkuvat edestakaisin. Syntyy ääntä.',
  limits: { turn: [-70, 70] },
})

// ------------------------------------------------------------------ 4 · how strong is the magnet
type Point = { U: number; I: number }
type Weigh = { B: number; l: number; seed: number; I: number; list: Point[]; k: string; ans: string }
const slope = (s: Pick<Weigh, 'B' | 'l'>) => onWire(s.B, 1, s.l / 100) * 1000
/** mN on the scale. `U` of a point is the current here: the axis along the bottom. */
const reading = (s: Pick<Weigh, 'B' | 'l' | 'seed'>, I: number) => shown(Math.max(0, slope(s) * I + (I > 0 ? 0.25 * error(s.seed, Math.round(I * 2)) : 0)), 1)
const wideI = (list: Point[]) => list.length >= 4 && list[list.length - 1].U - list[0].U >= 2.5
function WeighScene({ s, set, solved }: SceneProps<Weigh>) {
  const F = reading(s, s.I)
  const top = slope(s) * 5
  return (
    <>
      <MagnetScale mN={F} I={s.I} l={s.l} label={`Magneetti on vaa'an päällä, ja johdin on sen napojen välissä. Virta on ${fi(s.I, 1)} ampeeria. Vaaka näyttää ${fi(F, 1)} millinewtonia.`} />
      <Slider label="Virta johtimessa" sym="I" unit="A" value={s.I} min={0} max={5} step={0.5} digits={1} disabled={solved} {...moves(set, 'I')} />
      <Record by="U" list={s.list} now={{ U: s.I, I: F }} set={(list) => set({ list })} disabled={solved} />
      <MeasurePlot x={{ max: 5.5, sym: 'I', unit: 'A', ticks: [0, 1, 2, 3, 4, 5] }} y={{ max: Math.ceil((top * 1.1) / 10) * 10, sym: 'F', unit: 'mN' }} points={s.list.map((p) => [p.U, p.I] as [number, number])} line={solved ? slope(s) : undefined} height={236} label={`Kuvaaja: voima virran funktiona. Mittauksia on ${s.list.length}.`} />
      <Fixed items={[`johtimen pituus kentässä ${fi(s.l, 1)} cm`, 'vaaka nollattu, kun I = 0']} />
    </>
  )
}
const weigh = step<Weigh>({
  text: 'Magneetti on vaa’alla. Johdin on paikallaan sen napojen välissä. Kun magneetti työntää johdinta ylös, johdin työntää magneettia alas yhtä suurella voimalla. Siksi vaaka näyttää voiman $F=BIl$. Kuinka suuri on $B$?',
  start: { B: 0.15, l: 6, seed: 41, I: 0, list: [], k: '', ans: '' },
  tasks: [
    { text: 'Tallenna ainakin neljä mittausta eri virroilla. Käytä koko asteikkoa.', done: (s) => wideI(s.list) },
    { text: 'Kuinka suuri on suoran kulmakerroin?', key: 'k', unit: 'mN/A' },
    { text: 'Laske magneettivuon tiheys.', key: 'ans', unit: 'T' },
  ],
  Scene: WeighScene,
  hint: 'F = (Bl) · I: kulmakerroin on Bl. Jaa se johtimen pituudella. Muista metrit ja newtonit.',
  check: (s) => {
    if (!wideI(s.list)) return { ok: false, say: s.list.length < 4 ? `Mittauksia on ${s.list.length}. Tallenna ainakin neljä.` : 'Mittaukset ovat lähellä toisiaan. Mittaa myös pienellä ja suurella virralla.' }
    const k = slopeOf(s.list.map((p) => [p.U, p.I] as [number, number]))
    const mine = num(s.k, 'mN/A')
    const B = Number.isFinite(mine) && near(mine, slope(s), slope(s) * 0.06) ? mine / 1000 / (s.l / 100) : s.B
    return (
      first(
        wrongNumber(s.k, slope(s), slope(s) * 0.06, {
          at: 'k',
          unit: 'mN/A',
          empty: 'Piirrä mielessäsi suora pisteiden läpi. Kuinka paljon voima kasvaa, kun virta kasvaa yhden ampeerin?',
          far: `Valitse kaukainen piste suoralta ja jaa: F/I. Esimerkiksi virralla ${fi(s.list[s.list.length - 1].U, 1)} A voima on ${fi(s.list[s.list.length - 1].I, 1)} mN.`,
          usual: [[1 / k, 'Jaoit väärin päin. Kulmakerroin on voiman muutos jaettuna virran muutoksella.', 0.01]],
        }),
        wrongNumber(s.ans, B, B * 0.03, {
          at: 'ans',
          unit: 'T',
          empty: 'Kulmakerroin on Bl. Ratkaise B.',
          far: `Muunna: kulmakerroin ${fi(slope(s) / 1000, 4)} N/A ja pituus ${fi(s.l / 100, 3)} m. Jaa.`,
          usual: [
            [B * 1000, 'Muunna millinewtonit newtoneiksi.', B * 40],
            [B / 100, 'Muunna senttimetrit metreiksi.', B / 3000],
            [B * 10, 'Muunna sekä millinewtonit että senttimetrit.', B / 2],
          ],
        }),
      ) ?? { ok: true, say: `Kulmakerroin on noin ${fi(slope(s), 1)} mN/A, joten B on noin ${fi(s.B, 2)} T.` }
    )
  },
  solve: (s) => ({ ...s, I: 4, list: [0.5, 1.5, 2.5, 4, 5].map((U) => ({ U, I: reading(s, U) })), k: fi(slope(s), 2), ans: fi(s.B, 3) }),
  vary: (n) => [{ B: 0.18, l: 5.5, seed: 42 }, { B: 0.26, l: 4.5, seed: 43 }, { B: 0.13, l: 8, seed: 44 }][(n - 1) % 3],
  after: (s) =>
    `$$F=Bl\\cdot I\\quad\\Rightarrow\\quad Bl\\approx${tex(slope(s), 1)}\\ \\mathrm{\\frac{mN}{A}}$$\n\n$$B=\\frac{${tex(slope(s) / 1000, 4)}\\ \\mathrm{\\frac NA}}{${tex(s.l / 100, 3)}\\ \\mathrm m}\\approx${tex(s.B, 2)}\\ \\mathrm T$$\n\nMiksi monta mittausta ja suora? Yhden mittauksen virhe vaikuttaa vähemmän, ja näet, onko voima todella verrannollinen virtaan.\n\nVoima ja vastavoima: magneetti työntää johdinta, johdin magneettia. Ne ovat yhtä suuret ja vastakkaiset.`,
  limits: { B: [0.05, 0.4], l: [3, 10], I: [0, 5] },
})

// ------------------------------------------------------------------ 5 · two wires
type Two = { I1: number; I2: number; same: boolean; r: number; guess: string; seen: string[]; F: string; twice: string }
const perMetre = (s: Pick<Two, 'I1' | 'I2' | 'r'>) => pair(s.I1, s.I2, s.r / 100) * 1000
function TwoScene({ s, set, solved }: SceneProps<Two>) {
  const key = s.same ? 'same' : 'other'
  const run = useRun({ end: 1, at: s.seen.includes(key) ? 1 : 0, rate: 1.4, onEnd: () => set({ seen: [...new Set([...s.seen, key])] }) })
  const F = perMetre(s)
  const known = solved || about(num(s.F, 'mN'), F, 0.03)
  const k = (1 - Math.cos(run.t * Math.PI)) / 2
  return (
    <>
      <TwoWires I1={s.I1} I2={s.same ? s.I2 : -s.I2} r={s.r} pull={run.t > 0 ? k * (s.same ? 1 : -1) : 0} field={s.seen.length > 0} label={`Kaksi rinnakkaista johdinta. Virrat kulkevat ${s.same ? 'samaan suuntaan' : 'vastakkaisiin suuntiin'}. ${run.t > 0 ? (s.same ? 'Johtimet vetävät toisiaan.' : 'Johtimet hylkivät toisiaan.') : ''}`} />
      <div className="sim-row spread">
        <button type="button" className="btn small" disabled={!s.guess} onClick={() => run.restart()}>
          Kytke virrat
        </button>
        <Toggle
          label="Oikean johtimen virta"
          value={key}
          options={[
            ['same', 'samaan suuntaan'],
            ['other', 'vastakkaiseen'],
          ]}
          disabled={!s.guess}
          onPick={(v) => {
            run.seek(0)
            set({ same: v === 'same' })
          }}
        />
      </div>
      {s.seen.length > 0 && <p className="sim-caption">Merkit × ja •: vasemman johtimen kenttä.</p>}
      <Readings items={[{ label: 'Voima yhtä metriä kohti', value: known ? `${fi(F, 1)} mN` : '?', tone: 'v' }]} />
      <Fixed items={[`virrat ${fi(s.I1)} A ja ${fi(s.I2)} A`, `väli ${fi(s.r, 1)} cm`, 'μ₀ = 4π · 10⁻⁷ T·m/A']} />
    </>
  )
}
const two = step<Two>({
  text: 'Kaksi pitkää johdinta on rinnakkain. Vasen johdin tekee magneettikentän. Oikea johdin on tässä kentässä, joten siihen vaikuttaa voima. Sama tapahtuu myös toisin päin.',
  start: { I1: 60, I2: 80, same: true, r: 4, guess: '', seen: [], F: '', twice: '' },
  tasks: [
    {
      text: 'Ennusta: virrat kulkevat samaan suuntaan. Mitä johtimet tekevät?',
      key: 'guess',
      options: [
        ['pull', 'Ne vetävät toisiaan.'],
        ['push', 'Ne hylkivät toisiaan.'],
        ['none', 'Ei mitään.'],
      ],
      lock: (s) => s.seen.length > 0,
    },
    { text: 'Kytke virrat. Käännä sitten toinen virta ja kytke uudelleen.', done: (s) => s.seen.length > 1 },
    { text: 'Laske voima, joka vaikuttaa yhteen metriin johdinta.', key: 'F', unit: 'mN' },
    {
      text: 'Molemmat virrat kaksinkertaistuvat. Mitä voimalle tapahtuu?',
      key: 'twice',
      options: [
        ['double', 'Se kaksinkertaistuu.'],
        ['four', 'Se nelinkertaistuu.'],
        ['same', 'Se ei muutu.'],
      ],
    },
  ],
  Scene: TwoScene,
  hint: 'Vasemman johtimen kenttä oikean kohdalla on B = μ₀I₁/(2πr). Voima on F = BI₂l, ja l = 1 m.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (s.seen.length < 2) return { ok: false, say: `Kytke virrat myös niin, että ne kulkevat ${s.seen.includes('same') ? 'vastakkaisiin suuntiin' : 'samaan suuntaan'}.` }
    const F = perMetre(s)
    return (
      first(
        wrongNumber(s.F, F, F * 0.03, {
          at: 'F',
          unit: 'mN',
          empty: 'Laske ensin kenttä B oikean johtimen kohdalla, sitten voima F = BI₂l.',
          far: `Kenttä on ${fi(micro(s.I1, s.r))} µT. Kerro se virralla ${fi(s.I2)} A ja pituudella 1 m.`,
          usual: [
            [F / 100, 'Muunna senttimetrit metreiksi.', F / 3000],
            [F / 1000, 'Tämä on newtoneina. Muunna millinewtoneiksi.', F / 30000],
            [2 * F, 'Molempiin johtimiin vaikuttaa yhtä suuri voima, mutta kysytään vain yhtä.', F * 0.05],
          ],
        }),
        wrongChoice(s.twice, 'four', { at: 'twice', empty: 'Voimassa on virtojen tulo I₁I₂.', wrong: { double: 'Voimassa on tulo I₁I₂. Molemmat luvut kaksinkertaistuvat.', same: 'Voimassa on tulo I₁I₂. Molemmat luvut kaksinkertaistuvat.' } }),
      ) ?? { ok: true, say: `Voima on ${fi(F, 1)} mN metriä kohti. Samansuuntaiset virrat vetävät johtimia yhteen, vastakkaiset työntävät ne erilleen.${s.guess === 'pull' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'pull', seen: ['same', 'other'], same: true, F: fi(perMetre(s), 1), twice: 'four' }),
  vary: (n) => [{ I1: 50, I2: 90, r: 3 }, { I1: 120, I2: 70, r: 6 }, { I1: 40, I2: 110, r: 5 }][(n - 1) % 3],
  after: (s) =>
    `$$B=\\frac{\\mu_0I_1}{2\\pi r}\\approx${tex(micro(s.I1, s.r))}\\ \\mathrm{\\mu T}$$\n\n$$\\frac Fl=BI_2=\\frac{\\mu_0I_1I_2}{2\\pi r}\\approx${tex(perMetre(s), 1)}\\ \\mathrm{\\frac{mN}{m}}$$\n\nMolempiin johtimiin vaikuttaa **yhtä suuri** voima, vaikka virrat ovat erisuuruiset. Ne ovat voima ja vastavoima.\n\nMuista ero sähkövarauksiin: samanmerkkiset varaukset hylkivät, mutta samansuuntaiset virrat vetävät.`,
  limits: { I1: [20, 150], I2: [20, 150], r: [2, 10] },
})

// ------------------------------------------------------------------ 6 · a motor
type Motor = { N: number; B: number; I: number; side: number; arm: number; comm: boolean; guess: string; seen: string[]; F: string; M: string }
const sideForce = (s: Pick<Motor, 'N' | 'B' | 'I' | 'side'>) => s.N * onWire(s.B, s.I, s.side / 100)
const torque = (s: Pick<Motor, 'N' | 'B' | 'I' | 'side' | 'arm'>) => 2 * sideForce(s) * (s.arm / 100)
const [LASTS, FRAMES] = [6, 360]
function MotorScene({ s, set, solved }: SceneProps<Motor>) {
  const run = useRun({ end: LASTS, onEnd: () => set({ seen: [...new Set([...s.seen, s.comm ? 'yes' : 'no'])] }) })
  const path = useMemo(() => motor(s.comm, LASTS, FRAMES), [s.comm])
  const a = path[Math.min(FRAMES, Math.round((run.t / LASTS) * FRAMES))]
  const known = solved || about(num(s.M, 'mNm'), torque(s) * 1000, 0.03)
  const M = torque(s) * 1000 * (s.comm ? Math.abs(Math.cos(a)) : Math.cos(a))
  return (
    <>
      <MotorView a={a} flips={s.comm} label={`Moottorin kela päästä katsottuna. Kela on kääntynyt ${fi((a * 180) / Math.PI)} astetta.`} />
      <RunBar run={run} digits={1} disabled={!s.guess} />
      <div className="sim-row spread">
        <Toggle
          label="Kommutaattori"
          value={s.comm ? 'yes' : 'no'}
          options={[
            ['no', 'ei kommutaattoria'],
            ['yes', 'kommutaattori'],
          ]}
          disabled={!s.guess}
          onPick={(v) => {
            run.seek(0)
            set({ comm: v === 'yes' })
          }}
        />
      </div>
      <Readings items={[{ label: 'Kierroksia', value: fi((a - path[0]) / (2 * Math.PI), 1) }, { label: 'Momentti nyt', value: known ? `${fi(M, 1)} mNm` : '?', tone: 'v' }]} />
      <Fixed items={[`${fi(s.N)} kierrosta`, `B = ${fi(s.B, 2)} T`, `I = ${fi(s.I, 2)} A`, `sivun pituus ${fi(s.side, 1)} cm`, `sivun etäisyys akselista ${fi(s.arm, 1)} cm`]} />
    </>
  )
}
const motorStep = step<Motor>({
  text: '[[sähkömoottori|Sähkömoottorissa]] on kela magneetin napojen välissä. Virta kulkee kelan toisessa sivussa kohti sinua ja toisessa poispäin. Toinen sivu saa voiman ylös, toinen alas. Kela kääntyy akselin ympäri.',
  start: { N: 80, B: 0.25, I: 0.9, side: 5, arm: 3, comm: false, guess: '', seen: [], F: '', M: '' },
  tasks: [
    {
      text: 'Ennusta: virran suunta ei muutu. Miten kela liikkuu?',
      key: 'guess',
      options: [
        ['turn', 'Se pyörii ympäri koko ajan.'],
        ['stop', 'Se kääntyy ja pysähtyy pystyasentoon.'],
        ['none', 'Se ei liiku ollenkaan.'],
      ],
      lock: (s) => s.seen.includes('no'),
    },
    { text: 'Aja koe loppuun ilman kommutaattoria ja sitten kommutaattorin kanssa.', done: (s) => s.seen.length > 1 },
    { text: 'Laske voima, joka vaikuttaa kelan yhteen sivuun.', key: 'F', unit: 'N' },
    { text: 'Laske kelan suurin momentti.', key: 'M', unit: 'mNm' },
  ],
  Scene: MotorScene,
  hint: 'Jokainen kierros saa voiman BIl. Kerro kierrosten määrällä. Momentti on voima kertaa varsi, ja sivuja on kaksi.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (s.seen.length < 2) return { ok: false, say: s.seen.includes('no') ? 'Vaihda kommutaattori ja aja koe loppuun.' : 'Aja koe loppuun myös ilman kommutaattoria.' }
    const [F, M] = [sideForce(s), torque(s) * 1000]
    return (
      first(
        wrongNumber(s.F, F, F * 0.03, {
          at: 'F',
          unit: 'N',
          empty: 'Laske F = NBIl.',
          far: `Laske ${fi(s.N)} · ${fi(s.B, 2)} T · ${fi(s.I, 2)} A · ${fi(s.side / 100, 3)} m.`,
          usual: [
            [F / s.N, 'Unohdit kierrosten määrän: jokainen kierros saa voiman.', F / s.N / 20],
            [F * 100, 'Muunna senttimetrit metreiksi.', F * 3],
            [2 * F, 'Tämä on molempien sivujen voimien summa. Kysytään yhtä sivua.', F * 0.05],
          ],
        }),
        wrongNumber(s.M, M, M * 0.03, {
          at: 'M',
          unit: 'mNm',
          empty: 'Momentti on voima kertaa varsi. Laske molemmat sivut yhteen.',
          far: `Yhden sivun momentti on ${fi(F, 2)} N · ${fi(s.arm / 100, 3)} m. Sivuja on kaksi. Muunna: 1 Nm = 1000 mNm.`,
          usual: [
            [M / 2, 'Tämä on yhden sivun momentti. Molemmat sivut kääntävät kelaa samaan suuntaan.', M * 0.02],
            [M / 1000, 'Tämä on newtonmetreinä. Muunna millinewtonmetreiksi.', M / 30000],
          ],
        }),
      ) ?? { ok: true, say: `Voima on ${fi(F, 2)} N ja suurin momentti ${fi(M)} mNm. Ilman kommutaattoria kela pysähtyy pystyasentoon.${s.guess === 'stop' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'stop', seen: ['no', 'yes'], comm: true, F: fi(sideForce(s), 3), M: fi(torque(s) * 1000, 1) }),
  vary: (n) => [{ N: 60, B: 0.35, I: 0.8, side: 6, arm: 2.5 }, { N: 120, B: 0.2, I: 0.7, side: 5, arm: 2.5 }, { N: 90, B: 0.3, I: 0.6, side: 4, arm: 3.5 }][(n - 1) % 3],
  after: (s) =>
    `$$F=NBIl=${tex(s.N)}\\cdot${tex(s.B, 2)}\\cdot${tex(s.I, 2)}\\cdot${tex(s.side / 100, 3)}\\ \\mathrm N\\approx${tex(sideForce(s), 2)}\\ \\mathrm N$$\n\n$$M=2Fr=2\\cdot${tex(sideForce(s), 2)}\\ \\mathrm N\\cdot${tex(s.arm / 100, 3)}\\ \\mathrm m\\approx${tex(torque(s) * 1000)}\\ \\mathrm{mNm}$$\n\nMomentti on suurin, kun kela on vaakasuorassa eli kentän suuntainen. Pystyasennossa voimat vetävät kelaa vain ylös ja alas, ja momentti on nolla.\n\n[[kommutaattori|Kommutaattori]] vaihtaa virran suunnan aina, kun kela ohittaa pystyasennon. Siksi momentti kääntää kelaa koko ajan samaan suuntaan. Oikeassa moottorissa on monta kelaa, joten se pyörii tasaisesti.`,
  limits: { N: [20, 200], B: [0.1, 0.5], I: [0.2, 2], side: [3, 10], arm: [1.5, 5] },
})

// ------------------------------------------------------------------ everything free
type Free = { I1: number; I2: number; d: number }
function FreeScene({ s, set }: SceneProps<Free>) {
  const list = [
    { x: -s.d / 2, y: 0, I: s.I1 },
    { x: s.d / 2, y: 0, I: s.I2 },
  ]
  const F = pair(s.I1, s.I2, s.d / 100) * 1000
  return (
    <>
      <NeedleField list={list} label={`Kaksi johdinta päästä katsottuna ja monta pientä kompassineulaa. Virrat ovat ${fi(s.I1)} ja ${fi(s.I2)} ampeeria.`} />
      <Readings items={[{ label: 'Voima yhtä metriä kohti', value: `${fi(Math.abs(F), 1)} mN`, tone: 'v' }, { label: 'Johtimet', value: Math.abs(F) < 0.05 ? 'ei voimaa' : F > 0 ? 'vetävät toisiaan' : 'hylkivät toisiaan' }]} />
      <div className="sim-sliders">
        <Slider label="Vasen virta" sym="I₁" unit="A" value={s.I1} min={-100} max={100} step={5} {...moves(set, 'I1')} />
        <Slider label="Oikea virta" sym="I₂" unit="A" value={s.I2} min={-100} max={100} step={5} {...moves(set, 'I2')} />
        <Slider label="Johtimien väli" sym="d" unit="cm" value={s.d} min={3} max={12} step={0.5} digits={1} {...moves(set, 'd')} />
      </div>
      <Fixed items={['+ : virta katsojaa kohti', '− : virta poispäin', 'himmeä neula: heikko kenttä']} />
    </>
  )
}

export default {
  terms: TERMS['fy7-johdin'],
  steps: { johdin: ring, kela: coilStep, suunta: jump, vaaka: weigh, kaksi: two, moottori: motorStep },
  free: {
    text: 'Katso, miten kahden johtimen kentät yhdistyvät. Milloin kenttä on johtimien välissä heikko? Milloin se on voimakas?',
    start: { I1: 60, I2: 60, d: 7 },
    Scene: FreeScene,
  },
  remember: [
    'Suora johdin: $B=\\frac{\\mu_0I}{2\\pi r}$. Kenttäviivat ovat ympyröitä.',
    'Oikea käsi: peukalo virran suuntaan, sormet kiertävät kentän suuntaan.',
    'Kela: $B=\\frac{\\mu_0NI}{l}$. Rautasydän vahvistaa kenttää.',
    'Voima johtimeen: $F=BIl\\sin\\alpha$.',
    'Samansuuntaiset virrat vetävät, vastakkaiset hylkivät.',
    'Kommutaattori vaihtaa virran suunnan puolen kierroksen välein.',
  ],
  limits: 'Johtimet ovat hyvin pitkiä ja ohuita. Kelan kaava toimii, kun kela on paljon pitempi kuin paksu. Rautasydämen vaikutus on vain suuruusluokka. Moottorissa on yksi kela ja paljon kitkaa.',
} satisfies Lesson
