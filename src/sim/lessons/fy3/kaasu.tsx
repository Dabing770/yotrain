import { about, fi, near, num, tex } from '../../format'
import { lineOf } from '../../physics/fit'
import { along, gauge, pressureOf, reaches, refit, sky, swollen, type Way } from '../../physics/gaslaw'
import { R } from '../../physics/heatwork'
import { celsius, kelvin } from '../../physics/state'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, moves, Readings, RunBar, Slider, Toggle } from '../../player/Controls'
import { curve } from '../../player/Svg'
import { useRun } from '../../player/useRun'
import { MeasurePlot, Record } from '../../scenes/bench'
import { Cylinder } from '../../scenes/gas'
import { BalloonView, BathBottle, SkyBalloon, Syringe, Tyre } from '../../scenes/gaslaw'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

// ------------------------------------------------------------------ 1 · less room, more pressure
type Push = { V0: number; V: number; list: { V: number; p: number }[]; axis: 'V' | '1/V'; guess: string; p: string; keep: string }
const ASK = 15
const press = (s: Pick<Push, 'V0'>, V: number) => (101 * s.V0) / V
function PushScene({ s, set, solved }: SceneProps<Push>) {
  const p = press(s, s.V)
  const flip = s.axis === '1/V'
  const at = (V: number) => (flip ? 100 / V : V)
  return (
    <>
      <Syringe V={s.V} p={p} pmax={300} label={`Suljettu ruisku. Ilman tilavuus on ${fi(s.V)} millilitraa ja paine ${fi(p)} kilopascalia.`} />
      <Slider label="Ilman tilavuus" sym="V" unit="ml" value={s.V} min={24} max={s.V0} step={1} nudge={4} disabled={!s.guess && !solved} {...moves(set, 'V')} />
      <Record list={s.list} now={{ V: s.V, p: Math.round(p) }} by="V" set={(list) => set({ list })} disabled={solved || !s.guess} />
      <MeasurePlot
        x={flip ? { max: 5, sym: '1/V', unit: '1/dl', ticks: [0, 1, 2, 3, 4, 5] } : { max: 70, sym: 'V', unit: 'ml', ticks: [0, 10, 20, 30, 40, 50, 60, 70] }}
        y={{ max: 400, sym: 'p', unit: 'kPa', ticks: [0, 100, 200, 300, 400] }}
        points={s.list.map((x) => [at(x.V), x.p])}
        cursor={[at(s.V), p]}
        height={250}
        label={`Kuvaaja: paine ${flip ? 'tilavuuden käänteisarvon' : 'tilavuuden'} funktiona. Mittauksia on ${s.list.length}.`}
      >
        {(X, Y) => solved && <path className="line fit" d={flip ? `M${X(0)} ${Y(0)}L${X(400 / (1.01 * s.V0))} ${Y(400)}` : curve((V) => press(s, V), press(s, 1) / 400, 70, X, Y)} />}
      </MeasurePlot>
      <div className="sim-row spread">
        <Toggle
          label="Vaaka-akseli"
          value={s.axis}
          options={[
            ['V', 'tilavuus V'],
            ['1/V', 'käänteisarvo 1/V'],
          ]}
          onPick={(axis) => set({ axis })}
        />
      </div>
      <Fixed items={[`alussa ${fi(s.V0)} ml ja 101 kPa`, 'lämpötila 20 °C koko ajan']} />
    </>
  )
}
const push = step<Push>({
  text: 'Ruiskun pää on kiinni, joten ilma ei pääse ulos. Puristat hitaasti. Silloin ilma ehtii luovuttaa lämpöä, ja sen lämpötila pysyy samana. Muutos on [[isoterminen]].',
  start: { V0: 60, V: 60, list: [], axis: 'V', guess: '', p: '', keep: '' },
  tasks: [
    {
      text: 'Ennusta: tilavuus puolittuu. Mitä paineelle tapahtuu?',
      key: 'guess',
      options: [
        ['half', 'Se puolittuu.'],
        ['twice', 'Se kaksinkertaistuu.'],
        ['same', 'Se pysyy samana.'],
      ],
      lock: (s) => s.list.length > 0,
    },
    { text: 'Tallenna paine ainakin neljällä eri tilavuudella.', done: (s) => s.list.length >= 4 },
    { text: 'Laske paine, kun tilavuus on 15 ml. Niin pieneksi et jaksa puristaa.', key: 'p', unit: 'kPa' },
    {
      text: 'Mikä pysyy samana kaikissa mittauksissa?',
      key: 'keep',
      options: [
        ['product', 'tulo p · V'],
        ['ratio', 'osamäärä p : V'],
        ['sum', 'summa p + V'],
      ],
    },
  ],
  Scene: PushScene,
  hint: 'Kerro jokaisessa mittauksessa paine tilavuudella. Mitä huomaat?',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (s.list.length < 4) return { ok: false, say: `${s.list.length ? `Mittauksia on ${s.list.length}.` : 'Mittauksia ei ole vielä.'} Muuta tilavuutta ja tallenna.` }
    const p = press(s, ASK)
    return (
      first(
        wrongNumber(s.p, p, p * 0.02, {
          at: 'p',
          unit: 'kPa',
          empty: `Alussa tilavuus on ${fi(s.V0)} ml ja paine 101 kPa. Kuinka moninkertainen paine on, kun tilavuus on 15 ml?`,
          far: 'Kerro alkupaine alkutilavuudella ja jaa 15 millilitralla.',
          usual: [
            [(101 * ASK) / s.V0, 'Tämä on pienempi kuin alkupaine. Kasvaako vai pieneneekö paine, kun tila pienenee?', 1],
            [101 + (s.V0 - ASK), 'Paine ei kasva yhtä monta yksikköä kuin tilavuus pienenee. Laske pV.', 2],
          ],
        }),
        wrongChoice(s.keep, 'product', { at: 'keep', empty: 'Laske kahdesta mittauksesta p · V.', wrong: { ratio: 'Laske p : V kahdesta mittauksesta. Ovatko ne yhtä suuret?', sum: 'Laske p + V kahdesta mittauksesta. Ovatko ne yhtä suuret?' } }),
      ) ?? { ok: true, say: `Tulo pV pysyy samana. Kun tilavuus on 15 ml, paine on noin ${fi(p)} kPa.${s.guess === 'twice' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, V: 24, list: [24, 32, 40, s.V0].map((V) => ({ V, p: Math.round(press(s, V)) })), guess: s.guess || 'twice', p: fi(press(s, ASK)), keep: 'product' }),
  vary: (n) => [{ V0: 54, V: 54 }, { V0: 48, V: 48 }, { V0: 57, V: 57 }][(n - 1) % 3],
  after: (s) =>
    `$$p_1V_1=p_2V_2$$\n\n$$p_2=\\frac{101\\ \\mathrm{kPa}\\cdot${tex(s.V0)}\\ \\mathrm{ml}}{15\\ \\mathrm{ml}}\\approx${tex(press(s, ASK))}\\ \\mathrm{kPa}$$\n\nPienessä tilassa hiukkaset osuvat seiniin useammin. Siksi paine kasvaa.\n\nPaine on **kääntäen verrannollinen** tilavuuteen. Kun vaaka-akselilla on $\\frac1V$, pisteet ovat suoralla, joka kulkee origon kautta.\n\nJos puristat nopeasti, ilma lämpenee. Silloin tämä laki ei päde.`,
  limits: { V0: [24, 60], V: [24, 60] },
})

// ------------------------------------------------------------------ 2 · where would the pressure end?
type Bottle = { T: number; list: { T: number; p: number }[]; long: boolean; guess: string; zero: string; p: string }
const HOT = 200
const LAST = 95
/** where the line through the measurements meets the axis, °C */
const crossing = (list: Bottle['list']) => {
  const { k, b } = lineOf(list.map((x) => [celsius(x.T), x.p]))
  return -b / k
}
const wideEnough = (list: Bottle['list']) => list.length >= 4 && list[list.length - 1].T - list[0].T >= 60
function BottleScene({ s, set, solved }: SceneProps<Bottle>) {
  const p = gauge(s.T)
  const enough = wideEnough(s.list)
  const fit = enough ? lineOf(s.list.map((x) => [celsius(x.T), x.p])) : null
  const far = s.long && enough
  return (
    <>
      <BathBottle T={s.T} p={p} label={`Suljettu teräspullo vesihauteessa. Lämpötila on ${fi(celsius(s.T))} astetta ja paine ${fi(p, 1)} kilopascalia.`} />
      <Slider label="Lämpötila" sym="t" unit="°C" value={Math.round(celsius(s.T))} min={0} max={LAST} step={5} nudge={10} disabled={!s.guess && !solved} onLive={(t) => set({ T: kelvin(t) }, true)} onDone={(t) => set({ T: kelvin(t) })} />
      <Record list={s.list} now={{ T: s.T, p }} by="T" set={(list) => set({ list })} disabled={solved || !s.guess} />
      <MeasurePlot
        x={far ? { min: -300, max: 100, sym: 't', unit: '°C', ticks: [-300, -200, -100, 0, 100] } : { min: 0, max: 100, sym: 't', unit: '°C', ticks: [0, 20, 40, 60, 80, 100] }}
        y={{ max: 150, sym: 'p', unit: 'kPa', ticks: [0, 50, 100, 150] }}
        points={s.list.map((x) => [celsius(x.T), x.p])}
        height={250}
        label={`Kuvaaja: paine lämpötilan funktiona. Mittauksia on ${s.list.length}.${far ? ` Suora jatkuu nollaan asti. Se leikkaa akselin kohdassa ${fi(crossing(s.list))} astetta.` : ''}`}
      >
        {(X, Y) => (
          <>
            {!far && <circle className="dot read" cx={X(celsius(s.T))} cy={Y(p)} r={6.5} />}
            {fit && (far ? <path className="line fit" d={`M${X(-fit.b / fit.k)} ${Y(0)}L${X(100)} ${Y(fit.k * 100 + fit.b)}`} /> : <path className="line fit" d={`M${X(0)} ${Y(fit.b)}L${X(100)} ${Y(fit.k * 100 + fit.b)}`} />)}
            {far && (
              <>
                <circle className="dot read" cx={X(crossing(s.list))} cy={Y(0)} r={6.5} />
                <text className="sim-small strong" x={X(crossing(s.list)) + 28} y={Y(0) - 7}>
                  {fi(crossing(s.list))} °C
                </text>
              </>
            )}
          </>
        )}
      </MeasurePlot>
      <div className="sim-row spread">
        <Toggle
          label="Suora"
          value={s.long ? 'long' : 'short'}
          options={[
            ['short', 'mittausalue'],
            ['long', 'jatka suoraa'],
          ]}
          disabled={!enough}
          onPick={(x) => set({ long: x === 'long' })}
        />
      </div>
      {!enough && <p className="muted small">Suoran voi jatkaa, kun mittauksia on neljä ja ne ovat vähintään 60 asteen alueella.</p>}
    </>
  )
}
const bottle = step<Bottle>({
  text: 'Teräspullo on suljettu, joten kaasun tilavuus ei muutu. Muutos on [[isokoorinen]]. Mittaa paine eri lämpötiloissa.',
  start: { T: kelvin(20), list: [], long: false, guess: '', zero: '', p: '' },
  tasks: [
    {
      text: 'Ennusta: lämpötila nousee 20 asteesta 40 asteeseen. Kaksinkertaistuuko paine?',
      key: 'guess',
      options: [
        ['yes', 'Kyllä.'],
        ['little', 'Ei, se kasvaa vain vähän.'],
        ['none', 'Ei, se ei muutu.'],
      ],
      lock: (s) => s.list.length > 0,
    },
    { text: 'Tallenna paine ainakin neljässä lämpötilassa. Käytä koko aluetta.', done: (s) => wideEnough(s.list) },
    { text: 'Jatka suoraa. Missä lämpötilassa paine olisi nolla?', key: 'zero', unit: '°C' },
    { text: 'Pullossa on 101 kPa, kun lämpötila on 20 °C. Laske paine lämpötilassa 200 °C.', key: 'p', unit: 'kPa' },
  ],
  Scene: BottleScene,
  hint: 'Paine on suoraan verrannollinen lämpötilaan kelvineinä. Muunna molemmat lämpötilat: T = t + 273.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!wideEnough(s.list)) return { ok: false, say: s.list.length < 4 ? `${s.list.length ? `Mittauksia on ${s.list.length}.` : 'Mittauksia ei ole vielä.'} Muuta lämpötilaa ja tallenna.` : 'Mittaukset ovat lähellä toisiaan. Mittaa myös kylmempänä tai kuumempana.' }
    const own = crossing(s.list)
    const p = (101 * kelvin(HOT)) / kelvin(20)
    return (
      first(
        !near(num(s.zero, '°C'), own, 8) &&
          wrongNumber(s.zero, -273, 14, {
            at: 'zero',
            unit: '°C',
            empty: 'Valitse kuvaajan alta ”jatka suoraa”. Missä kohdassa suora kohtaa vaaka-akselin?',
            far: 'Lue kohta, jossa suora kohtaa vaaka-akselin. Paine on siinä 0 kPa.',
            usual: [
              [273, 'Lukuarvo on oikein, mutta kummalla puolella nollaa kohta on?', 14],
              [0, 'Mittasit paineen 0 °C:ssa. Oliko se nolla?', 3],
            ],
          }),
        wrongNumber(s.p, p, p * 0.02, {
          at: 'p',
          unit: 'kPa',
          empty: 'Muunna lämpötilat kelvineiksi: 20 °C on 293 K. Paljonko 200 °C on?',
          far: 'Kerro 101 kPa lämpötilojen suhteella. Käytä kelvinejä.',
          usual: [
            [(101 * HOT) / 20, 'Käytit celsiusasteita. Muunna lämpötilat kelvineiksi.', 20],
            [(101 * kelvin(20)) / kelvin(HOT), 'Tämä on pienempi kuin 101 kPa. Kasvaako vai pieneneekö paine, kun kaasu lämpenee?', 2],
            [101 + 180, 'Paine ei kasva yhtä monta yksikköä kuin lämpötila. Käytä kelvinlämpötilojen suhdetta.', 2],
          ],
        }),
      ) ?? { ok: true, say: `Suora kohtaa akselin kohdassa ${fi(own)} °C. Taulukkoarvo on −273 °C. Lämpötilassa 200 °C paine on noin ${fi(p)} kPa.${s.guess === 'little' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => {
    const list = [0, 30, 60, 95].map((t) => ({ T: kelvin(t), p: gauge(kelvin(t)) }))
    return { ...s, T: kelvin(95), list, long: true, guess: s.guess || 'little', zero: fi(crossing(list)), p: fi((101 * kelvin(HOT)) / kelvin(20)) }
  },
  after:
    '$$\\frac{p_1}{T_1}=\\frac{p_2}{T_2}$$\n\n$$p_2=101\\ \\mathrm{kPa}\\cdot\\frac{473\\ \\mathrm K}{293\\ \\mathrm K}\\approx163\\ \\mathrm{kPa}$$\n\nKun lämpötila nousee 20 °C → 40 °C, se kasvaa kelvineinä 293 K → 313 K. Se on vain 7 %. Siksi painekin kasvaa vain 7 %.\n\nSuoran ja akselin leikkauspiste on [[absoluuttinen nollapiste]], −273 °C eli 0 K. Kaasu ei kuitenkaan noudata suoraa loppuun asti: se muuttuu ensin nesteeksi.\n\nMittaustulos ei ole tarkka, koska suora jatkuu kauas mittausalueen ulkopuolelle. Pieni virhe suoran suunnassa kasvaa silloin suureksi.',
  limits: { T: [kelvin(0), kelvin(LAST)] },
})

// ------------------------------------------------------------------ 3 · a balloon in the cold
type Balloon = { V0: number; cold: number; T: number; seen: boolean; V: string; share: string; why: string }
const sizeAt = (s: Pick<Balloon, 'V0'>, t: number) => (s.V0 * kelvin(t)) / kelvin(20)
function BalloonScene({ s, set, solved }: SceneProps<Balloon>) {
  const t = Math.round(celsius(s.T))
  const V = sizeAt(s, t)
  const known = solved || about(num(s.V, 'l'), sizeAt(s, s.cold), 0.02)
  return (
    <>
      <BalloonView V={V} from={s.V0} most={4} T={s.T} hidden={!known} label={`Ilmapallo. Ilman lämpötila on ${fi(t)} astetta.${known ? ` Pallon tilavuus on ${fi(V, 2)} litraa.` : ''} Katkoviiva näyttää, kuinka suuri pallo oli sisällä.`} />
      <Slider label="Pallon lämpötila" sym="t" unit="°C" value={t} min={-40} max={40} step={1} nudge={5} disabled={!known} onLive={(x) => set({ T: kelvin(x) }, true)} onDone={(x) => set({ T: kelvin(x), seen: s.seen || Math.abs(x - s.cold) < 1.5 })} />
      <Readings items={[{ label: 'Tilavuus', value: known ? `${fi(V, 2)} l` : '? l' }]} />
      <Fixed items={[`sisällä ${fi(s.V0, 1)} l, 20 °C`, `ulkona ${fi(s.cold)} °C`]} />
      {!known && <p className="muted small">Laske ensin tilavuus. Sitten voit viedä pallon ulos ja tarkistaa.</p>}
    </>
  )
}
const balloon = step<Balloon>({
  text: 'Pallo täytetään sisällä, 20 asteessa. Sitten se viedään pakkaseen. Pallon kuori on joustava, joten paine pallossa on lähes sama kuin ulkona. Muutos on [[isobaarinen]]: paine ei muutu.',
  start: { V0: 2.4, cold: -30, T: kelvin(20), seen: false, V: '', share: '', why: '' },
  tasks: [
    { text: 'Laske pallon tilavuus ulkona.', key: 'V', unit: 'l' },
    { text: 'Vie pallo ulos: säädä ulkoilman lämpötila ja tarkista.', done: (s) => s.seen },
    {
      text: 'Kuinka monta prosenttia tilavuus pienenee?',
      key: 'share',
      options: [
        ['p17', 'alle 25 %'],
        ['p50', 'noin 50 %'],
        ['p100', 'yli 100 %'],
      ],
    },
    {
      text: 'Miksi pallo pienenee?',
      key: 'why',
      options: [
        ['slow', 'Hiukkaset liikkuvat hitaammin, ja ulkoilma painaa kuoren pienemmäksi.'],
        ['shrink', 'Hiukkaset itse pienenevät.'],
        ['leak', 'Hiukkasia katoaa.'],
      ],
    },
  ],
  Scene: BalloonScene,
  hint: 'Kun paine ei muutu, V : T on vakio. Muunna lämpötilat kelvineiksi.',
  check: (s) => {
    const V = sizeAt(s, s.cold)
    return (
      first(
        wrongNumber(s.V, V, V * 0.02, {
          at: 'V',
          unit: 'l',
          empty: `Muunna ensin lämpötilat kelvineiksi: ${fi(s.cold)} °C on ${fi(kelvin(s.cold))} K.`,
          far: `Kerro ${fi(s.V0, 1)} l lämpötilojen suhteella ${fi(kelvin(s.cold))} : 293.`,
          usual: [
            [(s.V0 * kelvin(20)) / kelvin(s.cold), 'Tilavuus kasvoi. Meneekö pallo kylmään vai lämpimään?', 0.03],
            [s.V0 - V, 'Tämä on muutos. Kuinka suuri pallo on ulkona?', 0.02],
          ],
        }),
        !s.seen && { ok: false, say: `Laskit oikein. Säädä nyt lämpötilaksi ${fi(s.cold)} °C ja vertaa pallon kokoa.` },
        wrongChoice(s.share, 'p17', { at: 'share', empty: `Vertaa: alussa ${fi(s.V0, 1)} l, ulkona ${fi(V, 2)} l.`, wrong: { p50: `Puolet alkutilavuudesta olisi ${fi(s.V0 / 2, 1)} l. Onko pallo niin pieni?`, p100: 'Jos tilavuus pienenisi 100 %, pallosta ei jäisi mitään. Laske suhde kelvineillä.' } }),
        wrongChoice(s.why, 'slow', { at: 'why', empty: 'Mitä hiukkasten nopeudelle tapahtuu kylmässä?', wrong: { shrink: 'Hiukkasten koko ei muutu. Mitä muuta lämpötila muuttaa?', leak: 'Pallo on suljettu. Lämmitä pallo takaisin: palaako sen koko?' } }),
      ) ?? { ok: true, say: `Pallon tilavuus on ulkona noin ${fi(V, 2)} l. Se pienenee ${fi((1 - V / s.V0) * 100)} %.` }
    )
  },
  solve: (s) => ({ ...s, T: kelvin(s.cold), seen: true, V: fi(sizeAt(s, s.cold), 2), share: 'p17', why: 'slow' }),
  vary: (n) => [{ V0: 3.2, cold: -25 }, { V0: 2.8, cold: -35 }, { V0: 3.6, cold: -20 }][(n - 1) % 3],
  after: (s) =>
    `$$\\frac{V_1}{T_1}=\\frac{V_2}{T_2}$$\n\n$$V_2=${tex(s.V0, 1)}\\ \\mathrm l\\cdot\\frac{${tex(kelvin(s.cold))}\\ \\mathrm K}{293\\ \\mathrm K}\\approx${tex(sizeAt(s, s.cold), 2)}\\ \\mathrm l$$\n\nVaro virhettä: celsiusasteilla saisit ${fi(s.V0, 1)} · (${fi(s.cold)}) : 20. Tulos olisi negatiivinen tilavuus. Kaasulaeissa käytetään aina kelvinejä.\n\nHiukkasten määrä ei muutu. Kun pallo tuodaan takaisin sisään, se on yhtä suuri kuin alussa.`,
  limits: { V0: [0.5, 4], cold: [-40, 10], T: [kelvin(-40), kelvin(40)] },
})

// ------------------------------------------------------------------ 4 · reading a pV diagram
type Chart = { ways: Way[]; p1: number; V1: number; now: number; ran: number[]; ter: string; koo: string; W: string }
const LETTERS = ['a', 'b', 'c']
const TEN = 10
function ChartScene({ s, set, solved }: SceneProps<Chart>) {
  const done = s.ran.includes(s.now)
  const run = useRun({ end: TEN, at: done ? TEN : 0, rate: 2, onEnd: () => !done && set({ ran: [...s.ran, s.now].sort() }) })
  const from = { p: s.p1 * 1000, V: s.V1 / 1000, T: 300 }
  const way = s.ways[s.now]
  const x = along(way, run.t / TEN, from)
  const Vmax = s.V1 * 2.5
  return (
    <>
      <div className="sim-two even">
        <Cylinder
          fill={(x.V * 1000) / Vmax}
          T={x.T}
          p={x.p}
          pmax={s.p1 * 2.5}
          pinned={way === 'koo'}
          under={way === 'ter' ? undefined : 'flame'}
          push={way === 'ter' ? 'up' : undefined}
          tmin={200}
          tmax={700}
          by={100}
          celsius={false}
          kelvins
          height={300}
          label={`Kaasu sylinterissä. Tilavuus ${fi(x.V * 1000, 1)} litraa, paine ${fi(x.p / 1000)} kilopascalia, lämpötila ${fi(x.T)} kelviniä.`}
        />
        <MeasurePlot x={{ max: Vmax, sym: 'V', unit: 'l' }} y={{ max: s.p1 * 2.5, sym: 'p', unit: 'kPa' }} height={300} label={`pV-kuvaaja. Muutos ${LETTERS[s.now]} on nyt pisteessä ${fi(x.V * 1000, 1)} litraa ja ${fi(x.p / 1000)} kilopascalia.`}>
          {(X, Y) => (
            <>
              {solved && <path className="use" d={`M${X(s.V1)} ${Y(0)}V${Y(s.p1)}H${X(s.V1 * 2)}V${Y(0)}z`} />}
              {s.ways.map((w, i) => {
                const u = i === s.now ? run.t / TEN : s.ran.includes(i) ? 1 : 0
                if (u <= 0) return null
                const pts = Array.from({ length: 25 }, (_, k) => along(w, (u * k) / 24, from))
                const end = along(w, 1, from)
                return (
                  <g key={w}>
                    <path className={`line ${i === s.now ? 'fit' : 'need'}`} d={pts.map((q, k) => `${k ? 'L' : 'M'}${X(q.V * 1000).toFixed(1)} ${Y(q.p / 1000).toFixed(1)}`).join('')} />
                    {u >= 1 && (
                      <text className="sim-small strong" x={X(end.V * 1000) + (w === 'koo' ? 0 : 9)} y={Y(end.p / 1000) + (w === 'koo' ? -10 : 5)} textAnchor={w === 'koo' ? 'middle' : 'start'}>
                        {LETTERS[i]}
                      </text>
                    )}
                  </g>
                )
              })}
              <circle className="dot" cx={X(s.V1)} cy={Y(s.p1)} r={5} />
              <circle className="dot read" cx={X(x.V * 1000)} cy={Y(x.p / 1000)} r={6.5} />
            </>
          )}
        </MeasurePlot>
      </div>
      <RunBar run={{ ...run, rate: run.rate / 2, setRate: (r) => run.setRate(r * 2) }} step={1} digits={0} />
      <div className="sim-row spread">
        <Toggle label="Tilanmuutos" value={String(s.now)} options={LETTERS.map((k, i) => [String(i), `muutos ${k}`])} onPick={(i) => set({ now: Number(i) })} />
      </div>
      <Fixed items={[`alussa ${fi(s.V1, 1)} l, ${fi(s.p1)} kPa, 300 K`]} />
    </>
  )
}
const pick = (s: Chart, w: Way) => LETTERS[s.ways.indexOf(w)]
const chart = step<Chart>({
  text: 'Sama kaasu lähtee samasta alkutilasta kolmella eri tavalla. Aja jokainen muutos ja katso, mikä suure pysyy samana. $pV$-kuvaaja näyttää paineen ja tilavuuden.',
  start: { ways: ['bar', 'koo', 'ter'], p1: 100, V1: 2, now: 0, ran: [], ter: '', koo: '', W: '' },
  tasks: [
    { text: 'Aja muutokset a, b ja c loppuun.', done: (s) => s.ran.length === 3 },
    {
      text: 'Mikä muutos on isoterminen?',
      key: 'ter',
      options: LETTERS.map((k) => [k, k] as [string, string]),
    },
    {
      text: 'Mikä muutos on isokoorinen?',
      key: 'koo',
      options: LETTERS.map((k) => [k, k] as [string, string]),
    },
    { text: 'Kuinka paljon työtä kaasu tekee isobaarisessa muutoksessa? Käytä kaavaa W = pΔV.', key: 'W', unit: 'J' },
  ],
  Scene: ChartScene,
  hint: 'Katso mittareita muutoksen aikana. Isoterminen: lämpötila sama. Isokoorinen: tilavuus sama. Isobaarinen: paine sama.',
  check: (s) => {
    if (s.ran.length < 3) return { ok: false, say: `${s.ran.length ? `Olet ajanut ${s.ran.length === 1 ? 'yhden muutoksen' : 'kaksi muutosta'}.` : 'Valitse muutos a ja käynnistä koe.'} Aja kaikki kolme loppuun.` }
    const W = s.p1 * s.V1
    const look = (what: string) => Object.fromEntries(LETTERS.map((k) => [k, `Valitse tämä muutos ja aja se uudelleen. Pysyykö ${what} samana?`]))
    return (
      first(
        wrongChoice(s.ter, pick(s, 'ter'), { at: 'ter', empty: 'Missä muutoksessa lämpömittari ei liiku?', wrong: look('lämpötila') }),
        wrongChoice(s.koo, pick(s, 'koo'), { at: 'koo', empty: 'Missä muutoksessa mäntä ei liiku?', wrong: look('tilavuus') }),
        wrongNumber(s.W, W, W * 0.02, {
          at: 'W',
          unit: 'J',
          empty: 'Kuinka monta litraa tilavuus kasvaa isobaarisessa muutoksessa? Muunna litrat kuutiometreiksi.',
          far: `Kerro paine ${fi(s.p1)} 000 Pa tilavuuden muutoksella ${fi(s.V1 / 1000, 4)} m³.`,
          usual: [
            [2 * W, 'Käytit lopputilavuutta. Kaavassa on tilavuuden **muutos**.', W * 0.02],
            [W * 1000, 'Tarkista yksiköt: paine pascaleina ja tilavuus kuutiometreinä.', W * 20],
            [W / 1000, 'Tämä on kilojouleina. Kirjoita vastaus jouleina.', W / 50000],
          ],
        }),
      ) ?? { ok: true, say: `Muutos ${pick(s, 'bar')} on isobaarinen, ${pick(s, 'koo')} isokoorinen ja ${pick(s, 'ter')} isoterminen. Isobaarisessa muutoksessa kaasu tekee työtä ${fi(W)} J.` }
    )
  },
  solve: (s) => ({ ...s, now: s.ways.indexOf('bar'), ran: [0, 1, 2], ter: pick(s, 'ter'), koo: pick(s, 'koo'), W: fi(s.p1 * s.V1) }),
  vary: (n) => [
    { ways: ['ter', 'bar', 'koo'] as Way[], p1: 120, V1: 3 },
    { ways: ['koo', 'ter', 'bar'] as Way[], p1: 150, V1: 2 },
    { ways: ['ter', 'koo', 'bar'] as Way[], p1: 110, V1: 4 },
  ][(n - 1) % 3],
  after: (s) =>
    `- **Isobaarinen**: paine sama, vaakasuora jana.\n- **Isokoorinen**: tilavuus sama, pystysuora jana.\n- **Isoterminen**: lämpötila sama, laskeva käyrä.\n\nKaasun tekemä työ on kuvaajan ja vaaka-akselin väliin jäävä **pinta-ala**:\n\n$$W=p\\Delta V$$\n\n$$W=${tex(s.p1)}\\cdot10^3\\ \\mathrm{Pa}\\cdot${tex(s.V1 / 1000, 4)}\\ \\mathrm{m^3}=${tex(s.p1 * s.V1)}\\ \\mathrm J$$\n\nIsokoorisessa muutoksessa mäntä ei liiku. Silloin kaasu ei tee työtä, ja kaikki lämpö kasvattaa sisäenergiaa.`,
  limits: { p1: [50, 500], V1: [0.5, 10], now: [0, 2] },
})

// ------------------------------------------------------------------ 5 · how much air is there in a tyre?
type Wheel = { V: number; over: number; t: number; hot: number; T: number; seen: boolean; p: string; n: string; after: string }
const AIR = 101
const amount = (s: Wheel) => ((s.over + AIR) * 1000 * (s.V / 1000)) / (R * kelvin(s.t))
const shows = (s: Wheel, t: number) => ((s.over + AIR) * kelvin(t)) / kelvin(s.t) - AIR
function WheelScene({ s, set, solved }: SceneProps<Wheel>) {
  const t = Math.round(celsius(s.T))
  const known = solved || about(num(s.after, 'kPa'), shows(s, s.hot), 0.03)
  return (
    <>
      <Tyre T={s.T} over={shows(s, t)} hidden={!known && t !== s.t} label={`Auton rengas ja painemittari. Renkaan ilma on ${fi(t)} astetta. ${known || t === s.t ? `Mittari näyttää ${fi(shows(s, t))} kilopascalia.` : ''}`} />
      <Slider label="Renkaan lämpötila" sym="t" unit="°C" value={t} min={s.t} max={70} step={1} nudge={5} disabled={!known} onLive={(x) => set({ T: kelvin(x) }, true)} onDone={(x) => set({ T: kelvin(x), seen: s.seen || Math.abs(x - s.hot) < 1.5 })} />
      <Fixed items={[`renkaan tilavuus ${fi(s.V)} l`, `mittari ${fi(s.over)} kPa, kun ilma on ${fi(s.t)} °C`, 'ilmanpaine 101 kPa', 'R = 8,31 J/(mol·K)']} />
      {!known && <p className="muted small">Laske ensin. Sitten voit ajaa renkaan kuumaksi ja tarkistaa.</p>}
    </>
  )
}
const wheel = step<Wheel>({
  text: 'Rengasmittari näyttää [[ylipaine|ylipaineen]]: kuinka paljon paine on suurempi kuin ulkona. Kaasulaeissa tarvitset koko paineen. [[ainemäärä|Ainemäärä]] $n$ saadaan tilanyhtälöstä $pV=nRT$.',
  start: { V: 40, over: 240, t: 15, hot: 50, T: kelvin(15), seen: false, p: '', n: '', after: '' },
  tasks: [
    { text: 'Mikä on renkaan ilman koko paine?', key: 'p', unit: 'kPa' },
    { text: 'Laske ilman ainemäärä.', key: 'n', unit: 'mol' },
    { text: 'Ajon jälkeen renkaan ilma on 50 °C. Tilavuus ei muutu. Mitä mittari näyttää?', key: 'after', unit: 'kPa' },
    { text: 'Lämmitä rengas 50 asteeseen ja tarkista mittarista.', done: (s) => s.seen },
  ],
  Scene: WheelScene,
  hint: 'Koko paine = ylipaine + ilmanpaine. Käytä sitä kaikissa laskuissa. Vähennä ilmanpaine vasta lopuksi.',
  check: (s) => {
    const p = s.over + AIR
    const n = amount(s)
    const g = shows(s, s.hot)
    return (
      first(
        wrongNumber(s.p, p, 2, {
          at: 'p',
          unit: 'kPa',
          empty: 'Mittari näyttää nollaa, kun rengas on tyhjä. Mikä paine renkaassa on silloin?',
          far: 'Lisää mittarin lukemaan ilmanpaine 101 kPa.',
          usual: [
            [s.over, 'Tämä on ylipaine. Rengas ei ole tyhjiössä: lisää ilmanpaine.', 1],
            [s.over - AIR, 'Vähensit ilmanpaineen. Onko koko paine suurempi vai pienempi kuin ylipaine?', 1],
          ],
        }),
        wrongNumber(s.n, n, n * 0.03, {
          at: 'n',
          unit: 'mol',
          empty: 'Ratkaise n = pV : (RT). Muunna paine pascaleiksi, tilavuus kuutiometreiksi ja lämpötila kelvineiksi.',
          far: `Laske ${fi(p)} 000 Pa · ${fi(s.V / 1000, 3)} m³ : (8,31 · ${fi(kelvin(s.t))}).`,
          usual: [
            [(s.over * s.V) / (R * kelvin(s.t)), 'Käytit ylipainetta. Kaavaan tarvitaan koko paine.', 0.06],
            [(p * s.V) / (R * s.t), 'Käytit celsiusasteita. Muunna lämpötila kelvineiksi.', 4],
            [n * 1000, 'Tarkista yksiköt: 1 l = 0,001 m³.', n * 30],
            [n / 1000, 'Tarkista yksiköt: 1 kPa = 1000 Pa.', n / 30000],
          ],
        }),
        wrongNumber(s.after, g, 5, {
          at: 'after',
          unit: 'kPa',
          empty: 'Laske ensin koko paine 50 asteessa: p : T on vakio. Vähennä sitten ilmanpaine.',
          far: `Koko paine on ${fi(p)} kPa · ${fi(kelvin(s.hot))} : ${fi(kelvin(s.t))}. Mittari näyttää siitä vain ylipaineen.`,
          usual: [
            [g + AIR, 'Tämä on koko paine. Mitä mittari näyttää?', 4],
            [(s.over * kelvin(s.hot)) / kelvin(s.t), 'Käytit laskussa ylipainetta. Laske koko paineella ja vähennä ilmanpaine lopuksi.', 4],
            [(s.over * s.hot) / s.t, 'Käytit celsiusasteita. Muunna lämpötilat kelvineiksi.', 10],
          ],
        }),
        !s.seen && { ok: false, say: 'Laskit oikein. Lämmitä nyt rengas 50 asteeseen ja katso mittaria.' },
      ) ?? { ok: true, say: `Renkaassa on ilmaa noin ${fi(n, 1)} mol. Kuumana mittari näyttää ${fi(g)} kPa.` }
    )
  },
  solve: (s) => ({ ...s, T: kelvin(s.hot), seen: true, p: fi(s.over + AIR), n: fi(amount(s), 1), after: fi(shows(s, s.hot)) }),
  vary: (n) => [{ V: 30, over: 260, t: 5, T: kelvin(5) }, { V: 45, over: 230, t: -10, T: kelvin(-10) }, { V: 35, over: 280, t: 20, T: kelvin(20) }][(n - 1) % 3],
  after: (s) => {
    const p = s.over + AIR
    return `$$n=\\frac{pV}{RT}$$\n\n$$n=\\frac{${tex(p)}\\cdot10^3\\cdot${tex(s.V / 1000, 3)}}{8{,}31\\cdot${tex(kelvin(s.t))}}\\ \\mathrm{mol}\\approx${tex(amount(s), 1)}\\ \\mathrm{mol}$$\n\nYksi mooli ilmaa painaa noin 29 g. Renkaassa on siis ilmaa noin ${fi(amount(s) * 29)} g.\n\n$$p_2=${tex(p)}\\ \\mathrm{kPa}\\cdot\\frac{${tex(kelvin(s.hot))}\\ \\mathrm K}{${tex(kelvin(s.t))}\\ \\mathrm K}\\approx${tex(shows(s, s.hot) + AIR)}\\ \\mathrm{kPa}$$\n\nMittari näyttää $${tex(shows(s, s.hot) + AIR)}-101\\approx${tex(shows(s, s.hot))}$ kPa. Siksi rengaspaine mitataan kylmistä renkaista.`
  },
  limits: { V: [5, 200], over: [50, 380], t: [-30, 30], hot: [31, 70], T: [kelvin(-30), kelvin(70)] },
})

// ------------------------------------------------------------------ 6 · why does a weather balloon burst?
type Sky = { V0: number; h: number; seen: boolean; guess: string; V: string; top: string }
const TWELVE = 12
const MOST = 40
function SkyScene({ s, set, solved }: SceneProps<Sky>) {
  const air = sky(s.h)
  const V = Math.min(MOST, swollen(s.V0, s.h))
  const known = solved || about(num(s.V, 'm³'), swollen(s.V0, TWELVE), 0.04)
  return (
    <>
      <SkyBalloon h={s.h} V={V} most={MOST} label={`Sääpallo ${fi(s.h, 1)} kilometrin korkeudella. ${known ? `Tilavuus on ${fi(V, 1)} kuutiometriä.` : ''}${V >= MOST ? ' Pallo puhkesi.' : ''}`} />
      <Slider label="Korkeus" sym="h" unit="km" value={s.h} min={0} max={known ? 25 : TWELVE} step={0.1} nudge={1} digits={1} disabled={!s.guess && !solved} onLive={(h) => set({ h }, true)} onDone={(h) => set({ h, seen: s.seen || Math.abs(h - TWELVE) < 0.05 })} />
      <Readings
        items={[
          { label: 'Ilmanpaine', value: `${fi(air.p / 1000, 1)} kPa` },
          { label: 'Lämpötila', value: `${fi(celsius(air.T))} °C` },
          { label: 'Tilavuus', value: known ? `${fi(V, 1)} m³` : '? m³' },
        ]}
      />
      <Fixed items={[`maassa ${fi(s.V0, 1)} m³, 101 kPa, 15 °C`, 'pallo puhkeaa, kun V = 40 m³']} />
    </>
  )
}
const balloonUp = step<Sky>({
  text: 'Sääpallo täytetään heliumilla ja päästetään taivaalle. Ylhäällä paine on pieni ja ilma kylmää. Kun kaikki kolme suuretta muuttuvat, käytetään [[ideaalikaasu|ideaalikaasun]] tilanyhtälöä: $\\frac{pV}{T}$ on vakio.',
  start: { V0: 3, h: 0, seen: false, guess: '', V: '', top: '' },
  tasks: [
    {
      text: 'Ennusta: mitä pallon tilavuudelle tapahtuu, kun se nousee?',
      key: 'guess',
      options: [
        ['up', 'Se kasvaa.'],
        ['down', 'Se pienenee.'],
        ['same', 'Se pysyy samana.'],
      ],
      lock: (s) => s.seen,
    },
    { text: 'Nosta pallo 12 kilometrin korkeuteen. Lue paine ja lämpötila.', done: (s) => s.seen },
    { text: 'Laske pallon tilavuus 12 kilometrin korkeudella.', key: 'V', unit: 'm³' },
    { text: 'Kuinka korkealla pallo puhkeaa? Kokeile.', key: 'top', unit: 'km' },
  ],
  Scene: SkyScene,
  hint: 'Ratkaise tilanyhtälöstä V₂. Paineiden suhde kasvattaa tilavuutta, lämpötilojen suhde pienentää sitä hieman.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.seen) return { ok: false, say: 'Nosta pallo tasan 12,0 kilometrin korkeuteen ja lue mittarit.' }
    const V = swollen(s.V0, TWELVE)
    const top = reaches(s.V0, MOST)
    const [low, high] = [sky(0), sky(TWELVE)]
    return (
      first(
        wrongNumber(s.V, V, V * 0.03, {
          at: 'V',
          unit: 'm³',
          empty: `Maassa: ${fi(s.V0, 1)} m³, 101 kPa ja 288 K. Ylhäällä: ${fi(high.p / 1000, 1)} kPa ja ${fi(high.T)} K.`,
          far: `Laske ${fi(s.V0, 1)} m³ · (101 : ${fi(high.p / 1000, 1)}) · (${fi(high.T)} : 288).`,
          usual: [
            [(s.V0 * low.p) / high.p, 'Otit huomioon vain paineen. Miten kylmä ilma vaikuttaa tilavuuteen?', 0.3],
            [refit(s.V0, high.p, low.T, low.p, high.T), 'Tilavuus pieneni. Tarkista, kummin päin paineiden suhde on.', 0.03],
            [refit(s.V0, low.p, high.T, high.p, low.T), 'Lämpötilojen suhde on väärin päin. Suurentaako vai pienentääkö kylmyys tilavuutta?', 0.4],
          ],
        }),
        wrongNumber(s.top, top, 0.7, {
          at: 'top',
          unit: 'km',
          empty: 'Nosta palloa, kunnes se puhkeaa. Etsi pienin korkeus, jossa näin tapahtuu.',
          far: 'Säädä korkeutta pienin askelin. Missä kohdassa tilavuus on juuri 40 m³?',
        }),
      ) ?? { ok: true, say: `Pallon tilavuus 12 kilometrissä on noin ${fi(V, 1)} m³. Se puhkeaa noin ${fi(top, 1)} kilometrin korkeudella.${s.guess === 'up' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, h: Number(reaches(s.V0, MOST).toFixed(1)) - 0.1, seen: true, guess: s.guess || 'up', V: fi(swollen(s.V0, TWELVE), 1), top: fi(reaches(s.V0, MOST), 1) }),
  vary: (n) => [{ V0: 2.5 }, { V0: 4.5 }, { V0: 3.5 }][(n - 1) % 3],
  after: (s) => {
    const high = sky(TWELVE)
    return `$$\\frac{p_1V_1}{T_1}=\\frac{p_2V_2}{T_2}$$\n\n$$V_2=V_1\\cdot\\frac{p_1}{p_2}\\cdot\\frac{T_2}{T_1}$$\n\n$$V_2=${tex(s.V0, 1)}\\cdot\\frac{101}{${tex(high.p / 1000, 1)}}\\cdot\\frac{${tex(high.T)}}{288}\\ \\mathrm{m^3}\\approx${tex(swollen(s.V0, TWELVE), 1)}\\ \\mathrm{m^3}$$\n\nPaine pienenee viidesosaan, mutta lämpötila kelvineinä vain neljänneksen. Siksi paineen vaikutus voittaa, ja pallo kasvaa.\n\nSääpallon mittalaitteet putoavat laskuvarjolla takaisin maahan.`
  },
  limits: { V0: [1, 10], h: [0, 25] },
})

// ------------------------------------------------------------------ everything free
type Free = { n: number; V: number; T: number }
function FreeScene({ s, set }: SceneProps<Free>) {
  const p = pressureOf(s.n, s.V / 1000, s.T)
  return (
    <>
      <div className="sim-two even">
        <Cylinder fill={s.V / 6} T={s.T} n={Math.round(s.n * 120)} p={p} pmax={600} tmin={200} tmax={600} celsius={false} kelvins height={300} label={`Kaasu sylinterissä: ${fi(s.n, 2)} moolia, ${fi(s.V, 1)} litraa, ${fi(s.T)} kelviniä. Paine on ${fi(p / 1000)} kilopascalia.`} />
        <MeasurePlot x={{ max: 6.5, sym: 'V', unit: 'l', ticks: [0, 1, 2, 3, 4, 5, 6] }} y={{ max: 600, sym: 'p', unit: 'kPa', ticks: [0, 200, 400, 600] }} cursor={[s.V, Math.min(600, p / 1000)]} height={300} label="pV-kuvaaja. Käyrä näyttää kaikki tilat, joilla on sama lämpötila.">
          {(X, Y) => {
            const f = (V: number) => pressureOf(s.n, V / 1000, s.T) / 1000
            return <path className="line fit" d={curve(f, Math.max(0.3, (s.n * R * s.T) / 600), 6.4, X, Y)} />
          }}
        </MeasurePlot>
      </div>
      <Readings items={[{ label: 'Paine', value: `${fi(p / 1000)} kPa` }, { label: 'pV : T', value: `${fi((p * s.V) / 1000 / s.T, 2)} J/K` }]} />
      <div className="sim-sliders">
        <Slider label="Tilavuus" sym="V" unit="l" value={s.V} min={1.5} max={6} step={0.1} nudge={0.5} digits={1} {...moves(set, 'V')} />
        <Slider label="Lämpötila" sym="T" unit="K" value={s.T} min={200} max={600} step={5} nudge={20} {...moves(set, 'T')} />
        <Slider label="Ainemäärä" sym="n" unit="mol" value={s.n} min={0.05} max={0.25} step={0.01} digits={2} {...moves(set, 'n')} />
      </div>
    </>
  )
}

export default {
  terms: TERMS['fy3-kaasu'],
  steps: { ruisku: push, pullo: bottle, pallo: balloon, kuvaaja: chart, rengas: wheel, saapallo: balloonUp },
  free: {
    text: 'Muuta yhtä suuretta kerrallaan. Kokeile: milloin käyrä siirtyy ylemmäs? Mikä muuttaa osamäärän pV : T?',
    start: { n: 0.1, V: 3, T: 300 },
    Scene: FreeScene,
  },
  remember: [
    'Sama kaasu: $\\frac{p_1V_1}{T_1}=\\frac{p_2V_2}{T_2}$. Tilanyhtälö: $pV=nRT$.',
    'Lämpötila on aina kelvineinä: $T=t+273$.',
    'Isoterminen: $T$ sama. Isokoorinen: $V$ sama. Isobaarinen: $p$ sama.',
    'Koko paine = mittarin ylipaine + ilmanpaine.',
    'Kaasun tekemä työ on $pV$-kuvaajan pinta-ala. Kun paine on vakio, $W=p\\Delta V$.',
  ],
  limits: 'Ideaalikaasun hiukkasilla ei ole kokoa, eivätkä ne vedä toisiaan puoleensa. Todellinen kaasu käyttäytyy lähes näin, kun paine on pieni ja lämpötila korkea. Hyvin kylmänä kaasu muuttuu nesteeksi. Kuvissa on vain muutama hiukkanen.',
} satisfies Lesson
