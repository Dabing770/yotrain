import { useEffect, useMemo } from 'react'
import { about, brief, fi, num, tex } from '../../format'
import { drive, at as where } from '../../physics/line'
import { launch, reached, stored, topOf, type Shot } from '../../physics/spring'
import { G } from '../../physics/swing'
import { hills, momentAt, ride, type Track } from '../../physics/track'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, moves, Readings, RunBar, Slider } from '../../player/Controls'
import { curve } from '../../player/Svg'
import { useRun } from '../../player/useRun'
import { MeasurePlot, Record } from '../../scenes/bench'
import { EnergyBars, TrackView } from '../../scenes/energy'
import { RoadStrip } from '../../scenes/motion'
import { Race, SpringTrack } from '../../scenes/ramp'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

// ------------------------------------------------------------------ 1 · where are the two energies the same?
type Bowl = { H: number; m: number; same: boolean; guess: string; h: string; v: string; other: string }
const bowl: Track = { h: (x) => 4 * ((x - 6) / 6) ** 2, from: 0, to: 12 }
const from = (H: number) => 6 - 6 * Math.sqrt(H / 4)
function BowlScene({ s, set, solved }: SceneProps<Bowl>) {
  const list = useMemo(() => ride(bowl, from(s.H), 0, 9), [s.H])
  const run = useRun({ end: list[list.length - 1].t })
  const now = momentAt(list, run.t)
  const h = bowl.h(now.x)
  const [p, k] = [s.m * G * h, (s.m * now.v * now.v) / 2]
  const alike = Math.abs(p - k) < 0.1 * (p + k)
  const { playing, t, seek } = run
  // it counts only when the skater stands still there for a moment
  useEffect(() => {
    if (playing || !alike || s.same) return
    const id = setTimeout(() => set({ same: true }), 300)
    return () => clearTimeout(id)
  }, [playing, alike, s.same, t]) // eslint-disable-line react-hooks/exhaustive-deps
  const change = (patch: Partial<Bowl>, live?: boolean) => {
    seek(0)
    set(patch, live)
  }
  return (
    <>
      <TrackView track={bowl} list={list} t={t} tall={4.6} heights={[0, s.H]} who="board" arrow height={250} label={`Skeittaaja kulhossa. Hän on ${fi(h, 2)} metrin korkeudella ja hänen nopeutensa on ${fi(Math.abs(now.v), 1)} metriä sekunnissa.`} />
      <RunBar run={run} step={0.02} digits={2} disabled={!s.guess && !solved} />
      <EnergyBars
        list={[
          { kind: 'p', value: p },
          { kind: 'k', value: k },
        ]}
        pile
        max={s.m * G * 4}
        height={220}
        label="Skeittaajan energiat."
      />
      <Readings items={[{ label: 'Korkeus', value: `${fi(h, 2)} m` }]} />
      <Slider label="Lähtökorkeus" sym={<>h<sub>0</sub></>} unit="m" value={s.H} min={1} max={4} step={0.1} nudge={0.5} digits={1} disabled={solved || !s.guess} onLive={(H) => change({ H }, true)} onDone={(H) => change({ H, same: false })} />
      <Slider label="Skeittaajan massa" sym="m" unit="kg" value={s.m} min={40} max={90} step={5} disabled={solved || !s.guess} onLive={(m) => change({ m }, true)} onDone={(m) => change({ m })} />
    </>
  )
}
const bowlStep = step<Bowl>({
  text: 'Skeittaaja lähtee levosta kulhon reunalta. Kitkaa ei ole. Potentiaalienergia muuttuu liike-energiaksi ja takaisin. Niiden summa on [[mekaaninen energia]]. Se pysyy samana.',
  start: { H: 3.2, m: 60, same: false, guess: '', h: '', v: '', other: '' },
  tasks: [
    {
      text: 'Ennusta: missä liike-energia ja potentiaalienergia ovat yhtä suuret?',
      key: 'guess',
      options: [
        ['low', 'aivan alhaalla'],
        ['half', 'puolessa lähtökorkeudesta'],
        ['high', 'lähellä lähtöpaikkaa'],
      ],
      lock: (s) => s.same,
    },
    { text: 'Pysäytä skeittaaja kohtaan, jossa palkit ovat yhtä korkeat.', done: (s) => s.same },
    { text: 'Kuinka korkealla hän on silloin?', key: 'h', unit: 'm' },
    { text: 'Laske skeittaajan nopeus alhaalla.', key: 'v', unit: 'm/s' },
    {
      text: 'Muuta massaa. Mitä nopeudelle alhaalla tapahtuu?',
      key: 'other',
      options: [
        ['more', 'Raskas skeittaaja on nopeampi.'],
        ['same', 'Nopeus ei muutu.'],
        ['less', 'Raskas skeittaaja on hitaampi.'],
      ],
    },
  ],
  Scene: BowlScene,
  hint: 'Alussa kaikki energia on potentiaalienergiaa mgh₀. Alhaalla kaikki on liike-energiaa ½mv². Massa supistuu pois.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.same) return { ok: false, say: 'Käynnistä liike ja pysäytä se, kun palkit ovat yhtä korkeat. Voit siirtää aikaa liukusäätimellä.' }
    const v = Math.sqrt(2 * G * s.H)
    return (
      first(
        wrongNumber(s.h, s.H / 2, s.H * 0.055, {
          at: 'h',
          unit: 'm',
          empty: 'Pysäytä skeittaaja ja lue korkeus kuvan alta.',
          far: `Lähtökorkeus on ${fi(s.H, 1)} m. Kun energiat ovat yhtä suuret, kuinka suuri osa potentiaalienergiasta on jäljellä?`,
          usual: [
            [s.H, 'Tämä on lähtökorkeus. Onko skeittaajalla siellä liike-energiaa?'],
            [0, 'Alhaalla potentiaalienergia on nolla. Onko liike-energiakin?', 0.05],
          ],
        }),
        wrongNumber(s.v, v, v * 0.02, {
          at: 'v',
          unit: 'm/s',
          empty: `Merkitse mgh₀ = ½mv² ja ratkaise v. Lähtökorkeus on ${fi(s.H, 1)} m.`,
          far: 'Nopeus on v = √(2gh₀). Tarkista, että otit neliöjuuren.',
          usual: [
            [v * v, 'Tämä on v². Ota vielä neliöjuuri.', 0.6],
            [v / Math.SQRT2, 'Unohditko luvun ½ liike-energian kaavasta?', 0.08],
            [Math.sqrt(G * s.H * 4), 'Tarkista luku ½ liike-energian kaavassa: ½mv² = mgh₀.', 0.1],
          ],
        }),
        wrongChoice(s.other, 'same', { at: 'other', empty: 'Aja kulho kahdella eri massalla. Vertaa nopeutta alhaalla.', wrong: { more: 'Raskaalla on enemmän potentiaalienergiaa. Mutta kuinka paljon energiaa sama nopeus vaatii?', less: 'Laske nopeus kahdella eri massalla. Mitä massalle tapahtuu yhtälössä?' } }),
      ) ?? { ok: true, say: `Energiat ovat yhtä suuret puolessa lähtökorkeudesta, ${fi(s.H / 2, 2)} metrissä. Alhaalla nopeus on ${fi(v, 1)} m/s.${s.guess === 'half' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, same: true, guess: s.guess || 'half', h: brief(s.H / 2), v: fi(Math.sqrt(2 * G * s.H), 2), other: 'same' }),
  vary: (n) => [{ H: 2.4, m: 75 }, { H: 3.6, m: 50 }, { H: 2, m: 80 }][(n - 1) % 3],
  after: (s) =>
    `Alussa ja alhaalla on yhtä paljon mekaanista energiaa:\n\n$$mgh_0=\\tfrac12mv^2\\quad\\Rightarrow\\quad v=\\sqrt{2gh_0}$$\n\n$$v=\\sqrt{2\\cdot9{,}81\\cdot${tex(s.H, 1)}}\\ \\frac{\\mathrm m}{\\mathrm s}\\approx${tex(Math.sqrt(2 * G * s.H), 1)}\\ \\frac{\\mathrm m}{\\mathrm s}$$\n\nMassa $m$ on yhtälön molemmilla puolilla. Se supistuu pois.\n\nMekaaninen energia säilyy, kun vain paino tekee työtä. Kulhon tukivoima on kohtisuorassa liikettä vastaan. Se ei tee työtä.`,
  limits: { H: [1, 4], m: [30, 120] },
})

// ------------------------------------------------------------------ 2 · three ways down
type Ways = { v0: number; H: number; ran: boolean; guess: string; v: string; why: string }
const LONG = 9
const ways = ({ H }: Pick<Ways, 'H'>): { name: string; track: Track; at: number; off?: [number, number] }[] => [
  { name: 'a', at: 1.2, off: [-15, 10], track: { h: hills([[0, H], [2.2, 0], [LONG, 0]]), from: 0, to: LONG } },
  { name: 'b', at: 2, track: { h: (x) => H * (1 - x / LONG), from: 0, to: LONG } },
  { name: 'c', at: 5.2, track: { h: hills([[0, H], [3, H * 0.12], [5.2, H * 0.62], [LONG, 0]]), from: 0, to: LONG } },
]
const lastV = (s: Pick<Ways, 'v0' | 'H'>) => Math.sqrt(s.v0 ** 2 + 2 * G * s.H)
function WaysScene({ s, set, solved }: SceneProps<Ways>) {
  const list = useMemo(() => ways(s).map((x) => ({ ...x, ride: ride(x.track, 0, s.v0, 20) })), [s.H, s.v0]) // eslint-disable-line react-hooks/exhaustive-deps
  const end = Math.max(...list.map((x) => x.ride[x.ride.length - 1].t)) + 0.1
  const run = useRun({ end, at: s.ran ? end : 0, rate: 0.5, onEnd: () => set({ ran: true }) })
  return (
    <>
      <Race list={list} t={run.t} tall={s.H * 1.05} label={`Kolme rataa samalta korkeudelta maaliin: a jyrkkä, b suora, c mutkainen. Aika on ${fi(run.t, 1)} sekuntia.`} />
      <RunBar run={{ ...run, rate: run.rate * 2, setRate: (r) => run.setRate(r / 2) }} disabled={!s.guess && !solved} />
      <Readings
        items={list.map(({ name, ride: r }) => {
          const last = r[r.length - 1]
          const now = momentAt(r, run.t)
          return { label: `Pallo ${name}`, value: run.t >= last.t ? `${fi(last.v, 1)} m/s, ${fi(last.t, 2)} s` : `${fi(now.v, 1)} m/s` }
        })}
      />
      <Fixed items={[`lähtökorkeus ${fi(s.H, 1)} m`, `nopeus lähdössä ${fi(s.v0, 1)} m/s`, 'ei kitkaa']} />
    </>
  )
}
const waysStep = step<Ways>({
  text: 'Kolme palloa lähtee samalta korkeudelta yhtä nopeasti. Radat ovat erilaiset, mutta maali on samassa paikassa. Kitkaa ei ole. Missä pallossa on lopussa suurin nopeus?',
  start: { v0: 2, H: 2, ran: false, guess: '', v: '', why: '' },
  tasks: [
    {
      text: 'Ennusta: mikä pallo on maalissa nopein?',
      key: 'guess',
      options: [
        ['a', 'a'],
        ['b', 'b'],
        ['c', 'c'],
        ['same', 'Kaikilla on sama nopeus.'],
      ],
      lock: (s) => s.ran,
    },
    { text: 'Päästä pallot liikkeelle ja vertaa nopeuksia maalissa.', done: (s) => s.ran },
    { text: 'Laske nopeus maalissa. Pallot liikkuvat jo lähdössä.', key: 'v', unit: 'm/s' },
    {
      text: 'Miksi pallo a tulee silti ensin maaliin?',
      key: 'why',
      options: [
        ['early', 'Se saa suuren nopeuden jo alussa.'],
        ['energy', 'Se saa enemmän energiaa.'],
        ['short', 'Sen rata on lyhin.'],
      ],
    },
  ],
  Scene: WaysScene,
  hint: 'Alussa on liike-energiaa ja potentiaalienergiaa. Lopussa on vain liike-energiaa: ½mv₀² + mgh = ½mv².',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.ran) return { ok: false, say: 'Käynnistä koe ja odota, kunnes kaikki pallot ovat maalissa.' }
    const v = lastV(s)
    const fall = Math.sqrt(2 * G * s.H)
    return (
      first(
        wrongNumber(s.v, v, v * 0.015, {
          at: 'v',
          unit: 'm/s',
          empty: 'Laske yhteen energiat alussa: ½mv₀² + mgh. Lopussa kaikki on liike-energiaa.',
          far: `Laske v = √(v₀² + 2gh), kun v₀ = ${fi(s.v0, 1)} m/s ja h = ${fi(s.H, 1)} m.`,
          usual: [
            [s.v0 + fall, 'Laskit yhteen nopeudet. Energiat lasketaan yhteen, ei nopeuksia.', 0.1],
            [fall, 'Unohditko, että pallot liikkuvat jo lähdössä?', 0.09],
            [v * v, 'Tämä on v². Ota vielä neliöjuuri.', 0.6],
          ],
        }),
        wrongChoice(s.why, 'early', { at: 'why', empty: 'Katso, missä kohdassa pallo a saa nopeutensa.', wrong: { energy: 'Lähtökorkeus on kaikilla sama. Kuinka paljon energiaa kukin saa?', short: 'Vertaa ratoja a ja b. Kumpi on lyhyempi?' } }),
      ) ?? { ok: true, say: `Kaikkien nopeus maalissa on ${fi(v, 1)} m/s. Radan muodolla ei ole väliä, kun kitkaa ei ole.${s.guess === 'same' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, ran: true, guess: s.guess || 'same', v: fi(lastV(s), 2), why: 'early' }),
  vary: (n) => [{ v0: 3, H: 1.6 }, { v0: 1.5, H: 2.4 }, { v0: 2.5, H: 1.8 }][(n - 1) % 3],
  after: (s) =>
    `$$\\tfrac12mv_0^2+mgh=\\tfrac12mv^2$$\n\n$$v=\\sqrt{v_0^2+2gh}$$\n\n$$v=\\sqrt{${tex(s.v0, 1)}^2+2\\cdot9{,}81\\cdot${tex(s.H, 1)}}\\ \\frac{\\mathrm m}{\\mathrm s}\\approx${tex(lastV(s), 1)}\\ \\frac{\\mathrm m}{\\mathrm s}$$\n\nVain korkeusero ratkaisee. Siksi energia on hyvä menetelmä, kun rata on kaareva. Liikeyhtälöllä lasku olisi vaikea, koska kiihtyvyys muuttuu koko ajan.\n\nEnergia ei kerro, kuinka kauan liike kestää. Aikaa varten tarvitset liikeyhtälön.`,
  limits: { v0: [0.5, 6], H: [0.8, 3] },
})

// ------------------------------------------------------------------ 3 · a rough patch
type Rough = { m: number; h1: number; F: number; seen: boolean; guess: string; Q: string; f: string; stop: string }
const PATCH = 4
const rough = (s: Pick<Rough, 'm' | 'F'>): Track => ({
  h: (x) => (x < 4 ? 2.8 * ((4 - x) / 4) ** 2 : x > 9 ? 2.8 * ((x - 9) / 4) ** 2 : 0),
  from: 0,
  to: 13,
  rough: [[4.5, 4.5 + PATCH, s.F / (s.m * G)]],
})
const second = (s: Pick<Rough, 'm' | 'h1' | 'F'>) => s.h1 - (s.F * PATCH) / (s.m * G)
const cm = (h: number) => Number(h.toFixed(2))
const lost = (s: Pick<Rough, 'm' | 'h1' | 'F'>) => s.m * G * (cm(s.h1) - cm(second(s)))
function RoughScene({ s, set, solved }: SceneProps<Rough>) {
  const track = useMemo(() => rough(s), [s.F, s.m]) // eslint-disable-line react-hooks/exhaustive-deps
  const list = useMemo(() => ride(track, 4 - 4 * Math.sqrt(s.h1 / 2.8), 0, 90), [track, s.h1])
  const turn = list.find((m, i) => i > 0 && m.x > 9 && list[i + 1]?.v < 0)?.t ?? 0
  const end = list[list.length - 1].t
  const run = useRun({ end, at: s.seen ? turn : 0, rate: 1.5 })
  const now = momentAt(list, run.t)
  const h = track.h(now.x)
  const over = run.t >= turn - 0.02
  useEffect(() => {
    if (over && !s.seen) set({ seen: true })
  }, [over]) // eslint-disable-line react-hooks/exhaustive-deps
  const top = 90 * G * 2.8
  return (
    <>
      <TrackView track={track} list={list} t={run.t} tall={3.1} heights={[0, s.h1]} who="board" height={236} label={`Skeittaaja kahden rampin välissä. Välissä on karhea osa. Hän on ${fi(h, 2)} metrin korkeudella.`}>
        {(X, Y) =>
          over && (
            <>
              <path className="level now" d={`M${X(9.2)} ${Y(second(s))}H${X(13)}`} />
              <text className="sim-small strong" x={X(9.3)} y={Y(second(s)) - 7}>
                {fi(second(s), 2)} m
              </text>
            </>
          )
        }
      </TrackView>
      <RunBar run={{ ...run, rate: run.rate / 1.5, setRate: (r) => run.setRate(r * 1.5) }} disabled={!s.guess && !solved} />
      <EnergyBars
        list={[
          { kind: 'p', value: s.m * G * h },
          { kind: 'k', value: (s.m * now.v ** 2) / 2 },
          { kind: 'q', value: s.m * now.q, hidden: !solved },
        ]}
        max={(top * s.m * s.h1) / (90 * 2.8)}
        height={220}
        label="Skeittaajan energiat."
      />
      <Readings
        items={[
          { label: 'Lähtökorkeus', value: `${fi(s.h1, 2)} m` },
          { label: 'Korkein kohta oikealla', value: over ? `${fi(second(s), 2)} m` : '? m' },
        ]}
      />
      <Fixed items={[`skeittaaja ja lauta ${fi(s.m)} kg`, 'karhean osan pituus 4,0 m']} />
    </>
  )
}
const roughStep = step<Rough>({
  text: 'Ramppien välissä on nyt karhea osa. Siellä kitka tekee negatiivista työtä: se ottaa mekaanista energiaa ja lämmittää pintoja. Muualla kitkaa ei ole.',
  start: { m: 55, h1: 2.4, F: 70, seen: false, guess: '', Q: '', f: '', stop: '' },
  tasks: [
    {
      text: 'Ennusta: kuinka korkealle skeittaaja nousee oikealla?',
      key: 'guess',
      options: [
        ['same', 'yhtä korkealle kuin alussa'],
        ['less', 'vähemmän korkealle'],
        ['none', 'Hän ei pääse karhean osan yli.'],
      ],
      lock: (s) => s.seen,
    },
    { text: 'Aja koe siihen asti, että skeittaaja kääntyy oikealla.', done: (s) => s.seen },
    { text: 'Kuinka paljon mekaanista energiaa muuttui lämmöksi?', key: 'Q', unit: 'J' },
    { text: 'Laske kitkavoima karhealla osalla.', key: 'f', unit: 'N' },
    {
      text: 'Anna kokeen jatkua. Mihin skeittaaja lopulta pysähtyy?',
      key: 'stop',
      options: [
        ['rough', 'karhealle osalle'],
        ['ramp', 'rampille'],
        ['never', 'Hän ei pysähdy koskaan.'],
      ],
    },
  ],
  Scene: RoughScene,
  hint: 'Molemmissa korkeimmissa kohdissa nopeus on nolla. Siellä on vain potentiaalienergiaa. Kuinka paljon se pieneni? Kitkan työ on voima kertaa matka.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.seen) return { ok: false, say: 'Käynnistä koe ja odota, kunnes skeittaaja on oikealla ylimpänä.' }
    const Q = lost(s)
    const f = Q / PATCH
    return (
      first(
        wrongNumber(s.Q, Q, Q * 0.03, {
          at: 'Q',
          unit: 'J',
          empty: 'Laske potentiaalienergia mgh kahdessa korkeimmassa kohdassa. Mikä on niiden ero?',
          far: `Korkeus pieneni ${fi(cm(s.h1) - cm(second(s)), 2)} m. Kuinka paljon potentiaalienergiaa se on, kun massa on ${fi(s.m)} kg?`,
          usual: [
            [s.m * G * second(s), 'Tämä on energia, joka on vielä jäljellä. Kuinka paljon hävisi?', 12],
            [s.m * G * s.h1, 'Tämä on energia alussa. Kuinka paljon siitä muuttui lämmöksi?', 12],
            [Q / G, 'Unohditko putoamiskiihtyvyyden g?', 1],
            [Q / 1000, 'Tämä on kilojouleina. Kirjoita vastaus jouleina.', 0.01],
          ],
        }),
        wrongNumber(s.f, f, f * 0.04, {
          at: 'f',
          unit: 'N',
          empty: 'Kitkan työ on Fs. Karhean osan pituus on 4,0 m.',
          far: `Kitka teki työn ${fi(Q)} J matkalla 4,0 m. Kuinka suuri voima oli?`,
          usual: [
            [Q * PATCH, 'Kerroit matkalla. Työ on jo voima kertaa matka: ratkaise siitä voima.', 20],
            [Q / 13, 'Kitkaa on vain karhealla osalla. Kuinka pitkä se on?', 0.6],
          ],
        }),
        wrongChoice(s.stop, 'rough', { at: 'stop', empty: 'Käynnistä koe uudelleen ja aja se loppuun asti.', wrong: { ramp: 'Voiko skeittaaja jäädä paikalleen kaltevalle, liukkaalle pinnalle?', never: 'Jokaisella ylityksellä osa energiasta muuttuu lämmöksi. Riittääkö energiaa loputtomiin?' } }),
      ) ?? { ok: true, say: `Lämmöksi muuttui ${fi(Q)} J. Kitkavoima on noin ${fi(f)} N. Skeittaaja pysähtyy karhealle osalle.${s.guess === 'less' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, seen: true, guess: s.guess || 'less', Q: fi(lost(s)), f: fi(lost(s) / PATCH), stop: 'rough' }),
  vary: (n) => [{ m: 75, h1: 2.4, F: 95 }, { m: 50, h1: 2.7, F: 80 }, { m: 80, h1: 2.6, F: 60 }][(n - 1) % 3],
  after: (s) =>
    `$$E_\\text{alku}=E_\\text{loppu}+F_\\mu s$$\n\n$$F_\\mu s=mgh_1-mgh_2$$\n\n$$${tex(s.m)}\\cdot9{,}81\\cdot(${tex(s.h1, 2)}-${tex(second(s), 2)})\\ \\mathrm J\\approx${tex(lost(s))}\\ \\mathrm J$$\n\n$$F_\\mu=\\frac{${tex(lost(s))}\\ \\mathrm J}{4{,}0\\ \\mathrm m}\\approx${tex(lost(s) / PATCH)}\\ \\mathrm N$$\n\nMekaaninen energia **ei** säily, kun kitka tekee työtä. Kokonaisenergia säilyy kuitenkin: pinnat lämpenevät.\n\nJokainen ylitys vie yhtä paljon energiaa. Tällä energialla skeittaaja pääsee karhean osan yli ${fi(Math.floor((s.m * G * s.h1) / (s.F * PATCH)))} kertaa.`,
  limits: { m: [40, 100], h1: [1.5, 2.8], F: [30, 110] },
})

// ------------------------------------------------------------------ 4 · a spring pushes a cart uphill
type Spring = { k: number; m: number; bell: number; x: number; list: { x: number; h: number }[]; guess: string; E: string; need: string; rang: boolean }
const hill: Track = { h: (x) => (x < 3 ? 0 : x < 4 ? 0.3 * (x - 3) ** 2 : 0.3 + 0.6 * (x - 4)), from: 0, to: 8 }
const REST = 1.5
const onHill = (h: number) => (h <= 0.3 ? 3 + Math.sqrt(h / 0.3) : 4 + (h - 0.3) / 0.6)
const shotOf = (s: Pick<Spring, 'k' | 'm' | 'x'>): Shot => ({ k: s.k, m: s.m, x: s.x / 100 })
const toBell = (s: Pick<Spring, 'k' | 'm' | 'bell'>) => 100 * Math.sqrt((2 * s.m * G * s.bell) / s.k)
const FIVE = 10
function SpringScene({ s, set, solved }: SceneProps<Spring>) {
  const shot = shotOf(s)
  const list = useMemo(() => launch(shot, hill, REST, 5), [s.x, s.k, s.m]) // eslint-disable-line react-hooks/exhaustive-deps
  const h = topOf(shot)
  const hits = Math.abs(h - s.bell) <= 0.045
  const run = useRun({
    end: list[list.length - 1].t,
    at: 0,
    rate: 0.6,
    onEnd: () => !solved && set({ list: [...s.list.filter((p) => p.x !== s.x), { x: s.x, h: cm(h) }].sort((a, b) => a.x - b.x).slice(-12), rang: s.rang || hits }),
  })
  const top = reached(list, hill, run.t)
  return (
    <>
      <SpringTrack track={hill} list={list} t={run.t} rest={REST} bell={onHill(s.bell)} rang={hits && top >= h - 0.01} top={top} label={`Jousi on puristettu ${fi(s.x, 1)} senttimetriä. Se työntää vaunun ylös mäkeä. Vaunu on noussut ${fi(top, 2)} metrin korkeudelle. Kello on ${fi(s.bell, 2)} metrin korkeudella.`} />
      <RunBar run={{ ...run, rate: run.rate / 0.6, setRate: (r) => run.setRate(r * 0.6) }} disabled={!s.guess && !solved} />
      <Slider label="Jousen puristuma" sym="x" unit="cm" value={s.x} min={4} max={20} step={0.5} nudge={1} digits={1} disabled={solved || run.playing || !s.guess} onLive={(x) => { run.seek(0); set({ x }, true) }} onDone={(x) => { run.seek(0); set({ x }) }} />
      <MeasurePlot x={{ max: 22, sym: 'x', unit: 'cm', ticks: [0, 5, 10, 15, 20] }} y={{ max: 2.4, sym: 'h', unit: 'm', ticks: [0, 0.5, 1, 1.5, 2], digits: 1 }} points={s.list.map((p) => [p.x, p.h])} height={220} label={`Kuvaaja: nousukorkeus puristuman funktiona. Mittauksia on ${s.list.length}.`}>
        {(X, Y) => solved && <path className="line fit" d={curve((x) => topOf({ ...shot, x: x / 100 }), 0, Math.min(22, 100 * Math.sqrt((2 * s.m * G * 2.4) / s.k)), X, Y)} />}
      </MeasurePlot>
      <Fixed items={[`jousivakio k = ${fi(s.k)} N/m`, `vaunu ${fi(s.m, 2)} kg`, `kello ${fi(s.bell, 2)} m korkealla`]} />
    </>
  )
}
const springStep = step<Spring>({
  text: 'Puristetussa jousessa on energiaa: $E=\\frac12kx^2$. Tässä $x$ on puristuma ja $k$ on [[jousivakio]]. Jousi työntää vaunun mäkeen. Kitkaa ei ole.',
  start: { k: 400, m: 0.4, bell: 1.3, x: 5, list: [], guess: '', E: '', need: '', rang: false },
  tasks: [
    {
      text: 'Ennusta: puristat jousta kaksi kertaa enemmän. Kuinka korkealle vaunu nousee?',
      key: 'guess',
      options: [
        ['two', 'kaksi kertaa korkeammalle'],
        ['four', 'neljä kertaa korkeammalle'],
        ['same', 'yhtä korkealle'],
      ],
      lock: (s) => s.list.length > 0,
    },
    { text: 'Aja koe ainakin kolmella eri puristumalla. Ota mukaan 5 cm ja 10 cm.', done: (s) => s.list.length >= 3 && [5, 10].every((x) => s.list.some((p) => p.x === x)) },
    { text: 'Laske jousen energia, kun puristuma on 10 cm.', key: 'E', unit: 'J' },
    { text: 'Laske puristuma, jolla vaunu nousee juuri kellon korkeudelle.', key: 'need', unit: 'cm' },
    { text: 'Säädä puristuma ja soita kelloa.', done: (s) => s.rang },
  ],
  Scene: SpringScene,
  hint: 'Jousen energia muuttuu ensin liike-energiaksi ja sitten potentiaalienergiaksi: ½kx² = mgh.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!(s.list.length >= 3 && [5, 10].every((x) => s.list.some((p) => p.x === x)))) return { ok: false, say: s.list.length < 3 ? 'Tee ainakin kolme koetta eri puristumilla. Aja jokainen loppuun.' : 'Tee koe myös puristumilla 5,0 cm ja 10,0 cm.' }
    const E = stored(s.k, FIVE / 100)
    const need = toBell(s)
    return (
      first(
        wrongNumber(s.E, E, E * 0.02, {
          at: 'E',
          unit: 'J',
          empty: `Käytä kaavaa E = ½kx². Muunna puristuma metreiksi.`,
          far: `Laske ½ · ${fi(s.k)} N/m · (0,10 m)².`,
          usual: [
            [E * 10000, 'Puristuma on senttimetreinä. Muunna se metreiksi.', E * 100],
            [E * 2, 'Unohditko luvun ½?', E * 0.02],
            [stored(s.k, 1) * (FIVE / 100), 'Puristuma on kaavassa **toiseen** potenssiin.', E * 0.05],
          ],
        }),
        wrongNumber(s.need, need, need * 0.03, {
          at: 'need',
          unit: 'cm',
          empty: `Kellon korkeudella vaunun energia on mgh. Kuinka suuri puristuma antaa saman energian?`,
          far: `Laske x = √(2mgh : k), kun h = ${fi(s.bell, 2)} m. Muunna tulos senttimetreiksi.`,
          usual: [
            [need / 100, 'Tämä on metreinä. Muunna se senttimetreiksi.', 0.004],
            [(need / 100) ** 2 * 100, 'Tämä on x². Ota vielä neliöjuuri.', 0.2],
            [need / Math.SQRT2, 'Unohditko luvun ½ jousen energian kaavasta?', 0.3],
          ],
        }),
        !s.rang && { ok: false, say: `Laskit oikein. Säädä puristumaksi noin ${fi(need, 1)} cm ja aja koe loppuun.` },
      ) ?? { ok: true, say: `Kun puristuma kaksinkertaistuu, energia ja korkeus nelinkertaistuvat. Kello soi, kun puristuma on ${fi(need, 1)} cm.${s.guess === 'four' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => {
    const x = Math.round(toBell(s) * 2) / 2
    const list = [...new Set([5, 10, x])].sort((a, b) => a - b).map((p) => ({ x: p, h: cm(topOf(shotOf({ ...s, x: p }))) }))
    return { ...s, x, list, guess: s.guess || 'four', E: fi(stored(s.k, 0.1), 2), need: fi(toBell(s), 1), rang: true }
  },
  vary: (n) => [{ k: 500, m: 0.6, bell: 1.1 }, { k: 350, m: 0.35, bell: 1.5 }, { k: 600, m: 0.5, bell: 1.7 }][(n - 1) % 3],
  after: (s) =>
    `$$\\tfrac12kx^2=mgh\\quad\\Rightarrow\\quad x=\\sqrt{\\frac{2mgh}{k}}$$\n\n$$x=\\sqrt{\\frac{2\\cdot${tex(s.m, 2)}\\cdot9{,}81\\cdot${tex(s.bell, 2)}}{${tex(s.k)}}}\\ \\mathrm m$$\n\n$$x\\approx${tex(toBell(s) / 100, 3)}\\ \\mathrm m$$\n\nJousen voima kasvaa puristuman mukana: $F=kx$. Kuvaaja $(x,F)$ on suora. Sen alle jäävä kolmio on energia: $\\frac12\\cdot x\\cdot kx$.\n\nVälivaihetta ei tarvitse laskea. Vertaa vain alkua ja loppua: molemmissa vaunu on paikallaan.`,
  limits: { k: [100, 1000], m: [0.1, 1], bell: [0.5, 2], x: [4, 20] },
})

// ------------------------------------------------------------------ 5 · why does the braking distance grow so fast?
type Brake = { m: number; F: number; v: number; list: { v: number; s: number }[]; guess: string; E: string; s: string }
const ms = (kmh: number) => kmh / 3.6
const stops = (s: Pick<Brake, 'm' | 'F'>, kmh: number) => (s.m * ms(kmh) ** 2) / (2 * s.F)
const drop = (s: Pick<Brake, 'm'>) => (s.m * (ms(80) ** 2 - ms(50) ** 2)) / 2
function BrakeScene({ s, set, solved }: SceneProps<Brake>) {
  const a = -s.F / s.m
  const motion = useMemo(() => drive(ms(s.v), a, ms(s.v) / -a), [s.v, a])
  const end = ms(s.v) / -a
  const run = useRun({ end, onEnd: () => !solved && set({ list: [...s.list.filter((p) => p.v !== s.v), { v: s.v, s: Number(stops(s, s.v).toFixed(1)) }].sort((x, y) => x.v - y.v).slice(-12) }) })
  const now = where(motion, run.t)
  const all = (s.m * ms(s.v) ** 2) / 2000
  const k = (s.m * now.v ** 2) / 2000
  return (
    <>
      <RoadStrip m={motion} t={run.t} max={80} label={`Auto jarruttaa. Nopeus on ${fi(now.v * 3.6)} kilometriä tunnissa, ja auto on kulkenut ${fi(now.s, 1)} metriä.`} />
      <RunBar run={run} disabled={!s.guess && !solved} />
      <Slider label="Nopeus alussa" sym={<>v<sub>0</sub></>} unit="km/h" value={s.v} min={20} max={100} step={10} disabled={solved || run.playing || !s.guess} onLive={(v) => { run.seek(0); set({ v }, true) }} onDone={(v) => { run.seek(0); set({ v }) }} />
      <div className="sim-two even">
        <EnergyBars
          list={[
            { kind: 'k', value: k },
            { kind: 'q', value: all - k },
          ]}
          unit="kJ"
          max={620}
          height={236}
          label="Auton energiat."
        />
        <MeasurePlot x={{ max: 110, sym: 'v', unit: 'km/h', ticks: [0, 20, 40, 60, 80, 100] }} y={{ max: 90, sym: 's', unit: 'm', ticks: [0, 20, 40, 60, 80] }} points={s.list.map((p) => [p.v, p.s])} height={236} label={`Kuvaaja: jarrutusmatka nopeuden funktiona. Mittauksia on ${s.list.length}.`}>
          {(X, Y) => solved && <path className="line fit" d={curve((v) => stops(s, v), 0, 108, X, Y)} />}
        </MeasurePlot>
      </div>
      <Readings items={[{ label: 'Jarrutusmatka', value: run.t >= end - 1e-6 ? `${fi(now.s, 1)} m` : '? m' }]} />
      <Fixed items={[`auto ${fi(s.m)} kg`, `jarrutusvoima ${fi(s.F / 1000, 1)} kN`]} />
    </>
  )
}
const both = (s: Brake) => s.list.length >= 3 && [40, 80].every((v) => s.list.some((p) => p.v === v))
const brakeStep = step<Brake>({
  text: 'Kun auto jarruttaa, jarrutusvoima tekee negatiivista työtä. Se pienentää liike-energiaa: $W=\\Delta E_\\mathrm k$. Tämä on [[työ–energiaperiaate]].',
  start: { m: 1500, F: 7500, v: 40, list: [], guess: '', E: '', s: '' },
  tasks: [
    {
      text: 'Ennusta: nopeus kaksinkertaistuu. Mitä jarrutusmatkalle tapahtuu?',
      key: 'guess',
      options: [
        ['two', 'Se kaksinkertaistuu.'],
        ['four', 'Se nelinkertaistuu.'],
        ['same', 'Se ei muutu.'],
      ],
      lock: (s) => s.list.length > 0,
    },
    { text: 'Mittaa jarrutusmatka ainakin kolmella nopeudella. Ota mukaan 40 km/h ja 80 km/h.', done: both },
    { text: 'Auto jarruttaa nopeudesta 80 km/h nopeuteen 50 km/h. Kuinka paljon liike-energia pienenee?', key: 'E', unit: 'kJ' },
    { text: 'Kuinka pitkän matkan tämä jarrutus vaatii?', key: 's', unit: 'm' },
  ],
  Scene: BrakeScene,
  hint: 'Muunna nopeudet metreiksi sekunnissa. Laske liike-energia molemmilla nopeuksilla ja vähennä. Työ on voima kertaa matka.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!both(s)) return { ok: false, say: s.list.length < 3 ? 'Tee ainakin kolme jarrutusta eri nopeuksilla. Aja jokainen loppuun.' : 'Mittaa myös nopeuksilla 40 km/h ja 80 km/h.' }
    const E = drop(s) / 1000
    const far = drop(s) / s.F
    return (
      first(
        wrongNumber(s.E, E, E * 0.02, {
          at: 'E',
          unit: 'kJ',
          empty: 'Laske ½mv² nopeuksilla 80 km/h ja 50 km/h. Muunna nopeudet ensin.',
          far: `80 km/h = 22,2 m/s ja 50 km/h = 13,9 m/s. Laske kummankin liike-energia ja niiden ero.`,
          usual: [
            [(s.m * ms(30) ** 2) / 2000, 'Laskit nopeuksien eron ja korotit sen toiseen. Laske ensin molemmat energiat, sitten niiden ero.', 1.2],
            [(s.m * (80 ** 2 - 50 ** 2)) / 2000, 'Nopeudet ovat kilometreinä tunnissa. Muunna ne metreiksi sekunnissa.', 40],
            [E * 1000, 'Tämä on jouleina. Muunna se kilojouleiksi.', 4000],
            [E * 2, 'Unohditko luvun ½?', 6],
          ],
        }),
        wrongNumber(s.s, far, far * 0.03, {
          at: 's',
          unit: 'm',
          empty: `Jarrutusvoima ${fi(s.F / 1000, 1)} kN tekee työn ${fi(E)} kJ. Millä matkalla?`,
          far: 'Jaa liike-energian muutos jarrutusvoimalla. Käytä samoja yksiköitä: J ja N, tai kJ ja kN.',
          usual: [
            [stops(s, 80), 'Tällä matkalla auto pysähtyy kokonaan. Nyt nopeudeksi jää 50 km/h.', 1],
            [stops(s, 30), 'Nopeus pienenee 30 km/h, mutta matka ei ole sama kuin nopeudesta 30 km/h nollaan. Käytä energian muutosta.', 0.4],
          ],
        }),
      ) ?? { ok: true, say: `Liike-energia pienenee ${fi(E)} kJ. Siihen tarvitaan ${fi(far)} m. Kun nopeus kaksinkertaistuu, jarrutusmatka nelinkertaistuu.${s.guess === 'four' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, v: 80, list: [40, 60, 80].map((v) => ({ v, s: Number(stops(s, v).toFixed(1)) })), guess: s.guess || 'four', E: fi(drop(s) / 1000), s: fi(drop(s) / s.F) }),
  vary: (n) => [{ m: 1300, F: 7000 }, { m: 1800, F: 8500 }, { m: 1600, F: 9000 }][(n - 1) % 3],
  after: (s) =>
    `$$\\Delta E_\\mathrm k=\\tfrac12m(v^2-v_0^2)$$\n\n$$\\tfrac12\\cdot${tex(s.m)}\\cdot(13{,}9^2-22{,}2^2)\\ \\mathrm J\\approx-${tex(drop(s) / 1000)}\\ \\mathrm{kJ}$$\n\nLiike-energia pienenee. Jarrutusvoiman työ on $-Fs$:\n\n$$s=\\frac{${tex(drop(s) / 1000)}\\ \\mathrm{kJ}}{${tex(s.F / 1000, 1)}\\ \\mathrm{kN}}\\approx${tex(drop(s) / s.F)}\\ \\mathrm m$$\n\nLiike-energia riippuu nopeuden **neliöstä**. Siksi pienikin ylinopeus pidentää jarrutusmatkaa paljon.\n\nVertaa: jarrutus nopeudesta 80 km/h nopeuteen 50 km/h vaatii ${fi(drop(s) / s.F)} m. Jarrutus nopeudesta 50 km/h nollaan vaatii vain ${fi(stops(s, 50))} m.`,
  limits: { m: [600, 4000], F: [2000, 20000], v: [20, 100] },
})

// ------------------------------------------------------------------ everything free
type Free = { H: number; m: number; mu: number }
function FreeScene({ s, set }: SceneProps<Free>) {
  const track = useMemo((): Track => ({ ...bowl, rough: s.mu > 0 ? [[3.5, 8.5, s.mu]] : [] }), [s.mu])
  const list = useMemo(() => ride(track, from(s.H), 0, 30), [track, s.H])
  const run = useRun({ end: list[list.length - 1].t, rate: 1 })
  const now = momentAt(list, run.t)
  const h = track.h(now.x)
  const change = (patch: Partial<Free>, live?: boolean) => {
    run.seek(0)
    set(patch, live)
  }
  return (
    <>
      <TrackView track={track} list={list} t={run.t} tall={4.6} heights={[0, s.H]} who="board" arrow height={250} label={`Skeittaaja kulhossa, korkeus ${fi(h, 2)} metriä.`} />
      <RunBar run={run} />
      <EnergyBars
        list={[
          { kind: 'p', value: s.m * G * h },
          { kind: 'k', value: (s.m * now.v ** 2) / 2 },
          { kind: 'q', value: s.m * now.q },
        ]}
        pile
        max={s.m * G * 4}
        height={230}
        label="Skeittaajan energiat."
      />
      <div className="sim-sliders">
        <Slider label="Lähtökorkeus" sym={<>h<sub>0</sub></>} unit="m" value={s.H} min={1} max={4} step={0.1} nudge={0.5} digits={1} onLive={(H) => change({ H }, true)} onDone={(H) => change({ H })} />
        <Slider label="Kitkakerroin pohjalla" sym="μ" value={s.mu} min={0} max={0.4} step={0.01} nudge={0.05} digits={2} onLive={(mu) => change({ mu }, true)} onDone={(mu) => change({ mu })} />
        <Slider label="Massa" sym="m" unit="kg" value={s.m} min={40} max={90} step={5} onLive={(m) => change({ m }, true)} onDone={(m) => change({ m })} />
      </div>
    </>
  )
}

export default {
  terms: TERMS['fy4-energia'],
  steps: { kulho: bowlStep, radat: waysStep, kitka: roughStep, jousi: springStep, jarrutus: brakeStep },
  free: {
    text: 'Lisää kitkaa ja seuraa palkkeja. Kokeile: milloin mekaaninen energia säilyy? Mikä palkki kasvaa, kun se ei säily?',
    start: { H: 3, m: 60, mu: 0.1 },
    Scene: FreeScene,
  },
  remember: [
    'Mekaaninen energia on $E_\\mathrm k+E_\\mathrm p=\\frac12mv^2+mgh$.',
    'Se säilyy, kun vain paino tai jousi tekee työtä. Kitka pienentää sitä.',
    'Kitkan kanssa: $E_\\text{alku}=E_\\text{loppu}+F_\\mu s$.',
    'Jousen energia on $\\frac12kx^2$.',
    'Kokonaisvoiman työ on liike-energian muutos.',
    'Valitse alku ja loppu ja vertaa niiden energioita. Välissä oleva reitti ei haittaa.',
  ],
  limits: 'Skeittaaja on mallissa yksi piste: hän ei työnnä vauhtia eikä nouse seisomaan. Ilmanvastusta ei ole. Pyörien pyöriminen ei vie energiaa. Radan mitat kuvassa eivät ole samassa mittakaavassa pysty- ja vaakasuunnassa.',
} satisfies Lesson
