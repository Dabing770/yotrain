import { useMemo } from 'react'
import { about, clamp, digitsFor, fi, near, num, tex } from '../../format'
import { balance, later, SUN, toSpace, ZERO } from '../../physics/earth'
import { emission, EMITS, steady, waterPower, whole, windPower, type Mix, type Source } from '../../physics/energy'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, moves, Readings, RunBar, Slider } from '../../player/Controls'
import { Plot, Stage } from '../../player/Svg'
import { useRun } from '../../player/useRun'
import { MeasurePlot, Record } from '../../scenes/bench'
import { Greenhouse, Turbine } from '../../scenes/climate'
import { Plant } from '../../scenes/energy'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

const three = (x: number) => fi(x, digitsFor(x))

// ------------------------------------------------------------------ 1 · twice the wind
type Gust = { v: number; P: number }
type Wind = { v: number; list: Gust[]; guess: string; times: string }
const BLADE = 50
const MW = (v: number) => windPower(v, BLADE) / 1e6
const doubled = (list: Gust[]) => list.some((p) => list.some((q) => near(q.v, 2 * p.v, 0.01)))
function WindScene({ s, set, solved }: SceneProps<Wind>) {
  const P = MW(s.v)
  return (
    <>
      <div className="sim-two even">
        <Turbine v={s.v} r={BLADE} />
        <MeasurePlot
          x={{ max: 13, sym: 'v', unit: 'm/s', ticks: [0, 2, 4, 6, 8, 10, 12] }}
          y={{ max: 4, sym: 'P', unit: 'MW', ticks: [0, 1, 2, 3, 4] }}
          points={s.list.map((p) => [p.v, p.P])}
          cursor={s.guess ? [s.v, P] : undefined}
          height={230}
          label={`Kuvaaja: tuulivoimalan teho tuulen nopeuden funktiona. Mittauksia on ${s.list.length}.`}
        />
      </div>
      <Slider label="Tuulen nopeus" sym="v" unit="m/s" value={s.v} min={1} max={12} step={0.5} nudge={1} digits={1} disabled={solved || !s.guess} {...moves(set, 'v')} />
      <Readings items={[{ label: 'Sähköteho', value: s.guess ? `${fi(P, 2)} MW` : '? MW' }]} />
      <Record list={s.list} now={{ v: s.v, P }} by="v" set={(list) => set({ list })} disabled={solved || !s.guess} />
    </>
  )
}
const wind = step<Wind>({
  text: 'Tuulivoimala muuttaa tuulen liike-energiaa sähköksi. Kuinka paljon teho kasvaa, kun tuuli voimistuu?',
  start: { v: 3, list: [], guess: '', times: '' },
  tasks: [
    {
      text: 'Ennusta: tuulen nopeus kaksinkertaistuu. Kuinka monikertaiseksi teho kasvaa?',
      key: 'guess',
      options: [
        ['2', 'kaksinkertaiseksi'],
        ['4', 'nelinkertaiseksi'],
        ['8', 'kahdeksankertaiseksi'],
      ],
      lock: (s) => s.list.length > 0,
    },
    { text: 'Tallenna teho nopeudella 5 m/s ja nopeudella 10 m/s. Vertaa.', done: (s) => doubled(s.list) },
    { text: 'Tuuli voimistuu nopeudesta 4 m/s nopeuteen 12 m/s. Kuinka monikertaiseksi teho kasvaa?', key: 'times', unit: '-kertaiseksi' },
  ],
  Scene: WindScene,
  hint: 'Teho on verrannollinen nopeuden kolmanteen potenssiin. Laske ensin, kuinka monikertaiseksi nopeus kasvaa.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!doubled(s.list)) return { ok: false, say: s.list.length ? 'Tallenna vielä teho kaksi kertaa suuremmalla nopeudella.' : 'Aseta tuulen nopeudeksi 5 m/s ja tallenna teho.' }
    return (
      wrongNumber(s.times, 27, 0.6, {
        at: 'times',
        unit: '-kertaiseksi',
        empty: 'Kun nopeus kaksinkertaistui, teho kasvoi 2³-kertaiseksi. Entä kun nopeus kolminkertaistuu?',
        far: 'Nopeus kolminkertaistuu. Korota luku 3 kolmanteen potenssiin.',
        usual: [
          [3, 'Nopeus kasvaa kolminkertaiseksi. Kasvaako teho samalla tavalla?', 0.1],
          [9, 'Laskit toisen potenssin. Vertaa mittauksiin: 2 · 2 = 4, mutta teho kasvoi kahdeksankertaiseksi.', 0.1],
          [24, 'Nopeus kasvaa kolminkertaiseksi, ei kaksinkertaiseksi. Montako kertaa kerrot luvun 3?', 0.4],
          [512, 'Nopeus kasvaa 4 → 12. Kuinka monikertaiseksi? Ei kahdeksankertaiseksi.', 1],
        ],
      }) ?? { ok: true, say: `Teho kasvaa 3³ = 27-kertaiseksi.${s.guess === '8' ? ' Ennusteesi piti paikkansa: kaksinkertainen nopeus antoi kahdeksankertaisen tehon.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, v: 10, list: [2.5, 5, 7.5, 10].map((v) => ({ v, P: MW(v) })), guess: s.guess || '8', times: '27' }),
  after:
    'Tuulen teho roottorin läpi on\n\n$$P=\\tfrac12\\rho Av^3$$\n\nSiinä $\\rho$ on ilman tiheys ja $A$ on [[roottori|roottorin]] pinta-ala. Miksi kolmas potenssi? Kun tuuli on kaksi kertaa nopeampi, ilman liike-energia on nelinkertainen, **ja** ilmaa tulee kaksi kertaa enemmän: $4\\cdot2=8$.\n\nSiksi tuulivoimalat rakennetaan korkeiksi: ylhäällä tuulee enemmän. Voimala saa tuulen tehosta talteen noin 40 %.',
  limits: { v: [1, 12] },
})

// ------------------------------------------------------------------ 2 · water that falls
type Water = { q: number; h: number; q2: number; goal: number; mass: string; P: string }
const ETA = 0.9
const river = (s: Water) => waterPower(s.q, s.h, ETA) / 1e6
const right = (s: Water) => about(num(s.P, 'MW'), river(s), 0.025)
function WaterScene({ s, set, solved }: SceneProps<Water>) {
  const open = solved || right(s)
  const P = waterPower(s.q2, s.h, ETA) / 1e6
  return (
    <>
      <Plant open={s.q2 > 0} label={`Vesivoimala. Vesi putoaa ${fi(s.h)} metriä. Virtaama on ${fi(s.q2)} kuutiometriä sekunnissa.`} height={250} />
      <Slider label="Virtaama" sym="q" unit="m³/s" value={s.q2} min={0} max={150} step={1} nudge={5} disabled={!open || solved} {...moves(set, 'q2')} />
      <Readings items={[{ label: 'Sähköteho', value: open ? `${fi(P, 1)} MW` : '? MW', tone: open && near(P, s.goal, 0.15) ? 'good' : undefined }]} />
      <Fixed items={[`pudotus ${fi(s.h)} m`, 'hyötysuhde 90 %', 'veden tiheys 1 000 kg/m³']} />
      {!open && <p className="muted small">Laske ensin teho. Sitten voit säätää virtaamaa.</p>}
    </>
  )
}
const water = step<Water>({
  text: 'Vesi putoaa padolta turbiiniin. [[virtaama|Virtaama]] kertoo, kuinka monta kuutiometriä vettä kulkee turbiinin läpi sekunnissa. Nyt se on 80 m³/s.',
  start: { q: 80, h: 25, q2: 80, goal: 10, mass: '', P: '' },
  tasks: [
    { text: 'Kuinka suuri massa vettä kulkee turbiinin läpi sekunnissa?', key: 'mass', unit: 'kg' },
    { text: 'Laske voimalan sähköteho.', key: 'P', unit: 'MW' },
    { text: 'Yöllä riittää 10 MW. Säädä virtaamaa niin, että teho on 10 MW.', done: (s) => right(s) && near(waterPower(s.q2, s.h, ETA) / 1e6, s.goal, 0.15) },
  ],
  Scene: WaterScene,
  hint: 'Laske, kuinka paljon potentiaalienergiaa vesi menettää yhdessä sekunnissa: mgh. Kerro sitten hyötysuhteella.',
  check: (s) => {
    const m = s.q * 1000
    const P = river(s)
    return (
      first(
        wrongNumber(s.mass, m, m * 0.005, {
          at: 'mass',
          unit: 'kg',
          empty: 'Kuutiometri vettä painaa 1 000 kg. Kuinka paljon on 80 kuutiometriä?',
          far: 'Kerro virtaama veden tiheydellä.',
          usual: [[s.q, 'Tämä on tilavuus. Kuinka monta kiloa on yksi kuutiometri vettä?', 0.5], [s.q / 1000, 'Kerro tiheydellä, älä jaa.', 0.001]],
        }),
        wrongNumber(s.P, P, P * 0.025, {
          at: 'P',
          unit: 'MW',
          empty: 'Laske mgh yhden sekunnin vedelle. Koska aika on 1 s, tulos on teho. Muista hyötysuhde.',
          far: `Kerro massa ${fi(m)} kg, g = 9,81 m/s², pudotus ${fi(s.h)} m ja hyötysuhde 0,90. Muuta watit megawateiksi.`,
          usual: [
            [P / ETA, 'Hyötysuhde puuttuu. Vain 90 % energiasta muuttuu sähköksi.', 0.25],
            [P / ETA / ETA, 'Jaoit hyötysuhteella. Sähkötehon pitää olla pienempi kuin veden teho.', 0.3],
            [P * 1000, 'Tämä on teho kilowatteina. Kuinka monta megawattia se on?', 300],
            [P * 1e6, 'Tämä on teho watteina. Kuinka monta megawattia se on?', 3e5],
            [P / 9.81, 'Kaavassa on myös g = 9,81 m/s².', 0.05],
          ],
        }),
        !near(waterPower(s.q2, s.h, ETA) / 1e6, s.goal, 0.15) && { ok: false, say: 'Teho on oikein. Säädä nyt virtaamaa, kunnes teho on 10 MW.' },
      ) ?? { ok: true, say: `Täysi teho on ${fi(P, 1)} MW. Pienempi virtaama, ${fi(s.q2)} m³/s, antaa 10 MW.` }
    )
  },
  solve: (s) => ({ ...s, mass: fi(s.q * 1000), P: fi(river(s), 1), q2: Math.round((s.goal * 1e6) / waterPower(1, s.h, ETA)) }),
  after: (s) =>
    `Yhdessä sekunnissa putoaa ${fi(s.q * 1000)} kg vettä:\n\n$$P=\\eta\\,\\frac{mgh}{t}=0{,}90\\cdot\\frac{${tex(s.q * 1000)}\\ \\mathrm{kg}\\cdot9{,}81\\ \\frac{\\mathrm m}{\\mathrm{s^2}}\\cdot${tex(s.h)}\\ \\mathrm m}{1\\ \\mathrm s}\\approx${tex(river(s), 1)}\\ \\mathrm{MW}$$\n\nVesivoiman tehoa on helppo säätää: luukkua avataan tai suljetaan. Siksi se sopii hyvin yhteen tuulivoiman kanssa. Järven vesi on samalla energiavarasto.\n\nHaitta: pato muuttaa jokea ja estää kalojen kulun.`,
  limits: { q: [1, 500], h: [1, 200], q2: [0, 150], goal: [1, 100] },
})

// ------------------------------------------------------------------ 3 · how many turbines for one reactor?
type Count = { P: number; share: number; big: number; runs: number; n: number; mean: string; count: string; enough: string }
const HOURS = Array.from({ length: 57 }, (_, i) => i * 3)
/** A week of wind that was made up, as shares of the full power; its mean is `share`. */
export function week(share: number): number[] {
  const raw = HOURS.map((t) => 0.31 * Math.sin((2 * Math.PI * t) / 73 + 0.7) + 0.2 * Math.sin((2 * Math.PI * t) / 27 + 2.1) + 0.09 * Math.sin((2 * Math.PI * t) / 11))
  let [low, high] = [-1, 2]
  const at = (c: number) => raw.map((x) => clamp(x + c, 0.02, 1))
  const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length
  for (let i = 0; i < 40; i++) mean(at((low + high) / 2)) < share ? (low = (low + high) / 2) : (high = (low + high) / 2)
  return at(low)
}
const needed = (s: Count) => (s.big * s.runs) / (s.P * s.share)
const TWH = (mw: number) => (mw * 8760) / 1e6
const counted = (s: Count) => about(num(s.count), needed(s), 0.015)
function CountScene({ s, set, solved }: SceneProps<Count>) {
  const list = useMemo(() => week(s.share), [s.share])
  const open = solved || counted(s)
  const [mine, atom] = [s.n * s.P * s.share, s.big * s.runs]
  return (
    <>
      <Stage height={280} label={`Kuvaaja: teho viikon aikana. Ydinvoimalan teho on tasainen ${fi(s.big)} megawattia. ${fi(s.n)} tuulivoimalan teho vaihtelee tuulen mukana, keskimäärin ${fi(mine)} megawattia.`}>
        {(w, h) => (
          <Plot w={w} h={h} pad={{ left: 58 }} x={{ max: 168, sym: 't', unit: 'h', ticks: [0, 24, 48, 72, 96, 120, 144, 168], digits: 0 }} y={{ max: 2600, sym: 'P', unit: 'MW', ticks: [0, 500, 1000, 1500, 2000, 2500] }}>
            {(X, Y) => (
              <>
                <path className="use wind-area" d={`M${X(0)} ${Y(0)}${list.map((f, i) => `L${X(HOURS[i])} ${Y(f * s.n * s.P)}`).join('')}L${X(168)} ${Y(0)}z`} />
                <path className="line of of-v" d={list.map((f, i) => `${i ? 'L' : 'M'}${X(HOURS[i])} ${Y(f * s.n * s.P)}`).join('')} />
                <path className="line need" d={`M${X(0)} ${Y(s.big)}H${X(168)}`} />
                <text className="sim-small strong of-a" x={X(2)} y={Y(s.big) - 8}>
                  ydinvoimala
                </text>
              </>
            )}
          </Plot>
        )}
      </Stage>
      <Slider label="Tuulivoimaloita" value={s.n} min={0} max={600} step={1} nudge={10} disabled={!open || solved} {...moves(set, 'n')} />
      <Readings
        items={[
          { label: 'Tuulivoimalat vuodessa', value: open ? `${fi(TWH(mine), 1)} TWh` : '? TWh' },
          { label: 'Ydinvoimala vuodessa', value: `${fi(TWH(atom), 1)} TWh` },
        ]}
      />
      <Fixed items={[`tuulivoimala ${fi(s.P, 1)} MW, keskimäärin ${fi(s.share * 100)} %`, `ydinvoimala ${fi(s.big)} MW, käy ${fi(s.runs * 100)} % ajasta`]} />
    </>
  )
}
const counting = step<Count>({
  text: '[[nimellisteho|Nimellisteho]] on suurin teho, jolla voimala voi toimia. Ydinvoimala käy melkein koko ajan täydellä teholla. Tuulivoimalan teho vaihtelee tuulen mukana.',
  start: { P: 6, share: 0.38, big: 1000, runs: 0.92, n: 100, mean: '', count: '', enough: '' },
  tasks: [
    { text: 'Laske yhden tuulivoimalan keskimääräinen teho.', key: 'mean', unit: 'MW' },
    { text: 'Kuinka monta tuulivoimalaa tuottaa vuodessa yhtä paljon energiaa kuin ydinvoimala?', key: 'count', unit: 'kpl' },
    { text: 'Säädä kuvaan tämä määrä voimaloita.', done: (s) => counted(s) && about(s.n, needed(s), 0.02) },
    {
      text: 'Katso viikkoa. Riittääkö tuulivoiman teho joka hetki?',
      key: 'enough',
      options: [
        ['yes', 'Kyllä, koska energiaa on vuodessa yhtä paljon.'],
        ['no', 'Ei. Välillä teho on liian pieni, välillä liian suuri.'],
      ],
    },
  ],
  Scene: CountScene,
  hint: 'Vertaa keskimääräisiä tehoja. Kerro nimellisteho sillä osuudella, jonka voimala keskimäärin tuottaa.',
  check: (s) => {
    const mean = s.P * s.share
    const n = needed(s)
    return (
      first(
        wrongNumber(s.mean, mean, mean * 0.012, {
          at: 'mean',
          unit: 'MW',
          empty: `Nimellisteho on ${fi(s.P, 1)} MW, ja voimala tuottaa siitä keskimäärin ${fi(s.share * 100)} %.`,
          far: `Laske ${fi(s.share * 100)} % luvusta ${fi(s.P, 1)} MW.`,
          usual: [[s.P / s.share, 'Jaoit osuudella. Keskimääräinen teho on pienempi kuin nimellisteho.', 0.2], [s.P, 'Tämä on nimellisteho. Voimala ei käy koko ajan täydellä teholla.', 0.05], [s.P * s.share * 100, 'Muuta prosentit ensin desimaaliluvuksi.', 2]],
        }),
        wrongNumber(s.count, n, n * 0.015, {
          at: 'count',
          unit: 'kpl',
          empty: 'Laske myös ydinvoimalan keskimääräinen teho. Jaa se yhden tuulivoimalan keskimääräisellä teholla.',
          far: `Ydinvoimalan keskimääräinen teho on ${fi(s.big)} MW · ${fi(s.runs, 2)}. Jaa se luvulla ${fi(mean, 2)} MW.`,
          usual: [
            [s.big / s.P, 'Vertasit nimellistehoja. Kuinka paljon voimalat tuottavat keskimäärin?', 2],
            [s.big / mean, 'Ydinvoimalakaan ei käy koko vuotta. Kuinka suuri sen keskimääräinen teho on?', 2.5],
            [(s.big * s.runs) / s.P, 'Ydinvoimalan osuus on mukana, mutta tuulivoimalan ei.', 2],
          ],
        }),
        !about(s.n, n, 0.02) && { ok: false, say: `Laskit oikein. Säädä nyt voimaloiden määräksi noin ${fi(n)}.` },
        wrongChoice(s.enough, 'no', { at: 'enough', empty: 'Vertaa käyrää ja suoraa. Onko käyrä koko ajan suoran yläpuolella?', wrong: { yes: 'Vuoden energia on sama. Mutta katso käyrän matalimpia kohtia: mitä tapahtuu tyynellä säällä?' } }),
      ) ?? { ok: true, say: `Tarvitaan noin ${fi(n)} tuulivoimalaa. Energia on vuodessa sama, mutta teho vaihtelee.` }
    )
  },
  solve: (s) => ({ ...s, mean: fi(s.P * s.share, 2), count: fi(needed(s)), n: Math.round(needed(s)), enough: 'no' }),
  vary: (n) => [{ P: 5, share: 0.42, big: 900, runs: 0.9 }, { P: 8, share: 0.45, big: 1200, runs: 0.92 }, { P: 4, share: 0.35, big: 500, runs: 0.9 }][(n - 1) % 3],
  after: (s) =>
    `$$P_\\text{tuuli}=${tex(s.share, 2)}\\cdot${tex(s.P, 1)}\\ \\mathrm{MW}=${tex(s.P * s.share, 2)}\\ \\mathrm{MW}$$\n\n$$P_\\text{ydin}=${tex(s.runs, 2)}\\cdot${tex(s.big)}\\ \\mathrm{MW}=${tex(s.big * s.runs)}\\ \\mathrm{MW}$$\n\n$$n=\\frac{${tex(s.big * s.runs)}\\ \\mathrm{MW}}{${tex(s.P * s.share, 2)}\\ \\mathrm{MW}}\\approx${tex(needed(s))}$$\n\nVuodessa molemmat tuottavat saman energian, ${fi(TWH(s.big * s.runs), 1)} TWh. Tuuli ei kuitenkaan puhalla aina silloin, kun sähköä tarvitaan. Siksi tuulivoima tarvitsee rinnalleen säädettävää tehoa tai varastoja.`,
  limits: { n: [0, 600], P: [1, 20], share: [0.1, 0.7], big: [100, 2000], runs: [0.5, 1] },
})

// ------------------------------------------------------------------ 4 · the same electricity, other sources
const SOURCES: { id: Source; name: string; of: string }[] = [
  { id: 'hiili', name: 'kivihiili', of: 'kivihiiltä' },
  { id: 'kaasu', name: 'maakaasu', of: 'maakaasua' },
  { id: 'ydin', name: 'ydinvoima', of: 'ydinvoimaa' },
  { id: 'vesi', name: 'vesivoima', of: 'vesivoimaa' },
  { id: 'tuuli', name: 'tuulivoima', of: 'tuulivoimaa' },
  { id: 'aurinko', name: 'aurinkovoima', of: 'aurinkovoimaa' },
]
const RIVERS = 25
const green = (m: Mix) => m.vesi + m.tuuli + m.aurinko
type Blend = { mix: Mix; share: string; bad: string }
const clean = (m: Mix) => whole(m) === 100 && emission(m) < 100

function MixScene({ mix, set, off, goal }: { mix: Mix; set: (mix: Mix, live?: boolean) => void; off?: boolean; goal?: boolean }) {
  const sum = whole(mix)
  const g = emission(mix)
  return (
    <>
      <div className="sim-mix">
        <div className="sim-mix-bar" role="img" aria-label={`Sähkön lähteet: ${SOURCES.map((x) => `${x.name} ${mix[x.id]} prosenttia`).join(', ')}.`}>
          {SOURCES.map((x) => mix[x.id] > 0 && (
            <span key={x.id} className={x.id} style={{ width: `${mix[x.id] / Math.max(1, sum / 100)}%` }}>
              {mix[x.id] >= 12 ? `${mix[x.id]} %` : ''}
            </span>
          ))}
        </div>
        <Readings
          items={[
            { label: 'Yhteensä', value: `${fi(sum)} %`, tone: sum === 100 ? 'good' : 'bad' },
            { label: 'Päästöt', value: `${fi(g)} g/kWh`, tone: sum === 100 && goal ? (g < 100 ? 'good' : 'bad') : undefined },
            { label: 'Toimii tyynenä yönä', value: `${fi(steady(mix))} %`, tone: sum === 100 && goal ? (steady(mix) >= 60 ? 'good' : 'bad') : undefined },
          ]}
        />
      </div>
      <div className="sim-sliders mix">
        {SOURCES.map((x) => (
          <Slider
            key={x.id}
            label={x.name}
            sym={<i className={`sim-key ${x.id}`} />}
            unit="%"
            value={mix[x.id]}
            min={0}
            max={x.id === 'vesi' ? RIVERS : 100}
            step={5}
            disabled={off}
            onLive={(v) => set({ ...mix, [x.id]: v }, true)}
            onDone={(v) => set({ ...mix, [x.id]: v })}
          />
        ))}
      </div>
    </>
  )
}
const blend = step<Blend>({
  text: 'Maa tarvitsee joka vuosi yhtä paljon sähköä. Sinä päätät, miten se tuotetaan. [[elinkaaripäästö|Elinkaaripäästöissä]] on mukana kaikki: rakentaminen, polttoaine, käyttö ja purkaminen. Jokia on vain vähän, joten vesivoimaa voi olla enintään 25 %.',
  start: { mix: { hiili: 50, kaasu: 20, ydin: 15, vesi: 15, tuuli: 0, aurinko: 0 }, share: '', bad: '' },
  tasks: [
    { text: 'Pienennä päästöt alle 100 grammaan kilowattitunnissa. Summan pitää olla 100 %.', done: (s) => clean(s.mix) },
    { text: 'Pidä samalla ainakin 60 % tuotannosta sellaisena, että se toimii myös tyynenä yönä.', done: (s) => clean(s.mix) && steady(s.mix) >= 60 },
    { text: 'Kuinka suuri osa sähköstäsi on nyt [[uusiutuva|uusiutuvaa]]?', key: 'share', unit: '%' },
    {
      text: 'Mikä haitta tässä seoksessa on?',
      key: 'bad',
      options: [
        ['none', 'Ei mitään, koska päästöt ovat pienet.'],
        ['waste', 'Ydinjätettä syntyy.'],
        ['gas', 'Kaasusta tai hiilestä tulee vielä päästöjä.'],
        ['dams', 'Padot muuttavat jokia.'],
      ],
    },
  ],
  Scene: ({ s, set, solved }) => <MixScene mix={s.mix} set={(mix, live) => set({ mix }, live)} off={solved} goal />,
  hint: 'Mistä päästöt tulevat? Hiili ja kaasu ovat suurimmat. Tyynenä yönä tuuli- ja aurinkovoima eivät toimi, mutta muut toimivat.',
  check: (s) => {
    const m = s.mix
    const sum = whole(m)
    if (sum !== 100) return { ok: false, say: sum > 100 ? `Osuudet ovat yhteensä ${fi(sum)} %. Pienennä jotakin, kunnes summa on 100 %.` : `Osuudet ovat yhteensä vain ${fi(sum)} %. Sähkö ei riitä vielä.` }
    if (emission(m) >= 100) return { ok: false, say: `Päästöt ovat ${fi(emission(m))} g/kWh. Mikä lähde tuottaa niistä suurimman osan?` }
    if (steady(m) < 60) return { ok: false, say: `Tyynenä yönä toimii vain ${fi(steady(m))} % tuotannosta. Mitkä lähteet eivät tarvitse tuulta eivätkä Aurinkoa?` }
    const g = green(m)
    const has = { waste: m.ydin > 0, gas: m.kaasu + m.hiili > 0, dams: m.vesi > 0 }
    return (
      first(
        wrongNumber(s.share, g, 0.6, {
          at: 'share',
          unit: '%',
          empty: 'Seos on hyvä. Mitkä lähteet eivät lopu, kun niitä käytetään? Laske niiden osuudet yhteen.',
          far: 'Uusiutuvia ovat vesi, tuuli ja Aurinko. Laske niiden osuudet yhteen.',
          usual: [[g + m.ydin, 'Laskitko ydinvoiman mukaan? Uraania louhitaan maasta, ja sitä on rajallisesti.', 0.6], [m.tuuli + m.aurinko, 'Myös vesivoima on uusiutuvaa.', 0.6]],
        }),
        s.bad !== 'waste' && s.bad !== 'gas' && s.bad !== 'dams' && { ok: false, at: 'bad', say: s.bad === 'none' ? 'Jokaisella energialähteellä on jokin haitta. Mitä seoksessasi on eniten?' : 'Mitä sinun piti hyväksyä, jotta päästöt pienenivät?' },
        !has[s.bad as 'waste'] && { ok: false, at: 'bad', say: 'Tätä lähdettä ei ole seoksessasi. Mitä siinä on?' },
      ) ?? { ok: true, say: `Päästöt pienenivät arvosta 513 g/kWh arvoon ${fi(emission(m))} g/kWh. Silti jotakin piti hyväksyä: ${{ waste: 'ydinjäte', gas: 'loput päästöt', dams: 'padot joissa' }[s.bad as 'waste']}.` }
    )
  },
  solve: (s) => ({ ...s, mix: { hiili: 0, kaasu: 5, ydin: 35, vesi: 25, tuuli: 30, aurinko: 5 }, share: '60', bad: 'waste' }),
  after:
    'Päästöt kilowattituntia kohti ovat noin:\n\n- kivihiili 820 g\n- maakaasu 490 g\n- aurinkovoima 45 g\n- vesivoima 24 g\n- ydinvoima 12 g\n- tuulivoima 11 g\n\nHiili ja kaasu ovat [[fossiilinen polttoaine|fossiilisia polttoaineita]]. Ydinvoima ei ole fossiilinen eikä uusiutuva.\n\nYhtä oikeaa vastausta ei ole. Jokaisella lähteellä on hyviä ja huonoja puolia: päästöt, hinta, jäte, maisema, joet ja se, milloin sähköä saa. Kokeessa saat pisteitä, kun kerrot **molemmat** puolet ja perustelet valintasi.',
})

// ------------------------------------------------------------------ 5 · the greenhouse
type Air = { a: number; T: number; cold: string; why: string; end: string; more: boolean }
const NOW = 0.78
const degrees = (T: number) => T - ZERO
function AirScene({ s, set, solved }: SceneProps<Air>) {
  return <Years key={`${s.a} ${solved}`} s={s} set={set} solved={solved} />
}
function Years({ s, set, solved }: Pick<SceneProps<Air>, 's' | 'set' | 'solved'>) {
  // this run goes on from the temperature it began with
  const from = useMemo(() => s.T, []) // eslint-disable-line react-hooks/exhaustive-deps
  const run = useRun({ end: 30, rate: 1, onRest: (t) => set({ T: later(from, s.a, t), more: s.more || (s.a > NOW + 0.03 && from > ZERO + 10 && t > 15) }) })
  const T = run.t ? later(from, s.a, run.t, 0.1) : s.T
  const out = toSpace(T, s.a)
  const gap = SUN - out
  return (
    <>
      <Greenhouse T={T} a={s.a} />
      <p className="sim-caption">Luvut ovat watteina neliömetrille (W/m²).</p>
      <Readings
        items={[
          { label: 'Maanpinnan lämpötila', value: `${fi(degrees(T), 1)} °C` },
          { label: 'Sisään − ulos', value: `${fi(gap, 0)} W/m²`, tone: Math.abs(gap) < 1.5 ? 'good' : 'bad' },
        ]}
      />
      <RunBar run={run} step={1} digits={0} unit="vuotta" speak="vuotta" />
      <Slider label="Kaasut imevät lämpösäteilystä" unit="%" value={Math.round(s.a * 100)} min={0} max={95} step={1} nudge={5} disabled={solved} onLive={(a) => set({ a: a / 100, T }, true)} onDone={(a) => set({ a: a / 100, T })} />
    </>
  )
}
const air = step<Air>({
  text: 'Auringon valo lämmittää maanpintaa. Maanpinta lähettää [[lämpösäteily|lämpösäteilyä]]. Vesihöyry, hiilidioksidi ja muut kaasut imevät siitä osan ja säteilevät itse joka suuntaan. Tämä on [[kasvihuoneilmiö]].',
  start: { a: NOW, T: balance(NOW), cold: '', why: '', end: '', more: false },
  tasks: [
    { text: 'Poista kaasut (0 %) ja anna vuosien kulua. Kuinka lämmin maanpinta on lopulta?', key: 'cold', unit: '°C' },
    { text: 'Palauta 78 % ja anna ajan kulua. Lisää sitten kaasuja, esimerkiksi 88 prosenttiin, ja aja taas.', done: (s) => s.more },
    {
      text: 'Miksi maanpinta lämpenee, kun kaasuja on enemmän?',
      key: 'why',
      options: [
        ['sun', 'Auringosta tulee enemmän säteilyä.'],
        ['less', 'Lämpösäteilyä pääsee avaruuteen vähemmän kuin Auringosta tulee.'],
        ['hole', 'Ilmakehään tulee aukko, josta lämpö tulee sisään.'],
      ],
    },
    {
      text: 'Milloin lämpeneminen loppuu?',
      key: 'end',
      options: [
        ['equal', 'Kun avaruuteen lähtee taas yhtä paljon kuin Auringosta tulee.'],
        ['never', 'Ei koskaan.'],
        ['gone', 'Kun lämpösäteily loppuu.'],
      ],
    },
  ],
  Scene: AirScene,
  hint: 'Vertaa kahta lukua: kuinka paljon Auringosta tulee ja kuinka paljon avaruuteen pääsee.',
  check: (s) => {
    const cold = degrees(balance(0))
    return (
      first(
        wrongNumber(s.cold, cold, 1.2, {
          at: 'cold',
          unit: '°C',
          empty: 'Siirrä liukusäädin nollaan ja käynnistä aika. Lue lämpötila, kun se ei enää muutu.',
          far: 'Aseta kaasuiksi 0 % ja odota, kunnes ero Sisään − ulos on nolla. Lue sitten lämpötila.',
          usual: [[-cold, 'Onko lämpötila nollan ylä- vai alapuolella? Katso etumerkkiä.', 1.2], [degrees(balance(NOW)), 'Tämä on lämpötila nykyisen ilmakehän kanssa. Poista kaasut ja odota.', 1]],
        }),
        !s.more && { ok: false, say: 'Palauta kaasut 78 prosenttiin ja odota, että Maa lämpenee. Lisää sitten kaasuja ja aja aikaa vielä ainakin 20 vuotta.' },
        wrongChoice(s.why, 'less', {
          at: 'why',
          empty: 'Katso lukuja heti, kun olet lisännyt kaasuja: sisään 240 W/m². Entä ulos?',
          wrong: { sun: 'Muuttuiko Auringosta tuleva luku, kun lisäsit kaasuja?', hole: 'Aukko otsonikerroksessa on eri asia: se päästää läpi UV-säteilyä. Mitä tapahtuu lämpösäteilylle?' },
        }),
        wrongChoice(s.end, 'equal', { at: 'end', empty: 'Mitä erolle Sisään − ulos tapahtuu, kun aika kuluu?', wrong: { never: 'Aja aikaa 30 vuotta. Jatkuuko lämpeneminen koko ajan?', gone: 'Lämmin maanpinta säteilee koko ajan. Vertaa sisään ja ulos kulkevaa säteilyä.' } }),
      ) ?? { ok: true, say: `Ilman kaasuja maanpinta olisi noin ${fi(cold)} °C. Kun kaasuja lisätään, Maa lämpenee, kunnes säteilyt ovat taas yhtä suuret.` }
    )
  },
  solve: (s) => ({ ...s, a: 0.88, T: balance(0.88), cold: fi(degrees(balance(0))), why: 'less', end: 'equal', more: true }),
  after:
    'Ilman kasvihuoneilmiötä maapallo olisi noin −18 °C. Kasvihuoneilmiö on siis välttämätön elämälle. Ongelma on, että ihminen **voimistaa** sitä: kun poltamme hiiltä, öljyä ja kaasua, ilmakehään tulee lisää hiilidioksidia. Tämä aiheuttaa [[ilmastonmuutos|ilmastonmuutoksen]].\n\nMitä lämpimämpi maanpinta on, sitä enemmän se säteilee. Siksi Maa löytää uuden tasapainon, mutta korkeammassa lämpötilassa.\n\nJään sulaminen voimistaa lämpenemistä: tumma meri imee enemmän valoa kuin valkoinen jää. Tällainen ilmiö on [[takaisinkytkentä]].\n\nVaro virhettä: otsonikato ja kasvihuoneilmiö ovat eri asioita.',
  limits: { a: [0, 0.95], T: [200, 330] },
})

// ------------------------------------------------------------------ 6 · an electric car and a petrol car
type Cars = { kWh: number; g: number; l: number; extra: number; km: number; e: string; b: string; claim: string }
const PETROL = 2.35
const ecar = (s: Cars) => (s.kWh * s.g) / 1000
const bcar = (s: Cars) => s.l * PETROL
const meet = (s: Cars) => (s.extra / (bcar(s) - ecar(s))) * 100
function CarsScene({ s, set, solved }: SceneProps<Cars>) {
  const max = 100
  const [E, B] = [(km: number) => (s.extra + (ecar(s) * km) / 100) / 1000, (km: number) => (bcar(s) * km) / 100 / 1000]
  const open = solved || (about(num(s.e, 'kg'), ecar(s), 0.03) && about(num(s.b, 'kg'), bcar(s), 0.02))
  const top = 18
  return (
    <>
      <Stage height={300} label={`Kuvaaja: kahden auton päästöt matkan funktiona. ${open ? `Kun matka on ${fi(s.km * 1000)} kilometriä, sähköauton päästöt ovat ${fi(E(s.km * 1000), 1)} tonnia ja bensiiniauton ${fi(B(s.km * 1000), 1)} tonnia.` : 'Suorat piirretään, kun päästöt on laskettu.'}`}>
        {(w, h) => (
          <Plot w={w} h={h} x={{ max, sym: 's', unit: '1 000 km', ticks: [0, 20, 40, 60, 80, 100] }} y={{ max: top, sym: 'm', unit: 't CO₂', ticks: [0, 3, 6, 9, 12, 15, 18] }}>
            {(X, Y) => (
              <>
                <circle className="dot" cx={X(0)} cy={Y(s.extra / 1000)} r={5.5} />
                {open && (
                  <>
                    <path className="line grip solid" d={`M${X(0)} ${Y(E(0))}L${X(max)} ${Y(E(max * 1000))}`} />
                    <path className="line need" d={`M${X(0)} ${Y(0)}L${X(max)} ${Y(B(max * 1000))}`} />
                    <path className="line now" d={`M${X(s.km)} ${Y(0)}V${Y(top)}`} />
                    <text className="sim-small grip" x={X(max) - 6} y={Y(E(max * 1000)) - 10} textAnchor="end">
                      sähköauto
                    </text>
                    <text className="sim-small of-a strong" x={X(max * 0.78)} y={Y(B(max * 1000)) - 2} textAnchor="end">
                      bensiiniauto
                    </text>
                    <circle className="dot" cx={X(s.km)} cy={Y(E(s.km * 1000))} r={5} />
                    <circle className="dot" cx={X(s.km)} cy={Y(B(s.km * 1000))} r={5} />
                  </>
                )}
                {!open && (
                  <text className="sim-small" x={X(0) + 14} y={Y(s.extra / 1000) + 4}>
                    akun valmistus
                  </text>
                )}
              </>
            )}
          </Plot>
        )}
      </Stage>
      {open ? (
        <>
          <Slider label="Ajettu matka" unit="tuhatta km" value={s.km} min={0} max={100} disabled={solved} {...moves(set, 'km')} />
          <Readings
            items={[
              { label: 'Sähköauto', value: `${fi(E(s.km * 1000), 1)} t` },
              { label: 'Bensiiniauto', value: `${fi(B(s.km * 1000), 1)} t` },
            ]}
          />
        </>
      ) : (
        <p className="muted small">Suorat ilmestyvät kuvaan, kun olet laskenut molempien autojen päästöt.</p>
      )}
      <Fixed items={[`sähköauto ${fi(s.kWh)} kWh/100 km`, `sähkö ${fi(s.g)} g/kWh`, `bensiiniauto ${fi(s.l, 1)} l/100 km`, `bensiini ${fi(PETROL, 2)} kg/l`, `akun valmistus ${fi(s.extra)} kg`]} />
    </>
  )
}
const cars = step<Cars>({
  text: 'Sähköautosta ei tule pakokaasua. Onko se silti päästötön? Sähkön tuotannossa ja akun valmistuksessa syntyy hiilidioksidia.',
  start: { kWh: 17, g: 80, l: 6.5, extra: 4000, km: 0, e: '', b: '', claim: '' },
  tasks: [
    { text: 'Kuinka paljon hiilidioksidia syntyy, kun sähköauto ajaa 100 km?', key: 'e', unit: 'kg' },
    { text: 'Entä kun bensiiniauto ajaa 100 km?', key: 'b', unit: 'kg' },
    { text: 'Siirrä matka kohtaan, jossa autojen kokonaispäästöt ovat yhtä suuret.', done: (s) => near(s.km * 1000, meet(s), 1600) },
    {
      text: 'Arvioi väitettä ”sähköauto on päästötön”.',
      key: 'claim',
      options: [
        ['true', 'Se on totta, koska autosta ei tule pakokaasua.'],
        ['long', 'Se ei ole totta. Pitkällä matkalla päästöt ovat silti pienemmät kuin bensiiniautolla.'],
        ['worse', 'Se ei ole totta. Sähköauto on aina huonompi kuin bensiiniauto.'],
      ],
    },
  ],
  Scene: CarsScene,
  hint: 'Kerro kulutus sadalla kilometrillä päästöllä yksikköä kohti. Muuta grammat kilogrammoiksi.',
  check: (s) => {
    const [e, b] = [ecar(s), bcar(s)]
    return (
      first(
        wrongNumber(s.e, e, e * 0.03, {
          at: 'e',
          unit: 'kg',
          empty: `Auto käyttää ${fi(s.kWh)} kWh. Jokaisesta kilowattitunnista tulee ${fi(s.g)} g hiilidioksidia.`,
          far: `Kerro ${fi(s.kWh)} kWh ja ${fi(s.g)} g/kWh. Muuta tulos kilogrammoiksi.`,
          usual: [[e * 1000, 'Tämä on massa grammoina. Kuinka monta kilogrammaa se on?', 30], [e + s.extra, 'Akun valmistus lisätään vasta kokonaispäästöihin. Laske nyt vain ajo.', 5]],
        }),
        wrongNumber(s.b, b, b * 0.02, {
          at: 'b',
          unit: 'kg',
          empty: `Auto käyttää ${fi(s.l, 1)} litraa bensiiniä. Jokaisesta litrasta tulee ${fi(PETROL, 2)} kg hiilidioksidia.`,
          far: `Kerro ${fi(s.l, 1)} l ja ${fi(PETROL, 2)} kg/l.`,
          usual: [[s.l / PETROL, 'Jaoit. Jokainen litra tuottaa päästöjä, joten kerro.', 0.05]],
        }),
        !near(s.km * 1000, meet(s), 1600) && { ok: false, say: s.km * 1000 < meet(s) ? 'Tässä kohdassa sähköautolla on vielä suuremmat päästöt akun takia. Aja pidemmälle.' : 'Tässä kohdassa bensiiniauton päästöt ovat jo suuremmat. Palaa kohtaan, jossa suorat leikkaavat.' },
        wrongChoice(s.claim, 'long', {
          at: 'claim',
          empty: 'Vertaa suoria ennen leikkauskohtaa ja sen jälkeen.',
          wrong: { true: 'Mistä sähkö tulee? Entä akku?', worse: `Mitä tapahtuu, kun auto on ajanut yli ${fi(Math.round(meet(s) / 1000) * 1000)} km?` },
        }),
      ) ?? { ok: true, say: `Suorat leikkaavat, kun matka on noin ${fi(Math.round(meet(s) / 1000) * 1000)} km. Sen jälkeen sähköauton päästöt ovat pienemmät.` }
    )
  },
  solve: (s) => ({ ...s, e: fi(ecar(s), 2), b: fi(bcar(s), 1), km: Math.round(meet(s) / 1000), claim: 'long' }),
  vary: (n) => [{ kWh: 20, g: 400, l: 7, extra: 4000 }, { kWh: 16, g: 50, l: 5, extra: 5000 }, { kWh: 18, g: 300, l: 6, extra: 3000 }][(n - 1) % 3],
  after: (s) =>
    `Päästöt sadalla kilometrillä:\n\n$$${tex(s.kWh)}\\ \\mathrm{kWh}\\cdot${tex(s.g / 1000, 3)}\\ \\frac{\\mathrm{kg}}{\\mathrm{kWh}}=${tex(ecar(s), 2)}\\ \\mathrm{kg}$$\n\n$$${tex(s.l, 1)}\\ \\mathrm l\\cdot2{,}35\\ \\frac{\\mathrm{kg}}{\\mathrm l}\\approx${tex(bcar(s), 1)}\\ \\mathrm{kg}$$\n\nEro on ${fi(bcar(s) - ecar(s), 1)} kg sadalla kilometrillä. Akun ${fi(s.extra)} kg on katettu, kun\n\n$$s=\\frac{${tex(s.extra)}}{${tex(bcar(s) - ecar(s), 1)}}\\cdot100\\ \\mathrm{km}\\approx${tex(Math.round(meet(s) / 1000) * 1000)}\\ \\mathrm{km}$$\n\nTulos riippuu siitä, miten sähkö tuotetaan. Jos sähkö tehdään hiilellä, matka on paljon pidempi. Laskelmasta puuttuvat muut auton osat, tiet ja hiukkaset.`,
  limits: { km: [0, 100], kWh: [5, 40], g: [0, 900], l: [3, 15], extra: [500, 10000] },
})

export default {
  terms: TERMS['fy2-tuotanto'],
  steps: { tuuli: wind, vesi: water, maara: counting, seos: blend, kasvihuone: air, auto: cars },
  free: {
    text: 'Suunnittele oma sähköjärjestelmä. Kokeile: mikä on pienin mahdollinen päästö? Mitä siinä seoksessa tapahtuu tyynenä yönä?',
    start: { mix: { hiili: 10, kaasu: 15, ydin: 30, vesi: 15, tuuli: 25, aurinko: 5 } },
    Scene: ({ s, set }: SceneProps<{ mix: Mix }>) => (
      <>
        <MixScene mix={s.mix} set={(mix, live) => set({ mix }, live)} />
        <div className="sim-powers">
          {SOURCES.map((x) => (
            <div key={x.id} className="sim-power">
              <span>{x.name}</span>
              <span className="track">
                <i style={{ width: `${clamp(((s.mix[x.id] / 100) * EMITS[x.id]) / 8.2, 0, 100)}%` }} />
              </span>
              <b>{three((s.mix[x.id] / 100) * EMITS[x.id])} g</b>
            </div>
          ))}
        </div>
        <p className="sim-caption">Mistä päästöt tulevat, grammoina kilowattitunnissa</p>
      </>
    ),
  },
  remember: [
    'Tuulen teho kasvaa nopeuden kolmannessa potenssissa: kaksinkertainen nopeus, kahdeksankertainen teho.',
    'Vesivoimala: $P=\\eta\\,\\frac{mgh}{t}$.',
    'Nimellisteho on suurin teho. Vuoden energia lasketaan keskimääräisestä tehosta.',
    'Uusiutuvia ovat vesi, tuuli, Aurinko ja bioenergia. Kivihiili, öljy ja maakaasu ovat fossiilisia.',
    'Kasvihuoneilmiö on luonnollinen. Kun hiilidioksidia tulee lisää, ilmiö voimistuu ja Maa lämpenee.',
  ],
  limits: 'Päästöluvut ovat tyypillisiä arvoja, ja ne vaihtelevat paikan ja tekniikan mukaan. Tuuliviikko ja maan sähköntarve on keksitty. Maapallon malli on hyvin yksinkertainen: yksi lämpötila, yksi ilmakehän kerros, ei pilviä, tuulia eikä vuodenaikoja.',
} satisfies Lesson
