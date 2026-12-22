import { about, fi, num, tex } from '../../format'
import { leverArm, supports, tipsAt, torque } from '../../physics/lever'
import { G } from '../../physics/swing'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, moves, Readings, Slider, Toggle } from '../../player/Controls'
import { Lorry, PlankView, Seesaw, Wrench } from '../../scenes/lever'
import { WorkBar } from '../../scenes/work'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

const LONG = 0.3

// ------------------------------------------------------------------ 1 · where to hold the wrench
type Nut = { F: number; need: number; r: number; tried: number; opened: boolean; guess: string; min: string; twice: string }
const least = (s: Pick<Nut, 'F' | 'need'>) => s.need / s.F
function NutScene({ s, set, solved }: SceneProps<Nut>) {
  const M = torque(s.F, s.r)
  const turns = M >= s.need - 0.01
  const free = solved || (!!s.guess && !!s.min.trim())
  return (
    <>
      <Wrench
        r={s.r}
        F={s.F}
        long={LONG}
        turned={s.opened ? 18 : 0}
        note={s.opened ? 'Mutteri aukesi!' : s.tried > 0 ? `Mutteri ei liiku: momentti on vain ${fi(s.tried, 1)} N·m.` : undefined}
        label={`Avain on mutterissa. Käsi on ${fi(s.r, 2)} metrin päässä mutterista ja työntää ${fi(s.F)} newtonin voimalla. ${s.opened ? 'Mutteri aukesi.' : ''}`}
      />
      <Slider label="Käden etäisyys mutterista" sym="r" unit="m" value={s.r} min={0.05} max={LONG} step={0.01} digits={2} disabled={!free || solved || s.opened} onLive={(r) => set({ r, tried: 0 }, true)} onDone={(r) => set({ r, tried: 0 })} />
      <div className="sim-row spread">
        <button type="button" className="btn" disabled={!free || solved || s.opened} onClick={() => set(turns ? { opened: true, tried: 0 } : { tried: M })}>
          Väännä
        </button>
        {s.opened && !solved && (
          <button type="button" className="btn ghost small" onClick={() => set({ opened: false, tried: 0 })}>
            Kiristä mutteri
          </button>
        )}
        {!free && <span className="muted small">Laske ensin. Sitten voit kokeilla.</span>}
      </div>
      <Fixed items={[`käden voima ${fi(s.F)} N`, `mutteri aukeaa, kun M = ${fi(s.need, 1)} N·m`, `avain ${fi(LONG, 2)} m`]} />
    </>
  )
}
const nut = step<Nut>({
  text: '[[momentti|Momentti]] kertoo, kuinka tehokkaasti voima kiertää: $M=Fr$. Tässä $r$ on [[voiman varsi]], etäisyys [[akseli|akselista]]. Kätesi voima on aina yhtä suuri. Avaa mutteri.',
  start: { F: 75, need: 18, r: 0.1, tried: 0, opened: false, guess: '', min: '', twice: '' },
  tasks: [
    {
      text: 'Ennusta: mistä kohdasta mutteri avautuu helpoimmin?',
      key: 'guess',
      options: [
        ['near', 'läheltä mutteria'],
        ['mid', 'avaimen keskeltä'],
        ['end', 'avaimen päästä'],
      ],
      lock: (s) => s.opened,
    },
    { text: 'Kuinka kaukana mutterista käden pitää vähintään olla?', key: 'min', unit: 'm' },
    { text: 'Siirrä käsi ja väännä mutteri auki.', done: (s) => s.opened },
    {
      text: 'Avain on kaksi kertaa pidempi. Kuinka suuri voima riittää avaimen päässä?',
      key: 'twice',
      options: [
        ['half', 'puolet'],
        ['same', 'yhtä suuri'],
        ['double', 'kaksinkertainen'],
      ],
    },
  ],
  Scene: NutScene,
  hint: 'Tarvittava momentti ja voima on annettu. Ratkaise varsi kaavasta M = Fr.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    const r = least(s)
    return (
      first(
        wrongNumber(s.min, r, r * 0.02, {
          at: 'min',
          unit: 'm',
          empty: 'Laske varsi: jaa momentti voimalla.',
          far: `Momentin pitää olla ${fi(s.need, 1)} N·m. Voima on ${fi(s.F)} N. Mikä on varsi?`,
          usual: [
            [s.F / s.need, 'Jaoit väärin päin. Momentti jaetaan voimalla.', 0.1],
            [s.F * s.need, 'Kerroit luvut. Momentti on jo voima kertaa varsi.', 20],
            [r * 100, 'Tämä on senttimetreinä. Muunna se metreiksi.', 1],
          ],
        }),
        !s.opened && { ok: false, say: `Laskit oikein. Siirrä käsi ${fi(r, 2)} metrin päähän ja väännä.` },
        wrongChoice(s.twice, 'half', { at: 'twice', empty: 'Mitä voimalle tapahtuu, kun varsi kaksinkertaistuu mutta momentti pysyy samana?', wrong: { same: 'Laske momentti, kun varsi on kaksinkertainen ja voima sama. Tarvitaanko niin paljon?', double: 'Momentti on voima kertaa varsi. Jos molemmat kasvavat, mitä momentille tapahtuu?' } }),
      ) ?? { ok: true, say: `Käden pitää olla vähintään ${fi(r, 2)} metrin päässä. Pitkä varsi säästää voimaa.${s.guess === 'end' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'end', min: fi(least(s), 2), r: Number(least(s).toFixed(2)), tried: 0, opened: true, twice: 'half' }),
  vary: (n) => [{ F: 90, need: 18, r: 0.08 }, { F: 60, need: 16.8, r: 0.15 }, { F: 70, need: 15.4, r: 0.1 }][(n - 1) % 3],
  after: (s) =>
    `$$M=Fr\\quad\\Rightarrow\\quad r=\\frac MF$$\n\n$$r=\\frac{${tex(s.need, 1)}\\ \\mathrm{N\\cdot m}}{${tex(s.F)}\\ \\mathrm N}=${tex(least(s), 2)}\\ \\mathrm m$$\n\nAvaimen päässä sama mutteri avautuu pienemmällä voimalla.\n\nMomentin yksikkö on N·m. Se ei ole joule: tässä voima on kohtisuorassa etäisyyttä vastaan. Työssä voima ja matka ovat samansuuntaiset.`,
  limits: { F: [40, 120], need: [5, 30], r: [0.05, LONG] },
})

// ------------------------------------------------------------------ 2 · a force at an angle
type Slant = { F: number; r: number; a: number; deg: number; seen: string[]; arm: string; M: string }
const most = (deg: number) => Math.abs(deg - 90) < 2.6
const none = (deg: number) => deg < 2.6 || deg > 357.4 || Math.abs(deg - 180) < 2.6
function SlantScene({ s, set, solved }: SceneProps<Slant>) {
  const M = torque(s.F, s.r, s.deg)
  const known = solved || about(num(s.M, 'N·m'), torque(s.F, s.r, s.a), 0.02)
  const secret = !known && Math.abs(s.deg - s.a) < 2.6
  const aim = (deg: number, live: boolean) => set({ deg, ...(live ? {} : { seen: [...new Set([...s.seen, ...(most(deg) ? ['most'] : none(deg) ? ['none'] : [])])] }) }, live)
  return (
    <>
      <Wrench r={s.r} F={s.F} deg={s.deg} long={LONG} arm={secret ? '? m' : `${fi(Math.abs(leverArm(s.r, s.deg)), 3)} m`} onAim={aim} fixed={solved} height={300} label={`Avain ja voima, jonka kulma avaimeen on ${fi(s.deg)} astetta. Katkoviiva jatkaa voimaa molempiin suuntiin. Varsi on lyhin matka mutterista tähän viivaan.`} />
      <WorkBar W={M} max={s.F * s.r} label="Momentti" unit="N·m" digits={1} hidden={secret} />
      <Readings items={[{ label: 'Voiman ja avaimen kulma', value: `${fi(s.deg)}°` }]} />
      <Fixed items={[`voima ${fi(s.F)} N`, `käden etäisyys ${fi(s.r, 2)} m`, `laske kulmalla α = ${fi(s.a)}°`]} />
    </>
  )
}
const slant = step<Slant>({
  text: 'Nyt voima on vinossa. Varsi on lyhin matka akselista voiman suoraan. Se on [[kohtisuora|kohtisuorassa]] suoraa vastaan: $M=Fr\\sin\\alpha$. Käännä voimaa ja katso varren pituutta.',
  start: { F: 60, r: 0.28, a: 40, deg: 40, seen: [], arm: '', M: '' },
  tasks: [
    { text: 'Etsi suunta, jossa momentti on suurin.', done: (s) => s.seen.includes('most') },
    { text: 'Etsi suunta, jossa voima ei kierrä avainta ollenkaan.', done: (s) => s.seen.includes('none') },
    { text: 'Käytä nyt kulmaa $\\alpha$, joka on annettu kuvan alla. Laske voiman varsi $r\\sin\\alpha$.', key: 'arm', unit: 'm' },
    { text: 'Laske momentti, kun kulma on sama.', key: 'M', unit: 'N·m' },
  ],
  Scene: SlantScene,
  hint: 'Voiman varsi on kolmion lyhyt sivu: r sin α. Kerro se voimalla. Tarkista, että laskin käyttää asteita.',
  check: (s) => {
    if (!s.seen.includes('most')) return { ok: false, say: 'Käännä voimaa ja seuraa momentin palkkia. Missä suunnassa se on pisin?' }
    if (!s.seen.includes('none')) return { ok: false, say: 'Etsi vielä suunta, jossa varsi on nolla. Minne voiman suora silloin kulkee?' }
    const arm = leverArm(s.r, s.a)
    const M = torque(s.F, s.r, s.a)
    const cos = s.r * Math.cos((s.a * Math.PI) / 180)
    return (
      first(
        wrongNumber(s.arm, arm, arm * 0.02, {
          at: 'arm',
          unit: 'm',
          empty: `Laske r sin α, kun r = ${fi(s.r, 2)} m ja α = ${fi(s.a)}°.`,
          far: `Laske ${fi(s.r, 2)} m · sin ${fi(s.a)}°. Käyttääkö laskimesi asteita?`,
          usual: [
            [cos, 'Käytit kosinia. Varsi on kulmaa vastapäätä: tarvitset sinin.', 0.003],
            [s.r, 'Tämä on käden etäisyys mutterista. Varsi on lyhyempi, kun voima on vinossa.', 0.002],
            [Math.abs(s.r * Math.sin(s.a)), 'Laskimesi käyttää radiaaneja. Vaihda asteisiin.', 0.004],
          ],
        }),
        wrongNumber(s.M, M, M * 0.02, {
          at: 'M',
          unit: 'N·m',
          empty: 'Kerro voima varrella.',
          far: `Varsi on ${fi(arm, 3)} m ja voima ${fi(s.F)} N. Mikä on momentti?`,
          usual: [
            [s.F * s.r, 'Näin suuri momentti olisi, jos voima olisi kohtisuorassa avainta vastaan.', 0.2],
            [s.F * cos, 'Käytit kosinia. Varsi on r sin α.', 0.2],
          ],
        }),
      ) ?? { ok: true, say: `Varsi on ${fi(arm, 3)} m ja momentti ${fi(M, 1)} N·m. Momentti on suurin, kun voima on kohtisuorassa avainta vastaan.` }
    )
  },
  solve: (s) => ({ ...s, deg: s.a, seen: ['most', 'none'], arm: fi(leverArm(s.r, s.a), 3), M: fi(torque(s.F, s.r, s.a), 1) }),
  vary: (n) => [{ F: 80, r: 0.25, a: 50, deg: 50 }, { F: 45, r: 0.3, a: 35, deg: 35 }, { F: 70, r: 0.22, a: 65, deg: 65 }][(n - 1) % 3],
  after: (s) =>
    `$$M=Fr\\sin\\alpha$$\n\n$$M=${tex(s.F)}\\ \\mathrm N\\cdot${tex(s.r, 2)}\\ \\mathrm m\\cdot\\sin${s.a}^\\circ\\approx${tex(torque(s.F, s.r, s.a), 1)}\\ \\mathrm{N\\cdot m}$$\n\nKun voima osoittaa suoraan mutteriin tai siitä poispäin, varsi on nolla. Silloin voima vain työntää tai vetää avainta.\n\nMomentilla on suunta: vastapäivään on tavallisesti **positiivinen** ja myötäpäivään **negatiivinen**.`,
  limits: { F: [20, 120], r: [0.1, LONG], a: [20, 80], deg: [0, 360] },
})

// ------------------------------------------------------------------ 3 · a seesaw
type Saw = { m1: number; x1: number; m2: number; x2: number; free: boolean; level: boolean; guess: string; x: string; N: string }
const HALF = 2.4
const place = (s: Pick<Saw, 'm1' | 'x1' | 'm2'>) => (s.m1 * s.x1) / s.m2
const lean = (s: Pick<Saw, 'm1' | 'x1' | 'm2' | 'x2'>) => {
  const [left, right] = [s.m1 * s.x1, s.m2 * s.x2]
  return Math.abs(left - right) < 0.022 * left ? 0 : left > right ? 11 : -11
}
function SawScene({ s, set, solved }: SceneProps<Saw>) {
  const tilt = s.free ? lean(s) : 0
  const free = solved || (!!s.guess && !!s.x.trim())
  return (
    <>
      <Seesaw
        list={[
          { m: s.m1, x: -s.x1 },
          { m: s.m2, x: s.x2 },
        ]}
        half={HALF}
        tilt={tilt}
        held={!s.free}
        N={solved ? (s.m1 + s.m2) * G : undefined}
        label={`Keinulauta. Vasemmalla ${fi(s.m1)} kg etäisyydellä ${fi(s.x1, 2)} m, oikealla ${fi(s.m2)} kg etäisyydellä ${fi(s.x2, 2)} m. ${!s.free ? 'Lautaa pidetään paikallaan.' : tilt ? `Lauta kallistuu ${tilt > 0 ? 'vasemmalle' : 'oikealle'}.` : 'Lauta on tasapainossa.'}`}
      />
      <Slider label="Oikean lapsen etäisyys" sym="r" unit="m" value={s.x2} min={0.4} max={2.2} step={0.05} digits={2} disabled={!free || solved} onLive={(x2) => set({ x2, free: false }, true)} onDone={(x2) => set({ x2, free: false })} />
      <div className="sim-row spread">
        <button type="button" className="btn" disabled={!free || solved} onClick={() => set(s.free ? { free: false } : { free: true, level: s.level || lean(s) === 0 })}>
          {s.free ? 'Tue lauta' : 'Päästä lauta irti'}
        </button>
        <span className="muted small">{!free ? 'Laske ensin. Sitten voit kokeilla.' : s.free ? (tilt ? 'Lauta kallistui.' : 'Lauta pysyy vaakasuorassa.') : ''}</span>
      </div>
      <Fixed items={[`vasen lapsi ${fi(s.m1)} kg, ${fi(s.x1, 2)} m akselista`, `oikea lapsi ${fi(s.m2)} kg`, 'laudan painoa ei oteta huomioon']} />
    </>
  )
}
const saw = step<Saw>({
  text: 'Kappale on [[tasapaino|tasapainossa]], kun se ei liiku eikä kierry. Silloin momentti vastapäivään on yhtä suuri kuin momentti myötäpäivään. Lapset istuvat keinulaudalla. Oikea lapsi on painavampi.',
  start: { m1: 28, x1: 2, m2: 40, x2: 2, free: false, level: false, guess: '', x: '', N: '' },
  tasks: [
    {
      text: 'Ennusta: mihin painavamman lapsen pitää istua?',
      key: 'guess',
      options: [
        ['near', 'lähemmäs akselia'],
        ['same', 'yhtä kauas kuin kevyt lapsi'],
        ['far', 'kauemmas akselista'],
      ],
      lock: (s) => s.level,
    },
    { text: 'Laske, kuinka kaukana akselista painavamman lapsen pitää istua.', key: 'x', unit: 'm' },
    { text: 'Siirrä lapsi ja päästä lauta irti. Sen pitää pysyä vaakasuorassa.', done: (s) => s.level },
    { text: 'Akseli kantaa molemmat lapset. Kuinka suuri sen tukivoima on?', key: 'N', unit: 'N' },
  ],
  Scene: SawScene,
  hint: 'Momentit ovat yhtä suuret: m₁g · r₁ = m₂g · r₂. Voit jakaa molemmat puolet luvulla g.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    const x = place(s)
    const N = (s.m1 + s.m2) * G
    return (
      first(
        wrongNumber(s.x, x, x * 0.02, {
          at: 'x',
          unit: 'm',
          empty: 'Merkitse momentit yhtä suuriksi ja ratkaise oikean lapsen etäisyys.',
          far: `Vasemmalla on ${fi(s.m1)} kg · ${fi(s.x1, 2)} m. Millä etäisyydellä ${fi(s.m2)} kg antaa saman tulon?`,
          usual: [
            [(s.m2 * s.x1) / s.m1, 'Tulos on suurempi kuin kevyen lapsen etäisyys. Vaihdoitko massat?', 0.03],
            [s.x1 - (s.m2 - s.m1) / 100, 'Laske momentit: massa kertaa etäisyys. Erotus ei riitä.', 0.01],
          ],
        }),
        !s.level && { ok: false, say: `Siirrä lapsi ${fi(x, 2)} metrin päähän akselista ja päästä lauta irti.` },
        wrongNumber(s.N, N, N * 0.02, {
          at: 'N',
          unit: 'N',
          empty: 'Voimien summa on nolla. Mitkä voimat osoittavat alaspäin?',
          far: `Akseli kantaa painon (${fi(s.m1)} kg + ${fi(s.m2)} kg) · g. Laske se newtoneina.`,
          usual: [
            [s.m1 + s.m2, 'Tämä on massa kilogrammoina. Laske siitä paino.', 0.5],
            [(s.m2 - s.m1) * G, 'Molemmat painot osoittavat alaspäin. Vähennetäänkö ne vai lasketaanko ne yhteen?', 3],
          ],
        }),
      ) ?? { ok: true, say: `Painavampi lapsi istuu ${fi(x, 2)} metrin päässä. Akselin tukivoima on ${fi(N)} N.${s.guess === 'near' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'near', x: fi(place(s), 2), x2: Number(place(s).toFixed(2)), free: true, level: true, N: fi((s.m1 + s.m2) * G) }),
  vary: (n) => [{ m1: 24, x1: 2.1, m2: 36, x2: 2.1 }, { m1: 30, x1: 1.8, m2: 45, x2: 1.8 }, { m1: 26, x1: 2, m2: 40, x2: 2 }][(n - 1) % 3],
  after: (s) =>
    `$$m_1g\\,r_1=m_2g\\,r_2\\quad\\Rightarrow\\quad r_2=\\frac{m_1r_1}{m_2}$$\n\n$$r_2=\\frac{${tex(s.m1)}\\ \\mathrm{kg}\\cdot${tex(s.x1, 2)}\\ \\mathrm m}{${tex(s.m2)}\\ \\mathrm{kg}}=${tex(place(s), 2)}\\ \\mathrm m$$\n\nTasapainossa on **kaksi** ehtoa:\n\n$$\\Sigma\\bar F=0\\qquad\\Sigma M=0$$\n\nVoimien summa: akseli työntää ylöspäin yhtä paljon kuin lapset painavat. Akselin tukivoima ei kierrä lautaa, koska sen varsi on nolla.`,
  limits: { m1: [15, 60], x1: [1, 2.3], m2: [15, 80], x2: [0.4, 2.3] },
})

// ------------------------------------------------------------------ 4 · a plank on two supports
type Walk = { L: number; m: number; M: number; x: number; x0: number; even: boolean; guess: string; N2: string; N1: string }
const forces = (s: Pick<Walk, 'L' | 'm' | 'M'>, x: number) => supports({ L: s.L, m: s.m, a: 0, b: s.L, M: s.M, x })
function WalkScene({ s, set, solved }: SceneProps<Walk>) {
  const N = forces(s, s.x)
  const right = forces(s, s.x0)
  const known = solved || (about(num(s.N2, 'N'), right[1], 0.02) && about(num(s.N1, 'N'), right[0], 0.02))
  const go = (x: number) => ({ x, even: s.even || Math.abs(x - s.L / 2) < 0.06 })
  return (
    <>
      <PlankView L={s.L} m={s.m} M={s.M} x={s.x} a={0} b={s.L} N={N} hide={!known} arrows label={`Lankku on kahden vaa’an päällä. Henkilö seisoo ${fi(s.x, 1)} metrin päässä vasemmasta päästä. ${known ? `Vaa’at näyttävät ${fi(N[0])} ja ${fi(N[1])} newtonia.` : 'Vaakojen lukemat ovat peitossa.'}`} />
      <Slider label="Henkilön paikka" sym="x" unit="m" value={s.x} min={0} max={s.L} step={0.1} nudge={0.5} digits={1} disabled={!known} onLive={(x) => set({ x }, true)} onDone={(x) => set(go(x))} />
      {!known && <p className="muted small">Laske ensin tukivoimat. Sitten vaa’at näyttävät lukemat ja henkilö voi kävellä.</p>}
      <Fixed items={[`lankku ${fi(s.L, 1)} m, ${fi(s.m)} kg`, `henkilö ${fi(s.M)} kg`]} />
    </>
  )
}
const walk = step<Walk>({
  text: 'Lankun päät ovat kahden vaa’an päällä. Lankun oma paino vaikuttaa sen keskellä, [[painopiste|painopisteessä]]. Valitse akseliksi vasen tuki. Silloin voiman $N_1$ varsi on nolla, ja se katoaa yhtälöstä.',
  start: { L: 5, m: 24, M: 62, x: 1.5, x0: 1.5, even: false, guess: '', N2: '', N1: '' },
  tasks: [
    {
      text: 'Ennusta: kumpi tuki kantaa nyt enemmän?',
      key: 'guess',
      options: [
        ['left', 'vasen'],
        ['right', 'oikea'],
        ['same', 'Ne kantavat yhtä paljon.'],
      ],
      lock: (s) => !!s.N1.trim() && !!s.N2.trim(),
    },
    { text: 'Laske oikean tuen voima $N_2$.', key: 'N2', unit: 'N' },
    { text: 'Laske vasemman tuen voima $N_1$.', key: 'N1', unit: 'N' },
    { text: 'Kävele lankulla. Etsi paikka, jossa tuet kantavat yhtä paljon.', done: (s) => s.even },
  ],
  Scene: WalkScene,
  hint: 'Momentit vasemman tuen suhteen: N₂L = Mgx + mg · L/2. Sitten voimat: N₁ + N₂ = (M + m)g.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    const [N1, N2] = forces(s, s.x0)
    const all = (s.M + s.m) * G
    return (
      first(
        wrongNumber(s.N2, N2, N2 * 0.02, {
          at: 'N2',
          unit: 'N',
          empty: 'Kirjoita momenttiyhtälö vasemman tuen suhteen. Mitkä kaksi painoa kiertävät lankkua?',
          far: `Henkilön varsi on ${fi(s.x0, 1)} m, lankun painon varsi ${fi(s.L / 2, 1)} m ja voiman N₂ varsi ${fi(s.L, 1)} m.`,
          usual: [
            [(s.M * G * s.x0) / s.L, 'Unohditko lankun oman painon?', 5],
            [N1, 'Tämä on vasemman tuen voima. Mitkä varret mitataan vasemmasta tuesta?', 5],
            [N2 / G, 'Unohditko luvun g? Paino on mg.', 0.6],
            [all / 2, 'Tuet kantavat yhtä paljon vain, kun henkilö on keskellä.', 5],
          ],
        }),
        wrongNumber(s.N1, N1, N1 * 0.02, {
          at: 'N1',
          unit: 'N',
          empty: 'Voimien summa on nolla: N₁ + N₂ = koko paino.',
          far: `Lankku ja henkilö painavat yhdessä ${fi(all)} N. Kuinka suuri osa jää vasemmalle tuelle?`,
          usual: [
            [s.M * G - N2, 'Unohditko lankun painon voimien summasta?', 5],
            [all, 'Tämä on koko paino. Vähennä siitä N₂.', 5],
          ],
        }),
        !s.even && { ok: false, say: 'Laskit oikein. Kävele nyt lankulla ja vertaa vaakojen lukemia.' },
      ) ?? { ok: true, say: `N₂ ≈ ${fi(N2)} N ja N₁ ≈ ${fi(N1)} N. Lähempänä oleva tuki kantaa enemmän. Keskellä tuet kantavat yhtä paljon.${s.guess === 'left' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => {
    const [N1, N2] = forces(s, s.x0)
    return { ...s, guess: s.guess || 'left', N2: fi(N2), N1: fi(N1), x: s.L / 2, even: true }
  },
  vary: (n) => [{ L: 6, m: 30, M: 54, x: 1.8, x0: 1.8 }, { L: 4.4, m: 18, M: 70, x: 1.1, x0: 1.1 }, { L: 5.2, m: 26, M: 58, x: 2, x0: 2 }][(n - 1) % 3],
  after: (s) => {
    const [N1, N2] = forces(s, s.x0)
    return `Akseli on vasemmassa tuessa:\n\n$$N_2L=Mgx+mg\\cdot\\frac L2$$\n\n$$N_2=\\frac{(${tex(s.M)}\\cdot${tex(s.x0, 1)}+${tex(s.m)}\\cdot${tex(s.L / 2, 1)})\\cdot9{,}81}{${tex(s.L, 1)}}\\ \\mathrm N\\approx${tex(N2)}\\ \\mathrm N$$\n\n$$N_1=(M+m)g-N_2\\approx${tex(N1)}\\ \\mathrm N$$\n\nVoit valita akselin itse. Valitse kohta, jossa tuntematon voima vaikuttaa. Silloin yhtälöön jää vain yksi tuntematon.\n\nVarsi mitataan aina valitusta akselista.`
  },
  limits: { L: [3, 8], m: [5, 60], M: [30, 100], x: [0, 8], x0: [0.5, 3] },
})

// ------------------------------------------------------------------ 5 · when does it fall over?
type Tip = { wide: number; low: number; high: number; load: string; deg: number; fell: string[]; guess: string; a: string; where: string }
const tall = (s: Pick<Tip, 'low' | 'high' | 'load'>) => (s.load === 'high' ? s.high : s.low)
function TipScene({ s, set, solved }: SceneProps<Tip>) {
  const h = tall(s)
  const over = s.deg > tipsAt(s.wide, h)
  const go = (deg: number) => ({ deg, fell: deg > tipsAt(s.wide, h) ? [...new Set([...s.fell, s.load])] : s.fell })
  return (
    <>
      <Lorry wide={s.wide} h={h} deg={s.deg} over={over} high={s.load === 'high'} label={`Kuorma-auto takaa. Alusta on kallellaan ${fi(s.deg)} astetta. Painopiste on ${fi(h, 1)} metrin korkeudella. ${over ? 'Auto kaatui.' : 'Auto pysyy pystyssä.'}`} />
      <Slider label="Alustan kallistus" sym="α" unit="°" value={s.deg} min={0} max={50} step={1} nudge={2} disabled={(!s.guess && !solved) || solved} onLive={(deg) => set({ deg }, true)} onDone={(deg) => set(go(deg))} />
      <div className="sim-row spread">
        <Toggle
          label="Kuorma"
          value={s.load}
          options={[
            ['low', 'kuorma alhaalla'],
            ['high', 'kuorma ylhäällä'],
          ]}
          onPick={(load) => set({ load, deg: 0 })}
          disabled={solved}
        />
      </div>
      <Readings items={[{ label: 'Painopisteen korkeus', value: `${fi(h, 1)} m` }, ...(over ? [{ label: 'Auto', value: 'kaatui', tone: 'bad' as const }] : [])]} />
      <Fixed items={[`pyörien väli ${fi(s.wide, 1)} m`, 'kuva takaa päin']} />
    </>
  )
}
const tip = step<Tip>({
  text: 'Kuorma-auto seisoo alustalla, joka kallistuu. Pallo on auton painopiste. Katkoviiva näyttää painon suunnan. Tutki, milloin auto kaatuu.',
  start: { wide: 2, low: 1.1, high: 1.9, load: 'low', deg: 0, fell: [], guess: '', a: '', where: '' },
  tasks: [
    {
      text: 'Ennusta: milloin auto kaatuu helpommin?',
      key: 'guess',
      options: [
        ['low', 'kun kuorma on alhaalla'],
        ['high', 'kun kuorma on ylhäällä'],
        ['same', 'Kuorman paikka ei vaikuta.'],
      ],
      lock: (s) => s.fell.length > 1,
    },
    { text: 'Kallista autoa molemmilla kuormilla, kunnes se kaatuu.', done: (s) => s.fell.includes('low') && s.fell.includes('high') },
    {
      text: 'Missä kohdassa painon suora kulkee, kun auto alkaa kaatua?',
      key: 'where',
      options: [
        ['mid', 'pyörien puolivälissä'],
        ['foot', 'alemman pyörän kohdalla'],
        ['top', 'ylemmän pyörän kohdalla'],
      ],
    },
    { text: 'Laske kulma, jossa auto kaatuu, kun kuorma on ylhäällä.', key: 'a', unit: '°' },
  ],
  Scene: TipScene,
  hint: 'Piirrä suorakulmainen kolmio: alla puolet pyörien välistä, pystyssä painopisteen korkeus. Kulman tangentti on niiden suhde.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (s.fell.length < 2) return { ok: false, say: `Kallista autoa myös, kun kuorma on ${s.fell.includes('low') ? 'ylhäällä' : 'alhaalla'}.` }
    const a = tipsAt(s.wide, s.high)
    return (
      first(
        wrongChoice(s.where, 'foot', { at: 'where', empty: 'Kallista hitaasti ja katso katkoviivaa juuri ennen kaatumista.', wrong: { mid: 'Näin on, kun alusta on vaakasuorassa. Minne viiva siirtyy, kun alusta kallistuu?', top: 'Kumpaan suuntaan viiva siirtyy: kohti alempaa vai ylempää pyörää?' } }),
        wrongNumber(s.a, a, 0.7, {
          at: 'a',
          unit: '°',
          empty: `Kun auto alkaa kaatua, tan α = (${fi(s.wide, 1)} m : 2) : ${fi(s.high, 1)} m. Ratkaise α.`,
          far: 'Kulman tangentti on puolet pyörien välistä jaettuna painopisteen korkeudella.',
          usual: [
            [90 - a, 'Vaihdoitko kolmion sivut? Matala auto kestää suuremman kulman.', 0.8],
            [(Math.atan(s.wide / s.high) * 180) / Math.PI, 'Painopiste on keskellä. Käytä puolta pyörien välistä.', 0.8],
            [tipsAt(s.wide, s.low), 'Tämä on kulma, kun kuorma on alhaalla.', 0.7],
          ],
        }),
      ) ?? { ok: true, say: `Kun kuorma on ylhäällä, auto kaatuu jo ${fi(a)} asteen kulmassa. Kuorma alhaalla se kestää ${fi(tipsAt(s.wide, s.low))} astetta.${s.guess === 'high' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'high', load: 'high', deg: Math.floor(tipsAt(s.wide, s.high)), fell: ['low', 'high'], where: 'foot', a: fi(tipsAt(s.wide, s.high), 1) }),
  vary: (n) => [{ wide: 1.9, low: 1.2, high: 2.1 }, { wide: 2.2, low: 1.2, high: 2 }, { wide: 1.8, low: 1, high: 1.7 }][(n - 1) % 3],
  after: (s) =>
    `Alempi pyörä on akseli. Niin kauan kuin painon suora kulkee pyörien välistä, paino kiertää autoa takaisin. Kun suora menee pyörän yli, paino kaataa auton.\n\n$$\\tan\\alpha=\\frac{\\frac12\\cdot${tex(s.wide, 1)}\\ \\mathrm m}{${tex(s.high, 1)}\\ \\mathrm m}\\quad\\Rightarrow\\quad\\alpha\\approx${tex(tipsAt(s.wide, s.high))}^\\circ$$\n\nLeveä ja matala kappale on vakaa. Siksi kilpa-auto on matala, ja kuorma-auton raskaat tavarat laitetaan alas.`,
  limits: { wide: [1.4, 3], low: [0.8, 1.6], high: [1.4, 2.6], deg: [0, 50] },
})

// ------------------------------------------------------------------ everything free
type Free = { x: number; M: number; m: number; b: number }
function FreeScene({ s, set }: SceneProps<Free>) {
  const N = supports({ L: 5, m: s.m, a: 0, b: s.b, M: s.M, x: s.x })
  const tips = N[0] < 0
  return (
    <>
      <PlankView L={5} m={s.m} M={s.M} x={s.x} a={0} b={s.b} N={tips ? [0, (s.M + s.m) * G] : N} drop={tips ? 7 : 0} arrows label={`Lankku kahden tuen päällä. Oikea tuki on ${fi(s.b, 1)} metrin kohdalla ja henkilö ${fi(s.x, 1)} metrin kohdalla. ${tips ? 'Lankku keikahti.' : `Tuet kantavat ${fi(N[0])} ja ${fi(N[1])} newtonia.`}`} />
      <p className={`sim-note${tips ? ' warn' : ''}`}>{tips ? 'Lankku keikahti: vasemman tuen pitäisi vetää alaspäin.' : 'Molemmat tuet työntävät lankkua ylöspäin.'}</p>
      <div className="sim-sliders">
        <Slider label="Henkilön paikka" sym="x" unit="m" value={s.x} min={0} max={5} step={0.1} nudge={0.5} digits={1} {...moves(set, 'x')} />
        <Slider label="Oikean tuen paikka" unit="m" value={s.b} min={2} max={5} step={0.1} nudge={0.5} digits={1} {...moves(set, 'b')} />
        <Slider label="Henkilön massa" sym="M" unit="kg" value={s.M} min={30} max={100} step={2} {...moves(set, 'M')} />
        <Slider label="Lankun massa" sym="m" unit="kg" value={s.m} min={5} max={60} step={1} nudge={5} {...moves(set, 'm')} />
      </div>
    </>
  )
}

export default {
  terms: TERMS['fy5-momentti'],
  steps: { avain: nut, varsi: slant, keinulauta: saw, lankku: walk, kaatuminen: tip },
  free: {
    text: 'Siirrä oikeaa tukea keskemmälle ja kävele lankun päähän. Milloin lankku keikahtaa? Laske paikka ja tarkista.',
    start: { x: 1.5, M: 60, m: 20, b: 3.5 },
    Scene: FreeScene,
  },
  remember: [
    'Momentti on voima kertaa voiman varsi: $M=Fr$.',
    'Varsi on kohtisuora etäisyys akselista voiman suoraan. Vinolle voimalle $M=Fr\\sin\\alpha$.',
    'Tasapainossa $\\Sigma\\bar F=0$ ja $\\Sigma M=0$.',
    'Valitse akseli niin, että tuntematon voima katoaa yhtälöstä.',
    'Kappaleen oma paino piirretään painopisteeseen.',
    'Kappale kaatuu, kun painon suora kulkee tukipinnan ulkopuolelta.',
  ],
  limits: 'Kaikki voimat ovat kuvan tasossa. Lankku ja lauta eivät taivu. Kuorma-auton jouset eivät painu, ja se kaatuu niin hitaasti, että vain paino ja tukivoimat ratkaisevat.',
} satisfies Lesson
