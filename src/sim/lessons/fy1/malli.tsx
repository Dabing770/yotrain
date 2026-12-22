import { about, fi, near, tex } from '../../format'
import { lineOf, miss, slopeOf, type Pair } from '../../physics/fit'
import { error, shown } from '../../physics/noise'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { moves, Readings, Slider, Toggle } from '../../player/Controls'
import { Plot, Stage } from '../../player/Svg'
import { useRun } from '../../player/useRun'
import { MeasurePlot, Record } from '../../scenes/bench'
import { Table } from '../../scenes/measure'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

const VOL = { max: 35, sym: 'V', unit: 'cm³', ticks: [0, 5, 10, 15, 20, 25, 30, 35] }
const MASS = (max = 100) => ({ max, sym: 'm', unit: 'g' })
const AL = 2.7

/** A block on a scale: a cube of `V` cm³, and what the scale says. */
function Weigh({ V, m, color = '#a9b4bf', edge = '#6d7a86', name, height = 168 }: { V: number; m: number; color?: string; edge?: string; name: string; height?: number }) {
  return (
    <Stage height={height} label={`${name}, tilavuus ${fi(V)} kuutiosenttimetriä. Vaaka näyttää ${fi(m)} grammaa.`}>
      {(w, h) => {
        const cx = w / 2
        const pan = h - 66
        const a = 17 * Math.cbrt(V)
        const d = a * 0.32
        return (
          <>
            <g className="sim-weigh">
              <path className="pan" d={`M${cx - 84} ${pan}h168l-10 9h-148z`} />
              <rect className="base" x={cx - 92} y={pan + 13} width={184} height={42} rx={9} />
              <rect className="screen" x={cx - 48} y={pan + 18} width={96} height={32} rx={5} />
              <text className="digits" x={cx + 38} y={pan + 42} textAnchor="end">
                {fi(m)} g
              </text>
            </g>
            <g fill={color} stroke={edge} strokeWidth={1.6} strokeLinejoin="round">
              <path d={`M${cx - a / 2} ${pan}v${-a}l${d} ${-d}h${a}v${a}l${-d} ${d}z`} />
              <path d={`M${cx - a / 2} ${pan - a}h${a}v${a}M${cx + a / 2} ${pan - a}l${d} ${-d}`} fill="none" />
            </g>
          </>
        )
      }}
    </Stage>
  )
}

// ------------------------------------------------------------------ 1 · from measurements to a graph
type Block = { V: number; m: number }
type Dots = { V: number; list: Block[]; x: string; join: string }
const weighed = (V: number, seed = 7): number => Math.round(AL * V + 2.4 * error(seed, V))
const pairs = (list: Block[]): Pair[] => list.map((b) => [b.V, b.m])

function DotsScene({ s, set, solved }: SceneProps<Dots>) {
  const m = weighed(s.V)
  const swap = s.x === 'm'
  const points = pairs(s.list).map(([a, b]): Pair => (swap ? [b, a] : [a, b]))
  const sorted = [...points].sort((a, b) => a[0] - b[0])
  const k = points.length > 1 ? slopeOf(points) : 0
  return (
    <>
      <Weigh V={s.V} m={m} name="Alumiinipala" />
      <Slider label="Palan tilavuus" sym="V" unit="cm³" value={s.V} min={5} max={30} step={5} disabled={solved} {...moves(set, 'V')} />
      <Record list={s.list} now={{ V: s.V, m }} by="V" set={(list) => set({ list })} disabled={solved} />
      {s.x ? (
        <MeasurePlot x={swap ? { ...MASS(), max: 100 } : VOL} y={swap ? VOL : MASS()} points={points} height={280} label={`Kuvaaja: ${swap ? 'tilavuus massan' : 'massa tilavuuden'} funktiona. Mittauksia on ${s.list.length}.`}>
          {(X, Y) =>
            s.join === 'zigzag' ? (
              <path className="line other" d={sorted.map(([a, b], i) => `${i ? 'L' : 'M'}${X(a)} ${Y(b)}`).join('')} />
            ) : s.join === 'line' && k ? (
              <path className="line fit" d={`M${X(0)} ${Y(0)}L${X(swap ? 92 : 34)} ${Y(k * (swap ? 92 : 34))}`} />
            ) : null
          }
        </MeasurePlot>
      ) : (
        <p className="muted small">Kuvaaja ilmestyy tähän, kun olet valinnut vaaka-akselin suureen.</p>
      )}
    </>
  )
}
const dots = step<Dots>({
  text: 'Pöydällä on alumiinipaloja. Valitset palan tilavuuden, ja vaaka näyttää sen massan. Palat on sahattu käsin, joten tilavuus ei ole aivan tarkka. Tulokset piirretään [[kuvaaja|kuvaajaan]].',
  start: { V: 10, list: [], x: '', join: '' },
  tasks: [
    { text: 'Punnitse ainakin viisi erikokoista palaa ja tallenna tulokset.', done: (s) => s.list.length >= 5 },
    {
      text: 'Kumpi suure tulee vaaka-akselille?',
      key: 'x',
      options: [
        ['V', 'tilavuus, koska valitsin sen itse'],
        ['m', 'massa, koska mittasin sen'],
      ],
    },
    {
      text: 'Millainen viiva pisteisiin piirretään?',
      key: 'join',
      options: [
        ['zigzag', 'viiva pisteestä seuraavaan pisteeseen'],
        ['line', 'yksi suora, joka kulkee läheltä kaikkia pisteitä'],
      ],
    },
  ],
  Scene: DotsScene,
  hint: 'Vaaka-akselille tulee se suure, jota muutit itse. Pystyakselille tulee se, jonka luit mittarista.',
  check: (s) => {
    if (s.list.length < 5) return { ok: false, say: `${s.list.length ? `Mittauksia on ${s.list.length}.` : 'Mittauksia ei ole vielä.'} Vaihda palan tilavuutta ja tallenna uusi mittaus.` }
    return (
      first(
        wrongChoice(s.x, 'V', { at: 'x', empty: 'Mittaukset riittävät. Mitä suuretta muutit itse?', wrong: { m: 'Muutitko itse massaa vai tilavuutta?' } }),
        wrongChoice(s.join, 'line', { at: 'join', empty: 'Kokeile kumpaakin tapaa ja katso kuvaajaa.', wrong: { zigzag: 'Jokaisessa punnituksessa on pieni virhe. Kertovatko viivan mutkat silloin jotakin alumiinista?' } }),
      ) ?? { ok: true, say: 'Pisteet ovat suunnilleen samalla suoralla. Suora ei kulje jokaisen pisteen läpi, ja se on aivan oikein.' }
    )
  },
  solve: (s) => ({ ...s, V: 25, list: [5, 10, 15, 20, 25, 30].map((V) => ({ V, m: weighed(V) })), x: 'V', join: 'line' }),
  after:
    'Hyvässä kuvaajassa on viisi asiaa:\n\n1. Vaaka-akselilla on suure, jota muutit. Pystyakselilla on suure, jonka mittasit.\n2. Akseleilla on suureen tunnus ja yksikkö.\n3. Asteikko on tasavälinen.\n4. Mittauspisteet näkyvät, eikä niitä yhdistetä murtoviivalla.\n5. Pisteisiin on sovitettu suora tai käyrä. Tämä on [[sovite]].',
  limits: { V: [5, 30] },
})

// ------------------------------------------------------------------ 2 · the best line and its slope
type Turn = { rho: number; seed: number; k: number; at: number; slope: string; what: string }
const sample = (s: { rho: number; seed: number }): Pair[] => [6, 11, 15, 19, 24, 29].map((V, i) => [V, Math.round(s.rho * V + 2.4 * error(s.seed, i))])
const fits = (s: Turn) => about(s.k, slopeOf(sample(s)), 0.03)
const top = (s: { rho: number }) => (s.rho > 4 ? 300 : 100)

function TurnScene({ s, set, solved }: SceneProps<Turn>) {
  const list = sample(s)
  const off = miss(list, (x) => s.k * x)
  const y = MASS(top(s))
  return (
    <>
      <MeasurePlot x={VOL} y={y} points={list} line={s.k} onLine={solved ? undefined : (k, live) => set({ k }, live)} cursor={fits(s) ? [s.at, s.k * s.at] : undefined} height={330} label={`Kuvaaja: massa tilavuuden funktiona, kuusi mittausta. Suora on keskimäärin ${fi(off, 1)} gramman päässä pisteistä.`}>
        {(X, Y) => list.map(([V, m]) => <path key={V} className="line gap" d={`M${X(V)} ${Y(m)}V${Y(s.k * V)}`} />)}
      </MeasurePlot>
      <Readings items={[{ label: 'Pisteiden etäisyys suorasta keskimäärin', value: `${fi(off, 1)} g` }]} />
      <div className="sim-sliders">
        <Slider label="Suoran jyrkkyys" value={Math.round(s.k * 100)} min={40} max={900} step={2} show="" disabled={solved} onLive={(k) => set({ k: k / 100 }, true)} onDone={(k) => set({ k: k / 100 })} />
        <Slider label="Lue suoralta kohdasta" sym="V" unit="cm³" value={s.at} min={5} max={35} step={5} disabled={!fits(s)} {...moves(set, 'at')} />
      </div>
    </>
  )
}
const turned = step<Turn>({
  text: 'Pisteet eivät ole täsmälleen samalla suoralla, koska jokaisessa mittauksessa on virhettä. Voit kääntää suoraa vetämällä sen ympyrästä. Katkoviivat näyttävät, kuinka kaukana pisteet ovat suorasta.',
  start: { rho: AL, seed: 21, k: 1.6, at: 20, slope: '', what: '' },
  tasks: [
    { text: 'Käännä suora niin, että se kulkee mahdollisimman läheltä kaikkia pisteitä.', done: fits },
    { text: 'Laske suoran [[kulmakerroin]]. Lue pisteet suoralta, älä mittauksista.', key: 'slope', unit: 'g/cm³' },
    {
      text: 'Mitä kulmakerroin kertoo tässä kuvaajassa?',
      key: 'what',
      options: [
        ['mass', 'suurimman palan massan'],
        ['rho', 'yhden kuutiosenttimetrin massan eli tiheyden'],
        ['count', 'kuinka monta palaa punnittiin'],
      ],
    },
  ],
  Scene: TurnScene,
  hint: 'Suora alkaa origosta. Valitse siltä yksi kaukainen piste ja lue molemmat arvot. Jaa massa tilavuudella.',
  check: (s) => {
    const k = slopeOf(sample(s))
    if (!fits(s)) return { ok: false, say: s.k > k ? 'Suora on liian jyrkkä: useimmat pisteet jäävät sen alapuolelle.' : 'Suora on liian loiva: useimmat pisteet jäävät sen yläpuolelle.' }
    return (
      first(
        wrongNumber(s.slope, k, k * 0.05, {
          at: 'slope',
          unit: 'g/cm³',
          empty: 'Suora on hyvä. Lue siltä nyt kaksi pistettä, jotka ovat kaukana toisistaan. Origo käy toiseksi.',
          far: `Kun tilavuus on ${fi(s.at)} cm³, lue massa pystyakselilta. Jaa massa tilavuudella.`,
          usual: [
            [1 / k, 'Jaoit tilavuuden massalla. Kulmakerroin on pystysuora muutos jaettuna vaakasuoralla muutoksella.', 0.02],
            [k * s.at, 'Tämä on yhden pisteen massa. Jaa se vielä tilavuudella.', top(s) * 0.02],
          ],
        }),
        wrongChoice(s.what, 'rho', { at: 'what', empty: 'Katso yksikköä: grammaa jaettuna kuutiosenttimetrillä. Mitä se tarkoittaa?', wrong: { mass: 'Massan yksikkö on gramma. Mikä kulmakertoimen yksikkö on?', count: 'Punnittujen palojen määrä ei muuta suoran jyrkkyyttä. Katso kulmakertoimen yksikköä.' } }),
      ) ?? { ok: true, say: `Kulmakerroin on noin ${fi(k, 1)} g/cm³. Se on ${near(s.rho, AL, 0.01) ? 'alumiinin' : s.rho > 5 ? 'raudan' : 'aineen'} tiheys.` }
    )
  },
  solve: (s) => ({ ...s, k: Number(slopeOf(sample(s)).toFixed(3)), slope: fi(slopeOf(sample(s)), 1), what: 'rho' }),
  vary: (n) => [{ rho: 7.9, seed: 22, k: 4 }, { rho: 2.2, seed: 23, k: 3.4 }, { rho: 8.6, seed: 24, k: 5 }][(n - 1) % 3],
  after: (s) => {
    const k = slopeOf(sample(s))
    return `Valitse suoralta kaksi kaukaista pistettä:\n\n$$k=\\frac{\\Delta m}{\\Delta V}=\\frac{${tex(k * 30)}\\ \\mathrm g-0}{30\\ \\mathrm{cm^3}-0}\\approx${tex(k, 1)}\\ \\frac{\\mathrm g}{\\mathrm{cm^3}}$$\n\nTiheyden kaavasta saadaan $m=\\rho V$. Se on samaa muotoa kuin $y=kx$, joten kulmakerroin on tiheys.\n\nSuora kulkee origon kautta. Silloin suureet ovat [[suoraan verrannollinen|suoraan verrannolliset]]: kaksinkertainen tilavuus, kaksinkertainen massa.\n\nVaro virhettä: ota pisteet suoralta, älä taulukosta. Yhdessä mittauksessa on virhettä, mutta suora käyttää kaikkia mittauksia.`
  },
  limits: { k: [0.1, 12], at: [5, 35], rho: [1, 10], seed: [1, 99] },
})

// ------------------------------------------------------------------ 3 · does a new measurement fit the model?
type Fresh = { seen: string[]; al: string; rho: string }
const NEW: { id: string; V: number; m: number; color: string; edge: string }[] = [
  { id: 'A', V: 12, m: 33, color: '#a9b4bf', edge: '#6d7a86' },
  { id: 'B', V: 9, m: 70, color: '#8f9396', edge: '#54585b' },
  { id: 'C', V: 28, m: 62, color: '#b7a78c', edge: '#7c6c52' },
]
function FreshScene({ s, set, solved }: SceneProps<Fresh>) {
  const list = sample({ rho: AL, seed: 21 })
  const k = slopeOf(list)
  const last = NEW.find((x) => x.id === s.seen[s.seen.length - 1])
  return (
    <>
      <div className="sim-row">
        {NEW.map((x) => (
          <button key={x.id} type="button" className={`btn small${last?.id === x.id ? ' on' : ''}`} disabled={solved} onClick={() => set({ seen: [...s.seen.filter((y) => y !== x.id), x.id] })}>
            Punnitse pala {x.id}
          </button>
        ))}
      </div>
      {last ? <Weigh V={last.V} m={last.m} color={last.color} edge={last.edge} name={`Pala ${last.id}`} height={156} /> : <p className="muted small">Valitse pala.</p>}
      {last && <p className="sim-caption">Pala {last.id}: tilavuus {fi(last.V)} cm³, massa {fi(last.m)} g</p>}
      <MeasurePlot x={VOL} y={MASS()} points={list} height={300} label={`Kuvaaja: massa tilavuuden funktiona. Alumiinin suora ja uudet palat: ${s.seen.join(', ') || 'ei vielä'}.`}>
        {(X, Y) => (
          <>
            <path className="line fit" d={`M${X(0)} ${Y(0)}L${X(35)} ${Y(35 * k)}`} />
            {NEW.filter((x) => s.seen.includes(x.id)).map((x) => (
              <g key={x.id}>
                <rect className="dot other" x={X(x.V) - 5.5} y={Y(x.m) - 5.5} width={11} height={11} />
                <text className="sim-small strong" x={X(x.V) + 11} y={Y(x.m) + 5}>
                  {x.id}
                </text>
              </g>
            ))}
          </>
        )}
      </MeasurePlot>
    </>
  )
}
const fresh = step<Fresh>({
  text: 'Suora on nyt malli: se kertoo, kuinka suuri massa alumiinipalalla on. Saat kolme uutta palaa. Pinta on maalattu, joten ainetta ei näe.',
  start: { seen: [], al: '', rho: '' },
  tasks: [
    { text: 'Punnitse palat A, B ja C.', done: (s) => NEW.every((x) => s.seen.includes(x.id)) },
    { text: 'Mikä paloista voi olla alumiinia?', key: 'al', options: [['A', 'pala A'], ['B', 'pala B'], ['C', 'pala C']] },
    { text: 'Laske palan B tiheys.', key: 'rho', unit: 'g/cm³' },
  ],
  Scene: FreshScene,
  hint: 'Alumiinipalan piste on lähellä suoraa. Vertaa: kuinka kaukana suorasta aikaisemmat mittaukset ovat?',
  check: (s) => {
    const left = NEW.filter((x) => !s.seen.includes(x.id))
    if (left.length) return { ok: false, say: left.length === 3 ? 'Punnitse ensin palat.' : `Punnitse vielä pala ${left.map((x) => x.id).join(' ja ')}.` }
    return (
      first(
        wrongChoice(s.al, 'A', {
          at: 'al',
          empty: 'Katso, mikä uusi piste on lähellä suoraa.',
          wrong: { B: 'Pala B on kaukana suoran yläpuolella. Onko sen tiheys sama kuin alumiinin?', C: `Mallin mukaan 28 cm³ alumiinia painaisi noin ${fi(28 * AL)} g. Pala C painaa 62 g. Voiko ero olla mittausvirhettä?` },
        }),
        wrongNumber(s.rho, 70 / 9, 0.12, {
          at: 'rho',
          unit: 'g/cm³',
          empty: 'Palan B tilavuus on 9 cm³ ja massa 70 g. Laske tiheys.',
          far: 'Tiheys on massa jaettuna tilavuudella: 70 g ja 9 cm³.',
          usual: [[9 / 70, 'Jaoit väärin päin. Tiheys on massa jaettuna tilavuudella.', 0.01], [630, 'Kerroit massan ja tilavuuden. Tiheys on massa **jaettuna** tilavuudella.', 1]],
        }),
      ) ?? { ok: true, say: 'Pala A sopii malliin. Palan B tiheys on noin 7,8 g/cm³, joten se on luultavasti rautaa.' }
    )
  },
  solve: (s) => ({ ...s, seen: ['A', 'B', 'C'], al: 'A', rho: '7,8' }),
  after:
    'Mallia testataan uusilla mittauksilla. Pala A on alle yhden gramman päässä suorasta. Ero on yhtä pieni kuin aikaisemmissa mittauksissa, joten pala voi olla alumiinia.\n\nPala C on yli 10 grammaa suoran alapuolella. Se on paljon enemmän kuin mittausvirhe. Tiheys on 62 g : 28 cm³ ≈ 2,2 g/cm³, joten aine on jotakin muuta.\n\nHuomaa sana *voi*. Yksi sopiva mittaus ei vielä todista, että pala on alumiinia.',
})

// ------------------------------------------------------------------ 4 · a line that does not start at zero
type Tub = { k0: number; b0: number; seed: number; k: number; b: number; t: number; start: string; prop: string; full: string }
const poured = (s: { k0: number; b0: number; seed: number }): Pair[] => [1, 2, 3, 4, 5, 6].map((t, i) => [t, Math.round(s.b0 + s.k0 * t + 1.6 * error(s.seed, i))])
const fitted = (s: Tub) => {
  const f = lineOf(poured(s))
  return near(s.k, f.k, 0.8) && near(s.b, f.b, 3)
}
const FULL = 140

function TubScene({ s, set, solved }: SceneProps<Tub>) {
  const list = poured(s)
  const now = Math.min(180, s.b0 + s.k0 * s.t)
  return (
    <>
      <Stage height={132} label={`Kylpyamme, johon valuu vettä. Hetkellä ${fi(s.t)} minuuttia vettä on noin ${fi(now)} litraa.`}>
        {(w, h) => {
          const [x0, x1, y0, y1] = [w / 2 - 112, w / 2 + 112, 34, h - 18]
          const y = y1 - (now / 190) * (y1 - y0)
          const inset = (v: number) => ((v - y0) / (y1 - y0)) * 26
          return (
            <>
              <path d={`M${x0 + inset(y) + 3} ${y}H${x1 - inset(y) - 3}L${x1 - 29} ${y1 - 2}H${x0 + 29}z`} fill="var(--c-v)" opacity={0.35} />
              <path d={`M${x0 - 8} ${y0}h8L${x0 + 26} ${y1}H${x1 - 26}L${x1} ${y0}h8`} fill="none" stroke="var(--text-2)" strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />
              <path d={`M${x1 + 4} 12h-34v10`} fill="none" stroke="var(--text-2)" strokeWidth={6} strokeLinejoin="round" />
              <path d={`M${x1 - 30} 24V${y}`} stroke="var(--c-v)" strokeWidth={4} opacity={0.55} />
              <text className="sim-small strong" x={w / 2} y={y0 - 12} textAnchor="middle">
                hetkellä {fi(s.t)} min
              </text>
            </>
          )
        }}
      </Stage>
      <Stage height={310} label={`Kuvaaja: veden tilavuus ajan funktiona, kuusi mittausta. Suoran yhtälö on V = ${fi(s.k, 1)} t + ${fi(s.b)}.`}>
        {(w, h) => (
          <Plot w={w} h={h} x={{ max: 12, sym: 't', unit: 'min', ticks: [0, 2, 4, 6, 8, 10, 12] }} y={{ max: 180, sym: 'V', unit: 'l', ticks: [0, 20, 40, 60, 80, 100, 120, 140, 160, 180] }}>
            {(X, Y) => (
              <>
                {list.map(([t, V]) => (
                  <path key={t} className="line gap" d={`M${X(t)} ${Y(V)}V${Y(s.k * t + s.b)}`} />
                ))}
                <path className="line fit" d={`M${X(0)} ${Y(s.b)}L${X(12)} ${Y(s.b + 12 * s.k)}`} />
                {list.map(([t, V]) => (
                  <circle key={t} className="dot" cx={X(t)} cy={Y(V)} r={5.5} />
                ))}
                <circle className="dot read" cx={X(0)} cy={Y(s.b)} r={6.5} />
              </>
            )}
          </Plot>
        )}
      </Stage>
      <div className="sim-sliders">
        <Slider label="Kulmakerroin" sym="k" unit="l/min" value={s.k} min={0} max={25} step={0.5} digits={1} disabled={solved} {...moves(set, 'k')} />
        <Slider label="Vakiotermi" sym="b" unit="l" value={s.b} min={0} max={80} step={2} disabled={solved} {...moves(set, 'b')} />
        <Slider label="Katso ammetta hetkellä" sym="t" unit="min" value={s.t} min={0} max={12} {...moves(set, 't')} />
      </div>
    </>
  )
}
const tub = step<Tub>({
  text: 'Kylpyammeeseen valuu vettä tasaisesti. Mittaukset aloitettiin, kun ammeessa oli jo vähän vettä. Suoran yhtälö on $V=kt+b$. Siinä $b$ on [[vakiotermi]].',
  start: { k0: 12, b0: 20, seed: 31, k: 5, b: 0, t: 0, start: '', prop: '', full: '' },
  tasks: [
    { text: 'Sovita suora pisteisiin: säädä kulmakerroin ja vakiotermi.', done: fitted },
    {
      text: 'Mitä vakiotermi kertoo?',
      key: 'start',
      options: [
        ['rate', 'kuinka nopeasti vettä valuu'],
        ['begin', 'kuinka paljon vettä oli alussa'],
        ['full', 'kuinka paljon vettä ammeeseen mahtuu'],
      ],
    },
    {
      text: 'Kaksinkertaistuuko veden määrä, kun aika kaksinkertaistuu?',
      key: 'prop',
      options: [
        ['yes', 'kyllä'],
        ['no', 'ei'],
      ],
    },
    { text: 'Milloin ammeessa on 140 litraa vettä, jos vesi valuu samalla tavalla?', key: 'full', unit: 'min' },
  ],
  Scene: TubScene,
  hint: 'Vakiotermi on kohta, jossa suora leikkaa pystyakselin. Kulmakerroin on se, kuinka paljon vesi lisääntyy minuutissa.',
  check: (s) => {
    const f = lineOf(poured(s))
    if (!fitted(s)) {
      const [low, high] = [s.b - f.b, s.k - f.k]
      return { ok: false, say: near(high, 0, 0.8) ? (low > 0 ? 'Jyrkkyys on hyvä, mutta koko suora on liian korkealla.' : 'Jyrkkyys on hyvä, mutta koko suora on liian matalalla.') : high > 0 ? 'Suora nousee liian jyrkästi. Pienennä kulmakerrointa.' : 'Suora nousee liian loivasti. Suurenna kulmakerrointa.' }
    }
    const t = (FULL - s.b0) / s.k0
    return (
      first(
        wrongChoice(s.start, 'begin', { at: 'start', empty: 'Suora on hyvä. Katso kohtaa, jossa aika on nolla.', wrong: { rate: 'Kuinka nopeasti vettä valuu, näkyy suoran jyrkkyydestä. Mitä suora kertoo hetkellä 0?', full: 'Suora jatkuu ylöspäin mittausten jälkeen. Mikä kohta suorasta on vakiotermi?' } }),
        wrongChoice(s.prop, 'no', { at: 'prop', empty: 'Vertaa suoralta: veden määrä hetkellä 2 min ja hetkellä 4 min.', wrong: { yes: `Hetkellä 2 min vettä on noin ${fi(s.b0 + 2 * s.k0)} l ja hetkellä 4 min noin ${fi(s.b0 + 4 * s.k0)} l. Onko se kaksi kertaa niin paljon?` } }),
        wrongNumber(s.full, t, t * 0.08, {
          at: 'full',
          unit: 'min',
          empty: 'Kuinka paljon vettä pitää vielä tulla, jotta sitä on 140 litraa?',
          far: `Alussa vettä oli noin ${fi(s.b0)} l, ja sitä tulee noin ${fi(s.k0)} l minuutissa. Milloin sitä on 140 l?`,
          usual: [[FULL / s.k0, 'Unohdit veden, joka oli ammeessa jo alussa.', 0.25], [(FULL + s.b0) / s.k0, 'Alussa oleva vesi auttaa: sitä ei tarvitse valuttaa. Lisäsitkö vai vähensitkö sen?', 0.3]],
        }),
      ) ?? { ok: true, say: `Malli on noin V = ${fi(s.k0)} l/min · t + ${fi(s.b0)} l. Se antaa 140 litraa, kun aika on noin ${fi(t, t % 1 ? 1 : 0)} min.` }
    )
  },
  solve: (s) => ({ ...s, k: Math.round(lineOf(poured(s)).k * 2) / 2, b: Math.round(lineOf(poured(s)).b / 2) * 2, t: Math.round((FULL - s.b0) / s.k0), start: 'begin', prop: 'no', full: fi((FULL - s.b0) / s.k0, ((FULL - s.b0) / s.k0) % 1 ? 1 : 0) }),
  vary: (n) => [{ k0: 10, b0: 40, seed: 32 }, { k0: 15, b0: 20, seed: 33 }, { k0: 8, b0: 60, seed: 34 }][(n - 1) % 3],
  after: (s) =>
    `Malli on [[lineaarinen]], koska kuvaaja on suora:\n\n$$V=kt+b=${tex(s.k0)}\\ \\frac{\\mathrm l}{\\mathrm{min}}\\cdot t+${tex(s.b0)}\\ \\mathrm l$$\n\n$$t=\\frac{140\\ \\mathrm l-${tex(s.b0)}\\ \\mathrm l}{${tex(s.k0)}\\ \\mathrm{l/min}}=${tex((FULL - s.b0) / s.k0, ((FULL - s.b0) / s.k0) % 1 ? 1 : 0)}\\ \\mathrm{min}$$\n\nSuora ei kulje origon kautta. Siksi tilavuus ja aika **eivät** ole suoraan verrannolliset, vaikka malli on lineaarinen.`,
  limits: { k0: [1, 25], b0: [0, 80], seed: [1, 99], k: [0, 25], b: [0, 80], t: [0, 12] },
})

// ------------------------------------------------------------------ 5 · between the points, and beyond them
type Candle = { t: number; now: string; end: string; which: string }
const [TALL, BURN] = [20, 2.5]
/** The foot of the candle is thicker: from there on it burns more slowly. */
const [FOOT, SLOW] = [9, 0.8]
export const candle = (t: number) => {
  const h = TALL - BURN * t
  return h > FOOT ? h : Math.max(0, FOOT - SLOW * BURN * (t - (TALL - FOOT) / BURN))
}
const SEEN = [0, 1, 2, 3, 4]
const candleDots: Pair[] = SEEN.map((t) => [t, shown(candle(t) + 0.12 * error(41, t), 1)])
const OUT = (TALL - FOOT) / BURN + FOOT / (SLOW * BURN)

function CandleScene({ s, set, solved }: SceneProps<Candle>) {
  const may = solved || (!!s.now.trim() && !!s.end.trim() && !!s.which)
  const h = candle(s.t)
  const model = TALL - BURN * s.t
  const list: Pair[] = may ? [...candleDots, ...[5, 6, 7, 8, 9].filter((t) => t <= s.t).map((t): Pair => [t, shown(candle(t), 1)])] : candleDots
  return (
    <>
      <div className="sim-two candle">
        <Stage height={(w) => (w < 260 ? 300 : 200)} label={`Kynttilä hetkellä ${fi(s.t, 1)} tuntia. Sen pituus on ${fi(h, 1)} senttimetriä. Kynttilän alaosa on paksumpi kuin yläosa.`}>
          {(w, H) => {
            const cm = (H - 62) / TALL
            const [x, y0] = [w / 2, H - 20]
            const y = y0 - h * cm
            const foot = Math.min(h, FOOT) * cm
            return (
              <>
                <path d={`M${x - 62} ${y0}h124v7h-124z`} fill="var(--text-2)" />
                <path d={`M${x - 26} ${y0}v${-foot}h52v${foot}z`} fill="#f4e3c1" stroke="#c9ad76" strokeWidth={1.5} />
                {h > FOOT && <path d={`M${x - 15} ${y0 - foot}V${y}h30V${y0 - foot}z`} fill="#f9eed6" stroke="#c9ad76" strokeWidth={1.5} />}
                {h > 0 && (
                  <>
                    <path d={`M${x} ${y}v-9`} stroke="var(--sim-ink)" strokeWidth={2} />
                    <path d={`M${x} ${y - 30}q9 13 0 23q-9-10 0-23z`} fill="#ffb020" stroke="#ff7a1f" strokeWidth={1.5} />
                  </>
                )}
                <text className="sim-small strong" x={x + 36} y={Math.min(y + 5, y0 - 4)}>
                  {may ? `${fi(h, 1)} cm` : ''}
                </text>
              </>
            )
          }}
        </Stage>
        <Stage height={300} label={`Kuvaaja: kynttilän pituus ajan funktiona. Suora lähtee 20 senttimetristä ja laskee ${fi(BURN, 1)} senttimetriä tunnissa. Mittauksia on ${list.length}.`}>
          {(w, H) => (
            <Plot w={w} h={H} x={{ max: 10, sym: 't', unit: 'h', ticks: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] }} y={{ min: -5, max: 21, sym: 'h', unit: 'cm', ticks: [-5, 0, 5, 10, 15, 20] }}>
              {(X, Y) => (
                <>
                  <path className="line fit" d={`M${X(0)} ${Y(TALL)}L${X(4)} ${Y(TALL - 4 * BURN)}`} />
                  <path className="line fit dashed" d={`M${X(4)} ${Y(TALL - 4 * BURN)}L${X(10)} ${Y(TALL - 10 * BURN)}`} />
                  <path className="line part" d={`M${X(s.t)} ${Y(-5)}V${Y(20)}`} />
                  {list.map(([t, v]) => (
                    <circle key={t} className={`dot${t > 4 ? ' other' : ''}`} cx={X(t)} cy={Y(v)} r={5.5} />
                  ))}
                  <circle className="dot read" cx={X(s.t)} cy={Y(model)} r={6.5} />
                </>
              )}
            </Plot>
          )}
        </Stage>
      </div>
      <Slider label="Aika" sym="t" unit="h" value={s.t} min={0} max={10} step={0.5} digits={1} onLive={(t) => set({ t: may ? t : Math.min(t, 4) }, true)} onDone={(t) => set({ t: may ? t : Math.min(t, 4) })} />
      {may ? (
        <Readings items={[{ label: 'Malli', value: `${fi(model, 1)} cm`, tone: model < 0 ? 'bad' : undefined }, { label: 'Kynttilä', value: `${fi(h, 1)} cm` }]} />
      ) : (
        <p className="muted small">Mittauksia on neljän tunnin ajalta. Vastaa ensin kysymyksiin. Sitten voit antaa kynttilän palaa loppuun.</p>
      )}
    </>
  )
}
const burning = step<Candle>({
  text: 'Kynttilän pituus mitattiin tunnin välein neljän tunnin ajan. Suora on sovitettu mittauksiin. Voiko sen avulla ennustaa?',
  start: { t: 0, now: '', end: '', which: '' },
  tasks: [
    { text: 'Kuinka pitkä kynttilä on mallin mukaan 2,5 tunnin kuluttua?', key: 'now', unit: 'cm', lock: (s) => s.t > 4 },
    { text: 'Milloin kynttilä on mallin mukaan palanut kokonaan?', key: 'end', unit: 'h', lock: (s) => s.t > 4 },
    {
      text: 'Kumpaan vastaukseen luotat enemmän?',
      key: 'which',
      options: [
        ['now', 'pituuteen 2,5 tunnin kohdalla'],
        ['end', 'aikaan, jolloin kynttilä on palanut'],
        ['both', 'yhtä paljon molempiin'],
      ],
      lock: (s) => s.t > 4,
    },
    { text: 'Testaa: anna kynttilän palaa loppuun asti.', done: (s) => s.t >= 9 },
  ],
  Scene: CandleScene,
  hint: 'Suoran yhtälö on h = 20 cm − 2,5 cm/h · t. Kynttilä on palanut, kun sen pituus on nolla.',
  check: (s) => {
    const v = first(
      wrongNumber(s.now, TALL - BURN * 2.5, 0.5, {
        at: 'now',
        unit: 'cm',
        empty: 'Etsi aika-akselilta 2,5 h ja lue suoralta pituus.',
        far: 'Mene aika-akselilla kohtaan 2,5 h, nouse suoralle ja lue pituus pystyakselilta.',
        usual: [[BURN * 2.5, 'Näin paljon kynttilä lyhenee. Kuinka paljon siitä on jäljellä?', 0.3]],
      }),
      wrongNumber(s.end, TALL / BURN, 0.3, {
        at: 'end',
        unit: 'h',
        empty: 'Jatka suoraa. Missä kohdassa pituus on nolla?',
        far: 'Kynttilä oli alussa 20 cm pitkä, ja se lyhenee 2,5 cm tunnissa. Milloin pituus on nolla?',
        usual: [[4, 'Neljän tunnin kohdalla mittaukset loppuvat, mutta kynttilää on vielä jäljellä.', 0.1], [10, 'Hetkellä 10 h suora on jo nollan alapuolella.', 0.3]],
      }),
      wrongChoice(s.which, 'now', { at: 'which', empty: 'Mieti: missä kohdassa suoran lähellä on mittauksia?', wrong: { end: 'Onko aikaa 8 h lähellä yhtään mittausta?', both: 'Toinen vastaus on mittausten välissä, toinen kaukana niiden jälkeen. Onko sillä väliä?' } }),
    )
    if (v) return v
    if (s.t < 9) return { ok: false, say: 'Vastaukset ovat valmiit. Siirrä nyt aikaa eteenpäin ja katso, mitä kynttilälle tapahtuu.' }
    return { ok: true, say: `Kynttilä paloi ${fi(OUT, 1)} tuntia, mutta malli antoi 8 tuntia. Mittausten ulkopuolella malli petti.` }
  },
  solve: (s) => ({ ...s, t: 9, now: '13,75', end: '8', which: 'now' }),
  after:
    '[[interpolointi|Interpolointi]] tarkoittaa, että luet arvon mittausten välistä. Se on yleensä turvallista.\n\n[[ekstrapolointi|Ekstrapolointi]] tarkoittaa, että jatkat suoraa mittausten ulkopuolelle. Se on riski: tämän kynttilän alaosa on paksumpi, joten se palaa hitaammin.\n\nHetkellä 10 h malli antaisi pituudeksi −5 cm. Se on mahdotonta. Jokaisella mallilla on pätevyysalue: ne tilanteet, joissa malli toimii.',
  limits: { t: [0, 10] },
})

// ------------------------------------------------------------------ 6 · a straight line out of a curve
type Roll = { T: number; s: number }
type Bend = { a: number; T: number; list: Roll[]; sq: boolean; k: number; slope: string; acc: string }
const rolled = (s: { a: number; T: number }) => shown((s.a * s.T * s.T) / 2 + 0.012 * error(61, Math.round(s.T * 4)), 2)
const TRACK = 2.6
const rolls = (s: Bend): Pair[] => s.list.map((r) => [s.sq ? r.T * r.T : r.T, r.s])
const straight = (s: Bend) => s.sq && about(s.k, s.a / 2, 0.05)

function Track({ s, set, solved, onEnd }: { s: { a: number; T: number }; set: (T: number, live: boolean) => void; solved: boolean; onEnd?: () => void }) {
  const run = useRun({ end: s.T, at: Infinity, onEnd })
  const x = (s.a * run.t * run.t) / 2
  return (
    <>
      <Stage height={150} label={`Kuula vierii alas loivaa ränniä. Hetkellä ${fi(run.t, 1)} sekuntia se on kulkenut ${fi(x, 2)} metriä.`}>
        {(w, h) => {
          const [x0, x1, y0, y1] = [30, w - 26, 44, h - 34]
          const [dx, dy] = [(x1 - x0) / TRACK, (y1 - y0) / TRACK]
          const len = Math.hypot(dx, dy)
          const [px, py] = [x0 + x * dx, y0 + x * dy]
          return (
            <>
              <path d={`M${x0 - 14} ${y0 - (14 * dy) / dx}L${x1 + 8} ${y1 + (8 * dy) / dx}V${h - 6}H${x0 - 14}z`} fill="var(--sim-road)" opacity={0.28} />
              <path d={`M${x0 - 14} ${y0 - (14 * dy) / dx}L${x1 + 8} ${y1 + (8 * dy) / dx}`} stroke="var(--sim-road)" strokeWidth={4} />
              {Array.from({ length: 6 }, (_, i) => i * 0.5).map((m) => (
                <g key={m}>
                  <path d={`M${x0 + m * dx} ${y0 + m * dy}l${(-dy / len) * 0} 9`} stroke="var(--sim-ink)" strokeWidth={1.5} />
                  <text className="sim-small" x={x0 + m * dx} y={y0 + m * dy + 23} textAnchor="middle">
                    {fi(m, 1)}
                    {m === 2.5 ? ' m' : ''}
                  </text>
                </g>
              ))}
              <circle cx={(px + (dy / len) * 11).toFixed(1)} cy={(py - (dx / len) * 11).toFixed(1)} r={10} fill="var(--c-mu)" />
              <text className="sim-small strong" x={w - 14} y={24} textAnchor="end">
                kello: {fi(run.t, 1)} s
              </text>
            </>
          )
        }}
      </Stage>
      <div className="sim-row spread">
        <button type="button" className="btn small" disabled={run.playing} onClick={run.restart}>
          Päästä kuula irti
        </button>
      </div>
      <Slider label="Kello pysähtyy hetkellä" sym="t" unit="s" value={s.T} min={0.5} max={4} step={0.5} digits={1} disabled={solved || run.playing} onLive={(T) => set(T, true)} onDone={(T) => set(T, false)} />
    </>
  )
}
function BendScene({ s, set, solved }: SceneProps<Bend>) {
  const now = { T: s.T, s: rolled(s) }
  const list = rolls(s)
  return (
    <>
      <Track key={s.T} s={s} solved={solved} set={(T, live) => set({ T }, live)} />
      <Readings items={[{ label: 'Matka', value: `${fi(now.s, 2)} m` }]} />
      <Record list={s.list} now={now} by="T" set={(l) => set({ list: l })} disabled={solved} />
      <div className="sim-row">
        <span className="small">Vaaka-akseli</span>
        <Toggle label="Vaaka-akseli" value={s.sq ? 'sq' : 't'} options={[['t', 't'], ['sq', 't²']]} onPick={(v) => set({ sq: v === 'sq' })} />
      </div>
      <MeasurePlot
        x={s.sq ? { max: 18, sym: 't²', unit: 's²', ticks: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18] } : { max: 4.5, sym: 't', unit: 's', ticks: [0, 1, 2, 3, 4] }}
        y={{ max: 3, sym: 's', unit: 'm', ticks: [0, 0.5, 1, 1.5, 2, 2.5, 3] }}
        points={list}
        line={s.k}
        onLine={solved ? undefined : (k, live) => set({ k }, live)}
        height={310}
        label={`Kuvaaja: matka ${s.sq ? 'ajan neliön' : 'ajan'} funktiona. Mittauksia on ${s.list.length}.`}
      />
      <Slider label="Suoran jyrkkyys" value={Math.round(s.k * 1000)} min={20} max={900} step={2} show="" disabled={solved} onLive={(k) => set({ k: k / 1000 }, true)} onDone={(k) => set({ k: k / 1000 })} />
    </>
  )
}
const bent = step<Bend>({
  text: 'Kuula lähtee levosta ja vierii alas ränniä. Malli on $s=\\frac12at^2$: siinä $s$ on matka, $t$ aika ja $a$ kiihtyvyys. Pisteet eivät tule suoralle. Mitä silloin voi tehdä?',
  start: { a: 0.3, T: 2, list: [], sq: false, k: 0.4, slope: '', acc: '' },
  tasks: [
    { text: 'Mittaa matka ainakin viidellä eri ajalla ja tallenna tulokset.', done: (s) => s.list.length >= 5 && Math.max(...s.list.map((r) => r.T)) >= 3 },
    { text: 'Kokeile suoraa. Vaihda sitten vaaka-akselille $t^2$ ja sovita suora.', done: straight },
    { text: 'Laske suoran kulmakerroin.', key: 'slope', unit: 'm/s²' },
    { text: 'Laske kuulan kiihtyvyys $a$.', key: 'acc', unit: 'm/s²' },
  ],
  Scene: BendScene,
  hint: 'Vertaa kaavoja s = ½a · t² ja y = k · x. Kun x on t², kulmakerroin k on ½a.',
  check: (s) => {
    if (s.list.length < 5) return { ok: false, say: s.list.length ? `Mittauksia on ${s.list.length}. Vaihda aikaa ja tallenna lisää.` : 'Vaihda aikaa ja tallenna mittauksia.' }
    if (Math.max(...s.list.map((r) => r.T)) < 3) return { ok: false, say: 'Kaikki ajat ovat lyhyitä. Mittaa myös pidempi aika, jotta näet muodon.' }
    if (!s.sq) return { ok: false, say: 'Pisteet kaartuvat, joten yksikään suora ei sovi niihin. Vaihda vaaka-akselille t².' }
    const k = s.a / 2
    if (!straight(s)) return { ok: false, say: s.k > k ? 'Suora on liian jyrkkä. Käännä sitä alaspäin.' : 'Suora on liian loiva. Käännä sitä ylöspäin.' }
    return (
      first(
        wrongNumber(s.slope, k, k * 0.07, {
          at: 'slope',
          unit: 'm/s²',
          empty: 'Suora sopii pisteisiin. Lue siltä kaukainen piste ja laske kulmakerroin.',
          far: 'Valitse suoralta piste: matka jaettuna ajan neliöllä. Lue vaaka-akselilta t², älä t.',
          usual: [[1 / k, 'Jaoit väärin päin. Kulmakerroin on pystysuora muutos jaettuna vaakasuoralla.', 0.5]],
        }),
        wrongNumber(s.acc, s.a, s.a * 0.07, {
          at: 'acc',
          unit: 'm/s²',
          empty: 'Kulmakerroin on oikein. Vertaa kaavaa s = ½a · t² suoran yhtälöön.',
          far: 'Kulmakerroin on ½a. Kuinka suuri a silloin on?',
          usual: [[k, 'Tämä on kulmakerroin eli ½a. Kuinka suuri a on?', k * 0.07], [k / 2, 'Jaoit kahdella. Kulmakerroin on jo puolet kiihtyvyydestä.', k * 0.05]],
        }),
      ) ?? { ok: true, say: `Kulmakerroin on ${fi(k, 3)} m/s², joten kiihtyvyys on ${fi(s.a, 2)} m/s².` }
    )
  },
  solve: (s) => ({ ...s, T: 4, list: [1, 1.5, 2, 2.5, 3, 3.5, 4].map((T) => ({ T, s: rolled({ a: s.a, T }) })), sq: true, k: s.a / 2, slope: fi(s.a / 2, 3), acc: fi(s.a, 2) }),
  vary: (n) => ({ a: [0.24, 0.32, 0.2][(n - 1) % 3] }),
  after: (s) =>
    `Kun vaaka-akselille laitetaan $t^2$, käyrästä tulee suora. Tätä sanotaan [[linearisointi|linearisoinniksi]]. Vertaa kaavoja:\n\n$$s=\\frac12a\\cdot t^2\\qquad y=k\\cdot x$$\n\n$$k=\\frac12a\\quad\\Rightarrow\\quad a=2k=2\\cdot${tex(s.a / 2, 3)}\\ \\frac{\\mathrm m}{\\mathrm{s^2}}=${tex(s.a, 2)}\\ \\frac{\\mathrm m}{\\mathrm{s^2}}$$\n\nSuora on hyvä testi: jos pisteet ovat suoralla, malli $s=\\frac12at^2$ sopii kuulaan.`,
  limits: { a: [0.1, 0.32], T: [0.5, 4], k: [0.001, 5] },
})

// ------------------------------------------------------------------ the end
type Stuff = 'al' | 'fe' | 'puu' | 'lasi'
const KINDS: [Stuff, string, number, string, string][] = [
  ['al', 'alumiini', 2.7, '#a9b4bf', '#6d7a86'],
  ['fe', 'rauta', 7.9, '#8f9396', '#54585b'],
  ['lasi', 'lasi', 2.5, '#bfe0dd', '#6fa39e'],
  ['puu', 'koivu', 0.65, '#dcb783', '#9a7340'],
]
type Free = { kind: Stuff; V: number; list: Block[]; k: number }
function FreeScene({ s, set }: SceneProps<Free>) {
  const [, name, rho, color, edge] = KINDS.find((x) => x[0] === s.kind) ?? KINDS[0]
  const m = Math.round(rho * s.V + 0.9 * error(70 + rho * 10, s.V))
  const max = rho > 4 ? 300 : rho > 1 ? 100 : 30
  return (
    <>
      <Toggle label="Aine" value={s.kind} options={KINDS.map((x) => [x[0], x[1]] as const)} onPick={(kind) => set({ kind, list: [], k: 1 })} />
      <Weigh V={s.V} m={m} color={color} edge={edge} name={name} />
      <Slider label="Palan tilavuus" sym="V" unit="cm³" value={s.V} min={5} max={30} {...moves(set, 'V')} />
      <Record list={s.list} now={{ V: s.V, m }} by="V" set={(list) => set({ list })} />
      <MeasurePlot x={VOL} y={MASS(max)} points={pairs(s.list)} line={s.k} onLine={(k, live) => set({ k }, live)} height={290} label={`Kuvaaja: massa tilavuuden funktiona, ${name}. Mittauksia on ${s.list.length}.`} />
      <Slider label="Suoran kulmakerroin" sym="k" unit="g/cm³" value={Number(s.k.toFixed(2))} min={0.05} max={12} step={0.05} digits={2} {...moves(set, 'k')} />
      <Table name="Palojen tilavuudet ja massat" cols={[{ sym: 'V', unit: 'cm³', digits: 0 }, { sym: 'm', unit: 'g', digits: 0 }]} rows={s.list.map((b) => [b.V, b.m])} />
    </>
  )
}
const lesson: Lesson = {
  terms: TERMS['fy1-malli'],
  steps: { pisteet: dots, suora: turned, uusi: fresh, vakio: tub, ennuste: burning, kayra: bent },
  free: {
    text: 'Valitse aine, mittaa paloja ja sovita suora. Kokeile: minkä aineen suora on loivin? Kelluuko se vedessä?',
    start: { kind: 'puu', V: 20, list: [] as Block[], k: 1 },
    Scene: FreeScene,
  },
  remember: [
    'Vaaka-akselille tulee suure, jota muutat. Pystyakselille tulee suure, jonka mittaat.',
    'Kulmakerroin on $k=\\frac{\\Delta y}{\\Delta x}$. Sillä on yksikkö ja fysikaalinen merkitys.',
    'Suoraan verrannollisten suureiden suora kulkee origon kautta. Muuten suoralla on vakiotermi.',
    'Interpolointi on yleensä turvallista. Ekstrapolointi on riski.',
    'Linearisointi muuttaa käyrän suoraksi, esimerkiksi kun vaaka-akselilla on $t^2$.',
  ],
  limits: 'Mittausvirheet on arvottu etukäteen. Kynttilän mitat on valittu niin, että mallin raja näkyy hyvin. Oikea kuula myös pyörii, mutta se ei muuta kuvaajan muotoa.',
}
export default lesson
