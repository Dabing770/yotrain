import { about, clamp, fi, near, num, tex } from '../../format'
import { aligned, around, between, deflection, domains, needle, reach, smallMagnet, together, type Magnet, type Stuff } from '../../physics/magnet'
import { error, shown } from '../../physics/noise'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, moves, Readings, Slider, Toggle } from '../../player/Controls'
import { wayOf } from '../../player/Svg'
import { MeasurePlot, Record } from '../../scenes/bench'
import { BearingView, DOMAINS, DomainsView, MagnetMap, outside, PairView, PiecesView, PushScale } from '../../scenes/magnet'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

const say = (a: number) => wayOf(360 - a)

// ------------------------------------------------------------------ 1 · poles never come alone
type Poles = { way: number; same: boolean; seen: string[]; pull: string; guess: string; cut: boolean; spot: string; looked: string[]; end: string }
const cutEnd = (s: Pick<Poles, 'way'>) => (s.way > 0 ? 'N' : 'S')
function PolesScene({ s, set, solved }: SceneProps<Poles>) {
  const spot = clamp(Number(s.spot) || 0, 0, 3)
  return (
    <>
      {s.cut ? (
        <>
          <PiecesView way={s.way} spot={spot} told={solved} label={`Magneetti on kahtena palana. Kompassi on pään ${spot + 1} yläpuolella.`} />
          <div className="sim-row spread">
            <Toggle label="Kompassin paikka" value={String(spot)} options={['0', '1', '2', '3'].map((k) => [k, `pää ${Number(k) + 1}`] as [string, string])} onPick={(v) => set({ spot: v, looked: [...new Set([...s.looked, v])] })} />
          </div>
        </>
      ) : (
        <>
          <PairView same={s.same} way={s.way} label={`Kaksi sauvamagneettia. ${s.same ? 'Samanlaiset navat ovat vastakkain. Oikea magneetti liikkuu poispäin.' : 'Erilaiset navat ovat vastakkain. Oikea magneetti on kiinni vasemmassa.'}`} />
          <div className="sim-row spread">
            <button type="button" className="btn small" onClick={() => set({ same: !s.same, seen: ['same', 'other'] })}>
              Käännä oikea magneetti
            </button>
            <button type="button" className="btn small" disabled={!s.guess || solved} onClick={() => set({ cut: true, looked: [String(spot)] })}>
              Katkaise vasen magneetti
            </button>
          </div>
        </>
      )}
      <Fixed items={['punainen: N-napa', 'vaalea: S-napa', 'neulan punainen pää on N']} />
    </>
  )
}
const polesStep = step<Poles>({
  text: 'Magneetissa on kaksi [[napa|napaa]]: N ja S. Käännä ensin oikeaa magneettia ja katso, mitä se tekee. Katkaise sitten vasen magneetti ja tutki paloja [[kompassi|kompassilla]].',
  start: { way: 1, same: true, seen: ['same'], pull: '', guess: '', cut: false, spot: '0', looked: [], end: '' },
  tasks: [
    { text: 'Käännä oikea magneetti.', done: (s) => s.seen.length > 1 },
    {
      text: 'Mitkä navat vetävät toisiaan?',
      key: 'pull',
      options: [
        ['same', 'samanlaiset navat'],
        ['other', 'erilaiset navat'],
        ['all', 'kaikki navat'],
      ],
    },
    {
      text: 'Ennusta: katkaiset magneetin keskeltä. Mitä napoja paloissa on?',
      key: 'guess',
      options: [
        ['split', 'Toisessa on vain N, toisessa vain S.'],
        ['both', 'Molemmissa on N ja S.'],
        ['none', 'Katkaistuissa päissä ei ole napaa.'],
      ],
      lock: (s) => s.looked.length > 3,
    },
    { text: 'Katkaise vasen magneetti. Vie kompassi kaikkien neljän pään luo.', done: (s) => s.looked.length > 3 },
    {
      text: 'Mikä napa on päässä 2?',
      key: 'end',
      options: [
        ['N', 'N'],
        ['S', 'S'],
        ['none', 'ei napaa'],
      ],
    },
  ],
  Scene: PolesScene,
  hint: 'Neulan punainen pää on N-napa. Siksi se osoittaa kohti S-napaa ja poispäin N-navasta. Vertaa päitä 1 ja 2.',
  check: (s) => {
    if (s.seen.length < 2) return { ok: false, say: 'Käännä oikea magneetti. Mihin suuntaan voima nyt osoittaa?' }
    const end = cutEnd(s)
    return (
      first(
        wrongChoice(s.pull, 'other', { at: 'pull', empty: 'Katso kirjaimia N ja S, kun magneetit ovat kiinni toisissaan.', wrong: { same: 'Mitä oikea magneetti tekee, kun samanlaiset navat ovat vastakkain?', all: 'Toisessa asennossa voima osoittaa poispäin. Mitkä navat ovat silloin vastakkain?' } }),
        !s.guess && { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' },
        !s.cut && { ok: false, say: 'Katkaise nyt vasen magneetti ja tutki paloja.' },
        s.looked.length < 4 && { ok: false, say: 'Vie kompassi jokaisen pään yläpuolelle: 1, 2, 3 ja 4.' },
        wrongChoice(s.end, end, {
          at: 'end',
          empty: 'Osoittaako neulan punainen pää kohti päätä 2 vai siitä poispäin?',
          wrong: { [end === 'N' ? 'S' : 'N']: 'Neulan punainen pää on N. Kumpi napa vetää sitä?', none: 'Neula kääntyy selvästi pään 2 yläpuolella. Siinä on siis napa. Kumpi?' },
        }),
      ) ?? { ok: true, say: `Pää 2 on ${end} ja pää 3 on ${end === 'N' ? 'S' : 'N'}. Molemmissa paloissa on kaksi napaa.${s.guess === 'both' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, seen: ['same', 'other'], pull: 'other', guess: s.guess || 'both', cut: true, spot: '1', looked: ['0', '1', '2', '3'], end: cutEnd(s) }),
  vary: (n) => [{ way: -1 }, { way: 1, same: false, seen: ['other'] }, { way: -1, same: false, seen: ['other'] }][(n - 1) % 3],
  after:
    '- Samanlaiset navat hylkivät toisiaan.\n- Erilaiset navat vetävät toisiaan.\n\nMagneetissa on aina **molemmat** navat. Jos katkaiset palan uudelleen, saat taas uusia pareja. Yksinäistä napaa ei ole koskaan löydetty. Siksi magneettia sanotaan **dipoliksi**: siinä on kaksi napaa.\n\nTämä on suuri ero sähköön: positiivinen varaus voi olla yksin.',
  limits: { way: [-1, 1] },
})

// ------------------------------------------------------------------ 2 · a map of the field
type Map2 = { way: number; x: number; y: number; marks: { x: number; y: number }[]; seen: string[]; north: string; P: string }
const L1 = 1.2
const P_AT = { x: 0, y: 1.05 }
const single = (s: Pick<Map2, 'way'>): Magnet[] => [{ x: 0, y: 0, a: s.way > 0 ? 0 : 180, l: L1 }]
const regions = (x: number, y: number) => [...(x < -1.35 && Math.abs(y) < 0.7 ? ['left'] : []), ...(x > 1.35 && Math.abs(y) < 0.7 ? ['right'] : []), ...(Math.abs(x) < 0.7 && y < -0.4 ? ['over'] : [])]
const Where = ({ x, y, put, disabled }: { x: number; y: number; put: (p: { x?: number; y?: number }, live?: boolean) => void; disabled?: boolean }) => (
  <div className="sim-sliders">
    <Slider label="Kompassi vaakasuunnassa" value={x} min={-2.8} max={2.8} step={0.05} nudge={0.1} digits={2} show={fi(x, 1)} disabled={disabled} onLive={(v) => put({ x: v }, true)} onDone={(v) => put({ x: v })} />
    <Slider label="Kompassi pystysuunnassa" value={-y} min={-2} max={2} step={0.05} nudge={0.1} digits={2} show={fi(-y, 1)} disabled={disabled} onLive={(v) => put({ y: -v }, true)} onDone={(v) => put({ y: -v })} />
  </div>
)
function Map2Scene({ s, set, solved }: SceneProps<Map2>) {
  const list = single(s)
  const put = (p: { x?: number; y?: number }, live?: boolean) => {
    let at = outside(list, { x: clamp(p.x ?? s.x, -2.8, 2.8), y: clamp(p.y ?? s.y, -2, 2) })
    // P is for thinking first
    const d = Math.hypot(at.x - P_AT.x, at.y - P_AT.y)
    if (!s.P && d < 0.6) at = d < 0.01 ? { x: P_AT.x, y: P_AT.y + 0.6 } : { x: P_AT.x + ((at.x - P_AT.x) / d) * 0.6, y: P_AT.y + ((at.y - P_AT.y) / d) * 0.6 }
    const [x, y] = [Math.round(at.x * 100) / 100, Math.round(at.y * 100) / 100]
    set({ x, y, ...(live ? {} : { seen: [...new Set([...s.seen, ...regions(x, y)])], marks: [...s.marks.filter((m) => Math.hypot(m.x - x, m.y - y) > 0.45), { x, y }].slice(-14) }) }, live)
  }
  const a = needle(around(list, s.x, s.y))
  return (
    <>
      <MagnetMap list={list} hidden={!solved} compass={{ x: s.x, y: s.y }} onCompass={put} marks={s.marks} lines={solved} P={P_AT} label={`Magneetti ylhäältä. ${solved ? `N-napa on ${s.way > 0 ? 'oikealla' : 'vasemmalla'}.` : 'Napoja ei ole merkitty.'} Kompassin neula osoittaa ${say(a)}.`} />
      <Where x={s.x} y={s.y} put={put} />
      <Fixed items={['neulan punainen pää on N', 'jokaiseen paikkaan jää pieni neula']} />
    </>
  )
}
const map2 = step<Map2>({
  text: 'Magneetin ympärillä on [[magneettikenttä]]. Kompassin neulan N-pää näyttää sen suunnan. Tässä magneetissa napoja ei ole merkitty. Vedä kompassia eri paikkoihin. Jokaiseen paikkaan jää pieni neula, ja saat kartan.',
  start: { way: 1, x: -2.2, y: -1.3, marks: [], seen: [], north: '', P: '' },
  tasks: [
    { text: 'Vie kompassi vasemman pään viereen, oikean pään viereen ja magneetin yläpuolelle.', done: (s) => s.seen.length > 2 },
    {
      text: 'Kumpi pää on N-napa?',
      key: 'north',
      options: [
        ['left', 'vasen'],
        ['right', 'oikea'],
      ],
    },
    {
      text: 'Päättele: mihin suuntaan neulan N-pää osoittaa pisteessä P?',
      key: 'P',
      options: [
        ['right', 'oikealle'],
        ['left', 'vasemmalle'],
        ['up', 'ylös'],
        ['down', 'alas'],
      ],
    },
  ],
  Scene: Map2Scene,
  hint: 'Magneetin ulkopuolella kenttä kulkee N-navasta S-napaan. N-navan vieressä neula osoittaa poispäin magneetista.',
  check: (s) => {
    const left = ['left', 'right', 'over'].find((k) => !s.seen.includes(k))
    if (left) return { ok: false, say: left === 'over' ? 'Vie kompassi vielä magneetin keskikohdan yläpuolelle.' : `Vie kompassi vielä ${left === 'left' ? 'vasemman' : 'oikean'} pään viereen, samalle korkeudelle kuin magneetti.` }
    const north = s.way > 0 ? 'right' : 'left'
    const P = s.way > 0 ? 'left' : 'right'
    return (
      first(
        wrongChoice(s.north, north, { at: 'north', empty: 'Kumman pään vieressä neula osoittaa poispäin magneetista?', wrong: { [north === 'left' ? 'right' : 'left']: 'Tämän pään vieressä neula osoittaa kohti magneettia. Kumpi napa vetää neulan N-päätä?' } }),
        wrongChoice(s.P, P, { at: 'P', empty: 'Vertaa neulaan, joka on magneetin yläpuolella.', wrong: { [north]: 'Kenttä kulkee magneetin ulkopuolella N-navasta S-napaan. Kummalla puolella N on?', up: 'P on yhtä kaukana molemmista navoista. Toinen napa hylkii neulan N-päätä ja toinen vetää sitä. Mihin suuntaan nämä yhdessä vievät?', down: 'P on yhtä kaukana molemmista navoista. Toinen napa hylkii neulan N-päätä ja toinen vetää sitä. Mihin suuntaan nämä yhdessä vievät?' } }),
      ) ?? { ok: true, say: `N-napa on ${s.way > 0 ? 'oikealla' : 'vasemmalla'}. Pisteessä P neula osoittaa ${s.way > 0 ? 'vasemmalle' : 'oikealle'}: N-navasta S-napaan. Vie kompassi pisteeseen P ja tarkista.` }
    )
  },
  solve: (s) => ({
    ...s,
    seen: ['left', 'right', 'over'],
    marks: [
      { x: -2.1, y: 0 },
      { x: -1.6, y: -1 },
      { x: 0, y: -0.9 },
      { x: 1.6, y: -1 },
      { x: 2.1, y: 0 },
    ],
    north: s.way > 0 ? 'right' : 'left',
    P: s.way > 0 ? 'left' : 'right',
    x: 1.6,
    y: 1,
  }),
  vary: (n) => [{ way: -1 }, { way: 1, x: 2.2, y: 1.4 }, { way: -1, x: 2.2, y: -1.4 }][(n - 1) % 3],
  after:
    'Nyt kuvassa näkyvät myös **kenttäviivat**:\n\n- Magneetin ulkopuolella ne kulkevat N-navasta S-napaan.\n- Magneetin sisällä ne jatkuvat S-navasta N-napaan. Viivat ovat suljettuja silmukoita.\n- Kompassi asettuu viivan suuntaan.\n- Kenttä on voimakas siellä, missä viivat ovat tiheässä.\n\nKentän voimakkuus on [[magneettivuon tiheys]] $B$. Yksikkö on **tesla** (T). Jääkaappimagneetti antaa noin 5 mT, Maa noin 50 µT ja sairaalan magneettikuvauslaite 1,5–3 T.',
  limits: { way: [-1, 1], x: [-2.8, 2.8], y: [-2, 2] },
})

// ------------------------------------------------------------------ 3 · where the needle feels nothing
type Zero = { same: boolean; q: number; x: number; y: number; guess: string; found: boolean; shift: string; again: boolean }
const two = (s: Pick<Zero, 'same' | 'q'>): Magnet[] => [
  { x: -1.9, y: 0, a: 0, l: 0.8 },
  { x: 1.9, y: 0, a: s.same ? 180 : 0, l: 0.8, q: s.q },
]
/** The place on the line between them where the two fields cancel; only when like poles face each other. */
export function zeroOf(q: number): number {
  let [a, b] = [-0.9, 0.9]
  const list = two({ same: true, q })
  for (let i = 0; i < 50; i++) {
    const m = (a + b) / 2
    if (around(list, m, 0).x > 0) a = m
    else b = m
  }
  return (a + b) / 2
}
const atZero = (s: Pick<Zero, 'same' | 'q' | 'x' | 'y'>) => s.same && Math.hypot(s.x - zeroOf(s.q), s.y) < 0.07
function ZeroScene({ s, set, solved }: SceneProps<Zero>) {
  const list = two(s)
  const f = around(list, s.x, s.y)
  const free = atZero(s)
  const put = (p: { x?: number; y?: number }, live?: boolean) => {
    const at = outside(list, { x: clamp(p.x ?? s.x, -2.8, 2.8), y: clamp(p.y ?? s.y, -2, 2) })
    const next = { x: Math.round(at.x * 100) / 100, y: Math.round(at.y * 100) / 100 }
    const ok = !live && atZero({ ...s, ...next })
    set({ ...next, ...(ok && s.q === 1 ? { found: true } : {}), ...(ok && s.q !== 1 ? { again: true } : {}) }, live)
  }
  return (
    <>
      <MagnetMap list={list} compass={{ x: s.x, y: s.y }} onCompass={put} lines={!!s.guess} loose={free} height={300} label={`Kaksi magneettia. ${s.same ? 'Samanlaiset' : 'Erilaiset'} navat ovat vastakkain. ${free ? 'Neula pyörii vapaasti.' : `Neula osoittaa ${say(needle(f))}.`}`} />
      <div className="sim-row spread">
        <Toggle
          label="Oikea magneetti"
          value={s.same ? 'same' : 'other'}
          options={[
            ['same', 'N vastakkain N'],
            ['other', 'N vastakkain S'],
          ]}
          disabled={!s.guess || solved}
          onPick={(v) => set({ same: v === 'same' })}
        />
        <Toggle
          label="Oikean magneetin voimakkuus"
          value={s.q === 1 ? 'full' : 'half'}
          options={[
            ['full', 'yhtä voimakas'],
            ['half', 'heikompi'],
          ]}
          disabled={!s.found || !s.shift || solved}
          onPick={(v) => set({ q: v === 'full' ? 1 : 0.5 })}
        />
      </div>
      <Where x={s.x} y={s.y} put={put} disabled={!s.guess} />
      <Readings items={[{ label: 'Magneettivuon tiheys tässä', value: s.guess ? `${fi(10 * Math.hypot(f.x, f.y), 1)} mT` : '?', tone: 'v' }, { label: 'Neula', value: !s.guess ? '?' : free ? 'pyörii vapaasti' : 'osoittaa kentän suuntaan' }]} />
    </>
  )
}
const zero = step<Zero>({
  text: 'Kahden magneetin kentät lasketaan yhteen vektoreina. Jos kentät ovat vastakkaiset ja yhtä suuret, niiden summa on nolla. Silloin mikään ei käännä neulaa.',
  start: { same: false, q: 1, x: 0.4, y: -1.6, guess: '', found: false, shift: '', again: false },
  tasks: [
    {
      text: 'Ennusta: milloin magneettien välissä on kohta, jossa kenttä on nolla?',
      key: 'guess',
      options: [
        ['same', 'kun samanlaiset navat ovat vastakkain'],
        ['other', 'kun erilaiset navat ovat vastakkain'],
        ['never', 'ei koskaan'],
      ],
      lock: (s) => s.found,
    },
    { text: 'Etsi tämä kohta kompassilla.', done: (s) => s.found },
    {
      text: 'Oikea magneetti vaihdetaan heikompaan. Mihin suuntaan nollakohta siirtyy?',
      key: 'shift',
      options: [
        ['weak', 'kohti heikompaa magneettia'],
        ['strong', 'kohti voimakkaampaa magneettia'],
        ['stay', 'Se ei siirry.'],
      ],
      lock: (s) => s.again,
    },
    { text: 'Vaihda heikompi magneetti ja etsi nollakohta uudelleen.', done: (s) => s.again },
  ],
  Scene: ZeroScene,
  hint: 'Mieti kompassia magneettien välissä. N-napa työntää neulan N-päätä poispäin. Milloin molemmat magneetit työntävät sitä vastakkaisiin suuntiin?',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.found) return { ok: false, say: s.same ? 'Lukema pienenee, kun olet oikealla tiellä. Kokeile paikkaa, joka on yhtä kaukana molemmista magneeteista.' : 'Tässä asennossa molemmat kentät osoittavat magneettien välissä samaan suuntaan. Kokeile toista asentoa.' }
    return (
      first(
        wrongChoice(s.shift, 'weak', { at: 'shift', empty: 'Missä heikko kenttä on yhtä suuri kuin voimakas kenttä?', wrong: { strong: 'Lähellä voimakasta magneettia sen kenttä on hyvin suuri. Voiko heikko kenttä olla siellä yhtä suuri?', stay: 'Puolivälissä kentät eivät ole enää yhtä suuret. Kumpi on suurempi?' } }),
        !s.again && { ok: false, say: 'Vaihda nyt oikea magneetti heikompaan ja etsi uusi nollakohta.' },
      ) ?? { ok: true, say: `Kenttä on nolla samanlaisten napojen välissä. Kun toinen magneetti on heikompi, nollakohta on lähempänä sitä.${s.guess === 'same' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, same: true, q: 0.5, guess: s.guess || 'same', found: true, shift: 'weak', again: true, x: Math.round(zeroOf(0.5) * 100) / 100, y: 0 }),
  vary: (n) => [{ x: -0.4, y: 1.6 }, { x: 0.6, y: 1.2 }, { x: -0.6, y: -1.2 }][(n - 1) % 3],
  after:
    '- **N ja S vastakkain:** viivat kulkevat navasta toiseen. Kentät vahvistavat toisiaan, ja magneetit vetävät toisiaan.\n- **N ja N vastakkain:** viivat kääntyvät pois toisistaan. Välissä on kohta, jossa $\\bar B_1+\\bar B_2=0$. Magneetit hylkivät toisiaan.\n\nSiksi viivakuvasta näkee heti, vetävätkö magneetit toisiaan vai eivät.',
  limits: { q: [0.5, 1], x: [-2.8, 2.8], y: [-2, 2] },
})

// ------------------------------------------------------------------ 4 · what happens inside iron
type Iron = { stuff: string; r: number; best: { [k: string]: number }; was: string[]; away: string[]; guess: string; keeps: string; hot: boolean; cured: boolean }
const STUFFS: [string, string][] = [
  ['iron', 'rauta'],
  ['steel', 'teräs'],
  ['copper', 'kupari'],
]
const shareOf = (s: Pick<Iron, 'stuff' | 'r' | 'best'>) => aligned(s.stuff as Stuff, s.r, s.best[s.stuff] ?? 0)
function IronScene({ s, set, solved }: SceneProps<Iron>) {
  const stuff = (STUFFS.some(([k]) => k === s.stuff) ? s.stuff : 'iron') as Stuff
  const share = shareOf(s)
  const put = (r: number, live?: boolean) => {
    const best = { ...s.best, [stuff]: Math.max(s.best[stuff] ?? 0, reach(r)) }
    const was = r <= 2 ? [...new Set([...s.was, stuff])] : s.was
    set({ r, best, hot: false, ...(live ? {} : { was, away: r >= 18 && was.includes(stuff) ? [...new Set([...s.away, stuff])] : s.away }) }, live)
  }
  const free = !!s.guess && !solved
  const M = together(domains(DOMAINS, share)) * (stuff === 'copper' ? 0 : 1)
  return (
    <>
      <DomainsView stuff={stuff} r={s.r} share={share} hot={s.hot} label={`Magneetti ja ${STUFFS.find(([k]) => k === stuff)![1]}tanko. Etäisyys on ${fi(s.r)} senttimetriä. Alkeisalueista ${fi(M * 100)} prosenttia osoittaa samaan suuntaan.`} />
      <Slider label="Magneetin etäisyys" unit="cm" value={s.r} min={0} max={20} disabled={!free} onLive={(r) => put(r, true)} onDone={(r) => put(r)} />
      <div className="sim-row spread">
        <Toggle label="Tangon aine" value={stuff} options={STUFFS} disabled={!free} onPick={(v) => set({ stuff: v, r: 20, hot: false })} />
        {stuff === 'steel' && (
          <button type="button" className="btn small" disabled={!free || s.r < 18} onClick={() => set({ best: { ...s.best, steel: 0 }, hot: true, cured: s.cured || (s.best.steel ?? 0) > 0.8 })}>
            Kuumenna
          </button>
        )}
      </div>
      <Readings items={[{ label: 'Tangon magneettisuus', value: `${fi(Math.max(0, M) * 100)} %`, tone: 'v' }]} />
    </>
  )
}
const iron = step<Iron>({
  text: 'Jokainen rauta-atomi on kuin pieni magneetti. Raudassa on pieniä [[alkeisalue|alkeisalueita]]: yhden alueen kaikki atomit osoittavat samaan suuntaan. Nuoli näyttää alueen suunnan. Nyt alueet osoittavat eri suuntiin, ja niiden summa on nolla.',
  start: { stuff: 'iron', r: 20, best: { iron: 0, steel: 0, copper: 0 }, was: [], away: [], guess: '', keeps: '', hot: false, cured: false },
  tasks: [
    {
      text: 'Ennusta: tuot magneetin raudan viereen. Mitä alkeisalueille tapahtuu?',
      key: 'guess',
      options: [
        ['turn', 'Ne kääntyvät samaan suuntaan.'],
        ['move', 'Ne liikkuvat kohti magneettia.'],
        ['stay', 'Niille ei tapahdu mitään.'],
      ],
      lock: (s) => s.was.includes('iron'),
    },
    { text: 'Tuo magneetti raudan viereen (0 cm). Vie se sitten kauas (20 cm).', done: (s) => s.away.includes('iron') },
    { text: 'Tee sama teräkselle ja kuparille.', done: (s) => s.away.includes('steel') && s.away.includes('copper') },
    {
      text: 'Mistä aineesta tulee pysyvä magneetti?',
      key: 'keeps',
      options: STUFFS.map(([k, name]) => [k, name] as [string, string]),
    },
    { text: 'Poista teräksen magneettisuus: vie magneetti kauas ja kuumenna terästä.', done: (s) => s.cured },
  ],
  Scene: IronScene,
  hint: 'Katso klemmareita. Mikä aine pitää niitä vielä silloin, kun magneetti on kaukana?',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    const left = STUFFS.find(([k]) => !s.away.includes(k))
    if (left) return { ok: false, say: `Valitse ${left[1]}. ${s.was.includes(left[0]) ? 'Vie nyt magneetti kauas.' : 'Tuo magneetti aivan viereen ja vie se sitten kauas.'}` }
    return (
      first(
        wrongChoice(s.keeps, 'steel', { at: 'keeps', empty: 'Mikä tanko oli magneettinen vielä silloin, kun magneetti oli kaukana?', wrong: { iron: 'Rauta oli magneettinen, kun magneetti oli vieressä. Entä sen jälkeen?', copper: 'Kuparissa ei ole alkeisalueita. Näkyikö klemmareita?' } }),
        !s.cured && { ok: false, say: s.away.includes('steel') ? 'Valitse teräs, vie magneetti kauas ja paina Kuumenna. Jos teräs ei ole magneettinen, magnetoi se ensin.' : 'Magnetoi ensin teräs.' },
      ) ?? { ok: true, say: `Rauta magnetoituu helposti, mutta menettää magneettisuutensa. Teräs jää magneetiksi, kunnes sitä kuumennetaan.${s.guess === 'turn' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, stuff: 'steel', r: 20, best: { iron: 1, steel: 1, copper: 1 }, was: ['iron', 'steel', 'copper'], away: ['iron', 'steel', 'copper'], guess: s.guess || 'turn', keeps: 'steel', hot: false, cured: true }),
  vary: (n) => [{ stuff: 'copper' }, { stuff: 'steel' }, { stuff: 'copper', r: 18 }][(n - 1) % 3],
  after:
    'Kun alueet kääntyvät samaan suuntaan, aine **magnetoituu**. Siksi magneetti vetää naulaa puoleensa: naula muuttuu itse magneetiksi. Se voi vetää toista naulaa.\n\n[[ferromagneettinen|Ferromagneettisia]] aineita ovat **rauta, nikkeli ja koboltti** ja monet niiden seokset, kuten teräs. Kupari, alumiini ja hopea ovat metalleja, mutta magneetti ei vedä niitä.\n\nKuumennus ja kovat iskut sekoittavat alueet. Kun rauta on kuumempaa kuin noin 770 °C (Curie-lämpötila), se ei ole enää ferromagneettista.',
  limits: { r: [0, 20] },
})

// ------------------------------------------------------------------ 5 · a compass as a meter
type Earth = { Be: number; Bm: number; mark: number; r: number; guess: string; half: boolean; ang: string; B: string }
const fieldAtR = (s: Pick<Earth, 'Bm' | 'mark'>, r: number) => smallMagnet(s.Bm * (s.mark / 10) ** 3, r)
const angleAt = (s: Pick<Earth, 'Be' | 'Bm' | 'mark'>, r: number) => deflection(fieldAtR(s, r), s.Be)
const TAN = (deg: number) => Math.tan((deg * Math.PI) / 180)
function EarthScene({ s, set, solved }: SceneProps<Earth>) {
  const a = angleAt(s, s.r)
  return (
    <>
      <BearingView a={a} r={s.r} mark={s.mark} arrows={solved ? { earth: s.Be, magnet: fieldAtR(s, s.r) } : undefined} label={`Kompassi ylhäältä. Magneetti on ${fi(s.r, 1)} senttimetriä kompassista itään. Neula on ${fi(a)} astetta pohjoisesta.`} />
      <Slider label="Magneetin etäisyys" sym="r" unit="cm" value={s.r} min={16} max={40} step={0.5} digits={1} disabled={!s.guess || solved} onLive={(r) => set({ r }, true)} onDone={(r) => set({ r, half: s.half || near(angleAt(s, r), 45, 1.6) })} />
      {solved && <p className="sim-caption">Ylös: Maan kenttä. Oikealle: magneetin kenttä. Vinosti: niiden summa.</p>}
      <Fixed items={[`Maan kentän vaakasuora osa ${fi(s.Be)} µT`, `merkki: ${fi(s.mark)} cm`]} />
    </>
  )
}
const earth = step<Earth>({
  text: 'Kompassi tuntee myös Maan kentän. Magneetti on kompassista itään, ja sen kenttä osoittaa itään. Neula asettuu kenttien summan suuntaan. Tuo magneettia lähemmäs.',
  start: { Be: 16, Bm: 21, mark: 20, r: 40, guess: '', half: false, ang: '', B: '' },
  tasks: [
    {
      text: 'Ennusta: magneetin kenttä on yhtä suuri kuin Maan kenttä. Kuinka paljon neula kääntyy pohjoisesta?',
      key: 'guess',
      options: [
        ['0', '0°'],
        ['45', '45°'],
        ['90', '90°'],
      ],
      lock: (s) => s.half,
    },
    { text: 'Siirrä magneettia, kunnes neula on 45 asteen kohdalla.', done: (s) => s.half },
    { text: 'Siirrä magneetti merkin kohdalle. Lue neulan kulma.', key: 'ang', unit: '°' },
    { text: 'Laske magneetin kenttä kompassin kohdalla.', key: 'B', unit: 'µT' },
  ],
  Scene: EarthScene,
  hint: 'Kentät ovat kohtisuorassa toisiaan vastaan. Piirrä suorakulmainen kolmio: tan α = magneetin kenttä / Maan kenttä.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.half) return { ok: false, say: 'Tuo magneettia lähemmäs, kunnes neula on 45 asteen kohdalla.' }
    const a = angleAt(s, s.mark)
    const mine = num(s.ang, '°')
    const right = Number.isFinite(mine) && near(mine, a, 3.2) ? s.Be * TAN(mine) : s.Bm
    return (
      first(
        wrongNumber(s.ang, a, 3.2, {
          at: 'ang',
          unit: '°',
          empty: `Siirrä magneetti etäisyydelle ${fi(s.mark)} cm. Mitä neulan punainen pää näyttää?`,
          far: 'Pohjoinen on 0° ja itä 90°. Yksi väli asteikolla on 10°.',
          usual: [[90 - a, 'Mittaa kulma pohjoisesta, ei idästä.', 3]],
        }),
        wrongNumber(s.B, right, right * 0.04, {
          at: 'B',
          unit: 'µT',
          empty: 'Laske B = B(Maa) · tan α.',
          far: `Kulman tangentti on magneetin kenttä jaettuna Maan kentällä ${fi(s.Be)} µT.`,
          usual: [
            [s.Be / TAN(a), 'Jaoit väärin päin. Kulma on yli 45°, joten magneetin kenttä on suurempi kuin Maan kenttä.', 1],
            [s.Be * Math.sin((a * Math.PI) / 180), 'Maan kenttä on kolmion lyhyt sivu eikä pisin. Käytä tangenttia.', 0.6],
            [s.Be / Math.cos((a * Math.PI) / 180), 'Tämä on kenttien summa. Kysytään magneetin kenttää.', 0.8],
          ],
        }),
      ) ?? { ok: true, say: `Neula on ${fi(a)} astetta pohjoisesta, ja magneetin kenttä on noin ${fi(s.Bm)} µT.${s.guess === '45' ? ' Ennusteesi 45 asteesta piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || '45', half: true, r: s.mark, ang: fi(angleAt(s, s.mark)), B: fi(s.Be * TAN(Math.round(angleAt(s, s.mark))), 1) }),
  vary: (n) => [{ Be: 14, Bm: 24, mark: 18 }, { Be: 13, Bm: 18, mark: 22 }, { Be: 15, Bm: 28, mark: 17 }][(n - 1) % 3],
  after: (s) =>
    `$$\\tan\\alpha=\\frac{B_{\\text{magneetti}}}{B_{\\text{Maa}}}$$\n\n$$B_{\\text{magneetti}}=${tex(s.Be)}\\ \\mathrm{\\mu T}\\cdot\\tan ${tex(angleAt(s, s.mark))}^\\circ\\approx${tex(s.Bm)}\\ \\mathrm{\\mu T}$$\n\nKenttien summa on Pythagoraan lauseen mukaan noin ${fi(Math.hypot(s.Be, s.Bm))} µT.\n\n**Maa on magneetti.** Kompassin N-pää osoittaa pohjoiseen, joten siellä on Maan magneettinen **S-napa**. Suomessa kenttä osoittaa jyrkästi alas, noin 73° vaakatasosta. Koko kenttä on noin 52 µT, mutta sen vaakasuora osa on vain noin 15 µT.`,
  limits: { Be: [10, 20], Bm: [12, 35], mark: [15, 25], r: [16, 40] },
})

// ------------------------------------------------------------------ 6 · which power of the distance?
type Pow = { d: number; F: number }
type Push = { k: number; seed: number; d: number; list: Pow[]; n: string; far: number; F: string; tried: boolean }
const force = (s: Pick<Push, 'k' | 'seed'>, d: number) => {
  const F = between(s.k, d) * 1000 * (1 + 0.008 * error(s.seed, Math.round(d * 2)))
  return shown(F, F < 99.5 ? 1 : 0)
}
const wide = (list: Pow[]) => list.length >= 5 && list[list.length - 1].d - list[0].d >= 3
function PushScene({ s, set, solved }: SceneProps<Push>) {
  const right = between(s.k, s.far) * 1000
  const known = solved || (wide(s.list) && s.n === '4' && about(num(s.F, 'mN'), right, 0.08))
  const most = known ? s.far : 6
  const F = force(s, s.d)
  const n = Number(s.n) || 2
  const top = s.list.reduce((m, p) => Math.max(m, p.F), 0)
  const near0 = s.list[0]
  const x = (d: number) => 1 / d ** n
  return (
    <>
      <PushScale d={s.d} far={7.5} mN={F} label={`Kaksi pientä magneettia hylkii toisiaan. Niiden etäisyys on ${fi(s.d, 1)} senttimetriä, ja vaaka näyttää ${fi(F, 1)} millinewtonia.`} />
      <Slider label="Magneettien etäisyys" sym="d" unit="cm" value={s.d} min={2} max={most} step={0.5} digits={1} disabled={solved} onLive={(d) => set({ d }, true)} onDone={(d) => set({ d, tried: s.tried || (known && near(d, s.far, 0.01)) })} />
      <Record by="d" list={s.list} now={{ d: s.d, F }} set={(list) => set({ list })} disabled={solved} />
      {s.list.length > 0 && (
        <>
          <p className="sim-list-of" aria-label={`Tulo F kertaa d potenssiin ${n}`}>
            <b>F · d{n === 2 ? '²' : n === 3 ? '³' : '⁴'}</b>
            {s.list.map((p) => (
              <span key={p.d}>{fi(p.F * p.d ** n)}</span>
            ))}
          </p>
          <MeasurePlot
            x={{ max: x(near0.d) * 1.12, sym: n === 2 ? '1/d²' : n === 3 ? '1/d³' : '1/d⁴', unit: '', digits: 2, ticks: [0, x(near0.d) / 2, x(near0.d)] }}
            y={{ max: top * 1.15, sym: 'F', unit: 'mN' }}
            points={s.list.map((p) => [x(p.d), p.F] as [number, number])}
            height={220}
            label={`Kuvaaja: voima, kun vaaka-akselilla on yksi jaettuna etäisyyden ${n}. potenssilla.`}
          >
            {(X, Y) => <path className="line other" d={`M${X(0)} ${Y(0)}L${X(x(near0.d))} ${Y(near0.F)}`} />}
          </MeasurePlot>
        </>
      )}
      <Fixed items={[`laske voima, kun d = ${fi(s.far, 1)} cm`]} />
    </>
  )
}
const push = step<Push>({
  text: 'Kaksi pientä magneettia hylkii toisiaan. Vaaka nollattiin, ennen kuin ylempi magneetti tuotiin. Nyt se näyttää voiman. Mittaa voima eri etäisyyksillä ja etsi laki: onko voima verrannollinen lukuun $\\frac1{d^2}$, $\\frac1{d^3}$ vai $\\frac1{d^4}$?',
  start: { k: 20.5, seed: 31, d: 6, list: [], n: '', far: 7, F: '', tried: false },
  tasks: [
    { text: 'Tallenna ainakin viisi mittausta väliltä 2–6 cm.', done: (s) => wide(s.list) },
    {
      text: 'Testaa tuloja. Mikä niistä on kaikissa mittauksissa melkein sama?',
      key: 'n',
      options: [
        ['2', 'F · d²'],
        ['3', 'F · d³'],
        ['4', 'F · d⁴'],
      ],
    },
    { text: 'Laske voima etäisyydellä, joka on kuvan alla.', key: 'F', unit: 'mN' },
    { text: 'Vie magneetti tälle etäisyydelle ja tarkista.', done: (s) => s.tried },
  ],
  Scene: PushScene,
  hint: 'Jos F = k/dⁿ, niin F · dⁿ = k on vakio. Kuvaajassa pisteet ovat silloin suoralla, joka kulkee origon kautta.',
  check: (s) => {
    if (!wide(s.list)) return { ok: false, say: s.list.length < 5 ? `Mittauksia on ${s.list.length}. Tallenna ainakin viisi.` : 'Mittaukset ovat lähellä toisiaan. Mittaa myös pieni ja suuri etäisyys.' }
    const F = between(s.k, s.far) * 1000
    return (
      first(
        wrongChoice(s.n, '4', { at: 'n', empty: 'Valitse tulo ja vertaa lukuja, jotka tulevat mittausten alle.', wrong: { '2': 'Luvut pienenevät koko ajan, kun etäisyys kasvaa. Voima pienenee siis nopeammin kuin 1/d².', '3': 'Luvut pienenevät vielä. Kokeile suurempaa potenssia.' } }),
        wrongNumber(s.F, F, F * 0.08, {
          at: 'F',
          unit: 'mN',
          empty: 'Laske ensin k = F · d⁴ ja sitten F = k/d⁴.',
          far: `Tulo F · d⁴ on noin ${fi(s.k * 1000)}. Jaa se luvulla ${fi(s.far, 1)}⁴ = ${fi(s.far ** 4)}.`,
          usual: [[(s.k * 1000) / s.far ** 3, 'Jaoit kolmannella potenssilla. Mikä potenssi sopi mittauksiin?', F * 0.3], [(s.k * 1000) / s.far ** 2, 'Jaoit toisella potenssilla. Mikä potenssi sopi mittauksiin?', F * 0.5]],
        }),
        !s.tried && { ok: false, say: `Laskit oikein. Siirrä nyt magneetti etäisyydelle ${fi(s.far, 1)} cm ja vertaa.` },
      ) ?? { ok: true, say: `Voima on noin ${fi(F, 1)} mN. Kun etäisyys kaksinkertaistuu, voima pienenee kuudestoistaosaan.` }
    )
  },
  solve: (s) => ({ ...s, list: [2, 2.5, 3, 4, 5, 6].map((d) => ({ d, F: force(s, d) })), n: '4', F: fi(between(s.k, s.far) * 1000, 1), d: s.far, tried: true }),
  vary: (n) => [{ k: 25.6, seed: 32 }, { k: 17, seed: 33, far: 7.5 }, { k: 30, seed: 34, far: 6.5 }][(n - 1) % 3],
  after: (s) =>
    `$$F=\\frac{k}{d^4},\\qquad k=F\\cdot d^4\\approx${tex(s.k * 1000)}\\ \\mathrm{mN\\cdot cm^4}$$\n\n$$F=\\frac{${tex(s.k * 1000)}}{${tex(s.far, 1)}^4}\\ \\mathrm{mN}\\approx${tex(between(s.k, s.far) * 1000, 1)}\\ \\mathrm{mN}$$\n\nMiksi voima pienenee näin nopeasti? Magneetissa on aina kaksi napaa. Kaukana N ja S melkein kumoavat toisensa.\n\nLähellä isoja magneetteja laki voi olla erilainen: joihinkin mittauksiin sopii $\\frac1{d^3}$. Testaa aina oma aineistosi. Ole varovainen, kun lasket arvon mittausalueen ulkopuolelle.`,
  limits: { k: [12, 40], d: [2, 7.5], far: [6.5, 7.5] },
})

// ------------------------------------------------------------------ everything free
type Free = { a: number; b: number; gap: number; x: number; y: number }
function FreeScene({ s, set }: SceneProps<Free>) {
  const list: Magnet[] = [
    { x: -s.gap / 2, y: 0, a: s.a, l: 0.7 },
    { x: s.gap / 2, y: 0, a: s.b, l: 0.7 },
  ]
  const at = outside(list, { x: s.x, y: s.y })
  const f = around(list, at.x, at.y)
  return (
    <>
      <MagnetMap list={list} compass={at} onCompass={(p, live) => set({ x: clamp(p.x, -2.8, 2.8), y: clamp(p.y, -2, 2) }, live)} lines height={320} label={`Kaksi magneettia. Kompassin neula osoittaa ${say(needle(f))}.`} />
      <Readings items={[{ label: 'Kenttä kompassin kohdalla', value: `${fi(10 * Math.hypot(f.x, f.y), 1)} mT`, tone: 'v' }]} />
      <div className="sim-sliders">
        <Slider label="Vasemman magneetin kulma" unit="°" value={s.a} min={0} max={360} step={15} {...moves(set, 'a')} />
        <Slider label="Oikean magneetin kulma" unit="°" value={s.b} min={0} max={360} step={15} {...moves(set, 'b')} />
        <Slider label="Magneettien väli" value={s.gap} min={2} max={4.2} step={0.1} digits={1} {...moves(set, 'gap')} />
      </div>
    </>
  )
}

export default {
  terms: TERMS['fy7-magneetit'],
  steps: { navat: polesStep, kentta: map2, nolla: zero, rauta: iron, maa: earth, voima: push },
  free: {
    text: 'Käännä kahta magneettia ja vedä kompassia. Milloin kenttäviivat kulkevat magneetista toiseen? Löydätkö paikan, jossa kenttä on melkein nolla?',
    start: { a: 0, b: 90, gap: 3, x: 0, y: -1.5 },
    Scene: FreeScene,
  },
  remember: [
    'Samanlaiset navat hylkivät, erilaiset vetävät. Magneetissa on aina N ja S.',
    'Magneetin ulkopuolella kenttä kulkee N-navasta S-napaan. Kompassin N-pää näyttää suunnan.',
    'Magneettivuon tiheyden $B$ yksikkö on tesla (T).',
    'Kentät lasketaan yhteen vektoreina: $\\bar B=\\bar B_1+\\bar B_2$.',
    'Rauta magnetoituu, kun alkeisalueet kääntyvät samaan suuntaan.',
    'Maan magneettinen S-napa on pohjoisessa.',
  ],
  limits: 'Magneetit ovat kuvassa kaksi pistemäistä napaa. Oikeasti kenttä lähtee koko pinnasta. Alkeisalueita on kuvassa vain vähän, ja ne on piirretty paljon liian suuriksi. Oikeassa raudassa myös alueiden koko muuttuu.',
} satisfies Lesson
