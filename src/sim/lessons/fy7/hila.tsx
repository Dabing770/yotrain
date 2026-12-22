import { about, fi, near, num, tex } from '../../format'
import { double, filtered, highest, middle, orderAngle, single, spacing, spotAt } from '../../physics/slits'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, moves, Readings, RunBar, Slider, Toggle } from '../../player/Controls'
import { useRun } from '../../player/useRun'
import { FilmView, FishView, GratingBench, PolarView, RoundScreen, SlitView, WallView } from '../../scenes/slits'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

const [NM, UM, MM] = [1e-9, 1e-6, 1e-3]

// ------------------------------------------------------------------ 1 · one narrow slit
type One = { a: number; a0: number; nm: number; L: number; guess: string; seen: number[]; w: string; blue: string; tried: boolean }
const [RED, BLUE] = [650, 450]
const bright = (s: Pick<One, 'nm' | 'L'>, a: number) => middle(s.nm * NM, s.L, a * UM) * 100
function OneScene({ s, set, solved }: SceneProps<One>) {
  return (
    <>
      <SlitView holes={[[0, s.a]]} across={600} note={`rako suurennettuna: ${fi(s.a)} µm`} label={`Rako, jonka leveys on ${fi(s.a)} mikrometriä.`} />
      <WallView f={(x) => single(x / 100, s.nm * NM, s.a * UM, s.L)} nm={s.nm} half={4.2} unit="cm" step={1} height={128} label={`Kuvio seinällä. Kirkkaan keskikohdan leveys on ${fi(bright(s, s.a), 1)} senttimetriä.`} />
      <Slider label="Raon leveys" sym="a" unit="µm" value={s.a} min={50} max={400} step={10} nudge={10} disabled={!s.guess || solved} onLive={(a) => set({ a }, true)} onDone={(a) => set({ a, seen: [...new Set([...s.seen, a])].slice(-12) })} />
      <div className="sim-row spread">
        <Toggle
          label="Laserin väri"
          value={s.nm === BLUE ? 'blue' : 'red'}
          options={[
            ['red', 'punainen'],
            ['blue', 'sininen'],
          ]}
          disabled={!s.blue || solved}
          onPick={(v) => set({ nm: v === 'blue' ? BLUE : RED, tried: s.tried || v === 'blue' })}
        />
      </div>
      <Fixed items={[`vertaa: ${fi(s.a0)} µm ja ${fi(s.a0 / 2)} µm`, `seinä on ${fi(s.L, 1)} m:n päässä`, 'punainen 650 nm, sininen 450 nm']} />
    </>
  )
}
const one = step<One>({
  text: 'Laser osuu hyvin kapeaan [[rako|rakoon]]. Jos valo kulkisi vain suoraan, seinällä olisi raon kuva. Mutta valo on aalto: se leviää raon takana. Tämä on **diffraktio**.',
  start: { a: 200, a0: 200, nm: RED, L: 2, guess: '', seen: [], w: '', blue: '', tried: false },
  tasks: [
    {
      text: 'Ennusta: rako kapenee puoleen. Miten kirkas keskikohta seinällä muuttuu?',
      key: 'guess',
      options: [
        ['half', 'Se kapenee puoleen.'],
        ['double', 'Se levenee kaksinkertaiseksi.'],
        ['same', 'Se ei muutu.'],
      ],
      lock: (s) => s.seen.includes(s.a0 / 2),
    },
    { text: 'Säädä kapeampi rako, joka on kuvan alla.', done: (s) => s.seen.includes(s.a0 / 2) },
    { text: 'Mittaa kirkkaan keskikohdan leveys tällä raolla: pimeästä kohdasta pimeään kohtaan.', key: 'w', unit: 'cm' },
    {
      text: 'Päättele: laser vaihtuu siniseen. Sen aallonpituus on lyhyempi. Mitä kuviolle tapahtuu?',
      key: 'blue',
      options: [
        ['narrow', 'Se kapenee.'],
        ['wide', 'Se levenee.'],
        ['same', 'Vain väri muuttuu.'],
      ],
      lock: (s) => s.tried,
    },
    { text: 'Vaihda sininen laser ja tarkista.', done: (s) => s.tried },
  ],
  Scene: OneScene,
  hint: 'Mittaa pimeistä kohdista keskikohdan molemmin puolin. Muista FY5: aalto leviää paljon, kun aukko on pieni aallonpituuteen verrattuna.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.seen.includes(s.a0 / 2)) return { ok: false, say: `Säädä raon leveydeksi ${fi(s.a0 / 2)} µm.` }
    const w = bright({ nm: RED, L: s.L }, s.a0 / 2)
    return (
      first(
        wrongNumber(s.w, w, w * 0.09, {
          at: 'w',
          unit: 'cm',
          empty: 'Etsi lähimmät pimeät kohdat keskikohdan vasemmalta ja oikealta puolelta.',
          far: 'Mittaa pimeästä kohdasta pimeään kohtaan keskikohdan yli. Käytä punaista laseria.',
          usual: [[w / 2, 'Tämä on matka keskeltä pimeään kohtaan. Mittaa koko leveys.', w * 0.06], [2 * w, 'Mittasit liian kauas. Pysähdy ensimmäiseen pimeään kohtaan.', w * 0.1]],
        }),
        wrongChoice(s.blue, 'narrow', { at: 'blue', empty: 'Leviääkö lyhyt aalto raossa enemmän vai vähemmän kuin pitkä?', wrong: { wide: 'Aalto leviää sitä enemmän, mitä pitempi se on. Sinisen aallonpituus on lyhyempi.', same: 'Leviäminen riippuu aallonpituudesta. Kokeile sinistä laseria.' } }),
        !s.tried && { ok: false, say: 'Vaihda vielä sininen laser ja katso kuviota.' },
      ) ?? { ok: true, say: `Keskikohta on ${fi(w, 1)} cm leveä: kaksi kertaa niin leveä kuin leveämmällä raolla. Kapea rako levittää valoa enemmän.${s.guess === 'double' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'double', a: s.a0 / 2, seen: [s.a0, s.a0 / 2], nm: RED, w: fi(bright({ nm: RED, L: s.L }, s.a0 / 2), 1), blue: 'narrow', tried: true }),
  vary: (n) => [{ a: 240, a0: 240, L: 2.4 }, { a: 160, a0: 160, L: 1.8 }, { a: 280, a0: 280, L: 3 }][(n - 1) % 3],
  after:
    'Kapea rako: leveä kuvio. Tämä on aivan päinvastoin kuin varjo. Hiukkaset eivät tekisi näin, joten valo käyttäytyy tässä kuin **aalto**.\n\nKuvio on leveä myös silloin, kun aallonpituus on pitkä.\n\nMiksi tavallisessa ikkunassa ei näy tällaista? Ikkuna on yli miljoona kertaa leveämpi kuin valon aallonpituus. Silloin leviäminen on niin pientä, että sitä ei huomaa.',
  limits: { a: [50, 400], a0: [100, 400], L: [1, 4], nm: [400, 700] },
})

// ------------------------------------------------------------------ 2 · two slits
type Two = { d: number; d0: number; nm: number; L: number; open: boolean; guess: string; dx: string; lam: string; near: string; tried: boolean }
const SLIT = 30
const gap = (s: Pick<Two, 'nm' | 'L'>, d: number) => spacing(s.nm * NM, s.L, d * MM) / MM
function TwoScene({ s, set, solved }: SceneProps<Two>) {
  const f = s.open ? (x: number) => double(x / 1000, s.nm * NM, s.d * MM, SLIT * UM, s.L) : (x: number) => single(x / 1000, s.nm * NM, SLIT * UM, s.L)
  return (
    <>
      <SlitView holes={s.open ? [[(-s.d * 1000) / 2, SLIT], [(s.d * 1000) / 2, SLIT]] : [[(-s.d * 1000) / 2, SLIT]]} across={500} note={s.open ? `rakojen väli ${fi(s.d, 3)} mm` : 'yksi rako auki'} label={s.open ? `Kaksi rakoa. Niiden väli on ${fi(s.d, 3)} millimetriä.` : 'Yksi rako on auki.'} />
      <WallView f={f} nm={s.nm} half={32} unit="mm" step={10} height={132} label={s.open ? `Seinällä on monta kirkasta viivaa. Viivojen väli on ${fi(gap(s, s.d), 1)} millimetriä.` : 'Seinällä on yksi leveä kirkas alue.'} />
      <div className="sim-row spread">
        <button type="button" className="btn small" disabled={!s.guess || s.open} onClick={() => set({ open: true })}>
          Avaa toinen rako
        </button>
      </div>
      <Slider label="Rakojen väli" sym="d" unit="mm" value={s.d} min={0.05} max={0.4} step={0.005} digits={3} disabled={!s.near || solved} onLive={(d) => set({ d }, true)} onDone={(d) => set({ d, tried: s.tried || about(d, s.d0 / 2, 0.04) })} />
      <Fixed items={[`rakojen väli alussa d = ${fi(s.d0, 2)} mm`, `seinän etäisyys L = ${fi(s.L, 2)} m`, 'yksi pieni väli mitassa on 2 mm']} />
    </>
  )
}
const two = step<Two>({
  text: 'Thomas Young teki tämän kokeen vuonna 1801. Yksi rako on auki, ja seinällä on yksi leveä alue. Nyt avaat toisen raon viereen. Jos valo olisi pieniä kuulia, niitä tulisi vain lisää.',
  start: { d: 0.15, d0: 0.15, nm: 532, L: 1.5, open: false, guess: '', dx: '', lam: '', near: '', tried: false },
  tasks: [
    {
      text: 'Ennusta: avaat toisen raon. Mitä seinällä näkyy?',
      key: 'guess',
      options: [
        ['two', 'kaksi kirkasta viivaa'],
        ['many', 'monta kirkasta ja pimeää viivaa'],
        ['more', 'sama alue, mutta kaikkialla kirkkaampi'],
      ],
      lock: (s) => s.open,
    },
    { text: 'Avaa toinen rako.', done: (s) => s.open },
    { text: 'Mittaa kahden vierekkäisen kirkkaan viivan väli. Mittaa monta väliä ja jaa.', key: 'dx', unit: 'mm' },
    { text: 'Laske laserin aallonpituus.', key: 'lam', unit: 'nm' },
    {
      text: 'Raot tuodaan puolet lähemmäs toisiaan. Mitä viivojen väleille tapahtuu?',
      key: 'near',
      options: [
        ['half', 'Ne puolittuvat.'],
        ['same', 'Ne eivät muutu.'],
        ['double', 'Ne kaksinkertaistuvat.'],
      ],
      lock: (s) => s.tried,
    },
    { text: 'Säädä rakojen väli puoleen ja tarkista.', done: (s) => s.tried },
  ],
  Scene: TwoScene,
  hint: 'Laske esimerkiksi neljän välin pituus ja jaa neljällä. Kaava: Δx = λL : d, joten λ = Δx · d : L. Käytä metrejä.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.open) return { ok: false, say: 'Avaa toinen rako ja katso seinää.' }
    const dx = gap(s, s.d0)
    const mine = num(s.dx, 'mm')
    const lam = Number.isFinite(mine) && near(mine, dx, dx * 0.07) ? (mine * MM * s.d0 * MM) / s.L / NM : s.nm
    return (
      first(
        wrongNumber(s.dx, dx, dx * 0.07, { at: 'dx', unit: 'mm', empty: 'Valitse kaksi kaukaista kirkasta viivaa. Montako väliä niiden välissä on?', far: 'Mittaa kirkkaan viivan keskeltä seuraavan keskelle. Tarkin tulos tulee, kun mittaat monta väliä.', usual: [[dx / 2, 'Tämä on kirkkaan ja pimeän kohdan väli. Mittaa kirkkaasta kirkkaaseen.', dx * 0.06], [2 * dx, 'Laske välit uudelleen. Tässä on kaksi väliä.', dx * 0.08]] }),
        wrongNumber(s.lam, lam, lam * 0.03, {
          at: 'lam',
          unit: 'nm',
          empty: 'Ratkaise λ kaavasta Δx = λL : d.',
          far: `Laske ${fi(dx, 1)} · 10⁻³ · ${fi(s.d0, 2)} · 10⁻³ : ${fi(s.L, 2)}. Muunna nanometreiksi.`,
          usual: [
            [lam / 1000, 'Tarkista yksiköt: 1 nm = 10⁻⁹ m.', lam / 20000],
            [lam * 1000, 'Tarkista yksiköt: 1 nm = 10⁻⁹ m.', lam * 40],
          ],
        }),
        wrongChoice(s.near, 'double', { at: 'near', empty: 'Rakojen väli d on kaavassa nimittäjässä.', wrong: { half: 'Rakojen väli d on kaavassa nimittäjässä. Mitä tapahtuu, kun nimittäjä pienenee?', same: 'Kokeile: säädä rakojen väli puoleen.' } }),
        !s.tried && { ok: false, say: `Säädä nyt rakojen väliksi ${fi(s.d0 / 2, 3)} mm.` },
      ) ?? { ok: true, say: `Viivojen väli on ${fi(dx, 1)} mm ja aallonpituus noin ${fi(s.nm)} nm. Kun raot ovat lähempänä toisiaan, viivat ovat kauempana toisistaan.${s.guess === 'many' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => {
    const dx = Math.round(gap(s, s.d0) * 10) / 10
    return { ...s, guess: s.guess || 'many', open: true, d: s.d0, dx: fi(dx, 1), lam: fi((dx * MM * s.d0 * MM) / s.L / NM), near: 'double', tried: true }
  },
  vary: (n) => [{ d: 0.2, d0: 0.2, nm: 650, L: 1.8 }, { d: 0.12, d0: 0.12, nm: 473, L: 1.6 }, { d: 0.18, d0: 0.18, nm: 594, L: 2 }][(n - 1) % 3],
  after: (s) =>
    `$$\\Delta x=\\frac{\\lambda L}{d}\\quad\\Rightarrow\\quad\\lambda=\\frac{\\Delta x\\cdot d}{L}$$\n\n$$\\lambda=\\frac{${tex(gap(s, s.d0), 1)}\\cdot10^{-3}\\cdot${tex(s.d0, 2)}\\cdot10^{-3}}{${tex(s.L, 2)}}\\ \\mathrm m\\approx${tex(s.nm)}\\ \\mathrm{nm}$$\n\nMolemmista raoista lähtee aalto. Aallot **interferoivat**:\n\n- Kirkas viiva: matkaero on $0$, $\\lambda$, $2\\lambda$ … Aallot vahvistavat toisiaan.\n- Pimeä kohta: matkaero on $\\frac12\\lambda$, $\\frac32\\lambda$ … Aallot kumoavat toisensa.\n\nPimeässä kohdassa valo + valo = pimeys. Vain aallot voivat tehdä näin.`,
  limits: { d: [0.05, 0.4], d0: [0.1, 0.3], nm: [420, 700], L: [1, 3] },
})

// ------------------------------------------------------------------ 3 · a grating as a measuring tool
type Tool = { lines: number; L: number; nm: number; d: string; x: string; a: string; lam: string }
const dOf = (s: { lines: number }) => MM / s.lines
const angleOf = (s: Pick<Tool, 'lines' | 'nm'>) => orderAngle(1, s.nm * NM, dOf(s))
const xOf = (s: Pick<Tool, 'lines' | 'nm' | 'L'>) => spotAt(1, s.nm * NM, dOf(s), s.L)
function ToolScene({ s, solved }: SceneProps<Tool>) {
  const x = xOf(s)
  const half = 44
  const f = (cm: number) => [-1, 0, 1].reduce((m, k) => Math.max(m, (k ? 0.8 : 1) * Math.exp(-(((cm - k * x * 100) / 0.42) ** 2))), 0)
  return (
    <>
      <GratingBench L={s.L} x={x} nm={s.nm} angle={solved ? `α = ${fi(angleOf(s), 1)}°` : undefined} label={`Ylhäältä: laser, hila ja seinä, joka on ${fi(s.L, 2)} metrin päässä.`} />
      <WallView f={f} nm={s.nm} half={half} unit="cm" step={10} height={104} label={`Seinä: kirkkaat pisteet keskellä ja ${fi(x * 100, 1)} senttimetrin päässä keskeltä molemmin puolin.`} />
      <Fixed items={[`hilassa ${fi(s.lines)} viivaa millimetrillä`, `L = ${fi(s.L, 2)} m`, 'yksi pieni väli mitassa on 2 cm']} />
    </>
  )
}
const tool = step<Tool>({
  text: '[[hila|Hilassa]] on satoja rakoja yhdessä millimetrissä. Kirkkaat kohdat ovat teräviä pisteitä ja kaukana toisistaan, joten mittaus on tarkka. Kaava on $d\\sin\\alpha=k\\lambda$, ja $d$ on [[hilavakio]]. Mittaa nyt laserin aallonpituus.',
  start: { lines: 400, L: 1.2, nm: 532, d: '', x: '', a: '', lam: '' },
  tasks: [
    { text: 'Laske hilavakio: kuinka pitkä matka on viivasta seuraavaan?', key: 'd', unit: 'µm' },
    { text: 'Lue seinältä ensimmäisen sivupisteen etäisyys keskipisteestä.', key: 'x', unit: 'cm' },
    { text: 'Laske kulma α.', key: 'a', unit: '°' },
    { text: 'Laske aallonpituus.', key: 'lam', unit: 'nm' },
  ],
  Scene: ToolScene,
  hint: 'Hilavakio: 1 mm jaettuna viivojen määrällä. Kulma: tan α = x : L. Ensimmäisessä pisteessä k = 1, joten λ = d sin α.',
  check: (s) => {
    const d = dOf(s) / UM
    const x = xOf(s) * 100
    const mineX = num(s.x, 'cm')
    const X = Number.isFinite(mineX) && near(mineX, x, 0.9) ? mineX : x
    const a = (Math.atan(X / 100 / s.L) * 180) / Math.PI
    const mineA = num(s.a, '°')
    const A = Number.isFinite(mineA) && near(mineA, a, 0.4) ? mineA : a
    const lam = d * 1000 * Math.sin((A * Math.PI) / 180)
    return (
      first(
        wrongNumber(s.d, d, d * 0.015, { at: 'd', unit: 'µm', empty: 'Jaa yksi millimetri viivojen määrällä.', far: `Laske 1 mm : ${fi(s.lines)} ja muunna mikrometreiksi. 1 mm = 1000 µm.`, usual: [[d / 1000, 'Tämä on millimetreinä. Muunna mikrometreiksi.', d / 30000], [s.lines / 1000, 'Jaoit väärin päin.', 0.01]] }),
        wrongNumber(s.x, x, 0.9, { at: 'x', unit: 'cm', empty: 'Mittaa keskipisteestä sivulla olevaan pisteeseen.', far: 'Mittaa keskipisteestä ensimmäiseen sivupisteeseen. Voit myös mitata sivupisteiden välin ja jakaa kahdella.', usual: [[2 * x, 'Tämä on sivupisteiden väli. Jaa kahdella.', 1.6]] }),
        wrongNumber(s.a, a, 0.4, { at: 'a', unit: '°', empty: 'Piirrä suorakulmainen kolmio: kateetit ovat x ja L.', far: `tan α = ${fi(X / 100, 3)} m : ${fi(s.L, 2)} m = ${fi(X / 100 / s.L, 3)}. Käytä käänteistä tangenttia.`, usual: [[X / 100 / s.L, 'Tämä on tan α. Laske vielä kulma.', 0.01], [90 - a, 'Vaihdoit sivut: tan α = x : L.', 0.6]] }),
        wrongNumber(s.lam, lam, lam * 0.015, {
          at: 'lam',
          unit: 'nm',
          empty: 'Laske λ = d sin α.',
          far: `Laske ${fi(d, 2)} µm · sin ${fi(A, 1)}°. Muunna nanometreiksi: 1 µm = 1000 nm.`,
          usual: [[lam / 1000, 'Tämä on mikrometreinä. Muunna nanometreiksi.', lam / 20000], [d * 1000 * Math.tan((A * Math.PI) / 180), 'Kaavassa on sini, ei tangentti.', lam * 0.006]],
        }),
      ) ?? { ok: true, say: `Aallonpituus on noin ${fi(s.nm)} nm. Mittasit alle tuhannesosamillimetrin pituuden viivaimella!` }
    )
  },
  solve: (s) => {
    const x = Math.round(xOf(s) * 1000) / 10
    const a = Math.round(((Math.atan(x / 100 / s.L) * 180) / Math.PI) * 100) / 100
    return { ...s, d: fi(dOf(s) / UM, 2), x: fi(x, 1), a: fi(a, 2), lam: fi((dOf(s) / NM) * Math.sin((a * Math.PI) / 180)) }
  },
  vary: (n) => [{ lines: 250, L: 1.8, nm: 650 }, { lines: 500, L: 1, nm: 594 }, { lines: 350, L: 1.4, nm: 473 }][(n - 1) % 3],
  after: (s) =>
    `$$d=\\frac{1\\ \\mathrm{mm}}{${tex(s.lines)}}=${tex(dOf(s) / UM, 2)}\\ \\mathrm{\\mu m}$$\n\n$$\\tan\\alpha=\\frac{${tex(xOf(s), 3)}\\ \\mathrm m}{${tex(s.L, 2)}\\ \\mathrm m}\\quad\\Rightarrow\\quad\\alpha\\approx${tex(angleOf(s), 1)}^\\circ$$\n\n$$\\lambda=d\\sin\\alpha\\approx${tex(s.nm)}\\ \\mathrm{nm}$$\n\nKäytä hilalla aina sinin kaavaa. Kaava $\\Delta x\\approx\\frac{\\lambda L}{d}$ toimii vain, kun kulma on hyvin pieni.\n\nÄlä koskaan katso laseriin. Myös heijastus voi vahingoittaa silmää.`,
  limits: { lines: [200, 600], L: [0.8, 2], nm: [420, 700] },
})

// ------------------------------------------------------------------ 4 · how many there are
type Many = { lines: number; nm: number; k: string; n: string; a: string; shown: boolean; white: boolean; out: string }
const COLOURS = [420, 460, 500, 540, 580, 620, 660, 700]
const top = (s: Pick<Many, 'lines' | 'nm'>) => highest(s.nm * NM, dOf(s))
function ManyScene({ s, set, solved }: SceneProps<Many>) {
  const k = top(s)
  const known = solved || (near(num(s.k), k, 0.1) && near(num(s.n), 2 * k + 1, 0.1))
  return (
    <>
      <RoundScreen d={dOf(s)} colours={s.white ? COLOURS : [s.nm]} shown={s.white ? 2 : s.shown || solved ? 20 : 1} label={`Hila ja pyöreä varjostin. ${s.shown || solved ? `Kirkkaita pisteitä on ${fi(2 * k + 1)}.` : 'Näkyvissä on keskipiste ja ensimmäiset sivupisteet.'}`} />
      <div className="sim-row spread">
        <button type="button" className="btn small" disabled={!known || s.shown || solved} onClick={() => set({ shown: true })}>
          Näytä koko varjostin
        </button>
        <Toggle
          label="Valo"
          value={s.white ? 'white' : 'laser'}
          options={[
            ['laser', 'laser'],
            ['white', 'valkoinen'],
          ]}
          disabled={!s.out}
          onPick={(v) => set({ white: v === 'white' })}
        />
      </div>
      <Fixed items={[`hilassa ${fi(s.lines)} viivaa millimetrillä`, `laserin aallonpituus ${fi(s.nm)} nm`, s.white ? 'näkyvissä vain k = 0, 1 ja 2' : 'numerot: kertaluku k']} />
    </>
  )
}
const many = step<Many>({
  text: 'Pyöreällä varjostimella näet kaikki kirkkaat pisteet. Keskellä on [[kertaluku]] $k=0$, sen vieressä $k=1$, sitten $k=2$ … Montako niitä on? Muista: $\\sin\\alpha$ ei voi olla suurempi kuin 1.',
  start: { lines: 250, nm: 650, k: '', n: '', a: '', shown: false, white: false, out: '' },
  tasks: [
    { text: 'Laske suurin kertaluku, joka voi näkyä.', key: 'k', unit: '' },
    { text: 'Montako kirkasta pistettä varjostimella on yhteensä?', key: 'n', unit: 'pistettä' },
    { text: 'Näytä koko varjostin ja tarkista.', done: (s) => s.shown },
    { text: 'Laske pisteen k = 2 kulma.', key: 'a', unit: '°' },
    {
      text: 'Laserin tilalle tulee valkoinen valo. Mikä väri on spektrissä uloimpana?',
      key: 'out',
      options: [
        ['violet', 'violetti'],
        ['green', 'vihreä'],
        ['red', 'punainen'],
      ],
      lock: (s) => s.white,
    },
    { text: 'Vaihda valkoinen valo ja tarkista.', done: (s) => s.white },
  ],
  Scene: ManyScene,
  hint: 'Kun sin α = 1, k = d : λ. Pyöristä alaspäin kokonaisluvuksi. Pisteitä on molemmilla puolilla ja yksi keskellä.',
  check: (s) => {
    const k = top(s)
    const ratio = dOf(s) / (s.nm * NM)
    const a = orderAngle(2, s.nm * NM, dOf(s))
    return (
      first(
        wrongNumber(s.k, k, 0.1, { at: 'k', empty: 'Laske d : λ.', far: `d : λ = ${fi(dOf(s) / NM)} nm : ${fi(s.nm)} nm. Kertaluku on kokonaisluku.`, usual: [[Math.round(ratio * 10) / 10, 'Kertaluku on kokonaisluku. Pyöristä alaspäin.', 0.09], [k + 1, 'Tälle kertaluvulle sin α olisi yli 1. Pyöristä alaspäin.', 0.1]] }),
        wrongNumber(s.n, 2 * k + 1, 0.1, { at: 'n', unit: 'pistettä', empty: 'Laske pisteet molemmilta puolilta ja keskeltä.', far: `Molemmilla puolilla on ${fi(k)} pistettä. Mitä on keskellä?`, usual: [[2 * k, 'Unohdit keskipisteen.', 0.1], [k, 'Pisteitä on molemmilla puolilla.', 0.1], [k + 1, 'Pisteitä on molemmilla puolilla.', 0.1]] }),
        !s.shown && { ok: false, say: 'Laskit oikein. Näytä nyt koko varjostin.' },
        wrongNumber(s.a, a, 0.15, { at: 'a', unit: '°', empty: 'Laske sin α = 2λ : d.', far: `sin α = 2 · ${fi(s.nm)} : ${fi(dOf(s) / NM)} = ${fi((2 * s.nm * NM) / dOf(s), 3)}. Käytä käänteistä siniä.`, usual: [[2 * orderAngle(1, s.nm * NM, dOf(s)), 'Kulma ei ole verrannollinen kertalukuun. Laske sinin avulla.', 0.12], [orderAngle(1, s.nm * NM, dOf(s)), 'Tämä on pisteen k = 1 kulma.', 0.3]] }),
        wrongChoice(s.out, 'red', { at: 'out', empty: 'sin α = kλ : d. Millä värillä aallonpituus on pisin?', wrong: { violet: 'Prismassa violetti kääntyy eniten. Hilassa sin α = kλ : d. Kummalla λ on suurempi?', green: 'sin α = kλ : d. Millä värillä λ on suurin?' } }),
        !s.white && { ok: false, say: 'Vaihda vielä valkoinen valo ja katso värejä.' },
      ) ?? { ok: true, say: `Suurin kertaluku on ${fi(k)}, ja pisteitä on ${fi(2 * k + 1)}. Valkoisessa valossa punainen on uloimpana ja keskellä on valkoinen piste.` }
    )
  },
  solve: (s) => ({ ...s, k: fi(top(s)), n: fi(2 * top(s) + 1), shown: true, a: fi(orderAngle(2, s.nm * NM, dOf(s)), 1), out: 'red', white: true }),
  vary: (n) => [{ lines: 300, nm: 532 }, { lines: 400, nm: 594 }, { lines: 200, nm: 633 }][(n - 1) % 3],
  after: (s) =>
    `$$k\\le\\frac d\\lambda=\\frac{${tex(dOf(s) / NM)}\\ \\mathrm{nm}}{${tex(s.nm)}\\ \\mathrm{nm}}\\approx${tex(dOf(s) / (s.nm * NM), 1)}\\quad\\Rightarrow\\quad k_{\\text{max}}=${tex(top(s))}$$\n\n$$\\sin\\alpha=\\frac{2\\lambda}{d}\\quad\\Rightarrow\\quad\\alpha\\approx${tex(orderAngle(2, s.nm * NM, dOf(s)), 1)}^\\circ$$\n\nHila ja prisma tekevät molemmat spektrin, mutta järjestys on vastakkainen: hilassa **punainen** taipuu eniten, prismassa **violetti** taittuu eniten.\n\nKeskellä matkaero on nolla kaikille väreille. Siksi keskellä on valkoinen piste.\n\nCD-levyn värit syntyvät samalla tavalla: levyssä on tiheä ura.`,
  limits: { lines: [150, 600], nm: [420, 700] },
})

// ------------------------------------------------------------------ 5 · which way light swings
type Swing = { a: number; b: number; guess: string; dark: boolean; kind: string; fish: boolean; way: string }
function SwingScene({ s, set, solved }: SceneProps<Swing>) {
  const later = solved || (s.dark && !!s.kind)
  const glare = Math.sin((s.b * Math.PI) / 180) ** 2
  return (
    <>
      <PolarView a={s.a} show={!!s.guess} label={`Valo kulkee kahden suodattimen läpi. Toista on käännetty ${fi(s.a)} astetta. ${s.guess ? `Läpi pääsee ${fi(100 * filtered(s.a))} prosenttia ensimmäisen läpäisseestä valosta.` : ''}`} />
      <Slider label="Toisen suodattimen kulma" unit="°" value={s.a} min={0} max={180} step={5} disabled={!s.guess || solved} onLive={(a) => set({ a }, true)} onDone={(a) => set({ a, dark: s.dark || (!!s.guess && Math.abs(a - 90) < 3) })} />
      <Readings items={[{ label: 'Toisen läpi pääsee', value: s.guess ? `${fi(100 * filtered(s.a))} %` : '?', tone: 'v' }]} />
      {later && (
        <>
          <FishView glare={glare} a={s.b} label={`Vedenpinta heijastaa valoa. Suodattimen läpi ${glare < 0.05 ? 'kala näkyy hyvin' : glare > 0.6 ? 'kalaa ei juuri näe' : 'kala näkyy heikosti'}.`} />
          <Slider label="Aurinkolasien suodattimen kulma" unit="°" value={s.b} min={0} max={180} step={5} disabled={solved} onLive={(b) => set({ b }, true)} onDone={(b) => set({ b, fish: s.fish || Math.sin((b * Math.PI) / 180) ** 2 < 0.02 })} />
          <p className="sim-caption">Vihreä nuoli: suunta, jonka suodatin päästää läpi.</p>
        </>
      )}
    </>
  )
}
const swing = step<Swing>({
  text: 'Tavallisessa valossa sähkökenttä värähtelee kaikkiin suuntiin. [[polarisaatiosuodatin|Polarisaatiosuodatin]] päästää läpi vain yhden suunnan. Sen jälkeen valo on **polaroitunut**. Käännä toista suodatinta ja katso, mitä valolle tapahtuu.',
  start: { a: 20, b: 90, guess: '', dark: false, kind: '', fish: false, way: '' },
  tasks: [
    {
      text: 'Ennusta: suodattimet ovat ensin samansuuntaiset. Kuinka paljon toista pitää kääntää, jotta valo katoaa kokonaan?',
      key: 'guess',
      options: [
        ['45', '45°'],
        ['90', '90°'],
        ['180', '180°'],
      ],
      lock: (s) => s.dark,
    },
    { text: 'Käännä suodatinta ja etsi pimein kohta.', done: (s) => s.dark },
    {
      text: 'Mitä tämä kertoo valosta?',
      key: 'kind',
      options: [
        ['long', 'Valo on pitkittäinen aalto.'],
        ['trans', 'Valo on poikittainen aalto.'],
        ['none', 'Valo ei ole aalto.'],
      ],
    },
    { text: 'Vedenpinta kiiltää, etkä näe kalaa. Käännä aurinkolasien suodatinta, kunnes kala näkyy hyvin.', done: (s) => s.fish, when: (s) => s.dark && !!s.kind },
    {
      text: 'Mihin suuntaan vedestä heijastunut valo siis värähtelee enimmäkseen?',
      key: 'way',
      options: [
        ['up', 'pystysuoraan'],
        ['flat', 'vaakasuoraan'],
        ['all', 'kaikkiin suuntiin yhtä paljon'],
      ],
      when: (s) => s.dark && !!s.kind,
    },
  ],
  Scene: SwingScene,
  hint: 'Ajattele köyttä, joka värähtelee aidan raossa. Jos rako on samansuuntainen kuin värähtely, aalto pääsee läpi.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.dark) return { ok: false, say: 'Käännä toista suodatinta, kunnes sen läpi ei tule valoa.' }
    return (
      first(
        wrongChoice(s.kind, 'trans', { at: 'kind', empty: 'Voiko pitkittäistä aaltoa pysäyttää kääntämällä suodatinta?', wrong: { long: 'Pitkittäinen aalto värähtelee kulkusuuntaan. Vaikuttaisiko suodattimen kääntäminen siihen?', none: 'Interferenssi näytti, että valo on aalto. Millainen aalto voi pysähtyä, kun suodatinta käännetään?' } }),
        !s.fish && { ok: false, say: 'Käännä aurinkolasien suodatinta, kunnes heijastus katoaa ja kala näkyy.' },
        wrongChoice(s.way, 'flat', { at: 'way', empty: 'Minkä suunnan lasit päästivät läpi, kun heijastus katosi?', wrong: { up: 'Lasit päästivät läpi pystysuoran värähtelyn, ja heijastus katosi. Minkä suuntainen heijastus siis oli?', all: 'Silloin heijastus näkyisi jokaisessa asennossa yhtä hyvin. Katosiko se?' } }),
      ) ?? { ok: true, say: `Valo katoaa, kun suodattimet ovat kohtisuorassa toisiaan vastaan. Vain poikittainen aalto voi polaroitua.${s.guess === '90' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || '90', a: 90, dark: true, kind: 'trans', b: 0, fish: true, way: 'flat' }),
  vary: (n) => [{ a: 150, b: 60 }, { a: 45, b: 120 }, { a: 130, b: 75 }][(n - 1) % 3],
  after:
    'Ensimmäinen suodatin jättää yhden värähtelysuunnan. Toinen päästää läpi vain sen osan, joka on sen oman suunnan mukainen. Kun suunnat ovat kohtisuorassa, läpi ei pääse mitään.\n\n- **Aurinkolasit:** veden ja tien pinnasta heijastunut valo värähtelee enimmäkseen vaakasuoraan. Polaroivat lasit päästävät läpi vain pystysuoran värähtelyn, joten heijastus katoaa.\n- **Näyttö:** puhelimen näytössä on kaksi suodatinta. Niiden välissä nestekide kääntää värähtelyn suuntaa ja säätää kirkkautta.\n\nÄäni on pitkittäinen aalto. Se ei voi polaroitua.',
  limits: { a: [0, 180], b: [0, 180] },
})

// ------------------------------------------------------------------ everything free
type Free = { low: number; at: number }
function FreeScene({ s, set }: SceneProps<Free>) {
  const run = useRun({ end: 30, rate: 3 })
  // the water runs down: the film gets thinner, first at the top
  const k = run.t / 30
  const low = s.low * (1 - 0.35 * k)
  const high = Math.max(8, s.low * 0.42 * (1 - 1.05 * k))
  const here = high + (low - high) * s.at
  return (
    <>
      <FilmView high={high} low={low} at={s.at} label={`Saippuakalvo renkaassa. Yläreunassa sen paksuus on ${fi(high)} nanometriä ja alareunassa ${fi(low)}.`} />
      <RunBar run={{ ...run, rate: run.rate / 3, setRate: (r) => run.setRate(r * 3) }} digits={0} />
      <Readings items={[{ label: 'Kalvon paksuus viivan kohdalla', value: `${fi(here)} nm`, tone: 'v' }]} />
      <div className="sim-sliders">
        <Slider label="Viivan paikka" unit="%" value={Math.round(s.at * 100)} min={0} max={100} onLive={(v) => set({ at: v / 100 }, true)} onDone={(v) => set({ at: v / 100 })} />
        <Slider label="Kalvon paksuus alareunassa aluksi" unit="nm" value={s.low} min={300} max={1200} step={20} {...moves(set, 'low')} />
      </div>
      <Fixed items={['hius on noin 70 000 nm paksu']} />
    </>
  )
}

export default {
  terms: TERMS['fy7-hila'],
  steps: { rako: one, kaksi: two, hila: tool, monta: many, polarisaatio: swing },
  free: {
    text: 'Miksi saippuakalvo on värikäs, vaikka saippuavesi on väritöntä? Valo heijastuu kalvon etupinnasta ja takapinnasta, ja nämä aallot interferoivat. Paksuus määrää, mikä väri vahvistuu. Anna veden valua alas ja katso, mitä yläreunassa tapahtuu.',
    start: { low: 760, at: 0.5 },
    Scene: FreeScene,
  },
  remember: [
    'Kapea rako levittää valoa paljon: diffraktio.',
    'Kaksi rakoa: $\\Delta x\\approx\\frac{\\lambda L}{d}$, kun kulmat ovat pieniä.',
    'Hila: $d\\sin\\alpha=k\\lambda$. Hilavakio on $d=\\frac{1\\ \\mathrm{mm}}{\\text{viivojen määrä}}$.',
    'Suurin kertaluku: $k\\le\\frac d\\lambda$.',
    'Interferenssi kertoo: valo on aalto. Polarisaatio kertoo: aalto on poikittainen.',
  ],
  limits: 'Raot on piirretty suurennettuina. Heikko valo näkyy kuvissa kirkkaampana kuin oikeasti. Suodattimet ovat täydellisiä: oikea suodatin päästää aina vähän valoa läpi. Saippuakalvon värit on laskettu valolle, joka tulee kohtisuoraan.',
} satisfies Lesson
