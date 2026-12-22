import { about, fi, near, tex } from '../../format'
import { current, resistance, type Component } from '../../physics/component'
import { first, wrongNumber } from '../../player/checks'
import { Readings, Slider } from '../../player/Controls'
import { curve, type Axis } from '../../player/Svg'
import { Bench, MeasurePlot, Record, spread, type Point } from '../../scenes/bench'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

const VOLTS: Axis = { max: 10, sym: 'U', unit: 'V', ticks: [0, 2, 4, 6, 8, 10] }
const AMPS = (max: number): Axis => ({ max, sym: 'I', unit: 'A', ticks: Array.from({ length: Math.round(max / 0.2) + 1 }, (_, i) => Number((i * 0.2).toFixed(1))) })
const pairs = (list: Point[]) => list.map((p) => [p.U, p.I] as [number, number])
const Source = ({ U, max = 10, disabled, set }: { U: number; max?: number; disabled?: boolean; set: (U: number, live?: boolean) => void }) => (
  <Slider label="Lähteen jännite" sym="U" unit="V" value={U} min={0} max={max} step={0.5} digits={1} disabled={disabled} onLive={(x) => set(x, true)} onDone={(x) => set(x)} />
)

// ------------------------------------------------------------------ 1 · measure a resistor
type Measure = { R: number; U: number; list: Point[]; i: string; twice: string }
const at6 = (s: { R: number }) => 6 / s.R

function MeasureScene({ s, set, solved }: SceneProps<Measure>) {
  return (
    <>
      <Bench U={s.U} R={s.R} name="vastus" value={solved ? `${fi(s.R)} Ω` : '? Ω'} maxU={10} maxI={1} show={solved} />
      <Source U={s.U} set={(U, live) => set({ U }, live)} />
      <Record by="U" list={s.list} now={{ U: s.U, I: s.U / s.R }} set={(list) => set({ list })} disabled={solved} />
      <MeasurePlot x={VOLTS} y={AMPS(1)} points={pairs(s.list)} line={solved ? 1 / s.R : undefined} height={230} label={`Kuvaaja: virta jännitteen funktiona. Mittauksia on ${s.list.length}.`} />
    </>
  )
}

const measure = step<Measure>({
  text: 'Piirissä on säädettävä [[jännitelähde]] ja [[vastus]]. Virtamittari on sarjassa ja jännitemittari vastuksen rinnalla. Muuta jännitettä ja katso, mitä virralle tapahtuu.',
  start: { R: 15, U: 0, list: [], i: '', twice: '' },
  tasks: [
    { text: 'Tee ainakin neljä mittausta eri jännitteillä: säädä jännite ja tallenna. Käytä koko asteikkoa.', done: (s) => spread(s.list, 4, 5) },
    { text: 'Säädä jännitteeksi 6,0 V ja lue virta mittarista.', key: 'i', unit: 'A' },
    {
      text: 'Vertaa mittauksia. Mitä virralle tapahtuu, kun jännite kaksinkertaistuu?',
      key: 'twice',
      options: [
        ['same', 'Se pysyy samana.'],
        ['double', 'Se kaksinkertaistuu.'],
        ['four', 'Se nelinkertaistuu.'],
        ['half', 'Se puolittuu.'],
      ],
    },
  ],
  Scene: MeasureScene,
  hint: 'Tallenna esimerkiksi jännitteillä 2 V, 4 V, 6 V ja 8 V. Vertaa sitten virtaa jännitteillä 4 V ja 8 V.',
  check: (s) => {
    if (s.list.length < 4) return { ok: false, say: s.list.length ? `Mittauksia on ${s.list.length}. Tee vielä muutama eri jännitteellä.` : 'Säädä jännite ja paina Tallenna mittaus.' }
    if (!spread(s.list, 4, 5)) return { ok: false, say: 'Mittaukset ovat lähellä toisiaan. Tee vielä mittaus pienellä ja suurella jännitteellä.' }
    const v = wrongNumber(s.i, at6(s), 0.03, {
      at: 'i',
      unit: 'A',
      empty: 'Säädä jännitteeksi 6,0 V ja lue virtamittari.',
      far: 'Katso virtamittarin neulaa, kun jännite on 6,0 V. Kahden numeron välissä on neljä pientä väliä, joten yksi väli on 0,05 A.',
      usual: [[6, 'Tämä on jännite. Lue toinen mittari, jossa on kirjain A.', 0.1], [at6(s) * 1000, 'Luku on milliampeereina. Tehtävässä yksikkö on ampeeri.', 30]],
    })
    if (v) return v
    if (!s.twice) return { ok: false, at: 'twice', say: 'Lukema on oikein. Vertaa vielä kahta mittausta, joissa toinen jännite on kaksinkertainen.' }
    if (s.twice !== 'double') return { ok: false, at: 'twice', say: `Katso kuvaajaa: kuinka suuri virta on jännitteellä 4 V, ja kuinka suuri jännitteellä 8 V?` }
    return { ok: true, say: 'Pisteet ovat samalla suoralla, joka kulkee origon kautta.' }
  },
  solve: (s) => ({ ...s, U: 6, list: [2, 4, 6, 8].map((U) => ({ U, I: U / s.R })), i: fi(at6(s), 2), twice: 'double' }),
  vary: (n) => ({ R: [20, 12, 10][(n - 1) % 3] }),
  after:
    'Kun jännite kaksinkertaistuu, myös virta kaksinkertaistuu. Virta ja jännite ovat [[suoraan verrannollinen|suoraan verrannolliset]]. Kuvaaja on suora, joka kulkee origon kautta: kun jännitettä ei ole, virtaakaan ei ole.',
  limits: { R: [5, 50], U: [0, 10] },
})

// ------------------------------------------------------------------ 2 · what the line says
type Fit = { R: number; k: number; at: number; r: string }
/** small errors of a real measurement */
const ERR = [0.02, -0.018, 0.012, -0.01, 0.008]
const measured = (R: number): [number, number][] => ERR.map((e, i) => [(i + 1) * 2, (((i + 1) * 2) / R) * (1 + e)])

function FitScene({ s, set, solved }: SceneProps<Fit>) {
  const good = about(s.k, 1 / s.R, 0.03)
  const I = s.k * s.at
  return (
    <>
      <MeasurePlot
        x={VOLTS}
        y={AMPS(1)}
        points={measured(s.R)}
        line={s.k}
        onLine={solved ? undefined : (k, live) => set({ k }, live)}
        cursor={good ? [s.at, I] : undefined}
        height={300}
        label={`Kuvaaja: viisi mittauspistettä ja origon kautta kulkeva suora. ${good ? 'Suora kulkee pisteiden kautta.' : 'Suora ei vielä kulje pisteiden kautta.'}`}
      />
      <div className="sim-sliders">
        <Slider label="Suoran jyrkkyys" value={Math.round(s.k * 1000)} min={20} max={150} show="" disabled={solved} onLive={(k) => set({ k: k / 1000 }, true)} onDone={(k) => set({ k: k / 1000 })} />
        <Slider label="Lue suoralta kohdassa" sym="U" unit="V" value={s.at} min={1} max={10} step={0.5} digits={1} disabled={!good} onLive={(at) => set({ at }, true)} onDone={(at) => set({ at })} />
      </div>
      <Readings
        items={[
          { label: 'Jännite', value: good ? `${fi(s.at, 1)} V` : '–', tone: 'v' },
          { label: 'Virta', value: good ? `${fi(I, 2)} A` : '–', tone: 'i' },
          ...(solved ? [{ label: 'Resistanssi', value: `${fi(s.R)} Ω` }] : []),
        ]}
      />
    </>
  )
}

const fit = step<Fit>({
  text: 'Oikeissa mittauksissa on pieniä virheitä, joten pisteet eivät ole aivan samalla suoralla. Siksi piirretään suora, joka kulkee origon kautta ja mahdollisimman läheltä kaikkia pisteitä.',
  start: { R: 15, k: 0.045, at: 6, r: '' },
  tasks: [
    { text: 'Käännä suoraa, kunnes se kulkee mittauspisteiden kautta.', done: (s) => about(s.k, 1 / s.R, 0.03) },
    { text: 'Lue suoralta jännite ja virta. Laske niistä vastuksen [[resistanssi]].', key: 'r', unit: 'Ω' },
  ],
  Scene: FitScene,
  hint: 'Tartu suoraan pallosta ja vedä. Valitse sitten piste kaukaa origosta, esimerkiksi 9 V, ja laske $R=\\frac UI$.',
  check: (s) => {
    if (!about(s.k, 1 / s.R, 0.03)) return { ok: false, say: s.k > 1 / s.R ? 'Suora on liian jyrkkä: pisteet jäävät sen alapuolelle.' : 'Suora on liian loiva: pisteet jäävät sen yläpuolelle.' }
    const I = s.k * s.at
    return (
      wrongNumber(s.r, s.R, s.R * 0.045, {
        at: 'r',
        unit: 'Ω',
        empty: 'Suora on hyvä. Laske nyt resistanssi: jännite jaettuna virralla.',
        far: `Suoralla on piste ${fi(s.at, 1)} V ja ${fi(I, 2)} A. Jaa jännite virralla.`,
        usual: [
          [1 / s.R, 'Laskit $\\frac IU$. Se on tämän suoran kulmakerroin. Resistanssi on toisin päin: $\\frac UI$.', 0.006],
          [s.at * I, 'Kerroit jännitteen ja virran. Resistanssi on jännite **jaettuna** virralla.', 0.1],
        ],
      }) ?? { ok: true, say: 'Voit valita minkä tahansa pisteen suoralta. Tulos on aina sama.' }
    )
  },
  solve: (s) => ({ ...s, k: 1 / s.R, at: 9, r: fi(s.R) }),
  vary: (n) => ({ R: [20, 12, 25][(n - 1) % 3], k: 0.1 }),
  after: (s) =>
    `Suhde $\\frac UI$ on suoralla joka kohdassa sama. Se on vastuksen [[resistanssi]]:\n\n$$R=\\frac UI=\\frac{9{,}0\\ \\mathrm V}{${tex(9 / s.R, 2)}\\ \\mathrm A}=${tex(s.R)}\\ \\Omega$$\n\nTämä on [[Ohmin laki]]: $U=RI$, kun lämpötila pysyy samana. Huomaa: kun virta on pystyakselilla, suoran kulmakerroin on $\\frac1R$. Jyrkkä suora tarkoittaa siis **pientä** resistanssia.`,
  limits: { R: [5, 50], k: [0, 1], at: [1, 10] },
})

// ------------------------------------------------------------------ 3 · predict, then try
type Predict = { R: number; U: number; i: string; u: string; Ut: number; It: number }

function PredictScene({ s, set, solved }: SceneProps<Predict>) {
  const ready = !!s.i.trim() && !!s.u.trim()
  return (
    <>
      <Bench U={s.U} R={s.R} name="vastus" value={`${fi(s.R)} Ω`} maxU={12} maxI={s.R < 12 ? 2 : 1} show={solved} />
      <Source U={s.U} max={12} disabled={!ready} set={(U, live) => set({ U }, live)} />
      {!ready && <p className="muted small">Laske ensin molemmat. Sitten voit säätää jännitettä ja testata.</p>}
      <Readings
        items={[
          { label: 'Resistanssi', value: `${fi(s.R)} Ω` },
          { label: 'Kohta 1: jännite', value: `${fi(s.Ut, 1)} V`, tone: 'v' },
          { label: 'Kohta 2: virta', value: `${fi(s.It, 2)} A`, tone: 'i' },
        ]}
      />
    </>
  )
}

const predict = step<Predict>({
  text: 'Kun resistanssi tunnetaan, Ohmin lailla voi **ennustaa**. Laske ensin ja mittaa vasta sitten.',
  start: { R: 15, U: 0, Ut: 12, It: 0.5, i: '', u: '' },
  tasks: [
    { text: 'Kohta 1: laske virta, kun jännite on annettu.', key: 'i', unit: 'A' },
    { text: 'Kohta 2: laske jännite, kun virta on annettu.', key: 'u', unit: 'V' },
    { text: 'Testaa kohta 1: säädä lähde samaan jännitteeseen ja lue virtamittari.', done: (s) => near(s.U, s.Ut, 0.01) },
  ],
  Scene: PredictScene,
  hint: 'Aloita yhtälöstä $U=RI$. Kohdassa 1 ratkaise virta: $I=\\frac UR$. Kohdassa 2 kerro resistanssi ja virta.',
  check: (s) => {
    const [I, U] = [s.Ut / s.R, s.R * s.It]
    const v = first(
      wrongNumber(s.i, I, 0.02, {
        at: 'i',
        unit: 'A',
        empty: 'Laske kohta 1: jännite jaettuna resistanssilla.',
        far: `Jännite on ${fi(s.Ut, 1)} V ja resistanssi ${fi(s.R)} Ω. Ratkaise yhtälöstä $U=RI$ virta.`,
        usual: [
          [s.Ut * s.R, 'Kerroit jännitteen ja resistanssin. Ratkaise yhtälöstä $U=RI$ ensin $I$.', 1],
          [s.R / s.Ut, 'Jaoit väärin päin. Virta on jännite jaettuna resistanssilla.'],
        ],
      }),
      wrongNumber(s.u, U, 0.12, {
        at: 'u',
        unit: 'V',
        empty: 'Virta on oikein. Laske vielä kohta 2.',
        far: `Virta on ${fi(s.It, 2)} A ja resistanssi ${fi(s.R)} Ω. Käytä yhtälöä $U=RI$.`,
        usual: [
          [s.R / s.It, 'Jaoit resistanssin virralla. Jännite on resistanssi **kertaa** virta.', 0.5],
          [s.It / s.R, 'Jaoit virran resistanssilla. Jännite on resistanssi **kertaa** virta.', 0.01],
        ],
      }),
    )
    if (v) return v
    if (!near(s.U, s.Ut, 0.01)) return { ok: false, say: `Laskut ovat oikein. Testaa vielä: säädä lähteen jännitteeksi ${fi(s.Ut, 1)} V.` }
    return { ok: true, say: `Virtamittari näyttää ${fi(I, 2)} A. Ennuste piti paikkansa.` }
  },
  solve: (s) => ({ ...s, U: s.Ut, i: fi(s.Ut / s.R, 2), u: fi(s.R * s.It, 1) }),
  vary: (n) => [{ R: 20, Ut: 10, It: 0.4 }, { R: 12, Ut: 9, It: 0.6 }, { R: 24, Ut: 12, It: 0.3 }][(n - 1) % 3],
  after: (s) =>
    `Samasta yhtälöstä saa kaikki kolme suuretta:\n\n$$I=\\frac UR=\\frac{${tex(s.Ut, 1)}\\ \\mathrm V}{${tex(s.R)}\\ \\Omega}=${tex(s.Ut / s.R, 2)}\\ \\mathrm A$$\n\n$$U=RI=${tex(s.R)}\\ \\Omega\\cdot${tex(s.It, 2)}\\ \\mathrm A=${tex(s.R * s.It, 1)}\\ \\mathrm V$$`,
  limits: { R: [5, 50], U: [0, 12], Ut: [1, 12], It: [0.05, 2] },
})

// ------------------------------------------------------------------ 4 · a lamp instead
const LAMP: Component = { kind: 'lamp', R0: 5, k: 5 / 3 }
type LampS = { U: number; list: Point[]; shape: string; law: string }

function LampScene({ s, set, solved }: SceneProps<LampS>) {
  const R = resistance(LAMP, s.U)
  return (
    <>
      <Bench U={s.U} R={R} lamp={4} name="lamppu" maxU={10} maxI={1} />
      <Source U={s.U} set={(U, live) => set({ U }, live)} />
      <Record by="U" list={s.list} now={{ U: s.U, I: current(LAMP, s.U) }} set={(list) => set({ list })} disabled={solved} />
      <MeasurePlot x={VOLTS} y={{ ...AMPS(0.8) }} points={pairs(s.list)} height={240} label={`Kuvaaja: lampun virta jännitteen funktiona. Mittauksia on ${s.list.length}. Katkoviiva on vastuksen suora.`}>
        {(X, Y) => (
          <>
            <path className="line part" d={`M${X(0)} ${Y(0)}L${X(10)} ${Y(10 / 15)}`} />
            <text className="sim-small" x={X(10) - 4} y={Y(10 / 15) - 8} textAnchor="end">
              vastus 15 Ω
            </text>
            {solved && <path className="line fit" d={curve((U) => current(LAMP, U), 0, 10, X, Y)} />}
          </>
        )}
      </MeasurePlot>
    </>
  )
}

const lamp = step<LampS>({
  text: 'Vastuksen tilalle vaihdetaan hehkulamppu. Tee samat mittaukset. Katkoviiva näyttää äskeisen vastuksen suoran.',
  start: { U: 0, list: [], shape: '', law: '' },
  tasks: [
    { text: 'Tee ainakin viisi mittausta. Ota mukaan myös pieniä jännitteitä.', done: (s) => spread(s.list, 5, 6) && s.list[0].U <= 2 },
    {
      text: 'Millainen kuvaaja lampun pisteistä tulee?',
      key: 'shape',
      options: [
        ['line', 'suora origon kautta'],
        ['down', 'ensin jyrkkä, sitten loivempi'],
        ['up', 'ensin loiva, sitten jyrkempi'],
      ],
    },
    {
      text: 'Noudattaako lamppu Ohmin lakia?',
      key: 'law',
      options: [
        ['yes', 'Kyllä, virta kasvaa jännitteen kanssa.'],
        ['no', 'Ei, virta ja jännite eivät ole suoraan verrannolliset.'],
      ],
    },
  ],
  Scene: LampScene,
  hint: 'Mittaa esimerkiksi jännitteillä 1 V, 2 V, 4 V, 6 V ja 9 V. Kasvaako virta kaksinkertaiseksi, kun jännite kasvaa kahdesta voltista neljään?',
  check: (s) => {
    if (s.list.length < 5) return { ok: false, say: s.list.length ? `Mittauksia on ${s.list.length}. Tarvitset ainakin viisi, jotta muoto näkyy.` : 'Säädä jännite ja paina Tallenna mittaus.' }
    if (s.list[0].U > 2) return { ok: false, say: 'Alku on tärkeä. Tee vielä mittaus pienellä jännitteellä, esimerkiksi 1 V.' }
    if (!spread(s.list, 5, 6)) return { ok: false, say: 'Mittaukset ovat lähellä toisiaan. Tee vielä mittaus suurella jännitteellä.' }
    if (!s.shape) return { ok: false, at: 'shape', say: 'Mittauksia on nyt tarpeeksi. Katso, millaisen viivan pisteet muodostavat.' }
    if (s.shape === 'line') return { ok: false, at: 'shape', say: 'Aseta viivain mielessäsi ensimmäisen pisteen ja origon kautta. Kulkeeko se muidenkin pisteiden kautta?' }
    if (s.shape === 'up') return { ok: false, at: 'shape', say: 'Vertaa alkua ja loppua: kasvaako virta enemmän välillä 0–2 V vai välillä 8–10 V?' }
    if (!s.law) return { ok: false, at: 'law', say: 'Muoto on oikein. Mitä se kertoo Ohmin laista?' }
    if (s.law === 'yes') return { ok: false, at: 'law', say: 'Virta kasvaa, mutta se ei riitä. Ohmin laissa virta kaksinkertaistuu, kun jännite kaksinkertaistuu. Tapahtuuko niin lampulla?' }
    return { ok: true, say: 'Lampun kuvaaja ei ole suora, joten lampulla ei ole yhtä kiinteää resistanssia.' }
  },
  solve: (s) => ({ ...s, U: 9, list: [1, 2, 4, 6, 9].map((U) => ({ U, I: current(LAMP, U) })), shape: 'down', law: 'no' }),
  after:
    'Lampun virta kasvaa ensin nopeasti ja sitten yhä hitaammin. Virta ja jännite eivät ole suoraan verrannolliset. Siksi [[hehkulamppu]] **ei noudata Ohmin lakia**.\n\nPelkkä kasvu ei riitä. Ohmin laki tarkoittaa, että kuvaaja on suora ja kulkee origon kautta.',
  limits: { U: [0, 10] },
})

// ------------------------------------------------------------------ 5 · the lamp's resistance at two voltages
type Hot = { low: number; high: number; r1: string; r2: string; why: string }

function HotScene({ s, solved }: SceneProps<Hot>) {
  const [a, b] = [current(LAMP, s.low), current(LAMP, s.high)]
  return (
    <>
      <MeasurePlot x={VOLTS} y={{ max: 0.6, sym: 'I', unit: 'A', ticks: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6] }} height={330} label={`Kuvaaja: lampun virta jännitteen funktiona. Merkityt pisteet: ${fi(s.low, 1)} V ja ${fi(a, 2)} A sekä ${fi(s.high, 1)} V ja ${fi(b, 2)} A.`}>
        {(X, Y) => (
          <>
            {solved && <path className="line part" d={`M${X(0)} ${Y(0)}L${X(Math.min(10, (0.6 / a) * s.low))} ${Y(Math.min(0.6, (10 / s.low) * a))}M${X(0)} ${Y(0)}L${X(10)} ${Y((10 / s.high) * b)}`} />}
            <path className="line fit" d={curve((U) => current(LAMP, U), 0, 10, X, Y)} />
            {[
              [s.low, a, '1'],
              [s.high, b, '2'],
            ].map(([U, I, name]) => (
              <g key={name}>
                <circle className="dot read" cx={X(U as number)} cy={Y(I as number)} r={6.5} />
                <text className="sim-small strong" x={X(U as number) + 10} y={Y(I as number) + 18}>
                  {name}: {fi(U as number, 1)} V, {fi(I as number, 2)} A
                </text>
              </g>
            ))}
          </>
        )}
      </MeasurePlot>
      {solved && (
        <Readings
          items={[
            { label: 'Resistanssi kohdassa 1', value: `${fi(s.low / a, 1)} Ω` },
            { label: 'Resistanssi kohdassa 2', value: `${fi(s.high / b, 1)} Ω` },
          ]}
        />
      )}
    </>
  )
}

const hot = step<Hot>({
  text: 'Myös lampulle voi laskea resistanssin $R=\\frac UI$, mutta se on eri joka kohdassa. Vertaa kahta kuvaajan pistettä.',
  start: { low: 1, high: 6, r1: '', r2: '', why: '' },
  tasks: [
    { text: 'Laske lampun resistanssi pisteessä 1.', key: 'r1', unit: 'Ω' },
    { text: 'Laske lampun resistanssi pisteessä 2.', key: 'r2', unit: 'Ω' },
    {
      text: 'Miksi resistanssi muuttuu?',
      key: 'why',
      options: [
        ['hot', 'Hehkulanka kuumenee.'],
        ['used', 'Virta kuluu lampussa.'],
        ['meter', 'Mittari näyttää väärin.'],
      ],
    },
  ],
  Scene: HotScene,
  hint: 'Pisteen kohdalla lukee jännite ja virta. Jaa jännite virralla kummassakin pisteessä erikseen.',
  check: (s) => {
    const one = (key: 'r1' | 'r2', U: number, name: string) => {
      const I = Number(current(LAMP, U).toFixed(2))
      return wrongNumber(s[key], resistance(LAMP, U), resistance(LAMP, U) * 0.03, {
        at: key,
        unit: 'Ω',
        empty: `Laske resistanssi pisteessä ${name}: jännite jaettuna virralla.`,
        far: `Pisteessä ${name} jännite on ${fi(U, 1)} V ja virta ${fi(I, 2)} A. Jaa jännite virralla.`,
        usual: [
          [I / U, 'Jaoit väärin päin. Resistanssi on jännite jaettuna virralla.', 0.01],
          [U * I, 'Kerroit jännitteen ja virran. Resistanssi on jännite **jaettuna** virralla.', 0.05],
        ],
      })
    }
    return (
      first(one('r1', s.low, '1'), one('r2', s.high, '2')) ??
      (!s.why
        ? { ok: false, at: 'why', say: 'Laskut ovat oikein. Mieti vielä, miksi resistanssi kasvoi.' }
        : s.why === 'used'
          ? { ok: false, at: 'why', say: 'Virta on sama ennen lamppua ja sen jälkeen, joten se ei kulu. Mitä hehkulangalle tapahtuu, kun virta kulkee?' }
          : s.why === 'meter'
            ? { ok: false, at: 'why', say: 'Mittarit ovat kunnossa: vastuksella ne antoivat suoran. Mikä lampussa muuttuu, kun se alkaa hehkua?' }
            : { ok: true, say: `Resistanssi kasvoi arvosta ${fi(resistance(LAMP, s.low), 1)} Ω arvoon ${fi(resistance(LAMP, s.high), 1)} Ω.` })
    )
  },
  solve: (s) => ({ ...s, r1: fi(resistance(LAMP, s.low), 1), r2: fi(resistance(LAMP, s.high), 1), why: 'hot' }),
  vary: (n) => [{ low: 1, high: 9 }, { low: 2, high: 8 }, { low: 1.5, high: 7.5 }][(n - 1) % 3],
  after:
    'Kun virta kasvaa, hehkulanka kuumenee tuhansiin asteisiin. Kuumassa metallissa atomit värähtelevät voimakkaammin, ja elektronien on vaikeampi kulkea. Siksi resistanssi kasvaa.\n\nResistanssi on pisteen suhde $\\frac UI$, ei kuvaajan kulmakerroin. Katkoviivat origosta pisteisiin näyttävät tämän: loivempi viiva, suurempi resistanssi.',
  limits: { low: [0.5, 5], high: [2, 10] },
})

// ------------------------------------------------------------------ 6 · two unknown components
type Two = { R: number; which: 'A' | 'B'; U: number; la: Point[]; lb: Point[]; law: string; r: string; change: string }
const NTC: Component = { kind: 'ntc', R0: 80, k: 18 }
const partOf = (s: Two, which: 'A' | 'B'): Component => (which === 'A' ? { kind: 'ohm', R: s.R } : NTC)

function TwoScene({ s, set, solved }: SceneProps<Two>) {
  const c = partOf(s, s.which)
  const key = s.which === 'A' ? 'la' : 'lb'
  return (
    <>
      <div className="sim-row">
        <span className="small muted">Kytketty:</span>
        <span className="sim-toggle" role="group" aria-label="Kytketty komponentti">
          {(['A', 'B'] as const).map((x) => (
            <button key={x} type="button" aria-pressed={s.which === x} onClick={() => set({ which: x })}>
              {x}
            </button>
          ))}
        </span>
      </div>
      <Bench U={s.U} R={resistance(c, s.U)} name={`komponentti ${s.which}`} maxU={10} maxI={1} />
      <Source U={s.U} set={(U, live) => set({ U }, live)} />
      <Record by="U" list={s[key]} now={{ U: s.U, I: current(c, s.U) }} set={(list) => set({ [key]: list })} disabled={solved} />
      <MeasurePlot x={VOLTS} y={AMPS(0.8)} points={pairs(s.la)} other={pairs(s.lb)} height={240} label={`Kuvaaja: komponentista A ${s.la.length} mittausta, komponentista B ${s.lb.length} mittausta.`}>
        {(X, Y) =>
          solved && (
            <>
              <path className="line fit" d={`M${X(0)} ${Y(0)}L${X(10)} ${Y(10 / s.R)}`} />
              <path className="line other" d={curve((U) => current(NTC, U), 0, 10, X, Y)} />
            </>
          )
        }
      </MeasurePlot>
      <p className="muted small">Ympyrät: komponentti A. Neliöt: komponentti B.</p>
    </>
  )
}

const two = step<Two>({
  text: 'Pöydällä on kaksi tuntematonta komponenttia, A ja B. Selvitä itse, kumpi noudattaa Ohmin lakia.',
  start: { R: 25, which: 'A', U: 0, la: [], lb: [], law: '', r: '', change: '' },
  tasks: [
    { text: 'Mittaa kumpaakin komponenttia ainakin neljällä jännitteellä. Vaihda komponentti kuvan yläpuolelta.', done: (s) => spread(s.la, 4, 5) && spread(s.lb, 4, 5) },
    {
      text: 'Kumpi komponentti noudattaa Ohmin lakia?',
      key: 'law',
      options: [
        ['A', 'A'],
        ['B', 'B'],
        ['both', 'molemmat'],
      ],
    },
    { text: 'Laske sen resistanssi.', key: 'r', unit: 'Ω' },
    {
      text: 'Miten toisen komponentin resistanssi muuttuu, kun jännite kasvaa?',
      key: 'change',
      options: [
        ['grow', 'Se kasvaa.'],
        ['same', 'Se pysyy samana.'],
        ['fall', 'Se pienenee.'],
      ],
    },
  ],
  Scene: TwoScene,
  hint: 'Mittaa molempia samoilla jännitteillä, esimerkiksi 2 V, 4 V, 7 V ja 10 V. Laske toiselle komponentille $\\frac UI$ pienellä ja suurella jännitteellä.',
  check: (s) => {
    if (!spread(s.la, 4, 5)) return { ok: false, say: s.la.length < 4 ? `Komponentista A on ${s.la.length} mittausta. Tarvitset ainakin neljä.` : 'Komponentin A mittaukset ovat lähellä toisiaan. Käytä koko asteikkoa.' }
    if (!spread(s.lb, 4, 5)) return { ok: false, say: s.lb.length < 4 ? `Komponentista B on ${s.lb.length} mittausta. Vaihda komponentti ja mittaa.` : 'Komponentin B mittaukset ovat lähellä toisiaan. Käytä koko asteikkoa.' }
    if (!s.law) return { ok: false, at: 'law', say: 'Mittaukset riittävät. Kumman pisteet ovat suoralla, joka kulkee origon kautta?' }
    if (s.law !== 'A') return { ok: false, at: 'law', say: 'Katso neliöitä: kasvaako virta aina yhtä paljon, kun jännite kasvaa kaksi volttia?' }
    const v = wrongNumber(s.r, s.R, s.R * 0.04, {
      at: 'r',
      unit: 'Ω',
      empty: 'Komponentti A on oikein. Laske sen resistanssi jostakin mittauksesta.',
      far: 'Valitse yksi komponentin A piste ja jaa sen jännite virralla. Suuri jännite antaa tarkimman tuloksen.',
      usual: [[1 / s.R, 'Laskit $\\frac IU$. Resistanssi on $\\frac UI$.', 0.004]],
    })
    if (v) return v
    if (!s.change) return { ok: false, at: 'change', say: 'Resistanssi on oikein. Laske vielä komponentille B suhde $\\frac UI$ kahdessa kohdassa.' }
    if (s.change === 'grow') return { ok: false, at: 'change', say: 'Näin kävi lampulla, ja sen kuvaaja loiveni. Miten komponentin B kuvaaja muuttuu? Laske $\\frac UI$ alussa ja lopussa.' }
    if (s.change === 'same') return { ok: false, at: 'change', say: 'Jos resistanssi pysyisi samana, pisteet olisivat suoralla. Laske $\\frac UI$ alussa ja lopussa.' }
    return { ok: true, say: `Komponentti A on vastus, ${fi(s.R)} Ω. Komponentin B resistanssi pienenee, kun jännite kasvaa.` }
  },
  solve: (s) => {
    const list = (c: Component) => [2, 4, 7, 10].map((U) => ({ U, I: current(c, U) }))
    return { ...s, U: 10, la: list(partOf(s, 'A')), lb: list(NTC), law: 'A', r: fi(s.R), change: 'fall' }
  },
  vary: (n) => ({ R: [16, 24, 18][(n - 1) % 3] }),
  after:
    'Komponentin B kuvaaja **jyrkkenee**, joten $\\frac UI$ pienenee. Se voi olla [[termistori]] (NTC): kun se lämpenee, sen resistanssi pienenee. Lampulla kävi päinvastoin.\n\nKuvaajan muoto kertoo siis, millainen komponentti on.',
  limits: { R: [5, 60], U: [0, 10] },
})

// ------------------------------------------------------------------ the end
type Free = { kind: 'ohm' | 'lamp' | 'ntc'; R: number; U: number; list: Point[] }
function FreeScene({ s, set }: SceneProps<Free>) {
  const c: Component = s.kind === 'ohm' ? { kind: 'ohm', R: s.R } : s.kind === 'lamp' ? LAMP : NTC
  const R = resistance(c, s.U)
  return (
    <>
      <div className="sim-row">
        <span className="sim-toggle" role="group" aria-label="Komponentti">
          {(
            [
              ['ohm', 'vastus'],
              ['lamp', 'lamppu'],
              ['ntc', 'termistori'],
            ] as const
          ).map(([kind, name]) => (
            <button key={kind} type="button" aria-pressed={s.kind === kind} onClick={() => set({ kind, list: [] })}>
              {name}
            </button>
          ))}
        </span>
      </div>
      <Bench U={s.U} R={R} lamp={s.kind === 'lamp' ? 4 : undefined} name={s.kind === 'ohm' ? 'vastus' : s.kind === 'lamp' ? 'lamppu' : 'termistori'} maxU={10} maxI={1} show />
      <div className="sim-sliders">
        <Source U={s.U} set={(U, live) => set({ U }, live)} />
        {s.kind === 'ohm' && <Slider label="Resistanssi" sym="R" unit="Ω" value={s.R} min={10} max={50} onLive={(x) => set({ R: x }, true)} onDone={(x) => set({ R: x })} />}
      </div>
      <Record by="U" list={s.list} now={{ U: s.U, I: current(c, s.U) }} set={(list) => set({ list })} />
      <MeasurePlot x={VOLTS} y={AMPS(1)} points={pairs(s.list)} height={220} label="Kuvaaja: virta jännitteen funktiona" />
      <Readings items={[{ label: 'Suhde U/I', value: s.U > 0 ? `${fi(R, 1)} Ω` : '–' }]} />
    </>
  )
}

const lesson: Lesson = {
  terms: TERMS['fy6-ohmin-laki'],
  steps: { mittaa: measure, suora: fit, ennuste: predict, lamppu: lamp, kuuma: hot, kumpi: two },
  free: {
    text: 'Vaihda komponenttia ja mittaa vapaasti. Kokeile: miten vastuksen kuvaaja muuttuu, kun resistanssi kaksinkertaistuu?',
    start: { kind: 'ohm', R: 20, U: 4, list: [] },
    Scene: FreeScene,
  },
  remember: [
    'Resistanssi on jännite jaettuna virralla: $R=\\frac UI$. Yksikkö on ohmi (Ω).',
    'Ohmin laki: $U=RI$. Kuvaaja on suora, joka kulkee origon kautta.',
    'Kun virta on pystyakselilla, jyrkkä suora tarkoittaa pientä resistanssia.',
    'Hehkulamppu ei noudata Ohmin lakia: sen resistanssi kasvaa, kun hehkulanka kuumenee.',
  ],
  limits: 'Mittarit ovat hyviä: virtamittarin resistanssi on lähes nolla ja jännitemittarin hyvin suuri. Lamppu ja termistori ovat yksinkertaisia malleja, eivät tiettyjä oikeita komponentteja. Mallissa ne lämpenevät heti.',
}
export default lesson
