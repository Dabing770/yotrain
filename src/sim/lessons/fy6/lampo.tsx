import { clamp, fi, near, num, tex } from '../../format'
import { heat, power, warmer, type Heater } from '../../physics/heat'
import { solve, type Wire } from '../../physics/circuit'
import { first, wrongNumber } from '../../player/checks'
import { Fixed, Readings, RunBar, Slider } from '../../player/Controls'
import { curve } from '../../player/Svg'
import { useRun } from '../../player/useRun'
import { Bench, MeasurePlot, Record } from '../../scenes/bench'
import { Board, type Placed } from '../../scenes/Board'
import { FAST, Glasses, HeatPlot, MASS, PowerBars, type Named } from '../../scenes/heat'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

const A1 = (x: number) => `${fi(x, 1)} A`
const W = (x: number) => `${fi(x, x % 1 ? 1 : 0)} W`
const J = (x: number) => `${fi(x)} J`

// ------------------------------------------------------------------ 1 · energy in a second
type Watt = { R: number; U: number; i: string; p: string; what: string }
const SET = 10

function WattScene({ s, set, solved }: SceneProps<Watt>) {
  const P = (s.U * s.U) / s.R
  return (
    <>
      <Bench U={s.U} R={s.R} warm={40} name="vastus" maxU={12} maxI={3} show={solved} />
      <Slider label="Lähteen jännite" sym="U" unit="V" value={s.U} min={0} max={12} step={0.5} digits={1} onLive={(U) => set({ U }, true)} onDone={(U) => set({ U })} />
      <Readings items={[{ label: 'Teho', value: solved ? `${W(P)} = ${fi(P, P % 1 ? 1 : 0)} joulea joka sekunti` : '? W' }]} />
    </>
  )
}

const watt = step<Watt>({
  text: 'Kun virta kulkee vastuksen läpi, vastus lämpenee: sähköenergia muuttuu lämmöksi. Kuvassa vastus hehkuu sitä enemmän, mitä nopeammin energiaa muuttuu.',
  start: { R: 5, U: 4, i: '', p: '', what: '' },
  tasks: [
    { text: 'Säädä jännitteeksi 10,0 V ja lue virta.', key: 'i', unit: 'A' },
    { text: 'Laske vastuksen [[sähköteho|teho]]: jännite kertaa virta.', key: 'p', unit: 'W' },
    {
      text: 'Mitä teho kertoo?',
      key: 'what',
      options: [
        ['total', 'kuinka paljon energiaa muuttuu yhteensä'],
        ['second', 'kuinka paljon energiaa muuttuu joka sekunti'],
        ['used', 'kuinka paljon virtaa kuluu'],
      ],
    },
  ],
  Scene: WattScene,
  hint: 'Lue virta, kun jännitemittari näyttää 10 volttia. Yksi voltti kertaa yksi ampeeri on yksi watti.',
  check: (s) => {
    const I = SET / s.R
    const v = first(
      wrongNumber(s.i, I, 0.11, {
        at: 'i',
        unit: 'A',
        empty: 'Säädä jännitteeksi 10,0 V ja lue virtamittari.',
        far: 'Tarkista, että jännite on 10,0 V. Virtamittarissa kahden numeron välissä on viisi pientä väliä, joten yksi väli on 0,2 A.',
        usual: [[SET, 'Tämä on jännite. Lue mittari, jossa on kirjain A.']],
      }),
      wrongNumber(s.p, SET * I, SET * 0.11, {
        at: 'p',
        unit: 'W',
        empty: 'Virta on oikein. Kerro se jännitteellä.',
        far: `Jännite on 10,0 V ja virta noin ${fi(I, 1)} A. Kerro ne keskenään.`,
        usual: [
          [SET / I, 'Jaoit jännitteen virralla. Siitä saa resistanssin. Teho on jännite **kertaa** virta.', 0.3],
          [SET + I, 'Laskit jännitteen ja virran yhteen. Ne kerrotaan keskenään.', 0.12],
        ],
      }),
    )
    if (v) return v
    if (!s.what) return { ok: false, at: 'what', say: 'Teho on oikein. Mieti vielä, mitä watti tarkoittaa.' }
    if (s.what === 'total') return { ok: false, at: 'what', say: 'Jos vastus on päällä kaksi kertaa kauemmin, energiaa muuttuu enemmän. Muuttuuko silloin teho?' }
    if (s.what === 'used') return { ok: false, at: 'what', say: 'Virta ei kulu: sama virta palaa lähteeseen. Mikä vastuksessa muuttuu lämmöksi?' }
    return { ok: true, say: `Joka sekunti ${fi(SET * I)} joulea sähköenergiaa muuttuu lämmöksi.` }
  },
  solve: (s) => ({ ...s, U: SET, i: fi(SET / s.R, 1), p: fi((SET * SET) / s.R), what: 'second' }),
  vary: (n) => ({ R: [4, 10, 6.25][(n - 1) % 3], U: 5 }),
  after: (s) =>
    `[[sähköteho|Sähköteho]] on energiaa sekunnissa:\n\n$$P=UI=10{,}0\\ \\mathrm V\\cdot${tex(SET / s.R, 1)}\\ \\mathrm A=${tex((SET * SET) / s.R)}\\ \\mathrm W$$\n\nMiksi näin? Jännite kertoo, kuinka paljon energiaa jokainen coulombi luovuttaa. Virta kertoo, kuinka monta coulombia kulkee sekunnissa. Kun ne kerrotaan, saadaan energia sekunnissa: 1 W = 1 J/s.`,
  limits: { R: [3.5, 50], U: [0, 12] },
})

// ------------------------------------------------------------------ two coils on one clock
/** Runs both coils for their times; `onEnd` when the longer one is over. */
function Pair({ a, b, goal, tmax, max, disabled, tested, onEnd }: { a: Named; b: Named; goal?: number; tmax: number; max: number; disabled?: boolean; /** this experiment has been run */ tested: boolean; onEnd: () => void }) {
  const end = Math.max(a.T, b.T, 1)
  const run = useRun({ end: end / FAST, at: tested ? Infinity : 0, onEnd })
  const t = run.t * FAST
  const list = [a, b]
  return (
    <>
      <Glasses list={list} t={t} top={max} label={`Kaksi vastusta lämmittää vettä. ${list.map((x) => `${x.name}: ${W(power(x))}, päällä ${fi(x.T)} sekuntia, luovuttanut ${J(heat(x, t))}.`).join(' ')}`} />
      <RunBar run={run} scale={FAST} digits={0} step={0.25} disabled={disabled} />
      <Readings items={list.map((x) => ({ label: `${x.name}: energia`, value: J(heat(x, t)) }))} />
      <HeatPlot list={list} t={t} tmax={tmax} max={max} goal={goal} label={`Kuvaaja: luovutettu energia ajan funktiona. ${list.map((x) => `${x.name} ${J(heat(x, t))}`).join(', ')}.`} />
    </>
  )
}
const Quick = () => <p className="muted small">Koe kulkee kuvassa {FAST} kertaa nopeammin kuin oikeasti. Kummassakin lasissa on {fi(MASS * 10)} dl vettä.</p>

// ------------------------------------------------------------------ 2 · power is not energy
type Same = { Pa: number; Pb: number; ta: number; tb: number; ran: { a: number; b: number }[]; e: string }
const GOAL = 1200
const ok2 = (s: Same) => !!s.ran.length && near(s.ran[0].a * s.Pa, GOAL, 1) && near(s.ran[0].b * s.Pb, GOAL, 1)
/** a coil that gives P watts at 1 A */
const coil = (name: string, P: number, T: number): Named => ({ name, R: P, I: 1, T, note: W(P) })

function SameScene({ s, set, solved }: SceneProps<Same>) {
  const key = `${s.ta} ${s.tb}`
  return (
    <>
      <Pair
        key={key}
        a={coil('Vastus A', s.Pa, s.ta)}
        b={coil('Vastus B', s.Pb, s.tb)}
        goal={GOAL}
        tmax={150}
        max={3000}
        tested={s.ran[0]?.a === s.ta && s.ran[0]?.b === s.tb}
        onEnd={() => set({ ran: [{ a: s.ta, b: s.tb }] })}
      />
      <div className="sim-sliders">
        <Slider label="Vastus A päällä" unit="s" value={s.ta} min={0} max={150} step={5} disabled={solved} onLive={(ta) => set({ ta }, true)} onDone={(ta) => set({ ta })} />
        <Slider label="Vastus B päällä" unit="s" value={s.tb} min={0} max={150} step={5} disabled={solved} onLive={(tb) => set({ tb }, true)} onDone={(tb) => set({ tb })} />
      </div>
      <Quick />
    </>
  )
}

const same = step<Same>({
  text: 'Kaksi vastusta lämmittää yhtä suurta määrää vettä. Vastuksilla on eri teho. Voit valita, kuinka kauan kumpikin on päällä.',
  start: { Pa: 10, Pb: 40, ta: 60, tb: 60, ran: [], e: '' },
  tasks: [
    { text: 'Valitse ajat niin, että kumpikin vastus luovuttaa 1 200 joulea. Aja koe.', done: ok2 },
    { text: 'Kuinka paljon energiaa vastus A luovuttaa viidessä minuutissa?', key: 'e', unit: 'J' },
  ],
  Scene: SameScene,
  hint: (s) => `Vastus A luovuttaa ${fi(s.Pa)} joulea joka sekunti. Kuinka monta sekuntia tarvitaan 1 200 jouleen?`,
  check: (s) => {
    const r = s.ran[0]
    if (!r) return { ok: false, say: 'Valitse ajat ja aja koe loppuun asti.' }
    if (r.a !== s.ta || r.b !== s.tb) return { ok: false, say: 'Muutit aikoja. Aja koe uudelleen.' }
    if (!ok2(s)) {
      const name = near(r.a * s.Pa, GOAL, 1) ? 'B' : 'A'
      const [P, T] = name === 'A' ? [s.Pa, r.a] : [s.Pb, r.b]
      return { ok: false, say: `Vastus ${name} oli päällä ${fi(T)} s ja luovutti ${J(P * T)}. Sen teho on ${W(P)}. Tarvitaanko enemmän vai vähemmän aikaa?` }
    }
    return (
      wrongNumber(s.e, s.Pa * 300, 1, {
        at: 'e',
        unit: 'J',
        empty: 'Ajat ovat oikein. Laske vielä vastuksen A energia viidessä minuutissa.',
        far: `Teho on ${W(s.Pa)} eli ${fi(s.Pa)} joulea sekunnissa. Kuinka monta sekuntia on viidessä minuutissa?`,
        usual: [
          [s.Pa * 5, 'Kerroit tehon minuuteilla. Watti on joulea **sekunnissa**, joten muuta aika ensin sekunneiksi.'],
          [300 / s.Pa, 'Jaoit ajan teholla. Energia on teho **kertaa** aika.', 0.5],
          [(s.Pa * 300) / 1000, 'Tämä on kilojouleina. Kirjoita vastaus jouleina.', 0.01],
        ],
      }) ?? { ok: true, say: `Sama energia, eri aika: ${W(s.Pa)} · ${fi(r.a)} s = ${W(s.Pb)} · ${fi(r.b)} s = ${J(GOAL)}.` }
    )
  },
  solve: (s) => ({ ...s, ta: GOAL / s.Pa, tb: GOAL / s.Pb, ran: [{ a: GOAL / s.Pa, b: GOAL / s.Pb }], e: String(s.Pa * 300) }),
  vary: (n) => [{ Pa: 20, Pb: 30 }, { Pa: 15, Pb: 60 }, { Pa: 12, Pb: 24 }][(n - 1) % 3],
  after: (s) =>
    `Energia on teho kertaa aika:\n\n$$E=Pt=${tex(s.Pa)}\\ \\mathrm W\\cdot300\\ \\mathrm s=${tex(s.Pa * 300)}\\ \\mathrm J$$\n\n**Teho** kertoo, kuinka nopeasti energiaa muuttuu. **Energia** kertoo, kuinka paljon sitä on muuttunut. Kuvaajassa teho näkyy suoran jyrkkyytenä.\n\nPieni teho voi siis antaa yhtä paljon lämpöä kuin suuri, kunhan aikaa on tarpeeksi. Sähkölaskussa energian yksikkö on [[kilowattitunti]].`,
  limits: { Pa: [8, 60], Pb: [8, 60], ta: [0, 150], tb: [0, 150] },
})

// ------------------------------------------------------------------ 3 · twice the current
type Mark = { I: number; P: number }
type Twice = { R: number; I: number; list: Mark[]; square: boolean; guess: string; p: string }
const TIMES: [string, string][] = [
  ['1', 'Se pysyy samana.'],
  ['2', 'Se kaksinkertaistuu.'],
  ['4', 'Se nelinkertaistuu.'],
]
const has = (list: Mark[], I: number) => list.some((x) => near(x.I, I, 0.01))
const enough = (s: Twice) => s.list.length >= 4 && has(s.list, 1) && has(s.list, 2)

function Axes({ square, set }: { square: boolean; set: (square: boolean) => void }) {
  return (
    <span className="sim-toggle" role="group" aria-label="Vaaka-akseli">
      {([false, true] as const).map((q) => (
        <button key={String(q)} type="button" aria-pressed={square === q} onClick={() => set(q)}>
          {q ? 'I²' : 'I'}
        </button>
      ))}
    </span>
  )
}
const across = (square: boolean, max: number) => (square ? { max: max * max, sym: 'I²', unit: 'A²' } : { max, sym: 'I', unit: 'A', ticks: Array.from({ length: max + 1 }, (_, i) => i) })

function TwiceScene({ s, set, solved }: SceneProps<Twice>) {
  const P = power(s)
  const free = solved || !!s.guess
  const X = (I: number) => (s.square ? I * I : I)
  return (
    <div className="sim-two even">
      <div>
        <Glasses list={[{ name: 'Vastus', R: s.R, I: s.I, T: 1, note: `${A1(s.I)}, ${W(P)}` }]} full={80} label={`Vastus vesilasissa. Virta on ${A1(s.I)} ja teho ${W(P)}.`} />
        <Slider label="Virta" sym="I" unit="A" value={s.I} min={0} max={4} step={0.5} digits={1} disabled={!free} onLive={(I) => set({ I }, true)} onDone={(I) => set({ I })} />
        <Record by="I" list={s.list} now={{ I: s.I, P }} set={(list) => set({ list })} disabled={!free || solved} />
        {!free && <p className="muted small">Ennusta ensin. Sitten voit mitata.</p>}
      </div>
      <div>
        <div className="sim-row spread">
          <p className="sim-caption">Teho</p>
          <Axes square={s.square} set={(square) => set({ square })} />
        </div>
        <MeasurePlot x={across(s.square, 4)} y={{ max: 80, sym: 'P', unit: 'W', ticks: [0, 20, 40, 60, 80] }} points={s.list.map((m) => [X(m.I), m.P])} height={300} label={`Kuvaaja: teho ${s.square ? 'virran neliön' : 'virran'} funktiona. Mittauksia on ${s.list.length}.`}>
          {(PX, PY) => solved && <path className="line fit" d={curve((x) => s.R * (s.square ? x : x * x), 0, s.square ? 16 : 4, PX, PY)} />}
        </MeasurePlot>
      </div>
    </div>
  )
}

const twice = step<Twice>({
  text: 'Nyt vastus pysyy samana ja virtaa muutetaan. Sen resistanssi ei muutu. Miten teho riippuu virrasta?',
  start: { R: 5, I: 1, list: [], square: false, guess: '', p: '' },
  tasks: [
    { text: 'Ennusta: mitä teholle tapahtuu, kun virta kaksinkertaistuu?', key: 'guess', options: TIMES, lock: (s) => s.list.length > 0 },
    { text: 'Mittaa teho ainakin neljällä virralla. Ota mukaan 1,0 A ja 2,0 A.', done: enough },
    { text: 'Vaihda vaaka-akselille $I^2$. Mitä pisteille tapahtuu?', done: (s) => s.square },
    { text: 'Päättele teho, kun virta on 6,0 A. Niin suurta virtaa tässä ei voi säätää.', key: 'p', unit: 'W' },
  ],
  Scene: TwiceScene,
  hint: 'Kun virta kasvaa kolmesta ampeerista kuuteen, se kaksinkertaistuu. Mittaa teho virralla 3,0 A ja päättele siitä.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!enough(s)) return { ok: false, say: s.list.length < 4 ? `Mittauksia on ${s.list.length}. Tallenna ainakin neljä.` : `Mittaa vielä virralla ${has(s.list, 1) ? '2,0' : '1,0'} A.` }
    if (!s.square) return { ok: false, say: `Teho kasvoi arvosta ${W(s.R)} arvoon ${W(4 * s.R)}, kun virta kaksinkertaistui. Vaihda nyt vaaka-akseli.` }
    const right = power({ R: s.R, I: 6 })
    return (
      wrongNumber(s.p, right, right * 0.02, {
        at: 'p',
        unit: 'W',
        empty: 'Pisteet ovat nyt suoralla. Käytä sitä: kuinka suuri teho on, kun virta on 6,0 A?',
        far: `Virralla 2,0 A teho on ${W(4 * s.R)}. Kuusi ampeeria on kolme kertaa niin paljon. Kuinka moninkertainen on virran neliö?`,
        usual: [
          [2 * power({ R: s.R, I: 3 }), 'Kolmesta ampeerista kuuteen virta kaksinkertaistuu. Kaksinkertaistuiko teho myös silloin, kun virta kasvoi yhdestä ampeerista kahteen?'],
          [6 * s.R, 'Kerroit tehon kuudella, kun virta kasvoi kuusinkertaiseksi. Pisteet eivät kuitenkaan olleet suoralla, kun akselilla oli $I$.'],
          [3 * 4 * s.R, 'Kahdesta ampeerista kuuteen virta kolminkertaistuu. Teho kasvaa enemmän: katso akselia $I^2$.'],
          [1.5 * 16 * s.R, 'Laskit tehon kasvavan yhtä paljon kuin virta. Teho seuraa virran **neliötä**.'],
        ],
      }) ?? { ok: true, say: s.guess === '4' ? 'Ennusteesi piti paikkansa: teho nelinkertaistuu.' : 'Mittaukset näyttävät, että teho nelinkertaistuu, kun virta kaksinkertaistuu.' }
    )
  },
  solve: (s) => ({ ...s, I: 4, list: [1, 2, 3, 4].map((I) => ({ I, P: power({ R: s.R, I }) })), square: true, guess: s.guess || '4', p: fi(36 * s.R) }),
  vary: (n) => ({ R: [4, 2.5, 3][(n - 1) % 3] }),
  after: (s) =>
    `Kun virta kaksinkertaistuu, myös vastuksen jännite kaksinkertaistuu, koska $U=RI$. Teho on niiden tulo, joten se nelinkertaistuu. Tästä saadaan [[Joulen laki]]:\n\n$$P=UI=RI\\cdot I=RI^2$$\n\n$$P=${tex(s.R, s.R % 1 ? 1 : 0)}\\ \\Omega\\cdot(6{,}0\\ \\mathrm A)^2=${tex(36 * s.R)}\\ \\mathrm W$$\n\nKun akselilla on $I^2$, pisteet ovat suoralla: teho on suoraan verrannollinen virran neliöön.`,
  limits: { R: [1, 5], I: [0, 4] },
})

// ------------------------------------------------------------------ 4 · read the resistance
type Read = { R: number; at: number; square: boolean; why: string; r: string }

function ReadScene({ s, set, solved }: SceneProps<Read>) {
  const P = power({ R: s.R, I: s.at })
  return (
    <>
      <div className="sim-row spread">
        <p className="sim-caption">Tuntemattoman vastuksen teho</p>
        <Axes square={s.square} set={(square) => set({ square })} />
      </div>
      <MeasurePlot x={across(s.square, 6)} y={{ max: 100, sym: 'P', unit: 'W', ticks: [0, 20, 40, 60, 80, 100] }} cursor={[s.square ? s.at ** 2 : s.at, P]} height={320} label={`Kuvaaja: teho ${s.square ? 'virran neliön' : 'virran'} funktiona. Valittu piste: ${A1(s.at)} ja ${W(P)}.`}>
        {(X, Y) => <path className="line fit" d={curve((x) => s.R * (s.square ? x : x * x), 0, s.square ? 36 : 6, X, Y)} />}
      </MeasurePlot>
      <Slider label="Lue kuvaajalta kohdassa" sym="I" unit="A" value={s.at} min={2} max={6} step={0.5} digits={1} onLive={(at) => set({ at }, true)} onDone={(at) => set({ at })} />
      <Readings
        items={[
          { label: 'Virta', value: A1(s.at), tone: 'i' },
          { label: 'Virran neliö', value: `${fi(s.at ** 2, s.at % 1 ? 2 : 0)} A²` },
          { label: 'Teho', value: W(Number(P.toFixed(1))) },
          ...(solved ? [{ label: 'Resistanssi', value: `${fi(s.R, 1)} Ω` }] : []),
        ]}
      />
    </>
  )
}

const read = step<Read>({
  text: 'Kuvaaja esittää tuntemattoman vastuksen lämpötehoa. Resistanssia ei ole merkitty, mutta sen voi laskea yhdestä kuvaajan pisteestä.',
  start: { R: 2.5, at: 3, square: false, why: '', r: '' },
  tasks: [
    {
      text: 'Miksi kuvaaja ei ole suora, kun akselilla on $I$?',
      key: 'why',
      options: [
        ['square', 'Teho riippuu virran neliöstä.'],
        ['hot', 'Vastuksen resistanssi kasvaa.'],
        ['error', 'Mittauksessa on virhe.'],
      ],
    },
    { text: 'Valitse kuvaajalta piste ja laske vastuksen resistanssi.', key: 'r', unit: 'Ω' },
  ],
  Scene: ReadScene,
  hint: 'Aloita yhtälöstä $P=RI^2$ ja ratkaise siitä $R$. Korota virta toiseen ennen kuin jaat.',
  check: (s) => {
    if (!s.why) return { ok: false, at: 'why', say: 'Mieti ensin, miksi kuvaaja kaartuu. Mitä edellisessä vaiheessa tapahtui, kun virta kaksinkertaistui?' }
    if (s.why === 'hot') return { ok: false, at: 'why', say: 'Vaihda vaaka-akselille $I^2$. Jos resistanssi kasvaisi, olisiko kuvaaja silloin suora?' }
    if (s.why === 'error') return { ok: false, at: 'why', say: 'Kuvaaja on tasainen kaari. Vaihda vaaka-akselille $I^2$. Mitä näet?' }
    const P = power({ R: s.R, I: s.at })
    return (
      wrongNumber(s.r, s.R, s.R * 0.04, {
        at: 'r',
        unit: 'Ω',
        empty: 'Selitys on oikein. Laske nyt resistanssi valitusta pisteestä.',
        far: `Valitussa pisteessä teho on ${W(Number(P.toFixed(1)))} ja virran neliö ${fi(s.at ** 2, 2)} A². Miten saat niistä resistanssin?`,
        usual: [
          [P / s.at, 'Jaoit tehon virralla. Siitä saa jännitteen. Joulen laissa virta on korotettu toiseen.', 0.15],
          [s.at ** 2 / P, 'Jaoit väärin päin. Ratkaise yhtälöstä $P=RI^2$ resistanssi.', 0.01],
          [P / (2 * s.at), 'Kerroit virran kahdella. Virran neliö on virta **kertaa virta**.', 0.1],
          [P * s.at ** 2, 'Kerroit tehon virran neliöllä. Yhtälöstä $P=RI^2$ resistanssi saadaan jakamalla.', 1],
        ],
      }) ?? { ok: true, say: 'Tulos on sama, minkä pisteen tahansa valitset.' }
    )
  },
  solve: (s) => ({ ...s, at: 4, why: 'square', r: fi(s.R, 1) }),
  vary: (n) => ({ R: [2, 1.5, 2.2][(n - 1) % 3] }),
  after: (s) =>
    `Ratkaise resistanssi Joulen laista ja sijoita yksi piste:\n\n$$R=\\frac{P}{I^2}=\\frac{${tex(16 * s.R, (16 * s.R) % 1 ? 1 : 0)}\\ \\mathrm W}{(4{,}0\\ \\mathrm A)^2}=${tex(s.R, 1)}\\ \\Omega$$\n\nKun vaaka-akselilla on $I^2$, kuvaaja on suora, ja sen kulmakerroin on resistanssi.`,
  limits: { R: [1, 2.7], at: [2, 6] },
})

// ------------------------------------------------------------------ 5 · the cord and the heater
type Cord = { I: number; thin: boolean; where: string; p: string; more: string }
const HEATER = 10
const cordR = (s: { thin: boolean }) => (s.thin ? 1 : 0.1)
const LOOP: Wire[] = [
  ['P.a', 'C.a'],
  ['C.b', 'R.a'],
  ['R.b', 'A.a'],
  ['A.b', 'P.b'],
]
const VIA: [number, number][][] = [[[0.1, 0.77], [0.1, 0.18]], [], [[0.9, 0.18]], [[0.9, 0.77]]]

function CordScene({ s, set, solved }: SceneProps<Cord>) {
  const Rc = cordR(s)
  const U = s.I * (Rc + HEATER)
  const full = s.I * s.I * HEATER
  const parts: Placed[] = [
    { id: 'P', kind: 'battery', U, x: 0.5, y: 0.77, name: 'jännitelähde' },
    { id: 'C', kind: 'resistor', R: Rc, x: 0.3, y: 0.18, name: s.thin ? 'ohut johto' : 'johto', value: `${fi(Rc, s.thin ? 1 : 2)} Ω`, full },
    { id: 'R', kind: 'resistor', R: HEATER, x: 0.7, y: 0.18, name: 'vastus', value: `${fi(HEATER)} Ω`, full },
    { id: 'A', kind: 'ammeter', x: 0.9, y: 0.5, turn: 1, name: '', value: A1(s.I) },
  ]
  const known = solved || s.thin
  const may = solved || !!s.p.trim()
  return (
    <>
      <Board parts={parts} wires={LOOP} via={VIA} solution={solve(parts, LOOP)} pace={12} height={300} label={`Laitteen johto ja vastus ovat samassa silmukassa. Virta on ${A1(s.I)}. Johdon resistanssi on ${fi(Rc, 2)} ohmia ja vastuksen ${fi(HEATER)} ohmia.`} />
      <PowerBars
        max={full}
        list={[
          { name: s.thin ? 'Ohut johto' : 'Johto', P: power({ R: Rc, I: s.I }), hidden: !known },
          { name: 'Vastus', P: full },
        ]}
      />
      <div className="sim-row">
        <button type="button" className="btn small" disabled={!may} onClick={() => set({ thin: !s.thin })}>
          {s.thin ? 'Vaihda tavallinen johto takaisin' : 'Vaihda ohut johto'}
        </button>
        {!may && <span className="muted small">Laske ensin johdon teho.</span>}
      </div>
      <Fixed items={[`virta ${A1(s.I)} kummallakin johdolla`, `vastus ${fi(HEATER)} Ω`]} />
    </>
  )
}

const cord = step<Cord>({
  text: 'Laitteen vastus kuumenee, mutta sen johto pysyy viileänä. Johdollakin on resistanssi, mutta se on hyvin pieni. Kuvassa johdon resistanssi on piirretty omaksi osakseen.',
  start: { I: 5, thin: false, where: '', p: '', more: '' },
  tasks: [
    {
      text: 'Kummassa virta on suurempi?',
      key: 'where',
      options: [
        ['cord', 'johdossa'],
        ['heater', 'vastuksessa'],
        ['same', 'yhtä suuri molemmissa'],
      ],
    },
    { text: 'Laske **johdon** lämpöteho.', key: 'p', unit: 'W', lock: (s) => s.thin },
    { text: 'Vaihda tilalle ohut johto ja vertaa.', done: (s) => s.thin },
    {
      text: 'Ohuen johdon resistanssi on kymmenkertainen. Mitä johdon lämpöteholle tapahtui?',
      key: 'more',
      options: [
        ['same', 'Se pysyi samana.'],
        ['ten', 'Se kymmenkertaistui.'],
        ['hundred', 'Se satakertaistui.'],
      ],
    },
  ],
  Scene: CordScene,
  hint: 'Johto ja vastus ovat samassa silmukassa. Laske johdon teho Joulen lailla ja käytä **johdon** resistanssia.',
  check: (s) => {
    if (!s.where) return { ok: false, at: 'where', say: 'Katso kuvaa: onko virralla muita reittejä kuin johdon ja vastuksen läpi?' }
    if (s.where !== 'same') return { ok: false, at: 'where', say: 'Johto ja vastus ovat sarjassa. Voiko toisessa kulkea enemmän virtaa kuin toisessa?' }
    const [Rc, I] = [0.1, s.I]
    const v = wrongNumber(s.p, Rc * I * I, Rc * I * I * 0.03, {
      at: 'p',
      unit: 'W',
      empty: 'Virta on sama. Laske nyt johdon lämpöteho.',
      far: `Johdon resistanssi on 0,10 Ω ja virta ${A1(I)}. Käytä Joulen lakia.`,
      usual: [
        [HEATER * I * I, 'Tämä on vastuksen teho. Käytä johdon resistanssia.', 1],
        [Rc * I, 'Kerroit resistanssin virralla. Siitä saa johdon jännitteen. Virta pitää vielä korottaa toiseen.', 0.02],
        [(Rc * I) ** 2, 'Korotit toiseen myös resistanssin. Vain virta korotetaan.', 0.02],
        [(Rc + HEATER) * I * I, 'Tämä on koko piirin teho. Käytä vain johdon resistanssia.', 1],
      ],
    })
    if (v) return v
    if (!s.thin) return { ok: false, say: 'Lasku on oikein. Vaihda nyt ohut johto ja vertaa palkkeja.' }
    if (!s.more) return { ok: false, at: 'more', say: `Tavallisen johdon teho oli ${W(Rc * I * I)}. Kuinka suuri se on nyt?` }
    if (s.more === 'same') return { ok: false, at: 'more', say: `Vertaa: ennen ${W(Rc * I * I)}, nyt ${W(I * I)}.` }
    if (s.more === 'hundred') return { ok: false, at: 'more', say: `Vertaa: ennen ${W(Rc * I * I)}, nyt ${W(I * I)}. Virta ei muuttunut, vain resistanssi.` }
    return { ok: true, say: 'Sama virta lämmittää sitä enemmän, mitä suurempi resistanssi on.' }
  },
  solve: (s) => ({ ...s, thin: true, where: 'same', p: fi(0.1 * s.I * s.I, 1), more: 'ten' }),
  vary: (n) => ({ I: [4, 6, 8][(n - 1) % 3] }),
  after: (s) =>
    `Virta on sarjassa sama, joten lämpötehon $P=RI^2$ ratkaisee resistanssi. Vastuksen teho on ${W(HEATER * s.I * s.I)}, tavallisen johdon vain ${W(0.1 * s.I * s.I)}.\n\nOhuessa tai pitkässä johdossa resistanssi on suurempi. Jos virta on suuri, johto voi kuumentua vaarallisesti. Siksi [[sulake]] katkaisee liian suuren virran.\n\nVaro virhettä: kaavassa $P=UI$ jännitteen pitää olla juuri sen osan jännite, jonka tehoa lasket.`,
  limits: { I: [1, 10] },
})

// ------------------------------------------------------------------ 6 · the same heat with another current
type Long = { R: number; Ia: number; Ib: number; ta: number; t: string; ran: number[] }
const times = (k: number) => fi(k, k % 1 ? (k * 10) % 1 ? 2 : 1 : 0)
const timeB = (s: Long) => (s.ta * s.Ia ** 2) / s.Ib ** 2
const typed = (s: Long) => {
  const t = num(s.t, 's')
  return t > 0 ? clamp(t, 1, 600) : NaN
}

function LongScene({ s, set, solved }: SceneProps<Long>) {
  const t = typed(s)
  const T = Number.isNaN(t) ? 0 : t
  const a: Named = { name: 'Vastus A', R: s.R, I: s.Ia, T: s.ta, note: `${A1(s.Ia)}, ${fi(s.ta)} s` }
  const b: Named = { name: 'Vastus B', R: s.R, I: s.Ib, T, note: `${A1(s.Ib)}, ${T ? `${fi(T, T % 1 ? 1 : 0)} s` : '? s'}` }
  const tested = s.ran[0] === t
  return (
    <>
      <Pair key={T} a={a} b={b} tmax={Math.max(150, s.ta, T)} max={Math.max(3000, Math.ceil(heat(b) / 1000) * 1000)} disabled={!T} tested={solved || tested} onEnd={() => T && set({ ran: [T] })} />
      {!T && <p className="muted small">Laske ensin aika vastukselle B. Sitten voit testata sen.</p>}
      <Fixed items={[`kummankin resistanssi ${fi(s.R)} Ω`, `vastus A: ${A1(s.Ia)}, ${fi(s.ta)} s`, `vastus B: ${A1(s.Ib)}`]} />
      <Quick />
    </>
  )
}

const long = step<Long>({
  text: 'Vastukset A ja B ovat samanlaisia, mutta niissä kulkee eri virta. Vastuksen A aika on valmiiksi valittu. Vesi lämpenee yhtä paljon, kun vastukset luovuttavat yhtä paljon energiaa.',
  start: { R: 10, Ia: 1, Ib: 2, ta: 120, t: '', ran: [] },
  tasks: [
    { text: 'Laske, kuinka kauan vastuksen B pitää olla päällä, jotta molemmat lasit lämpenevät yhtä paljon.', key: 't', unit: 's' },
    { text: 'Testaa: aja koe.', done: (s) => s.ran[0] === typed(s) },
  ],
  Scene: LongScene,
  hint: 'Laske ensin vastuksen A teho ja energia. Laske sitten vastuksen B teho. Kuinka monta sekuntia se tarvitsee samaan energiaan?',
  check: (s) => {
    const right = timeB(s)
    const [Ea, Pb] = [power({ R: s.R, I: s.Ia }) * s.ta, power({ R: s.R, I: s.Ib })]
    const v = wrongNumber(s.t, right, right * 0.02, {
      at: 't',
      unit: 's',
      empty: `Laske ensin, kuinka paljon energiaa vastus A luovuttaa, kun se on päällä ${fi(s.ta)} s.`,
      far: `Vastus A luovuttaa ${J(Ea)}. Vastuksen B teho on ${W(Pb)}.`,
      usual: [
        [(s.ta * s.Ia) / s.Ib, 'Laskit, että teho kasvaa yhtä paljon kuin virta. Teho riippuu kuitenkin virran **neliöstä**.'],
        [s.ta * (s.Ib / s.Ia) ** 2, 'Vastuksen B teho on suurempi. Tarvitseeko se samaan energiaan enemmän vai vähemmän aikaa?'],
        [(s.ta * s.Ib) / s.Ia, 'Vastuksen B teho on suurempi. Tarvitseeko se samaan energiaan enemmän vai vähemmän aikaa?'],
        [s.ta, 'Samassa ajassa vastus B luovuttaa enemmän energiaa, koska sen teho on suurempi.'],
      ],
    })
    if (v) {
      const t = typed(s)
      return s.ran[0] === t ? { ...v, say: `Vastus A luovutti ${J(Ea)} ja vastus B ${J(Pb * t)}. ${v.say}` } : v
    }
    if (s.ran[0] !== typed(s)) return { ok: false, say: 'Aika on hyvä. Aja koe loppuun asti ja vertaa lämpömittareita.' }
    return { ok: true, say: `Kumpikin luovutti ${J(Ea)}, ja vesi lämpeni ${fi(warmer(Ea, MASS), 1)} astetta.` }
  },
  solve: (s) => ({ ...s, t: fi(timeB(s)), ran: [timeB(s)] }),
  vary: (n) => [{ R: 10, Ia: 1, Ib: 3, ta: 90 }, { R: 5, Ia: 2, Ib: 4, ta: 100 }, { R: 8, Ia: 1, Ib: 1.5, ta: 90 }][(n - 1) % 3],
  after: (s) => {
    const [Pa, Pb] = [power({ R: s.R, I: s.Ia }), power({ R: s.R, I: s.Ib })]
    return `Yhdistä kaksi asiaa: teho $P=RI^2$ ja energia $E=Pt$.\n\n$$E_A=${tex(Pa)}\\ \\mathrm W\\cdot${tex(s.ta)}\\ \\mathrm s=${tex(Pa * s.ta)}\\ \\mathrm J$$\n\n$$t_B=\\frac{E_A}{P_B}=\\frac{${tex(Pa * s.ta)}\\ \\mathrm J}{${tex(Pb)}\\ \\mathrm W}=${tex(timeB(s))}\\ \\mathrm s$$\n\nKun virta on ${times(s.Ib / s.Ia)}-kertainen, teho on ${times((s.Ib / s.Ia) ** 2)}-kertainen. Siksi sama energia saadaan ${times((s.Ib / s.Ia) ** 2)} kertaa lyhyemmässä ajassa.`
  },
  limits: { R: [1, 20], Ia: [0.5, 5], Ib: [0.5, 5], ta: [1, 300] },
})

// ------------------------------------------------------------------ the end
type Free = { Ra: number; Ia: number; ta: number; Rb: number; Ib: number; tb: number }
function FreeScene({ s, set }: SceneProps<Free>) {
  const a: Named = { name: 'Vastus A', R: s.Ra, I: s.Ia, T: s.ta, note: `${A1(s.Ia)}, ${fi(s.Ra)} Ω` }
  const b: Named = { name: 'Vastus B', R: s.Rb, I: s.Ib, T: s.tb, note: `${A1(s.Ib)}, ${fi(s.Rb)} Ω` }
  const one = (key: keyof Free, label: string, sym: string, unit: string, min: number, max: number, by = 1, digits = 0) => (
    <Slider key={key} label={label} sym={sym} unit={unit} value={s[key]} min={min} max={max} step={by} digits={digits} onLive={(x) => set({ [key]: x }, true)} onDone={(x) => set({ [key]: x })} />
  )
  return (
    <>
      <Pair key={Object.values(s).join(' ')} a={a} b={b} tmax={150} max={Math.max(3000, Math.ceil(Math.max(heat(a), heat(b)) / 1000) * 1000)} tested={false} onEnd={() => {}} />
      <div className="sim-sliders">
        {one('Ia', 'A: virta', 'I', 'A', 0.5, 3, 0.5, 1)}
        {one('Ib', 'B: virta', 'I', 'A', 0.5, 3, 0.5, 1)}
        {one('Ra', 'A: resistanssi', 'R', 'Ω', 1, 20)}
        {one('Rb', 'B: resistanssi', 'R', 'Ω', 1, 20)}
        {one('ta', 'A: aika', 't', 's', 0, 150, 5)}
        {one('tb', 'B: aika', 't', 's', 0, 150, 5)}
      </div>
      <Quick />
    </>
  )
}

const lesson: Lesson = {
  terms: TERMS['fy6-lampo'],
  steps: { teho: watt, energia: same, nelio: twice, kuvaaja: read, johto: cord, aika: long },
  free: {
    text: 'Muuta kummankin vastuksen virtaa, resistanssia ja aikaa. Kokeile: miten saat saman energian, jos resistanssi kaksinkertaistuu?',
    start: { Ra: 10, Ia: 1, ta: 100, Rb: 5, Ib: 2, tb: 50 },
    Scene: FreeScene,
  },
  remember: [
    'Teho on energiaa sekunnissa: $P=UI$. 1 W = 1 J/s.',
    'Energia on teho kertaa aika: $E=Pt$. Muuta aika sekunneiksi.',
    'Joulen laki: $P=RI^2$. Kun virta kaksinkertaistuu, lämpöteho nelinkertaistuu.',
    'Kun virta on sama, eniten lämpenee se osa, jonka resistanssi on suurin.',
  ],
  limits: 'Kaikki lämpö jää veteen: lasi ja ilma eivät lämpene. Vastuksen resistanssi ei muutu, vaikka vastus lämpenee. Johtojen arvot on valittu niin, että ero näkyy hyvin.',
}
export default lesson
