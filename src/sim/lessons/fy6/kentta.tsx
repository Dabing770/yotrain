import { about, fi, num, tex } from '../../format'
import { between, coulomb, drift, E0, ELECTRON, equalCharge, fieldAt, hover, type Charge } from '../../physics/electro'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, moves, Readings, RunBar, Slider, Toggle } from '../../player/Controls'
import { curve } from '../../player/Svg'
import { useRun } from '../../player/useRun'
import { MeasurePlot, Record } from '../../scenes/bench'
import { BalloonView, DropView, FieldMap, PlatesView, ScaleBalls } from '../../scenes/electro'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

// ------------------------------------------------------------------ 1 · a balloon and hair
type Rub = { times: number; each: number; rub: number; pair: string; seen: string[]; what: string; q: string; two: string }
const PAIRS: [string, string][] = [
  ['hair', 'hiukset'],
  ['balloon', 'toinen pallo'],
  ['wall', 'seinä'],
]
function RubScene({ s, set, solved }: SceneProps<Rub>) {
  const ready = solved || (s.rub >= s.times && !!s.what && !!s.q && !!s.two)
  return (
    <>
      <BalloonView n={s.rub * s.each} pair={s.pair as 'hair'} show={ready} label={`Ilmapallo ja ${PAIRS.find(([id]) => id === s.pair)![1]}. Palloa on hangattu ${s.rub} kertaa.`} />
      <div className="sim-row spread">
        <button type="button" className="btn small" disabled={solved || s.rub >= s.times} onClick={() => set({ rub: s.rub + 1, pair: 'hair' })}>
          Hankaa palloa hiuksiin
        </button>
        <span className="muted small">
          {s.rub} / {s.times}
        </span>
      </div>
      <div className="sim-row spread">
        <Toggle label="Vie pallo lähelle" value={s.pair} options={PAIRS} disabled={!ready} onPick={(pair) => set({ pair, seen: s.seen.includes(pair) ? s.seen : [...s.seen, pair] })} />
      </div>
      <Fixed items={['punainen +: protoni', 'sininen −: elektroni', 'alussa kaikki ovat varauksettomia']} />
    </>
  )
}
const rubbing = step<Rub>({
  text: 'Hankaat ilmapalloa hiuksiin. Protonit ovat atomin ytimessä, eivätkä ne liiku. Elektroneja voi siirtyä aineesta toiseen. Yhden elektronin varaus on $-e$: se on pienin mahdollinen varaus, [[alkeisvaraus]].',
  start: { times: 3, each: 2, rub: 0, pair: 'hair', seen: [], what: '', q: '', two: '' },
  tasks: [
    { text: 'Hankaa palloa. Katso, mitä siirtyy.', done: (s) => s.rub >= s.times },
    {
      text: 'Mistä pallon varaus tuli?',
      key: 'what',
      options: [
        ['born', 'Uusia elektroneja syntyi.'],
        ['electrons', 'Elektroneja siirtyi hiuksista palloon.'],
        ['protons', 'Protoneja siirtyi pallosta hiuksiin.'],
      ],
    },
    { text: 'Kuinka suuri hiusten varaus on nyt? Laske elektronit.', key: 'q', unit: 'e' },
    {
      text: 'Ennusta: toinen pallo on hangattu samalla tavalla. Mitä pallot tekevät toisilleen?',
      key: 'two',
      options: [
        ['pull', 'Ne vetävät toisiaan.'],
        ['push', 'Ne hylkivät toisiaan.'],
        ['none', 'Ei mitään.'],
      ],
      lock: (s) => s.seen.includes('balloon'),
    },
    { text: 'Vie pallo hiusten, toisen pallon ja seinän lähelle.', done: (s) => PAIRS.every(([id]) => s.seen.includes(id)) },
  ],
  Scene: RubScene,
  hint: 'Laske pallon ylimääräiset elektronit. Hiuksista puuttuu yhtä monta. Samanmerkkiset varaukset hylkivät toisiaan.',
  check: (s) => {
    if (s.rub < s.times) return { ok: false, say: `Hankaa palloa vielä. Kertoja on nyt ${s.rub}.` }
    const n = s.each * s.times
    return (
      first(
        wrongChoice(s.what, 'electrons', { at: 'what', empty: 'Vertaa hiusten ja pallon merkkejä ennen ja jälkeen.', wrong: { born: 'Laske kaikki merkit. Onko niitä yhteensä enemmän kuin alussa?', protons: 'Protonit ovat ytimissä. Voivatko ne liikkua aineesta toiseen?' } }),
        wrongNumber(s.q, n, 0.2, {
          at: 'q',
          unit: 'e',
          empty: 'Montako elektronia hiuksista lähti? Mikä merkki jää yli?',
          far: 'Laske pallon plussat ja miinukset. Montako elektronia siinä on liikaa?',
          usual: [
            [-n, 'Elektronit lähtivät hiuksista. Kumpaa merkkiä hiuksissa on nyt enemmän?', 0.2],
            [0, 'Koko varaus yhdessä on nolla. Kuinka suuri on vain hiusten varaus?', 0.2],
          ],
        }),
        !s.two && { ok: false, at: 'two', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' },
        !PAIRS.every(([id]) => s.seen.includes(id)) && { ok: false, say: 'Kokeile kaikki kolme paria: hiukset, toinen pallo ja seinä.' },
      ) ?? { ok: true, say: `Hiusten varaus on +${n}e ja pallon −${n}e. Yhteensä varaus on edelleen nolla.${s.two === 'push' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, rub: s.times, what: 'electrons', q: String(s.each * s.times), two: s.two || 'push', seen: PAIRS.map(([id]) => id), pair: 'balloon' }),
  vary: (n) => [{ times: 2, each: 2 }, { times: 3, each: 1 }, { times: 2, each: 1 }][(n - 1) % 3],
  after:
    '**Varauksen säilymislaki:** varausta ei synny eikä katoa. Se vain siirtyy.\n\n- Samanmerkkiset varaukset [[hylkiä|hylkivät]] toisiaan.\n- Erimerkkiset varaukset [[vetää|vetävät]] toisiaan.\n\nHiukset nousevat pystyyn kahdesta syystä. Pallo vetää niitä, ja positiiviset hiukset hylkivät toisiaan.\n\nMiksi seinä vetää palloa, vaikka seinä on varaukseton? Pallon elektronit työntävät seinän elektroneja vähän kauemmas. Silloin pallon lähellä on enemmän plussaa. Lähellä oleva plus vetää voimakkaammin kuin kaukana oleva miinus työntää.',
  limits: { times: [1, 3], each: [1, 2], rub: [0, 3] },
})

// ------------------------------------------------------------------ 2 · Coulomb's law
type Law = { Q: number; r: number; list: { r: number; F: number }[]; guess: string; F: string; q: string }
const NEAR = 0.05
const force = (s: Pick<Law, 'Q'>, r: number) => coulomb(s.Q * 1e-9, s.Q * 1e-9, r) * 1e3
const has = (s: Pick<Law, 'list'>, r: number) => s.list.some((p) => Math.abs(p.r - r) < 0.0006)
const done2 = (s: Law) => s.list.length >= 3 && has(s, NEAR) && has(s, 2 * NEAR)
function LawScene({ s, set, solved }: SceneProps<Law>) {
  const known = solved || about(num(s.F, 'mN'), force(s, 3 * NEAR), 0.03)
  const free = !!s.guess && !solved
  return (
    <>
      <ScaleBalls r={s.r} far={0.16} reading={s.guess || solved ? force(s, s.r) : undefined} label={`Kaksi varattua palloa. Etäisyys on ${fi(s.r * 100, 1)} senttimetriä. Vaaka näyttää voiman.`} />
      <Slider label="Pallojen etäisyys" sym="r" unit="cm" value={s.r * 100} min={4} max={known ? 16 : 11} step={0.5} digits={1} disabled={!s.guess && !solved} onLive={(r) => set({ r: r / 100 }, true)} onDone={(r) => set({ r: r / 100 })} />
      <Record list={s.list} now={{ r: s.r, F: force(s, s.r) }} by="r" set={(list) => set({ list })} disabled={!free} />
      <MeasurePlot x={{ max: 17, sym: 'r', unit: 'cm' }} y={{ max: 12, sym: 'F', unit: 'mN' }} points={s.list.map((p) => [p.r * 100, p.F])} height={220} label={`Kuvaaja: voima etäisyyden funktiona, ${s.list.length} mittausta.`}>
        {(X, Y) => (known ? <path className="line fit" d={curve((r) => Math.min(13, force(s, r / 100)), 3.2, 17, X, Y, 120)} /> : null)}
      </MeasurePlot>
      <Fixed items={['palloissa on yhtä suuri varaus', 'k = 8,99 · 10⁹ N·m²/C²', `laske voima, kun r = ${fi(300 * NEAR)} cm`]} />
    </>
  )
}
const law = step<Law>({
  text: 'Kaksi pientä palloa saa yhtä suuren varauksen. Vaaka nollattiin ennen kuin ylempi pallo tuotiin. Nyt vaaka näyttää sähköisen voiman. Siirrä ylempää palloa ja mittaa.',
  start: { Q: 45, r: 0.08, list: [], guess: '', F: '', q: '' },
  tasks: [
    {
      text: 'Ennusta: etäisyys kaksinkertaistuu. Kuinka suuri voima on?',
      key: 'guess',
      options: [
        ['same', 'yhtä suuri'],
        ['half', 'puolet'],
        ['quarter', 'neljäsosa'],
      ],
      lock: done2,
    },
    { text: 'Mittaa voima ainakin kolmella etäisyydellä. Mittaa myös, kun $r$ on 5 cm ja 10 cm.', done: done2 },
    { text: 'Laske voima etäisyydellä, joka on kuvan alla. Palloa ei voi vielä siirtää sinne.', key: 'F', unit: 'mN' },
    { text: 'Laske yhden pallon varaus. Käytä yhtä mittausta.', key: 'q', unit: 'nC' },
  ],
  Scene: LawScene,
  hint: 'Etäisyys on kaavassa toisessa potenssissa. Varaus: F = kQ²/r², joten Q = r · √(F/k). Muista metrit ja newtonit.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!done2(s)) return { ok: false, say: s.list.length < 3 ? 'Tallenna ainakin kolme mittausta. Mukana pitää olla 5,0 cm ja 10,0 cm.' : 'Mittaa voima myös etäisyyksillä 5,0 cm ja 10,0 cm.' }
    const [F0, F] = [force(s, NEAR), force(s, 3 * NEAR)]
    const Q = equalCharge(F0 / 1e3, NEAR) * 1e9
    return (
      first(
        wrongNumber(s.F, F, F * 0.03, {
          at: 'F',
          unit: 'mN',
          empty: 'Etäisyys on kolme kertaa niin pitkä kuin 5 cm. Mitä voimalle tapahtuu?',
          far: `Kun r = 5,0 cm, voima on ${fi(F0, 2)} mN. Etäisyys kolminkertaistuu. Millä luvulla voima jaetaan?`,
          usual: [
            [F0 / 3, 'Voima riippuu etäisyyden neliöstä. Jaa luvulla 3².', F0 / 60],
            [F0 / 6, 'Neliö tarkoittaa 3 · 3, ei 2 · 3.', F0 / 60],
            [F0 * 9, 'Kauempana voima on pienempi.', F0 / 5],
          ],
        }),
        wrongNumber(s.q, Q, Q * 0.03, {
          at: 'q',
          unit: 'nC',
          empty: 'Ratkaise Q kaavasta F = kQ²/r².',
          far: 'Laske Q = r · √(F/k). Anna r metreinä ja F newtoneina. Muunna tulos nanocoulombeiksi.',
          usual: [
            [Q * Math.sqrt(1000), 'Muunna millinewtonit newtoneiksi.', Q],
            [Q ** 2, 'Unohdit neliöjuuren.', Q * 2],
            [Q * 100, 'Muunna senttimetrit metreiksi.', Q * 3],
            [Q / 1000, 'Tarkista etuliite: nano on 10⁻⁹.', Q / 30000],
          ],
        }),
      ) ?? { ok: true, say: `Voima on ${fi(F, 2)} mN ja kummankin pallon varaus noin ${fi(Q)} nC. Kaksinkertainen etäisyys antaa neljäsosan voimasta.${s.guess === 'quarter' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'quarter', list: [NEAR, 0.075, 2 * NEAR].map((r) => ({ r, F: force(s, r) })), r: 3 * NEAR, F: fi(force(s, 3 * NEAR), 3), q: fi(s.Q, 1) }),
  vary: (n) => [{ Q: 38 }, { Q: 52 }, { Q: 41 }][(n - 1) % 3],
  after: (s) => {
    const F0 = force(s, NEAR)
    return `[[Coulombin laki]]:\n\n$$F=k\\,\\frac{Q_1Q_2}{r^2}$$\n\n$$F=\\frac{${tex(F0, 2)}\\ \\mathrm{mN}}{3^2}\\approx${tex(F0 / 9, 2)}\\ \\mathrm{mN}$$\n\nVarauksille $Q_1=Q_2=Q$:\n\n$$Q=r\\sqrt{\\frac Fk}\\approx${tex(s.Q)}\\ \\mathrm{nC}$$\n\nLaki muistuttaa gravitaatiolakia. Ero on se, että massat vain vetävät toisiaan. Varaukset voivat myös hylkiä.\n\nLaske voiman suuruus ilman etumerkkejä. Päättele suunta merkeistä.`
  },
  limits: { Q: [25, 60], r: [0.04, 0.16] },
})

// ------------------------------------------------------------------ 3 · where does the force point?
type Map2 = { a: number; b: number; x: number; y: number; q: number; near: string[]; swapped: boolean; A: string; B: string; turn: string }
const AT = 1.35
const pairOf = (s: Pick<Map2, 'a' | 'b'>): Charge[] => [
  { x: -AT, y: 0, q: s.a },
  { x: AT, y: 0, q: s.b },
]
function MapScene({ s, set, solved }: SceneProps<Map2>) {
  const told = solved || (s.A === (s.a > 0 ? 'plus' : 'minus') && s.B === (s.b > 0 ? 'plus' : 'minus') && s.near.length === 2)
  const put = (at: { x?: number; y?: number }, live?: boolean) => {
    const p = { x: at.x ?? s.x, y: at.y ?? s.y }
    const close = pairOf(s).flatMap((c, i) => (Math.hypot(p.x - c.x, p.y - c.y) < 1.1 ? ['AB'[i]] : []))
    set({ ...p, ...(live ? {} : { near: [...new Set([...s.near, ...close])] }) }, live)
  }
  const f = fieldAt(pairOf(s), s.x, s.y)
  const way = Math.hypot(f.x, f.y) < 0.01 ? 'ei voimaa' : Math.abs(f.x) > Math.abs(f.y) ? (f.x * s.q > 0 ? 'oikealle' : 'vasemmalle') : f.y * s.q > 0 ? 'alas' : 'ylös'
  return (
    <>
      <FieldMap list={pairOf(s)} names={['A', 'B']} hidden={!told} lines={told} test={{ x: s.x, y: s.y, q: s.q }} onTest={solved ? undefined : (p, live) => put(p, live)} height={(w) => Math.min(380, w * 0.76)} label={`Kaksi varattua palloa, A ja B. Pieni ${s.q > 0 ? 'positiivinen' : 'negatiivinen'} koevaraus. Siihen vaikuttavan voiman suunta: ${way}.`} />
      <div className="sim-sliders">
        <Slider label="Koevarauksen paikka vaakasuunnassa" value={s.x} min={-2.8} max={2.8} step={0.1} digits={1} disabled={solved} onLive={(x) => put({ x }, true)} onDone={(x) => put({ x })} />
        <Slider label="Koevarauksen paikka pystysuunnassa" value={-s.y} min={-2} max={2} step={0.1} digits={1} disabled={solved} onLive={(y) => put({ y: -y }, true)} onDone={(y) => put({ y: -y })} />
      </div>
      <div className="sim-row spread">
        <Toggle
          label="Koevaraus"
          value={String(s.q)}
          options={[
            ['1', 'positiivinen'],
            ['-1', 'negatiivinen'],
          ]}
          disabled={!told || (!solved && !s.turn)}
          onPick={(q) => set({ q: Number(q), swapped: s.swapped || q === '-1' })}
        />
      </div>
    </>
  )
}
const direction = step<Map2>({
  text: 'Varauksen ympärillä on [[sähkökenttä]]. Et näe kenttää, mutta voit tutkia sitä pienellä varauksella: se on [[koevaraus]]. Nuoli näyttää siihen vaikuttavan voiman. Vedä koevarausta ja päättele, minkä merkkisiä A ja B ovat.',
  start: { a: 1, b: -1, x: 0, y: 1.6, q: 1, near: [], swapped: false, A: '', B: '', turn: '' },
  tasks: [
    { text: 'Vie positiivinen koevaraus lähelle palloa A ja lähelle palloa B.', done: (s) => s.near.length === 2 },
    {
      text: 'Minkä merkkinen varaus pallolla A on?',
      key: 'A',
      options: [
        ['plus', 'positiivinen'],
        ['minus', 'negatiivinen'],
      ],
    },
    {
      text: 'Minkä merkkinen varaus pallolla B on?',
      key: 'B',
      options: [
        ['plus', 'positiivinen'],
        ['minus', 'negatiivinen'],
      ],
    },
    {
      text: 'Ennusta: koevaraus vaihtuu negatiiviseksi. Mitä voiman suunnalle tapahtuu?',
      key: 'turn',
      options: [
        ['same', 'Se ei muutu.'],
        ['back', 'Se kääntyy vastakkaiseksi.'],
        ['side', 'Se kääntyy kohtisuoraan.'],
      ],
      lock: (s) => s.swapped,
    },
    { text: 'Vaihda koevaraus negatiiviseksi ja katso.', done: (s) => s.swapped },
  ],
  Scene: MapScene,
  hint: 'Positiivinen koevaraus: jos pallo hylkii sitä, pallo on positiivinen. Jos pallo vetää sitä, pallo on negatiivinen.',
  check: (s) => {
    if (s.near.length < 2) return { ok: false, say: `Vie koevaraus vielä lähelle palloa ${s.near.includes('A') ? 'B' : 'A'}. Katso nuolen suuntaa.` }
    const sign = (q: number) => (q > 0 ? 'plus' : 'minus')
    const say = (name: string) => `Vie positiivinen koevaraus pallon ${name} viereen. Osoittaako nuoli palloon päin vai siitä pois?`
    return (
      first(
        wrongChoice(s.A, sign(s.a), { at: 'A', empty: say('A'), wrong: { plus: say('A'), minus: say('A') } }),
        wrongChoice(s.B, sign(s.b), { at: 'B', empty: say('B'), wrong: { plus: say('B'), minus: say('B') } }),
        !s.turn && { ok: false, at: 'turn', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' },
        !s.swapped && { ok: false, say: 'Vaihda nyt koevaraus negatiiviseksi.' },
      ) ?? { ok: true, say: `A on ${s.a > 0 ? 'positiivinen' : 'negatiivinen'} ja B on ${s.b > 0 ? 'positiivinen' : 'negatiivinen'}. Kenttä on sama, mutta negatiiviseen varaukseen voima vaikuttaa kenttää vastaan.${s.turn === 'back' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, near: ['A', 'B'], A: s.a > 0 ? 'plus' : 'minus', B: s.b > 0 ? 'plus' : 'minus', turn: s.turn || 'back', swapped: true, q: -1, x: 0, y: 0.9 }),
  vary: (n) => [{ a: 1, b: 1 }, { a: -1, b: 1 }, { a: -1, b: -1 }][(n - 1) % 3],
  after:
    'Kentän suunta on sama kuin **positiiviseen** varaukseen vaikuttavan voiman suunta. Kentän voimakkuus on voima jaettuna varauksella:\n\n$$\\bar E=\\frac{\\bar F}{Q}$$\n\nKuvassa näkyvät nyt myös [[kenttäviiva|kenttäviivat]]:\n\n- Ne lähtevät plussasta ja päättyvät miinukseen.\n- Kenttä on voimakas siellä, missä viivat ovat tiheässä.\n- Viivat eivät leikkaa toisiaan.\n\nKun varauksia on monta, laske jokaisen kenttä erikseen. Laske ne sitten yhteen vektoreina.',
  limits: { a: [-1, 1], b: [-1, 1], x: [-2.8, 2.8], y: [-2, 2], q: [-1, 1] },
})

// ------------------------------------------------------------------ 4 · the same everywhere
type Plates = { d: number; U: number; x: number; seen: number[]; ran: boolean; same: string; E: string; F: string; a: string }
const fieldOf = (s: Pick<Plates, 'U' | 'd'>) => between(s.U, s.d / 100)
function PlatesScene({ s, set, solved }: SceneProps<Plates>) {
  const E = fieldOf(s)
  const a = (E0 * E) / ELECTRON
  const end = Math.sqrt((2 * s.d) / 100 / a)
  const known = solved || (about(num(s.E, 'kV/m'), E / 1e3, 0.02) && about(num(s.F, '10⁻¹⁵ N'), E0 * E * 1e15, 0.03))
  const run = useRun({ end, rate: end / 3, onEnd: () => set({ ran: true }) })
  const go = run.t > 0
  const at = go ? (run.t / end) ** 2 : s.x
  return (
    <>
      <PlatesView d={s.d} U={s.U} x={at} v={go ? run.t / end : 0} label={`Kaksi levyä. Vasen on negatiivinen ja oikea positiivinen. Jännite on ${fi(s.U)} volttia ja levyjen väli ${fi(s.d, 1)} senttimetriä. Levyjen välissä on elektroni.`} />
      <Slider label="Elektronin paikka" sym="x" unit="cm" value={at * s.d} min={0} max={s.d} step={0.1} digits={1} disabled={go || solved} onLive={(x) => set({ x: x / s.d }, true)} onDone={(x) => set({ x: x / s.d, seen: [...s.seen, x / s.d] })} />
      <Readings items={[{ label: 'Voima täällä', value: known ? `${fi(E0 * E * 1e15, 2)} · 10⁻¹⁵ N` : 'katso nuolta' }]} />
      <RunBar run={{ ...run, rate: (run.rate * 3) / end, setRate: (r) => run.setRate((r * end) / 3) }} scale={1e9} unit="ns" speak="nanosekuntia" digits={2} step={end / 100} disabled={!known} />
      <Fixed items={['e = 1,602 · 10⁻¹⁹ C', 'elektronin massa 9,109 · 10⁻³¹ kg']} />
    </>
  )
}
const visited = (s: Plates) => s.seen.some((x) => x < 0.25) && s.seen.some((x) => x > 0.75)
const plates = step<Plates>({
  text: 'Kahden levyn välissä kenttä on [[homogeeninen]]. Sen voimakkuus on $E=\\frac Ud$. Siirrä ensin elektronia ja vertaa voimaa eri paikoissa. Laske sitten kenttä ja päästä elektroni liikkeelle.',
  start: { d: 3, U: 240, x: 0.5, seen: [], ran: false, same: '', E: '', F: '', a: '' },
  tasks: [
    { text: 'Vie elektroni lähelle vasenta levyä ja lähelle oikeaa levyä.', done: visited },
    {
      text: 'Missä elektroniin vaikuttava voima on suurin?',
      key: 'same',
      options: [
        ['left', 'negatiivisen levyn lähellä'],
        ['right', 'positiivisen levyn lähellä'],
        ['same', 'Se on kaikkialla yhtä suuri.'],
      ],
    },
    { text: 'Laske sähkökentän voimakkuus.', key: 'E', unit: 'kV/m' },
    { text: 'Laske elektroniin vaikuttava voima. Kirjoita vain luku ennen kymmenpotenssia $10^{-15}$.', key: 'F', unit: '· 10⁻¹⁵ N' },
    { text: 'Päästä elektroni liikkeelle ja katso, mihin se menee.', done: (s) => s.ran },
    { text: 'Laske elektronin kiihtyvyys. Kirjoita vain luku ennen kymmenpotenssia $10^{15}$.', key: 'a', unit: '· 10¹⁵ m/s²' },
  ],
  Scene: PlatesScene,
  hint: 'Muunna levyjen väli metreiksi. Voima on F = QE. Kiihtyvyys on a = F/m.',
  check: (s) => {
    if (!visited(s)) return { ok: false, say: 'Siirrä elektronia: ensin aivan vasemmalle, sitten aivan oikealle. Vertaa nuolen pituutta.' }
    const E = fieldOf(s) / 1e3
    const F = E0 * fieldOf(s) * 1e15
    const a = ((E0 * fieldOf(s)) / ELECTRON) * 1e-15
    return (
      first(
        wrongChoice(s.same, 'same', { at: 'same', empty: 'Muuttuuko nuolen pituus, kun siirrät elektronia?', wrong: { left: 'Vertaa nuolen pituutta lähellä levyjä ja keskellä.', right: 'Vertaa nuolen pituutta lähellä levyjä ja keskellä.' } }),
        wrongNumber(s.E, E, E * 0.02, {
          at: 'E',
          unit: 'kV/m',
          empty: 'Laske E = U/d.',
          far: `Laske ${fi(s.U)} V : ${fi(s.d / 100, 3)} m. Muunna tulos kilovolteiksi metriä kohti.`,
          usual: [
            [E * 1000, 'Tämä on yksikössä V/m. Muunna se: kilo on 1000.', E * 20],
            [E / 100, 'Muunna senttimetrit metreiksi.', E / 2000],
            [(s.U * s.d) / 1e5, 'Jaa, älä kerro.', 0.001],
          ],
        }),
        wrongNumber(s.F, F, F * 0.03, {
          at: 'F',
          unit: '10⁻¹⁵ N',
          empty: 'Laske F = QE. Elektronin varauksen suuruus on e.',
          far: `Kerro 1,602 · 10⁻¹⁹ C ja ${fi(E * 1000)} V/m. Kirjoita tulos muodossa … · 10⁻¹⁵ N.`,
          usual: [
            [F / 1000, 'Käytä kenttää yksikössä V/m, ei kV/m.', F / 20000],
            [F * 10, 'Tarkista kymmenpotenssi.', F / 5],
            [F / 10, 'Tarkista kymmenpotenssi.', F / 200],
          ],
        }),
        !s.ran && { ok: false, say: 'Laskit oikein. Päästä nyt elektroni liikkeelle.' },
        wrongNumber(s.a, a, a * 0.04, {
          at: 'a',
          unit: '10¹⁵ m/s²',
          empty: 'Laske a = F/m.',
          far: `Jaa voima ${fi(F, 2)} · 10⁻¹⁵ N elektronin massalla 9,109 · 10⁻³¹ kg.`,
          usual: [
            [F * 9.109, 'Jaa massalla, älä kerro.', 0.3],
            [a * 10, 'Tarkista kymmenpotenssi.', a / 5],
          ],
        }),
      ) ?? { ok: true, say: `Kenttä on ${fi(E, 1)} kV/m, voima ${fi(F, 2)} · 10⁻¹⁵ N ja kiihtyvyys ${fi(a, 2)} · 10¹⁵ m/s². Elektroni kiihtyy tasaisesti kohti positiivista levyä.` }
    )
  },
  solve: (s) => {
    const E = fieldOf(s)
    return { ...s, seen: [0, 1], same: 'same', E: fi(E / 1e3, 2), F: fi(E0 * E * 1e15, 3), ran: true, a: fi(((E0 * E) / ELECTRON) * 1e-15, 3), x: 0.5 }
  },
  vary: (n) => [{ d: 4, U: 360 }, { d: 2.5, U: 150 }, { d: 5, U: 300 }][(n - 1) % 3],
  after: (s) => {
    const E = fieldOf(s)
    return `$$E=\\frac Ud=\\frac{${tex(s.U)}\\ \\mathrm V}{${tex(s.d / 100, 3)}\\ \\mathrm m}=${tex(E / 1e3, 1)}\\ \\mathrm{\\frac{kV}{m}}$$\n\n$$F=eE\\approx${tex(E0 * E * 1e15, 2)}\\cdot10^{-15}\\ \\mathrm N$$\n\n$$a=\\frac Fm\\approx${tex(((E0 * E) / ELECTRON) * 1e-15, 2)}\\cdot10^{15}\\ \\mathrm{\\frac{m}{s^2}}$$\n\nVoima on pieni, mutta elektroni on hyvin kevyt. Siksi kiihtyvyys on valtava. Painovoimaa ei tarvitse ottaa mukaan.\n\nElektronin varaus on negatiivinen. Siksi se liikkuu kentän suuntaa vastaan.`
  },
  limits: { d: [2, 6], U: [100, 600], x: [0, 1] },
})

// ------------------------------------------------------------------ 5 · a drop that hangs in the air
type Drop = { m: number; d: number; n: number; U: number; up: string; ok: boolean; q: string; count: string }
const HALF = 2.4
const FALL = 0.9
const ownU = (s: Pick<Drop, 'm' | 'd' | 'n'>) => hover(s.m * 1e-15, s.d / 1000, s.n)
function DropScene({ s, set, solved }: SceneProps<Drop>) {
  const own = ownU(s)
  const chosen = !!s.up || solved
  const plusUp = s.up !== 'low'
  // against gravity only with the plus above
  const v = drift(plusUp ? s.U : -s.U, own, FALL)
  const end = 6
  const still = Math.abs(v) * end < 0.24
  const run = useRun({ end, rate: 1, onEnd: () => set({ ok: s.ok || (plusUp && still) }) })
  const y = Math.max(-HALF, Math.min(HALF, v * run.t))
  const free = !!s.up && !solved
  const go = (U: number, live?: boolean) => {
    run.seek(0)
    set({ U }, live)
  }
  return (
    <>
      <DropView U={s.U} plusUp={chosen ? plusUp : undefined} y={chosen ? y : 0} half={HALF} up={((plusUp ? 1 : -1) * s.U) / own} weight={1} label={`Negatiivinen öljypisara kahden levyn välissä.${chosen ? ` Ylempi levy on ${plusUp ? 'positiivinen' : 'negatiivinen'}. Jännite on ${fi(s.U)} volttia. Pisara ${still ? 'leijuu' : v > 0 ? 'nousee' : 'putoaa'}.` : ''}`} />
      <RunBar run={run} digits={1} disabled={!s.up && !solved} />
      <Slider label="Levyjen välinen jännite" sym="U" unit="V" value={s.U} min={0} max={900} step={2} disabled={!free} onLive={(U) => go(U, true)} onDone={(U) => go(U)} />
      <Readings items={[{ label: 'Pisara', value: run.t === 0 || !chosen ? 'keskellä' : still ? 'leijuu' : y >= HALF ? 'osui ylälevyyn' : y <= -HALF ? 'osui alalevyyn' : v > 0 ? 'nousee' : 'putoaa' }]} />
      <Fixed items={[`massa ${fi(s.m, 2)} · 10⁻¹⁵ kg`, `levyjen väli ${fi(s.d, 1)} mm`, 'g = 9,81 m/s²', 'e = 1,602 · 10⁻¹⁹ C']} />
    </>
  )
}
const drop = step<Drop>({
  text: 'Mikroskoopissa näkyy pieni öljypisara. Siinä on muutama ylimääräinen elektroni. Kun sähköinen voima on yhtä suuri kuin paino, pisara leijuu. Näin Robert Millikan mittasi alkeisvarauksen.',
  start: { m: 3.2, d: 6, n: 4, U: 120, up: '', ok: false, q: '', count: '' },
  tasks: [
    {
      text: 'Kumman levyn pitää olla positiivinen, jotta pisara voi leijua?',
      key: 'up',
      options: [
        ['up', 'ylemmän'],
        ['low', 'alemman'],
      ],
    },
    { text: 'Säädä jännite niin, että pisara pysyy keskellä. Aja koe loppuun.', done: (s) => s.ok },
    { text: 'Laske pisaran varauksen suuruus. Kirjoita vain luku ennen kymmenpotenssia $10^{-19}$.', key: 'q', unit: '· 10⁻¹⁹ C' },
    { text: 'Montako ylimääräistä elektronia pisarassa on?', key: 'count', unit: 'kpl' },
  ],
  Scene: DropScene,
  hint: 'Voimat ovat yhtä suuret: QE = mg. Kenttä on E = U/d. Siis Q = mgd/U.',
  check: (s) => {
    const wrongPlate = wrongChoice(s.up, 'up', { at: 'up', empty: 'Pisara on negatiivinen. Mihin suuntaan sähköisen voiman pitää vaikuttaa?', wrong: { low: 'Pisaran varaus on negatiivinen. Kumpi levy vetää sitä ylöspäin?' } })
    if (wrongPlate) return wrongPlate
    const own = ownU(s)
    if (!s.ok) return { ok: false, say: `Pisara ei vielä leiju. Aja koe ja katso, mihin se liikkuu. Nyt jännite on liian ${s.U < own ? 'pieni' : 'suuri'}.` }
    const q = s.n * 1.602
    return (
      first(
        wrongNumber(s.q, q, q * 0.04, {
          at: 'q',
          unit: '10⁻¹⁹ C',
          empty: 'Aseta QE = mg ja ratkaise Q.',
          far: `Laske Q = mgd/U. Jännite on noin ${fi(own)} V. Muista metrit.`,
          usual: [
            [q / 9.81, 'Unohdit putoamiskiihtyvyyden g.', q / 200],
            [q * 1000, 'Muunna millimetrit metreiksi.', q * 40],
            [s.n, 'Tämä on elektronien määrä. Kuinka suuri varaus on coulombeina?', 0.1],
          ],
        }),
        wrongNumber(s.count, s.n, 0.15, {
          at: 'count',
          unit: 'kpl',
          empty: 'Jaa pisaran varaus alkeisvarauksella.',
          far: `Kuinka monta kertaa 1,602 · 10⁻¹⁹ C mahtuu varaukseen ${fi(q, 1)} · 10⁻¹⁹ C?`,
        }),
      ) ?? { ok: true, say: `Pisaran varaus on −${fi(q, 1)} · 10⁻¹⁹ C, siis tasan ${s.n} elektronia. Puolikasta elektronia ei koskaan löydy.` }
    )
  },
  solve: (s) => ({ ...s, up: 'up', U: Math.round(ownU(s) / 2) * 2, ok: true, q: fi(s.n * 1.602, 2), count: String(s.n) }),
  vary: (n) => [{ m: 2.6, d: 5, n: 2 }, { m: 4.1, d: 6, n: 5 }, { m: 2.2, d: 6, n: 3 }][(n - 1) % 3],
  after: (s) =>
    `$$QE=mg\\quad\\text{ja}\\quad E=\\frac Ud$$\n\n$$Q=\\frac{mgd}{U}\\approx${tex(s.n * 1.602, 1)}\\cdot10^{-19}\\ \\mathrm C$$\n\n$$\\frac Qe\\approx${s.n}$$\n\nMillikan mittasi satoja pisaroita. Varaus oli aina $e$, $2e$, $3e$, $4e$ … Varaus tulee siis pieninä paketteina. Sanotaan, että varaus on **kvantittunut**.`,
  limits: { m: [1.5, 6], d: [4, 8], n: [1, 8], U: [0, 900] },
})

// ------------------------------------------------------------------ everything free
type Free = { a: string; b: string; c: string; x: number; y: number }
const Q: { [k: string]: number } = { '-2': -2, '-1': -1, '0': 0, '1': 1, '2': 2 }
function FreeScene({ s, set }: SceneProps<Free>) {
  const list = [
    { x: -1.6, y: 0.5, q: Q[s.a] ?? 0 },
    { x: 1.6, y: 0.5, q: Q[s.b] ?? 0 },
    { x: 0, y: -1.3, q: Q[s.c] ?? 0 },
  ].filter((c) => c.q)
  const pick = (label: string, key: 'a' | 'b' | 'c') => (
    <Toggle
      label={label}
      value={s[key]}
      options={[
        ['-2', '−2'],
        ['-1', '−1'],
        ['0', '0'],
        ['1', '+1'],
        ['2', '+2'],
      ]}
      onPick={(v) => set({ [key]: v })}
    />
  )
  return (
    <>
      <FieldMap list={list} lines test={{ x: s.x, y: s.y, q: 1 }} onTest={(p, live) => set(p, live)} height={(w) => Math.min(400, w * 0.78)} label={`Kenttäviivat. Varauksia on ${list.length}. Positiivista koevarausta voi siirtää.`} />
      {[
        ['Vasen varaus', 'a'],
        ['Oikea varaus', 'b'],
        ['Ylin varaus', 'c'],
      ].map(([label, key]) => (
        <div key={key} className="sim-row spread">
          <span className="small">{label}</span>
          {pick(label, key as 'a')}
        </div>
      ))}
    </>
  )
}

export default {
  terms: TERMS['fy6-kentta'],
  steps: { hankaus: rubbing, etaisyys: law, suunta: direction, levyt: plates, pisara: drop },
  free: {
    text: 'Laita kaksi tai kolme varausta ja tutki kenttäviivoja. Löydätkö paikan, jossa koevaraukseen ei vaikuta voimaa?',
    start: { a: '1', b: '1', c: '0', x: 0, y: 1.4 },
    Scene: FreeScene,
  },
  remember: [
    'Varausta ei synny eikä katoa. Elektronit siirtyvät.',
    '$F=k\\frac{Q_1Q_2}{r^2}$: kaksinkertainen etäisyys, neljäsosa voimasta.',
    'Kentän suunta on positiiviseen varaukseen vaikuttavan voiman suunta. Elektroniin voima vaikuttaa kenttää vastaan.',
    '$F=QE$. Levyjen välissä kenttä on sama kaikkialla: $E=\\frac Ud$.',
    'Varaus on aina alkeisvarauksen $e$ monikerta.',
  ],
  limits: 'Varaukset ovat pisteitä tai pieniä palloja, ja ne pysyvät paikallaan. Levyjen reunoilla kenttä ei oikeasti ole aivan tasainen. Merkkien määrä pallossa on esimerkki: oikeasti elektroneja siirtyy miljardeja.',
} satisfies Lesson
