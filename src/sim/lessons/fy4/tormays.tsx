import { useMemo } from 'react'
import { about, fi, num, tex } from '../../format'
import { after as speeds, kinetic, lasts, moved, sums, swingUp, triangle, type Crash } from '../../physics/crash'
import { drive, at as where } from '../../physics/line'
import { G } from '../../physics/swing'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, moves, Readings, RunBar, Slider, Toggle } from '../../player/Controls'
import { useRun } from '../../player/useRun'
import { AirbagView, AirTrack, ClayPendulum, FLY, HitPlot, Lanes, Ledger, rises, WallBall } from '../../scenes/crash'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

// ------------------------------------------------------------------ 1 · what is hard to stop?
type Stop = { m: number; u: number; b: number; v: number; ran: boolean; p: string; guess: string; far: string }
const BRAKE = 300
const alike = (s: Stop) => Math.abs(s.b * s.v - s.m * s.u) < 1
function StopScene({ s, set, solved }: SceneProps<Stop>) {
  const list = [
    { who: 'car' as const, m: s.m, v: s.u },
    { who: 'bike' as const, m: s.b, v: s.v },
  ].map((x) => ({ ...x, T: (x.m * x.v) / BRAKE, way: drive(x.v, -BRAKE / x.m, (x.m * x.v) / BRAKE) }))
  const end = Math.max(...list.map((x) => x.T)) + 0.4
  const known = solved || about(num(s.p, 'kg·m/s'), s.m * s.u, 0.02)
  const run = useRun({ end, at: s.ran ? end : 0, rate: 0.6, onEnd: () => alike(s) && set({ ran: true }) })
  const now = list.map((x) => ({ ...x, ...where(x.way, run.t), stopped: run.t >= x.T }))
  return (
    <>
      <Lanes list={now.map((x) => ({ who: x.who, x: x.s, p: x.m * x.v, stopped: x.stopped }))} far={14} step={2} long={0.24} label={`Auto on kulkenut ${fi(now[0].s, 1)} metriä ja pyöräilijä ${fi(now[1].s, 1)} metriä jarrutuksen alusta.`} />
      <RunBar run={{ ...run, rate: run.rate / 0.6, setRate: (r) => run.setRate(r * 0.6) }} digits={2} step={0.05} disabled={!solved && (!known || !s.guess || !alike(s))} />
      <Slider label="Pyöräilijän nopeus" sym="v" unit="m/s" value={s.v} min={2} max={10} step={0.1} nudge={0.5} digits={1} disabled={solved || run.playing || !known} {...moves(set, 'v')} />
      <Readings
        items={[
          { label: 'Auton liikemäärä', value: known ? `${fi(s.m * now[0].v)} kg·m/s` : '? kg·m/s' },
          { label: 'Pyöräilijän liikemäärä', value: known ? `${fi(s.b * now[1].v)} kg·m/s` : '? kg·m/s' },
          ...(solved ? [{ label: 'Liike-energiat alussa', value: `${fi(kinetic(s.m, s.u))} J ja ${fi(kinetic(s.b, s.v))} J` }] : []),
        ]}
      />
      <Fixed items={[`auto ${fi(s.m)} kg, ${fi(s.u, 2)} m/s`, `pyöräilijä pyörineen ${fi(s.b)} kg`, `jarrutusvoima kummallakin ${fi(BRAKE)} N`]} />
    </>
  )
}
const stopStep = step<Stop>({
  text: '[[liikemäärä|Liikemäärä]] on massa kertaa nopeus: $\\bar p=m\\bar v$. Sen yksikkö on kg·m/s. Auto vierii hyvin hitaasti. Pyöräilijä on kevyt mutta nopea.',
  start: { m: 1500, u: 0.4, b: 75, v: 4, ran: false, p: '', guess: '', far: '' },
  tasks: [
    { text: 'Laske auton liikemäärä.', key: 'p', unit: 'kg·m/s' },
    { text: 'Säädä pyöräilijän nopeus niin, että liikemäärät ovat yhtä suuret.', done: alike },
    {
      text: 'Ennusta: kumpaakin jarruttaa yhtä suuri voima. Kumpi pysähtyy ensin?',
      key: 'guess',
      options: [
        ['car', 'auto'],
        ['bike', 'pyöräilijä'],
        ['same', 'Ne pysähtyvät yhtä aikaa.'],
      ],
      lock: (s) => s.ran,
    },
    { text: 'Aja jarrutus loppuun.', done: (s) => s.ran },
    {
      text: 'Kumpi kulki pidemmän matkan ennen pysähtymistä?',
      key: 'far',
      options: [
        ['car', 'auto'],
        ['bike', 'pyöräilijä'],
        ['same', 'Matkat olivat yhtä pitkät.'],
      ],
    },
  ],
  Scene: StopScene,
  hint: 'Kerro auton massa ja nopeus. Jaa tulos pyöräilijän massalla. Niin saat pyöräilijän nopeuden.',
  check: (s) => {
    const p = s.m * s.u
    const typed = wrongNumber(s.p, p, p * 0.02, {
      at: 'p',
      unit: 'kg·m/s',
      empty: 'Laske massa kertaa nopeus. Auton tiedot ovat kuvan alla.',
      far: `Laske p = mv, kun m = ${fi(s.m)} kg ja v = ${fi(s.u, 2)} m/s.`,
      usual: [
        [kinetic(s.m, s.u), 'Tämä on liike-energia ½mv². Liikemäärä on mv.', 2],
        [s.m / s.u, 'Jaoit nopeudella. Liikemäärässä massa ja nopeus kerrotaan.', 40],
      ],
    })
    if (typed) return typed
    if (!alike(s)) return { ok: false, say: `Pyöräilijän liikemäärä on nyt ${fi(s.b * s.v)} kg·m/s ja auton ${fi(p)} kg·m/s. Muuta nopeutta.` }
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.ran) return { ok: false, say: 'Käynnistä jarrutus ja odota, kunnes molemmat ovat pysähtyneet.' }
    return (
      wrongChoice(s.far, 'bike', { at: 'far', empty: 'Katso matkat tien vierestä.', wrong: { car: 'Lue kuvasta, kuinka monta metriä auto kulki.', same: 'Ne pysähtyivät yhtä aikaa. Mutta kumpi oli koko ajan nopeampi?' } }) ?? {
        ok: true,
        say: `Kun liikemäärät ovat yhtä suuret, sama voima pysäyttää molemmat yhtä aikaa: ${fi(p / BRAKE, 1)} sekunnissa.${s.guess === 'same' ? ' Ennusteesi piti paikkansa.' : ''}`,
      }
    )
  },
  solve: (s) => ({ ...s, p: fi(s.m * s.u), v: Number(((s.m * s.u) / s.b).toFixed(1)), guess: s.guess || 'same', ran: true, far: 'bike' }),
  vary: (n) => [{ m: 1200, u: 0.45, b: 72, v: 5 }, { m: 1800, u: 0.35, b: 70, v: 5 }, { m: 1400, u: 0.3, b: 70, v: 4 }][(n - 1) % 3],
  after: (s) => {
    const p = s.m * s.u
    return `$$v=\\frac{p}{m}=\\frac{${tex(p)}\\ \\mathrm{kg\\cdot m/s}}{${tex(s.b)}\\ \\mathrm{kg}}=${tex(p / s.b, 1)}\\ \\frac{\\mathrm m}{\\mathrm s}$$\n\nLiikemäärä kertoo, kuinka **kauan** tietty voima tarvitsee pysäyttämiseen.\n\nLiike-energia kertoo, kuinka **pitkän matkan** se tarvitsee. Pyöräilijän liike-energia on ${fi(kinetic(s.b, p / s.b))} J ja auton vain ${fi(kinetic(s.m, s.u))} J. Siksi pyöräilijä kulkee paljon pidemmälle.\n\nLiikemäärä on vektori. Sen suunta on sama kuin nopeuden suunta.`
  },
  limits: { m: [800, 3000], u: [0.1, 1], b: [50, 100], v: [2, 10] },
})

// ------------------------------------------------------------------ 2 · an airbag
type Bag = { m: number; v: number; T: number; guess: string; I: string; F: string; same: string }
const HARD = 8
const pulse = (s: Pick<Bag, 'm' | 'v'>) => s.m * s.v
/** kN on the average */
const mean = (s: Pick<Bag, 'm' | 'v'>, ms: number) => pulse(s) / ms
function BagScene({ s, set, solved }: SceneProps<Bag>) {
  const I = pulse(s)
  const T = s.T / 1000
  const known = solved || about(num(s.F, 'kN'), mean(s, HARD), 0.02)
  const before = 0.025
  const run = useRun({ end: before + T + 0.012, at: before, rate: 0.03 })
  const t = run.t - before
  const F = triangle(I, T, t)
  return (
    <>
      <AirbagView x={moved(s.v, 0, T, t)} room={(s.v * T) / 2} F={F} label={`Testinuken pää osuu ${s.T > 14 ? 'turvatyynyyn' : 'kojelautaan'} ja pysähtyy ${fi(s.T)} millisekunnissa.`} />
      <RunBar run={{ ...run, rate: run.rate / 0.03, setRate: (r) => run.setRate(r * 0.03) }} digits={0} step={0.002} scale={1000} unit="ms" speak="millisekuntia" />
      <Slider label="Pysähtymisaika" sym="Δt" unit="ms" value={s.T} min={HARD} max={100} step={1} nudge={4} disabled={solved || run.playing || !known} onLive={(T) => { run.seek(before); set({ T }, true) }} onDone={(T) => { run.seek(before); set({ T }) }} />
      <HitPlot I={I} T={T} t={t} xMax={110} y={{ max: 16, ticks: [0, 4, 8, 12, 16] }} mean={known} label={`Kuvaaja: päähän vaikuttava voima ajan funktiona. Voima kestää ${fi(s.T)} millisekuntia.`} />
      <Readings
        items={[
          { label: 'Pinta-ala eli impulssi', value: known ? `${fi(I)} N·s` : '? N·s' },
          { label: 'Keskimääräinen voima', value: known ? `${fi(mean(s, s.T), 2)} kN` : '? kN' },
        ]}
      />
      <Fixed items={[`pää ${fi(s.m, 1)} kg`, `nopeus alussa ${fi(s.v)} m/s`]} />
    </>
  )
}
const soft = (s: Bag) => mean(s, s.T) <= 1.0001
const bagStep = step<Bag>({
  text: 'Auto törmää, mutta testinuken pää jatkaa eteenpäin. Kojelauta tai turvatyyny pysäyttää sen. [[impulssi|Impulssi]] on voima kertaa aika. Se muuttaa liikemäärää: $F\\Delta t=\\Delta p$.',
  start: { m: 5, v: 12, T: HARD, guess: '', I: '', F: '', same: '' },
  tasks: [
    {
      text: 'Ennusta: turvatyyny pysäyttää pään 10 kertaa hitaammin. Mitä voimalle tapahtuu?',
      key: 'guess',
      options: [
        ['tenth', 'Se on 10 kertaa pienempi.'],
        ['same', 'Se ei muutu.'],
        ['more', 'Se on 10 kertaa suurempi.'],
      ],
      lock: (s) => s.T > HARD,
    },
    { text: 'Kuinka suuri impulssi pysäyttää pään?', key: 'I', unit: 'N·s' },
    { text: 'Pää osuu kojelautaan ja pysähtyy 8 millisekunnissa. Laske keskimääräinen voima.', key: 'F', unit: 'kN' },
    { text: 'Nyt voit muuttaa pysähtymisaikaa. Etsi aika, jolla keskimääräinen voima on enintään 1,0 kN.', done: soft },
    {
      text: 'Mikä kuvaajassa pysyy samana, kun aika muuttuu?',
      key: 'same',
      options: [
        ['height', 'korkeus'],
        ['width', 'leveys'],
        ['area', 'pinta-ala'],
      ],
    },
  ],
  Scene: BagScene,
  hint: 'Pään liikemäärä on alussa mv ja lopussa nolla. Impulssi on yhtä suuri kuin tämä muutos. Jaa se ajalla.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    const I = pulse(s)
    const F = mean(s, HARD)
    return (
      first(
        wrongNumber(s.I, I, I * 0.02, {
          at: 'I',
          unit: 'N·s',
          empty: 'Impulssi on yhtä suuri kuin liikemäärän muutos. Laske mv.',
          far: `Pään massa on ${fi(s.m, 1)} kg ja nopeus ${fi(s.v)} m/s. Lopussa nopeus on nolla. Kuinka paljon liikemäärä muuttuu?`,
          usual: [[kinetic(s.m, s.v), 'Tämä on liike-energia. Impulssi muuttaa liikemäärää mv.', 4]],
        }),
        wrongNumber(s.F, F, F * 0.02, {
          at: 'F',
          unit: 'kN',
          empty: `Käytä kaavaa FΔt = Δp. Muunna aika sekunneiksi.`,
          far: `Laske ${fi(I)} N·s : 0,008 s. Muunna tulos kilonewtoneiksi.`,
          usual: [
            [F * 1000, 'Tämä on newtoneina. Muunna se kilonewtoneiksi.', 200],
            [(I * HARD) / 1000, 'Kerroit ajalla. Impulssi on jo voima kertaa aika: ratkaise voima.', 0.05],
            [I / HARD / 1000, 'Millisekunti on sekunnin tuhannesosa: 8 ms = 0,008 s.', 0.0005],
          ],
        }),
        !soft(s) && { ok: false, say: `Voima on nyt ${fi(mean(s, s.T), 2)} kN. Pidennä pysähtymisaikaa.` },
        wrongChoice(s.same, 'area', { at: 'same', empty: 'Muuta aikaa ja katso, miten kolmion muoto muuttuu.', wrong: { height: 'Vertaa kolmion korkeutta, kun aika on 8 ms ja 80 ms.', width: 'Leveys on pysähtymisaika. Sitä sinä muutat.' } }),
      ) ?? { ok: true, say: `Impulssi on aina ${fi(I)} N·s. Kun aika pitenee, voima pienenee samassa suhteessa.${s.guess === 'tenth' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'tenth', I: fi(pulse(s)), F: fi(mean(s, HARD), 2), T: soft(s) ? s.T : 80, same: 'area' }),
  vary: (n) => [{ m: 4.5, v: 14 }, { m: 5, v: 10 }, { m: 4, v: 15 }][(n - 1) % 3],
  after: (s) =>
    `$$F=\\frac{\\Delta p}{\\Delta t}$$\n\n$$\\text{kojelauta: }\\frac{${tex(pulse(s))}\\ \\mathrm{N\\cdot s}}{0{,}008\\ \\mathrm s}\\approx${tex(mean(s, HARD), 1)}\\ \\mathrm{kN}$$\n\n$$\\text{turvatyyny: }\\frac{${tex(pulse(s))}\\ \\mathrm{N\\cdot s}}{0{,}080\\ \\mathrm s}\\approx${tex(mean(s, 80), 2)}\\ \\mathrm{kN}$$\n\nSuuri voima lyhyen ajan ja pieni voima pitkän ajan antavat saman impulssin. Kuvaajassa pinta-ala on sama: kapea ja korkea tai leveä ja matala.\n\nSamalla idealla toimivat kypärän pehmuste, hyppypatja ja polvien koukistaminen, kun hyppäät alas.`,
  limits: { m: [3, 8], v: [5, 20], T: [HARD, 100] },
})

// ------------------------------------------------------------------ 3 · a wall
type Wall = { m: number; v: number; w: number; T: number; ball: string; clay: boolean; rubber: boolean; guess: string; dp: string; F: string }
const change = (s: Pick<Wall, 'm' | 'v' | 'w'>, clay?: boolean) => -s.m * (s.v + (clay ? 0 : s.w))
function WallScene({ s, set, solved }: SceneProps<Wall>) {
  const clay = s.ball === 'clay'
  const [T, w] = [s.T / 1000, clay ? 0 : -s.w]
  const I = change(s, clay)
  const before = 0.02
  const end = before + T + 0.022
  const run = useRun({ end, at: s[clay ? 'clay' : 'rubber'] ? end : 0, rate: 0.015, onEnd: () => set(clay ? { clay: true } : { rubber: true }) })
  const t = run.t - before
  const F = triangle(I, T, t)
  const v = t <= 0 ? s.v : t >= T ? w : 0
  const known = solved || about(num(s.dp, 'kg·m/s'), I, 0.02)
  return (
    <>
      <WallBall x={moved(s.v, w, T, t)} R={0.1} F={F} v={v} soft={clay} wide={0.56} label={`${clay ? 'Savipallo' : 'Kumipallo'} lentää oikealle seinään. Voima on nyt ${fi(F)} newtonia.`} />
      <RunBar run={{ ...run, rate: run.rate / 0.015, setRate: (r) => run.setRate(r * 0.015) }} digits={0} step={0.001} scale={1000} unit="ms" speak="millisekuntia" disabled={!s.guess && !solved} />
      <div className="sim-row spread">
        <Toggle
          label="Pallo"
          value={s.ball}
          options={[
            ['clay', 'savipallo'],
            ['rubber', 'kumipallo'],
          ]}
          onPick={(ball) => {
            run.seek(0)
            set({ ball })
          }}
        />
      </div>
      <HitPlot I={I} T={T} from={before} t={run.t} xMax={50} y={{ min: -3, max: 0.4, ticks: [-3, -2, -1, 0] }} label="Kuvaaja: seinän voima palloon ajan funktiona. Voima on negatiivinen, koska se osoittaa vasemmalle." />
      <Readings
        items={[
          { label: 'Nopeus ennen', value: `+${fi(s.v)} m/s` },
          { label: 'Nopeus jälkeen', value: clay ? '0 m/s' : `−${fi(s.w)} m/s` },
          { label: 'Seinän impulssi', value: clay || known ? `${fi(I, 1)} N·s` : '? N·s' },
        ]}
      />
      <Fixed items={[`pallojen massa ${fi(s.m, 2)} kg`, `kosketus kestää ${fi(s.T, 1)} ms`, 'suunta oikealle on positiivinen']} />
    </>
  )
}
const wallStep = step<Wall>({
  text: 'Kaksi palloa lentää seinään yhtä nopeasti. Savipallo jää seinään. Kumipallo palaa takaisin. Suunta oikealle on positiivinen. Silloin nopeus vasemmalle on negatiivinen.',
  start: { m: 0.4, v: 15, w: 10, T: 8, ball: 'clay', clay: false, rubber: false, guess: '', dp: '', F: '' },
  tasks: [
    {
      text: 'Ennusta: kumpi pallo saa seinältä suuremman impulssin?',
      key: 'guess',
      options: [
        ['clay', 'savipallo, joka pysähtyy'],
        ['rubber', 'kumipallo, joka palaa takaisin'],
        ['same', 'Impulssit ovat yhtä suuret.'],
      ],
      lock: (s) => s.clay && s.rubber,
    },
    { text: 'Heitä molemmat pallot. Katso kuvaajaa.', done: (s) => s.clay && s.rubber },
    { text: 'Laske kumipallon liikemäärän muutos. Merkitse suunta etumerkillä.', key: 'dp', unit: 'kg·m/s' },
    { text: 'Kuinka suurella voimalla seinä keskimäärin työntää kumipalloa?', key: 'F', unit: 'N' },
  ],
  Scene: WallScene,
  hint: 'Muutos on loppu miinus alku: Δp = mu − mv. Kumipallon loppunopeus on negatiivinen.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.clay || !s.rubber) return { ok: false, say: `Heitä myös ${s.clay ? 'kumipallo' : 'savipallo'} ja odota kokeen loppuun.` }
    const dp = change(s)
    const F = -dp / (s.T / 1000)
    return (
      first(
        wrongNumber(s.dp, dp, -dp * 0.02, {
          at: 'dp',
          unit: 'kg·m/s',
          empty: 'Laske liikemäärä ennen ja jälkeen. Vähennä sitten: loppu miinus alku.',
          far: `Ennen: ${fi(s.m, 2)} · ${fi(s.v)}. Jälkeen: ${fi(s.m, 2)} · (−${fi(s.w)}). Mikä on muutos?`,
          usual: [
            [-s.m * (s.v - s.w), 'Pallo vaihtaa suuntaa. Loppunopeus on negatiivinen. Mitä silloin tapahtuu vähennyslaskussa?', 0.05],
            [s.m * (s.v - s.w), 'Pallo vaihtaa suuntaa. Loppunopeus on negatiivinen. Mitä silloin tapahtuu vähennyslaskussa?', 0.05],
            [-dp, 'Suuruus on oikein. Mihin suuntaan muutos osoittaa?', 0.1],
            [-s.m * s.v, 'Näin paljon muuttuu savipallon liikemäärä. Kumipallo saa vielä nopeuden takaisin päin.', 0.05],
          ],
        }),
        wrongNumber(s.F.replace(/^\s*[-−–]/, ''), F, F * 0.02, {
          at: 'F',
          unit: 'N',
          empty: 'Jaa liikemäärän muutos kosketusajalla. Muunna aika sekunneiksi.',
          far: `Kosketus kestää ${fi(s.T, 1)} ms = ${fi(s.T / 1000, 3)} s. Laske F = Δp : Δt.`,
          usual: [
            [F / 1000, 'Kosketusaika on millisekunteina. Muunna se sekunneiksi.', 0.03],
            [2 * F, 'Tämä on suurin voima. Keskimääräinen voima on puolet siitä.', F * 0.02],
          ],
        }),
      ) ?? { ok: true, say: `Muutos on ${fi(dp, 1)} kg·m/s ja keskimääräinen voima ${fi(F)} N vasemmalle. Takaisin palaava pallo saa suuremman impulssin.${s.guess === 'rubber' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'rubber', clay: true, rubber: true, ball: 'rubber', dp: fi(change(s), 1), F: fi(-change(s) / (s.T / 1000)) }),
  vary: (n) => [{ m: 0.3, v: 12, w: 9, T: 6 }, { m: 0.5, v: 14, w: 8, T: 10 }, { m: 0.25, v: 20, w: 14, T: 6 }][(n - 1) % 3],
  after: (s) =>
    `$$\\Delta p=mu-mv$$\n\n$$\\Delta p=${tex(s.m, 2)}\\cdot(-${tex(s.w)}-${tex(s.v)})\\ \\frac{\\mathrm{kg\\,m}}{\\mathrm s}=${tex(change(s), 1)}\\ \\frac{\\mathrm{kg\\,m}}{\\mathrm s}$$\n\n$$F=\\frac{\\Delta p}{\\Delta t}=\\frac{${tex(change(s), 1)}\\ \\mathrm{N\\cdot s}}{${tex(s.T / 1000, 3)}\\ \\mathrm s}\\approx${tex(change(s) / (s.T / 1000))}\\ \\mathrm N$$\n\nMiinusmerkki kertoo suunnan: seinä työntää palloa vasemmalle.\n\nKuvaajan ja aika-akselin välinen pinta-ala on impulssi. Kolmion pinta-ala on kanta kertaa korkeus jaettuna kahdella. Siksi suurin voima on kaksi kertaa keskimääräinen.`,
  limits: { m: [0.1, 1], v: [5, 25], w: [3, 20], T: [4, 12] },
})

// ------------------------------------------------------------------ 4 · what stays the same?
type Two = { m1: number; v1: number; m2: number; way: string; tape: boolean; spring: boolean; guess: string; u: string; Q: string }
const crashOf = (s: Pick<Two, 'm1' | 'v1' | 'm2'>, way: string): Crash => ({ m1: s.m1, v1: s.v1, m2: s.m2, v2: 0, e: way === 'tape' ? 0 : 1 })
const joint = (s: Pick<Two, 'm1' | 'v1' | 'm2'>) => (s.m1 * s.v1) / (s.m1 + s.m2)
/** mJ turned into heat when they stick together */
const heatOf = (s: Pick<Two, 'm1' | 'v1' | 'm2'>) => {
  const x = sums(crashOf(s, 'tape'))
  return (x.E - x.F) * 1000
}
function TwoScene({ s, set, solved }: SceneProps<Two>) {
  const c = crashOf(s, s.way)
  const [a, b, far] = [0.62, 1.05, 2]
  const end = lasts(c, a, b, far, 0.36)
  const known = solved || about(num(s.u, 'm/s'), joint(s), 0.02)
  const run = useRun({ end, at: 0, onEnd: () => set(s.way === 'tape' ? { tape: true } : { spring: true }) })
  const hit = (b - a) / s.v1
  const [u1, u2] = run.t < hit ? [s.v1, 0] : speeds(c)
  const x = sums(c)
  return (
    <>
      <AirTrack c={c} t={run.t} a={a} b={b} far={far} soft={s.way === 'tape'} label={`Ilmarata. Vaunun A nopeus on ${fi(u1, 2)} ja vaunun B nopeus ${fi(u2, 2)} metriä sekunnissa.`} />
      <RunBar run={run} digits={2} step={0.05} disabled={!solved && (!known || !s.guess)} />
      <div className="sim-row spread">
        <Toggle
          label="Vaunujen välissä"
          value={s.way}
          options={[
            ['tape', 'tarranauha'],
            ['spring', 'jouset'],
          ]}
          onPick={(way) => {
            run.seek(0)
            set({ way })
          }}
        />
      </div>
      <div className="sim-pair">
        <Ledger sym="p" unit="kg·m/s" digits={2} values={[s.m1 * u1, s.m2 * u2]} was={x.p} max={0.5} kind="p" label="Liikemäärät." />
        <Ledger sym="E_k" unit="mJ" digits={0} values={[kinetic(s.m1, u1) * 1000, kinetic(s.m2, u2) * 1000]} was={x.E * 1000} max={250} kind="k" label="Liike-energiat." />
      </div>
      <Readings
        items={[
          { label: 'Nopeus A', value: `${fi(u1, 2)} m/s` },
          { label: 'Nopeus B', value: `${fi(u2, 2)} m/s` },
        ]}
      />
      <Fixed items={[`vaunu A ${fi(s.m1, 2)} kg, ${fi(s.v1, 2)} m/s`, `vaunu B ${fi(s.m2, 2)} kg, paikallaan`]} />
    </>
  )
}
const twoStep = step<Two>({
  text: 'Vaunut liikkuvat ilmaradalla lähes ilman kitkaa. A törmää paikallaan olevaan vaunuun B. [[törmäys|Törmäys]] on [[kimmoisa]], jos liike-energia säilyy. Muuten se on [[kimmoton]].',
  start: { m1: 0.4, v1: 0.9, m2: 0.2, way: 'tape', tape: false, spring: false, guess: '', u: '', Q: '' },
  tasks: [
    {
      text: 'Ennusta: vaunut tarttuvat yhteen. Mikä säilyy?',
      key: 'guess',
      options: [
        ['p', 'vain liikemäärä'],
        ['E', 'vain liike-energia'],
        ['both', 'molemmat'],
      ],
      lock: (s) => s.tape,
    },
    { text: 'Laske vaunujen yhteinen nopeus, kun ne tarttuvat yhteen.', key: 'u', unit: 'm/s' },
    { text: 'Aja koe tarranauhalla ja jousilla. Seuraa palkkeja.', done: (s) => s.tape && s.spring },
    { text: 'Kuinka paljon liike-energiaa muuttui lämmöksi tarranauhan kanssa?', key: 'Q', unit: 'mJ' },
  ],
  Scene: TwoScene,
  hint: 'Liikemäärä ennen on yhtä suuri kuin liikemäärä jälkeen. Tarttuneilla vaunuilla on sama nopeus ja yhteinen massa: m₁v₁ = (m₁ + m₂)u.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    const u = joint(s)
    const Q = heatOf(s)
    const whole = kinetic(s.m1, s.v1) * 1000
    const typed = wrongNumber(s.u, u, u * 0.02, {
      at: 'u',
      unit: 'm/s',
      empty: 'Laske vaunun A liikemäärä. Jaa se vaunujen yhteisellä massalla.',
      far: `Liikemäärä on ${fi(s.m1 * s.v1, 2)} kg·m/s. Kuinka suuri massa liikkuu törmäyksen jälkeen?`,
      usual: [
        [s.v1 * Math.sqrt(s.m1 / (s.m1 + s.m2)), 'Oletit, että liike-energia säilyy. Säilyykö se, kun vaunut tarttuvat yhteen?', 0.012],
        [(s.m1 * s.v1) / s.m2, 'Törmäyksen jälkeen liikkuvat molemmat vaunut. Mikä on yhteinen massa?', 0.03],
        [s.v1 / 2, 'Nopeus puolittuu vain, kun massat ovat yhtä suuret.', 0.01],
      ],
    })
    if (typed) return typed
    if (!s.tape || !s.spring) return { ok: false, say: `Aja koe myös ${s.tape ? 'jousilla' : 'tarranauhalla'}.` }
    return (
      wrongNumber(s.Q, Q, Q * 0.03, {
        at: 'Q',
        unit: 'mJ',
        empty: 'Vertaa liike-energian kolmatta palkkia ennen törmäystä ja sen jälkeen.',
        far: 'Laske liike-energiat ennen ja jälkeen, tai lue ne palkeista. Mikä on niiden ero?',
        usual: [
          [whole - Q, 'Tämä liike-energia on jäljellä. Kuinka paljon hävisi?', 2],
          [whole, 'Tämä on liike-energia ennen törmäystä. Kuinka paljon siitä hävisi?', 2],
          [Q / 1000, 'Tämä on jouleina. Muunna se millijouleiksi.', 0.001],
        ],
      }) ?? { ok: true, say: `Liikemäärä säilyi molemmissa kokeissa. Liike-energia säilyi vain jousien kanssa. Tarranauhalla siitä hävisi ${fi((100 * Q) / whole)} %.${s.guess === 'p' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'p', u: fi(joint(s), 3), tape: true, spring: true, Q: fi(heatOf(s), 1) }),
  vary: (n) => [{ m1: 0.25, v1: 1.2, m2: 0.35 }, { m1: 0.45, v1: 0.8, m2: 0.35 }, { m1: 0.2, v1: 1.4, m2: 0.5 }][(n - 1) % 3],
  after: (s) => {
    const u = joint(s)
    const [u1, u2] = speeds(crashOf(s, 'spring'))
    return `$$m_1v_1=(m_1+m_2)u$$\n\n$$u=\\frac{${tex(s.m1, 2)}\\cdot${tex(s.v1, 2)}}{${tex(s.m1 + s.m2, 2)}}\\ \\frac{\\mathrm m}{\\mathrm s}\\approx${tex(u, 2)}\\ \\frac{\\mathrm m}{\\mathrm s}$$\n\nVaunut työntävät toisiaan yhtä suurilla voimilla yhtä kauan. Siksi toinen saa juuri sen liikemäärän, jonka toinen menettää. Näin on **jokaisessa** törmäyksessä.\n\nJouset antavat energian takaisin. Tarranauha ei anna: energia muuttuu lämmöksi ja muodonmuutokseksi.\n\nJousien kanssa nopeudet ovat ${fi(u1, 2)} m/s ja ${fi(u2, 2)} m/s. Voit tarkistaa, että sekä liikemäärä että liike-energia ovat samat kuin alussa.`
  },
  limits: { m1: [0.1, 1], v1: [0.3, 2], m2: [0.1, 1] },
})

// ------------------------------------------------------------------ 5 · both stop
type Zero = { m1: number; v1: number; m2: number; v2: number; hit: boolean; guess: string; v: string; energy: string }
const meet = (s: Pick<Zero, 'm1' | 'v1' | 'm2'>) => -(s.m1 * s.v1) / s.m2
const still = (s: Zero) => Math.abs(s.m1 * s.v1 + s.m2 * s.v2) < 0.0051
function ZeroScene({ s, set, solved }: SceneProps<Zero>) {
  const c: Crash = { m1: s.m1, v1: s.v1, m2: s.m2, v2: s.v2, e: 0 }
  const [a, b, far] = [0.55, 1.4, 2]
  const end = lasts(c, a, b, far, 0.36)
  const run = useRun({ end, onEnd: () => still(s) && set({ hit: true }) })
  const hit = (b - a) / (s.v1 - s.v2)
  const [u1, u2] = run.t < hit ? [s.v1, s.v2] : speeds(c)
  const x = sums(c)
  return (
    <>
      <AirTrack c={c} t={run.t} a={a} b={b} far={far} soft label={`Ilmarata. Vaunut tulevat vastakkain. Vaunun A nopeus on ${fi(u1, 2)} ja vaunun B nopeus ${fi(u2, 2)} metriä sekunnissa.`} />
      <RunBar run={run} digits={2} step={0.05} disabled={!s.guess && !solved} />
      <Slider label="Vaunun B nopeus" sym={<>v<sub>B</sub></>} unit="m/s" value={s.v2} min={-1.5} max={-0.1} step={0.02} nudge={0.1} digits={2} disabled={solved || run.playing || !s.guess} onLive={(v2) => { run.seek(0); set({ v2 }, true) }} onDone={(v2) => { run.seek(0); set({ v2 }) }} />
      <div className="sim-pair">
        <Ledger sym="p" unit="kg·m/s" digits={2} values={[s.m1 * u1, s.m2 * u2]} was={x.p} min={-0.4} max={0.4} kind="p" label="Liikemäärät." />
        <Ledger sym="E_k" unit="mJ" digits={0} values={[kinetic(s.m1, u1) * 1000, kinetic(s.m2, u2) * 1000]} was={x.E * 1000} max={420} kind="k" label="Liike-energiat." />
      </div>
      <Fixed items={[`vaunu A ${fi(s.m1, 2)} kg, +${fi(s.v1, 2)} m/s`, `vaunu B ${fi(s.m2, 2)} kg`, 'suunta oikealle on positiivinen']} />
    </>
  )
}
const zeroStep = step<Zero>({
  text: 'Vaunut tulevat nyt vastakkain ja tarttuvat yhteen. Vaunu B on kevyempi. Säädä sen nopeutta niin, että molemmat jäävät paikalleen törmäyksen jälkeen.',
  start: { m1: 0.4, v1: 0.6, m2: 0.25, v2: -0.6, hit: false, guess: '', v: '', energy: '' },
  tasks: [
    {
      text: 'Ennusta: millä nopeudella kevyen vaunun B pitää tulla?',
      key: 'guess',
      options: [
        ['fast', 'nopeammin kuin A'],
        ['same', 'yhtä nopeasti kuin A'],
        ['slow', 'hitaammin kuin A'],
      ],
      lock: (s) => s.hit,
    },
    { text: 'Laske vaunun B nopeus. Merkitse suunta etumerkillä.', key: 'v', unit: 'm/s' },
    { text: 'Säädä nopeus ja aja koe. Molempien pitää pysähtyä.', done: (s) => s.hit },
    {
      text: 'Mihin vaunujen liike-energia joutui?',
      key: 'energy',
      options: [
        ['heat', 'Se muuttui lämmöksi ja muodonmuutokseksi.'],
        ['p', 'Se muuttui liikemääräksi.'],
        ['gone', 'Se katosi kokonaan.'],
      ],
    },
  ],
  Scene: ZeroScene,
  hint: 'Lopussa liikemäärä on nolla. Siksi liikemäärien summan pitää olla nolla jo alussa: m₁v₁ + m₂v₂ = 0.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    const v = meet(s)
    return (
      first(
        wrongNumber(s.v, v, -v * 0.025, {
          at: 'v',
          unit: 'm/s',
          empty: 'Vaunun A liikemäärä on m₁v₁. Mikä vaunun B liikemäärän pitää olla, jotta summa on nolla?',
          far: `Vaunun A liikemäärä on ${fi(s.m1 * s.v1, 2)} kg·m/s. Vaunun B liikemäärän pitää olla yhtä suuri mutta vastakkainen.`,
          usual: [
            [-v, 'Suuruus on oikein. B tulee vastaan. Mikä merkki sen nopeudella on?', 0.02],
            [-s.v1, 'Samalla nopeudella raskaammalla vaunulla on enemmän liikemäärää. Laske liikemäärät.', 0.01],
            [-(s.m2 * s.v1) / s.m1, 'Vaihdoitko massat? Kevyen vaunun pitää olla nopeampi.', 0.01],
          ],
        }),
        !s.hit && { ok: false, say: `Säädä vaunun B nopeudeksi noin ${fi(v, 2)} m/s ja aja koe loppuun.` },
        wrongChoice(s.energy, 'heat', { at: 'energy', empty: 'Katso liike-energian palkkeja ennen törmäystä ja sen jälkeen.', wrong: { p: 'Liikemäärä oli nolla jo ennen törmäystä. Muuttuiko se?', gone: 'Energia ei katoa. Missä muodossa se voi olla, kun vaunut ovat paikallaan?' } }),
      ) ?? { ok: true, say: `Kun B tulee nopeudella ${fi(v, 2)} m/s, liikemäärien summa on nolla ennen törmäystä ja sen jälkeen.${s.guess === 'fast' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'fast', v: fi(meet(s), 2), v2: Number((Math.round(meet(s) / 0.02) * 0.02).toFixed(2)), hit: true, energy: 'heat' }),
  vary: (n) => [{ m1: 0.5, v1: 0.48, m2: 0.3, v2: -0.5 }, { m1: 0.45, v1: 0.5, m2: 0.25, v2: -0.4 }, { m1: 0.35, v1: 0.8, m2: 0.2, v2: -0.8 }][(n - 1) % 3],
  after: (s) =>
    `$$m_1v_1+m_2v_2=0\\quad\\Rightarrow\\quad v_2=-\\frac{m_1v_1}{m_2}$$\n\n$$v_2=-\\frac{${tex(s.m1, 2)}\\cdot${tex(s.v1, 2)}}{${tex(s.m2, 2)}}\\ \\frac{\\mathrm m}{\\mathrm s}=${tex(meet(s), 2)}\\ \\frac{\\mathrm m}{\\mathrm s}$$\n\nLiikemäärä on vektori: vastakkaiset liikemäärät kumoavat toisensa. Energialla ei ole suuntaa, joten energiat eivät kumoa toisiaan.\n\nSama lasku toimii myös toisin päin. Kun hyppäät veneestä laiturille, liikemäärä on alussa nolla. Siksi vene lähtee taaksepäin. Kevyt vene lähtee nopeammin kuin raskas.`,
  limits: { m1: [0.1, 1], v1: [0.2, 1.5], m2: [0.1, 1], v2: [-1.5, -0.1] },
})

// ------------------------------------------------------------------ 6 · how fast was the ball?
type Clay = { m: number; M: number; v: number; shot: boolean; one: string; two: string; u: string; v0: string }
const STRING = 0.8
/** m, as it is read from the scale */
const height = (s: Pick<Clay, 'm' | 'M' | 'v'>) => Number(swingUp(s.m / 1000, s.M / 1000, s.v).toFixed(3))
const slow = (s: Pick<Clay, 'm' | 'M' | 'v'>) => Math.sqrt(2 * G * height(s))
const quick = (s: Pick<Clay, 'm' | 'M' | 'v'>) => (slow(s) * (s.m + s.M)) / s.m
function ClayScene({ s, set, solved }: SceneProps<Clay>) {
  const h = height(s)
  const end = FLY + rises(STRING, h)
  const run = useRun({ end, at: s.shot ? end : 0, rate: 0.7, onEnd: () => set({ shot: true }) })
  const ready = solved || (!!s.one && !!s.two)
  return (
    <>
      <ClayPendulum t={run.t} L={STRING} h={h} shown={s.shot && run.t >= end} label={`Puupala roikkuu langoissa. ${s.shot ? `Savipallon osuttua se nousi ${fi(h * 100, 1)} senttimetriä.` : 'Vieressä on laite, joka ampuu savipallon.'}`} />
      <div className="sim-row spread">
        <button type="button" className="btn" disabled={!ready || run.playing} onClick={run.restart}>
          {s.shot ? 'Ammu uudelleen' : 'Ammu savipallo'}
        </button>
        <span className="muted small">{!ready ? 'Vastaa ensin kahteen kysymykseen.' : run.playing ? (run.t < FLY ? 'Vaihe 1: osuma' : 'Vaihe 2: heilahdus') : s.shot ? 'Kuva pysähtyi ylimpään kohtaan.' : ''}</span>
      </div>
      <Readings
        items={[
          { label: 'Nousukorkeus', value: s.shot ? `${fi(h * 100, 1)} cm` : '? cm' },
          { label: 'Pallon nopeus', value: solved ? `${fi(quick(s))} m/s` : '? m/s' },
        ]}
      />
      <Fixed items={[`savipallo ${fi(s.m)} g`, `puupala ${fi(s.M)} g`]} />
    </>
  )
}
const clayStep = step<Clay>({
  text: 'Savipallo on liian nopea sekuntikellolle. Siksi se ammutaan puupalaan, joka roikkuu langoissa. Pallo tarttuu palaan. Sitten ne heilahtavat yhdessä ylös.',
  start: { m: 20, M: 480, v: 50, shot: false, one: '', two: '', u: '', v0: '' },
  tasks: [
    {
      text: 'Vaihe 1: pallo tarttuu palaan. Mitä lakia voit käyttää?',
      key: 'one',
      options: [
        ['p', 'Liikemäärä säilyy.'],
        ['E', 'Mekaaninen energia säilyy.'],
      ],
    },
    {
      text: 'Vaihe 2: pala heilahtaa ylös. Mitä lakia voit käyttää?',
      key: 'two',
      options: [
        ['p', 'Liikemäärä säilyy.'],
        ['E', 'Mekaaninen energia säilyy.'],
      ],
    },
    { text: 'Ammu pallo ja lue nousukorkeus.', done: (s) => s.shot },
    { text: 'Laske palan nopeus heti osuman jälkeen.', key: 'u', unit: 'm/s' },
    { text: 'Laske pallon nopeus ennen osumaa.', key: 'v0', unit: 'm/s' },
  ],
  Scene: ClayScene,
  hint: 'Laske lopusta alkuun. Ensin heilahdus: ½(m + M)u² = (m + M)gh. Sitten osuma: mv = (m + M)u.',
  check: (s) => {
    const [u, v] = [slow(s), quick(s)]
    return (
      first(
        wrongChoice(s.one, 'p', { at: 'one', empty: 'Mieti, millainen törmäys tämä on.', wrong: { E: 'Pallo tarttuu kiinni ja sen muoto muuttuu. Millainen törmäys se on? Mitä liike-energialle tapahtuu siinä?' } }),
        wrongChoice(s.two, 'E', { at: 'two', empty: 'Mieti, mitkä voimat vaikuttavat palaan heilahduksen aikana.', wrong: { p: 'Pala hidastuu ja pysähtyy ylhäällä. Pysyykö sen liikemäärä samana?' } }),
        !s.shot && { ok: false, say: 'Molemmat lait ovat oikein. Ammu nyt savipallo.' },
        wrongNumber(s.u, u, u * 0.02, {
          at: 'u',
          unit: 'm/s',
          empty: 'Heilahduksessa liike-energia muuttuu potentiaalienergiaksi. Ratkaise u.',
          far: `Laske u = √(2gh), kun h = ${fi(height(s), 3)} m.`,
          usual: [
            [Math.sqrt(2 * G * height(s) * 100), 'Korkeus on senttimetreinä. Muunna se metreiksi.', 0.5],
            [u * u, 'Tämä on u². Ota vielä neliöjuuri.', 0.1],
          ],
        }),
        wrongNumber(s.v0, v, v * 0.03, {
          at: 'v0',
          unit: 'm/s',
          empty: 'Käytä liikemäärän säilymistä: mv = (m + M)u.',
          far: `Yhteinen massa on ${fi(s.m + s.M)} g ja pallon massa ${fi(s.m)} g. Kuinka monta kertaa nopeampi pallo oli?`,
          usual: [
            [u * Math.sqrt((s.m + s.M) / s.m), 'Käytit osumassa energian säilymistä. Suurin osa energiasta muuttuu kuitenkin lämmöksi.', 0.4],
            [(u * s.M) / s.m, 'Osuman jälkeen liikkuvat pala ja pallo yhdessä. Laske massat yhteen.', 0.4],
          ],
        }),
      ) ?? { ok: true, say: `Pallon nopeus oli noin ${fi(v)} m/s. Liike-energiasta ${fi(100 * (1 - s.m / (s.m + s.M)))} % muuttui osumassa lämmöksi.` }
    )
  },
  solve: (s) => ({ ...s, one: 'p', two: 'E', shot: true, u: fi(slow(s), 2), v0: fi(quick(s), 1) }),
  vary: (n) => [{ m: 25, M: 475, v: 44 }, { m: 15, M: 485, v: 60 }, { m: 30, M: 570, v: 42 }][(n - 1) % 3],
  after: (s) =>
    `Vaihe 2, heilahdus:\n\n$$u=\\sqrt{2gh}=\\sqrt{2\\cdot9{,}81\\cdot${tex(height(s), 3)}}\\ \\frac{\\mathrm m}{\\mathrm s}\\approx${tex(slow(s), 2)}\\ \\frac{\\mathrm m}{\\mathrm s}$$\n\nVaihe 1, osuma:\n\n$$v=\\frac{(m+M)u}{m}=\\frac{${tex(s.m + s.M)}\\ \\mathrm g}{${tex(s.m)}\\ \\mathrm g}\\cdot${tex(slow(s), 2)}\\ \\frac{\\mathrm m}{\\mathrm s}\\approx${tex(quick(s))}\\ \\frac{\\mathrm m}{\\mathrm s}$$\n\n**Liikemäärä** säilyy, kun ulkoisten voimien summa on nolla tai törmäys on hyvin lyhyt.\n\n**Mekaaninen energia** säilyy, kun vain paino tai jousi tekee työtä. Silloin mikään ei lämpene.\n\nHeilahduksessa paino ja langat muuttavat liikemäärää. Osumassa savi lämpenee. Siksi kumpikin laki sopii vain yhteen vaiheeseen.`,
  limits: { m: [10, 40], M: [300, 800], v: [25, 65] },
})

// ------------------------------------------------------------------ everything free
type Free = { m1: number; v1: number; m2: number; v2: number; e: number }
function FreeScene({ s, set }: SceneProps<Free>) {
  const c: Crash = s
  const [a, b, far] = [0.7, 1.25, 2]
  const end = useMemo(() => lasts(c, a, b, far, 0.36), [s.m1, s.v1, s.m2, s.v2, s.e]) // eslint-disable-line react-hooks/exhaustive-deps
  const run = useRun({ end })
  const meets = s.v1 > s.v2
  const hit = meets ? (b - a) / (s.v1 - s.v2) : Infinity
  const [u1, u2] = run.t < hit ? [s.v1, s.v2] : speeds(c)
  const x = sums(c)
  const change = (patch: Partial<Free>, live?: boolean) => {
    run.seek(0)
    set(patch, live)
  }
  const item = (key: keyof Free) => ({ value: s[key], onLive: (v: number) => change({ [key]: v }, true), onDone: (v: number) => change({ [key]: v }) })
  return (
    <>
      <AirTrack c={c} t={run.t} a={a} b={b} far={far} soft={s.e < 0.01} label={`Ilmarata. Vaunun A nopeus on ${fi(u1, 2)} ja vaunun B nopeus ${fi(u2, 2)} metriä sekunnissa.`} />
      <RunBar run={run} digits={2} step={0.05} />
      {!meets && <p className="muted small">Vaunut eivät törmää: A ei saa vaunua B kiinni.</p>}
      <div className="sim-pair">
        <Ledger sym="p" unit="kg·m/s" digits={2} values={[s.m1 * u1, s.m2 * u2]} was={x.p} min={-0.8} max={0.8} kind="p" label="Liikemäärät." />
        <Ledger sym="E_k" unit="mJ" digits={0} values={[kinetic(s.m1, u1) * 1000, kinetic(s.m2, u2) * 1000]} was={x.E * 1000} max={800} kind="k" label="Liike-energiat." />
      </div>
      <div className="sim-sliders">
        <Slider label="Massa A" sym={<>m<sub>A</sub></>} unit="kg" min={0.1} max={0.8} step={0.05} digits={2} {...item('m1')} />
        <Slider label="Nopeus A" sym={<>v<sub>A</sub></>} unit="m/s" min={-1} max={1} step={0.05} nudge={0.1} digits={2} {...item('v1')} />
        <Slider label="Massa B" sym={<>m<sub>B</sub></>} unit="kg" min={0.1} max={0.8} step={0.05} digits={2} {...item('m2')} />
        <Slider label="Nopeus B" sym={<>v<sub>B</sub></>} unit="m/s" min={-1} max={1} step={0.05} nudge={0.1} digits={2} {...item('v2')} />
        <Slider label="Kimmoisuus" value={s.e} min={0} max={1} step={0.05} nudge={0.1} digits={2} onLive={(e) => change({ e }, true)} onDone={(e) => change({ e })} />
      </div>
    </>
  )
}

export default {
  terms: TERMS['fy4-tormays'],
  steps: { liikemaara: stopStep, tyyny: bagStep, seina: wallStep, vaunut: twoStep, nolla: zeroStep, heiluri: clayStep },
  free: {
    text: 'Säädä massat, nopeudet ja kimmoisuus: 1 on täysin kimmoisa, 0 tarttuu yhteen. Kokeile: milloin vaunut vaihtavat nopeuksia? Milloin A pysähtyy kokonaan?',
    start: { m1: 0.3, v1: 0.8, m2: 0.3, v2: 0, e: 1 },
    Scene: FreeScene,
  },
  remember: [
    'Liikemäärä on $\\bar p=m\\bar v$. Se on vektori.',
    'Impulssi muuttaa liikemäärää: $F\\Delta t=\\Delta p$. Kuvaajassa $(t,F)$ se on pinta-ala.',
    'Valitse positiivinen suunta. Merkitse vastakkainen nopeus miinusmerkillä.',
    'Liikemäärä säilyy jokaisessa törmäyksessä: $m_1v_1+m_2v_2=m_1u_1+m_2u_2$.',
    'Liike-energia säilyy vain kimmoisassa törmäyksessä.',
    'Kun kappaleet tarttuvat yhteen, liike-energiaa häviää eniten.',
  ],
  limits: 'Törmäys on mallissa hyvin lyhyt. Voima kasvaa ja pienenee tasaisesti; oikeassa törmäyksessä kuvaaja on epätasaisempi. Vaunujen kitkaa ja ilmanvastusta ei ole. Kaikki liike on yhdellä suoralla.',
} satisfies Lesson
