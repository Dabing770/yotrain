import { fi, tex } from '../../format'
import { BOIL, boiling, boilsAt, C, costs, iced, iceFor, MELT, mixed, warmed } from '../../physics/melt'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, moves, Readings, RunBar, Slider } from '../../player/Controls'
import { curve } from '../../player/Svg'
import { useRun } from '../../player/useRun'
import { MeasurePlot } from '../../scenes/bench'
import { Bell, Calorimeter, Drink, MeltBox, Plates } from '../../scenes/melt'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

// ------------------------------------------------------------------ 1 · the same heat for water and sand
type Beach = { P: number; m: number; ran: boolean; guess: string; c: string; lake: string }
const SAND = 800
const FIVE = 300
const after = (s: Pick<Beach, 'P' | 'm'>, c: number, t = FIVE) => 20 + (s.P * t) / (s.m * c)
function BeachScene({ s, set, solved }: SceneProps<Beach>) {
  const run = useRun({ end: FIVE, at: s.ran ? FIVE : 0, rate: 60, onEnd: () => set({ ran: true }) })
  const { t } = run
  return (
    <>
      <Plates
        on={t > 0 && t < FIVE}
        list={[
          { name: 'vesi', note: `${fi(s.m, 2)} kg`, T: after(s, C.water, t), kind: 'water' },
          { name: 'hiekka', note: `${fi(s.m, 2)} kg`, T: after(s, SAND, t), kind: 'sand' },
        ]}
        label={`Kaksi astiaa samanlaisilla lämpölevyillä. Vesi on ${fi(after(s, C.water, t), 1)} astetta ja hiekka ${fi(after(s, SAND, t), 1)} astetta.`}
      />
      <RunBar run={{ ...run, rate: run.rate / 60, setRate: (r) => run.setRate(r * 60) }} step={30} digits={0} disabled={!s.guess && !solved} />
      <MeasurePlot x={{ max: 300, sym: 't', unit: 's', ticks: [0, 60, 120, 180, 240, 300] }} y={{ max: 100, sym: 't', unit: '°C', ticks: [0, 20, 40, 60, 80, 100] }} height={210} label="Kuvaaja: veden ja hiekan lämpötila ajan funktiona.">
        {(X, Y) => (
          <>
            <path className="line of of-v" d={`M${X(0)} ${Y(20)}L${X(t)} ${Y(after(s, C.water, t))}`} />
            <path className="line fit" d={`M${X(0)} ${Y(20)}L${X(t)} ${Y(after(s, SAND, t))}`} />
            {t > 60 && (
              <>
                <text className="sim-small strong" x={X(t) - 6} y={Y(after(s, SAND, t)) - 9} textAnchor="end">
                  hiekka
                </text>
                <text className="sim-small strong" x={X(t) - 6} y={Y(after(s, C.water, t)) + 18} textAnchor="end">
                  vesi
                </text>
              </>
            )}
          </>
        )}
      </MeasurePlot>
      <Fixed items={[`kummankin levyn teho ${fi(s.P)} W`, `kummankin massa ${fi(s.m, 2)} kg`, 'alussa 20,0 °C']} />
    </>
  )
}
const beach = step<Beach>({
  text: 'Vettä ja hiekkaa on yhtä paljon, ja ne saavat yhtä paljon energiaa. [[ominaislämpökapasiteetti|Ominaislämpökapasiteetti]] $c$ kertoo, kuinka monta joulea yksi kilogramma tarvitsee, jotta se lämpenee yhden asteen.',
  start: { P: 80, m: 0.5, ran: false, guess: '', c: '', lake: '' },
  tasks: [
    {
      text: 'Ennusta: kumpi lämpenee nopeammin?',
      key: 'guess',
      options: [
        ['water', 'vesi'],
        ['sand', 'hiekka'],
        ['same', 'yhtä nopeasti'],
      ],
      lock: (s) => s.ran,
    },
    { text: 'Lämmitä viisi minuuttia ja lue lämpömittarit.', done: (s) => s.ran },
    { text: 'Laske hiekan ominaislämpökapasiteetti.', key: 'c', unit: 'J/(kg·K)' },
    {
      text: 'Miksi järven vesi on vielä kesäkuussa viileää?',
      key: 'lake',
      options: [
        ['much', 'Vesi tarvitsee paljon energiaa lämmetäkseen.'],
        ['none', 'Vesi ei saa energiaa auringosta.'],
        ['heavy', 'Vesi on painavampaa kuin hiekka.'],
      ],
    },
  ],
  Scene: BeachScene,
  hint: 'Laske ensin energia: Q = Pt. Jaa se sitten massalla ja lämpötilan muutoksella.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.ran) return { ok: false, say: 'Käynnistä koe ja odota viisi minuuttia (300 s).' }
    const Q = s.P * FIVE
    const end = after(s, SAND)
    return (
      first(
        wrongNumber(s.c, SAND, SAND * 0.02, {
          at: 'c',
          unit: 'J/(kg·K)',
          empty: `Levyn teho on ${fi(s.P)} W ja aika 300 s. Kuinka monta joulea hiekka sai?`,
          far: `Hiekka sai energiaa ${fi(Q)} J ja lämpeni ${fi(end - 20, 1)} astetta. Jaa energia massalla ja lämpötilan muutoksella.`,
          usual: [
            [Q / (s.m * end), 'Käytit loppulämpötilaa. Kaavassa on lämpötilan **muutos**.', 8],
            [C.water, 'Tämä on veden arvo. Käytä hiekan lämpötilaa.', 80],
            [Q / (end - 20), 'Unohditko massan? Laske, kuinka paljon energiaa **yksi kilogramma** tarvitsee.', 8],
            [SAND / 1000, 'Tämä on kilojouleina. Kirjoita vastaus jouleina.', 0.02],
            [s.P / (s.m * (end - 20)), 'Käytit tehoa. Laske ensin energia: teho kertaa aika.', 0.05],
          ],
        }),
        wrongChoice(s.lake, 'much', { at: 'lake', empty: 'Kumpi tarvitsi enemmän energiaa yhteen asteeseen, vesi vai hiekka?', wrong: { none: 'Aurinko paistaa myös veteen. Mitä sama energia tekee veden lämpötilalle?', heavy: 'Kokeessa massat olivat yhtä suuret. Lämpenivätkö ne silti yhtä paljon?' } }),
      ) ?? { ok: true, say: `Hiekan ominaislämpökapasiteetti on ${fi(SAND)} J/(kg·K). Veden arvo on yli viisi kertaa suurempi: 4 190 J/(kg·K).${s.guess === 'sand' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, ran: true, guess: s.guess || 'sand', c: '800', lake: 'much' }),
  vary: (n) => [{ P: 100, m: 0.6 }, { P: 60, m: 0.4 }, { P: 120, m: 0.8 }][(n - 1) % 3],
  after: (s) => {
    const Q = s.P * FIVE
    const dT = after(s, SAND) - 20
    return `$$Q=Pt=${tex(s.P)}\\ \\mathrm W\\cdot300\\ \\mathrm s=${tex(Q)}\\ \\mathrm J$$\n\n$$Q=cm\\Delta t\\quad\\Rightarrow\\quad c=\\frac{Q}{m\\Delta t}$$\n\n$$c=\\frac{${tex(Q)}\\ \\mathrm J}{${tex(s.m, 2)}\\ \\mathrm{kg}\\cdot${tex(dT, 1)}\\ \\mathrm K}\\approx800\\ \\frac{\\mathrm J}{\\mathrm{kg\\cdot K}}$$\n\nVeden arvo on hyvin suuri. Siksi meri lämpenee hitaasti kesällä ja jäähtyy hitaasti syksyllä. Rannikolla talvi on leudompi kuin sisämaassa.`
  },
  limits: { P: [10, 1000], m: [0.05, 5] },
})

// ------------------------------------------------------------------ 2 · what does the thermometer do while ice melts?
type Melting = { m: number; P: number; T0: number; ran: boolean; guess: string; time: string; s: string; where: string }
/** until the water is at 30 °C, in tens of seconds */
const long = (s: Pick<Melting, 'm' | 'P' | 'T0'>) => Math.ceil((costs(s.m, s.T0)[0] + costs(s.m, s.T0)[1] + C.water * s.m * 30) / s.P / 10) * 10
const melts = (s: Pick<Melting, 'm' | 'P'>) => (MELT * s.m) / s.P
function Warming({ m, T0, P, t, end, max = 40 }: { m: number; T0: number; P: number; t: number; end: number; max?: number }) {
  const [a, b] = [costs(m, T0)[0] / P, (costs(m, T0)[0] + costs(m, T0)[1]) / P]
  const c = b + costs(m, T0)[2] / P
  const now = warmed(m, T0, P * t)
  const corners = [0, a, b, c].filter((x) => x < t)
  return (
    <MeasurePlot x={{ max: end, sym: 't', unit: 's' }} y={{ min: -30, max, sym: 't', unit: '°C', ticks: Array.from({ length: Math.floor((max + 20) / 20) + 1 }, (_, i) => -20 + i * 20) }} height={230} cursor={[t, now.T]} label={`Kuvaaja: lämpötila ajan funktiona. Aika on ${fi(t)} sekuntia ja lämpötila ${fi(now.T, 1)} astetta.`}>
      {(X, Y) => <path className="line fit" d={[...corners, t].map((x, i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(warmed(m, T0, P * x).T).toFixed(1)}`).join('')} />}
    </MeasurePlot>
  )
}
function MeltingScene({ s, set, solved }: SceneProps<Melting>) {
  const end = long(s)
  const run = useRun({ end, at: s.ran ? end : 0, rate: end / 8, onEnd: () => set({ ran: true }) })
  const now = warmed(s.m, s.T0, s.P * run.t)
  return (
    <>
      <MeltBox T={now.T} solid={now.solid} gas={0} on={run.playing} label={`Astiassa on ${now.solid > 0.99 ? 'jäätä' : now.solid > 0 ? 'jäätä ja vettä' : 'vettä'}. Lämpötila on ${fi(now.T, 1)} astetta.`} />
      <RunBar run={{ ...run, rate: run.rate / (end / 8), setRate: (r) => run.setRate((r * end) / 8) }} step={5} digits={0} disabled={!s.guess && !solved} />
      <Warming m={s.m} T0={s.T0} P={s.P} t={run.t} end={end} />
      <Readings
        items={[
          { label: 'Lämpötila', value: `${fi(now.T, 1)} °C` },
          { label: 'Jäätä jäljellä', value: `${fi(now.solid * 100)} %` },
        ]}
      />
      <Fixed items={[`massa ${fi(s.m, 2)} kg`, `lämmitysteho ${fi(s.P)} W`]} />
    </>
  )
}
const melting = step<Melting>({
  text: 'Astiassa on pakkasjäätä. Sitä lämmitetään koko ajan samalla teholla. Jää muuttuu vedeksi: tämä on [[sulaminen]]. Mitä lämpömittari näyttää sen aikana?',
  start: { m: 0.4, P: 400, T0: -20, ran: false, guess: '', time: '', s: '', where: '' },
  tasks: [
    {
      text: 'Ennusta: mitä lämpötilalle tapahtuu, kun jää sulaa?',
      key: 'guess',
      options: [
        ['up', 'Se nousee koko ajan.'],
        ['same', 'Se pysyy samana.'],
        ['down', 'Se laskee.'],
      ],
      lock: (s) => s.ran,
    },
    { text: 'Aja koe loppuun.', done: (s) => s.ran },
    { text: 'Kuinka kauan sulaminen kestää?', key: 'time', unit: 's' },
    { text: 'Laske jään ominaissulamislämpö: kuinka paljon energiaa yhden kilogramman sulattaminen vaatii?', key: 's', unit: 'kJ/kg' },
    {
      text: 'Minne energia menee sulamisen aikana?',
      key: 'where',
      options: [
        ['fast', 'Hiukkaset liikkuvat nopeammin.'],
        ['bonds', 'Hiukkasten väliset sidokset rikkoutuvat.'],
        ['gone', 'Energia katoaa.'],
      ],
    },
  ],
  Scene: MeltingScene,
  hint: 'Katso kuvaajan vaakasuoraa osaa. Siirrä aikaa osan alkuun ja loppuun ja lue hetket. Energia on teho kertaa aika.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.ran) return { ok: false, say: 'Käynnistä koe ja odota loppuun asti.' }
    const T = melts(s)
    const start = costs(s.m, s.T0)[0] / s.P
    const latent = MELT / 1000
    return (
      first(
        wrongNumber(s.time, T, T * 0.05, {
          at: 'time',
          unit: 's',
          empty: 'Milloin lämpötila on tasan 0 °C? Etsi vaakasuoran osan alku ja loppu.',
          far: 'Vähennä sulamisen loppuhetkestä sen alkuhetki. Voit siirtää aikaa liukusäätimellä.',
          usual: [
            [start + T, 'Tämä on hetki, jolloin kaikki jää on sulanut. Milloin sulaminen alkoi?', T * 0.03],
            [start, 'Tämä on hetki, jolloin sulaminen alkaa. Kuinka kauan se kestää?', 6],
            [long(s), 'Tämä on koko kokeen aika. Kuinka kauan lämpötila on 0 °C?', 4],
          ],
        }),
        wrongNumber(s.s, latent, latent * 0.06, {
          at: 's',
          unit: 'kJ/kg',
          empty: `Laske ensin energia: teho ${fi(s.P)} W kertaa sulamisaika. Jaa se sitten massalla.`,
          far: `Energia on ${fi(s.P)} W · ${fi(T)} s. Jaa se massalla ${fi(s.m, 2)} kg ja muunna kilojouleiksi.`,
          usual: [
            [latent * 1000, 'Tämä on jouleina. Muunna se kilojouleiksi.', 20000],
            [latent * s.m, 'Tämä on koko jään energia. Kuinka paljon energiaa **yksi kilogramma** tarvitsee?', 8],
            [latent * s.m * s.m, 'Kerroit massalla. Jaa energia massalla.', 5],
          ],
        }),
        wrongChoice(s.where, 'bonds', { at: 'where', empty: 'Katso hiukkasia: mikä muuttuu, kun jää sulaa? Entä mitä lämpötila kertoo hiukkasten liikkeestä?', wrong: { fast: 'Jos hiukkaset liikkuisivat nopeammin, lämpötila nousisi. Nouseeko se?', gone: 'Energia ei voi kadota. Mikä hiukkasten välillä muuttuu?' } }),
      ) ?? { ok: true, say: `Lämpötila pysyy nollassa noin ${fi(T)} sekuntia. Yhden jääkilon sulattaminen vaatii ${fi(latent)} kJ.${s.guess === 'same' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, ran: true, guess: s.guess || 'same', time: fi(melts(s)), s: '333', where: 'bonds' }),
  vary: (n) => [{ m: 0.3, P: 500, T0: -15 }, { m: 0.5, P: 600, T0: -10 }, { m: 0.6, P: 500, T0: -20 }][(n - 1) % 3],
  after: (s) =>
    `Sulamisen aikana energia rikkoo hiukkasten välisiä sidoksia. Hiukkasten potentiaalienergia kasvaa, mutta liike-energia ei. Siksi lämpötila ei nouse.\n\n$$Q=Pt=${tex(s.P)}\\ \\mathrm W\\cdot${tex(melts(s))}\\ \\mathrm s\\approx${tex((s.P * melts(s)) / 1000)}\\ \\mathrm{kJ}$$\n\n$$s=\\frac Qm=\\frac{${tex((s.P * melts(s)) / 1000)}\\ \\mathrm{kJ}}{${tex(s.m, 2)}\\ \\mathrm{kg}}\\approx333\\ \\frac{\\mathrm{kJ}}{\\mathrm{kg}}$$\n\nTämä on jään [[ominaissulamislämpö]]. Kun vesi jäätyy, sama energia vapautuu.\n\nSuora nousee jyrkemmin ennen sulamista kuin sen jälkeen, koska jään ominaislämpökapasiteetti on pienempi kuin veden.`,
  limits: { m: [0.05, 2], P: [50, 3000], T0: [-29, -1] },
})

// ------------------------------------------------------------------ 3 · all the way to steam
type Steam = { m: number; Q: number; guess: string; melt: string; boil: string; burn: string }
const COLD = -10
const all = (m: number) => costs(m, COLD).reduce((a, b) => a + b, 0)
const PARTS = ['jää lämpenee', 'jää sulaa', 'vesi lämpenee', 'vesi höyrystyy', 'kaikki on höyryä']
function SteamScene({ s, set, solved }: SceneProps<Steam>) {
  const now = warmed(s.m, COLD, s.Q * 1000)
  const [a, b, c, d] = costs(s.m, COLD).map((x) => x / 1000)
  const edge = [0, a, a + b, a + b + c, a + b + c + d]
  const end = Math.round(all(s.m) / 1000)
  const kinds = ['v', 'q', 'v', 'q']
  return (
    <>
      <MeltBox T={now.T} solid={now.solid} gas={now.gas} on={s.Q > 0 && s.Q < end} height={264} label={`${PARTS[now.part]}. Lämpötila on ${fi(now.T)} astetta.`} />
      <MeasurePlot x={{ max: Math.ceil(end / 100) * 100, sym: 'Q', unit: 'kJ' }} y={{ min: -20, max: 120, sym: 't', unit: '°C', ticks: [0, 20, 40, 60, 80, 100] }} height={230} cursor={[s.Q, now.T]} label={`Kuvaaja: lämpötila tuodun energian funktiona. Energiaa on tuotu ${fi(s.Q)} kilojoulea.`}>
        {(X, Y) =>
          kinds.map((k, i) =>
            s.Q > edge[i] ? (
              <path key={i} className={`line of of-${k}`} d={`M${X(edge[i])} ${Y(warmed(s.m, COLD, edge[i] * 1000 + 0.01).T)}L${X(Math.min(s.Q, edge[i + 1]))} ${Y(warmed(s.m, COLD, Math.min(s.Q, edge[i + 1]) * 1000 - 0.01).T)}`} />
            ) : null,
          )
        }
      </MeasurePlot>
      <Slider label="Tuotu energia" sym="Q" unit="kJ" value={s.Q} min={0} max={end} step={1} nudge={10} disabled={solved || !s.guess} {...moves(set, 'Q')} />
      <Readings items={[{ label: 'Nyt', value: PARTS[now.part] }]} />
      <Fixed items={[`massa ${fi(s.m, 2)} kg`, 's = 333 kJ/kg', 'r = 2 260 kJ/kg']} />
    </>
  )
}
const steam = step<Steam>({
  text: 'Lämmitä jäätä, kunnes kaikki on höyryä. Kun vesi muuttuu höyryksi, tapahtuu [[höyrystyminen]]. Mikä vaihe kuluttaa eniten energiaa?',
  start: { m: 0.2, Q: 0, guess: '', melt: '', boil: '', burn: '' },
  tasks: [
    {
      text: 'Ennusta: mikä kuluttaa eniten energiaa?',
      key: 'guess',
      options: [
        ['melt', 'jään sulattaminen'],
        ['warm', 'veden lämmittäminen 0 → 100 °C'],
        ['boil', 'veden höyrystäminen'],
      ],
      lock: (s) => s.Q > 0,
    },
    { text: 'Tuo energiaa, kunnes kaikki vesi on höyrynä.', done: (s) => s.Q >= Math.round(all(s.m) / 1000) - 1 },
    { text: 'Laske, kuinka paljon energiaa jään sulattaminen vaatii.', key: 'melt', unit: 'kJ' },
    { text: 'Laske, kuinka paljon energiaa veden höyrystäminen vaatii.', key: 'boil', unit: 'kJ' },
    {
      text: 'Miksi 100-asteinen höyry polttaa ihoa pahemmin kuin 100-asteinen vesi?',
      key: 'burn',
      options: [
        ['hot', 'Höyry on kuumempaa.'],
        ['heat', 'Höyry luovuttaa paljon energiaa, kun se tiivistyy.'],
        ['fast', 'Höyry jäähtyy nopeammin.'],
      ],
    },
  ],
  Scene: SteamScene,
  hint: 'Olomuodon muutoksessa energia on massa kertaa ominaislämpö. Sulaminen: Q = sm. Höyrystyminen: Q = rm.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (s.Q < Math.round(all(s.m) / 1000) - 1) return { ok: false, say: 'Tuo lisää energiaa. Onko astiassa vielä vettä?' }
    const [, b, c, d] = costs(s.m, COLD).map((x) => x / 1000)
    return (
      first(
        wrongNumber(s.melt, b, b * 0.02, {
          at: 'melt',
          unit: 'kJ',
          empty: `Yhden jääkilon sulattaminen vaatii 333 kJ. Kuinka paljon ${fi(s.m, 2)} kg vaatii?`,
          far: 'Kerro ominaissulamislämpö massalla.',
          usual: [
            [MELT / 1000 / s.m, 'Jaoit massalla. Kerro ominaissulamislämpö massalla.', 20],
            [d, 'Käytit höyrystymisen arvoa. Sulamiselle s on 333 kJ/kg.', 8],
            [b * 1000, 'Tämä on jouleina. Kirjoita vastaus kilojouleina.', 900],
          ],
        }),
        wrongNumber(s.boil, d, d * 0.02, {
          at: 'boil',
          unit: 'kJ',
          empty: `Yhden vesikilon höyrystäminen vaatii 2 260 kJ. Kuinka paljon ${fi(s.m, 2)} kg vaatii?`,
          far: 'Kerro ominaishöyrystymislämpö r massalla.',
          usual: [
            [c, 'Tämä on energia, jolla vesi lämpenee 0 → 100 °C. Höyrystymisessä lämpötila ei muutu: käytä kaavaa Q = rm.', 3],
            [c + d, 'Tässä on mukana myös veden lämmittäminen. Kysytään vain höyrystymistä.', 8],
            [d * 1000, 'Tämä on jouleina. Kirjoita vastaus kilojouleina.', 9000],
          ],
        }),
        wrongChoice(s.burn, 'heat', { at: 'burn', empty: 'Mitä höyrylle tapahtuu viileällä iholla? Vapautuuko vai kuluuko silloin energiaa?', wrong: { hot: 'Molempien lämpötila on 100 °C. Mitä höyrylle tapahtuu iholla?', fast: 'Höyry muuttuu iholla ensin vedeksi. Kuinka paljon energiaa silloin vapautuu?' } }),
      ) ?? { ok: true, say: `Sulattaminen vaatii ${fi(b, 1)} kJ, veden lämmittäminen ${fi(c, 1)} kJ ja höyrystäminen ${fi(d)} kJ.${s.guess === 'boil' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, Q: Math.round(all(s.m) / 1000), guess: s.guess || 'boil', melt: fi((MELT * s.m) / 1000, 1), boil: fi((BOIL * s.m) / 1000), burn: 'heat' }),
  vary: (n) => [{ m: 0.15 }, { m: 0.3 }, { m: 0.25 }][(n - 1) % 3],
  after: (s) =>
    `Sulattaminen, $Q=sm$:\n\n$$333\\ \\frac{\\mathrm{kJ}}{\\mathrm{kg}}\\cdot${tex(s.m, 2)}\\ \\mathrm{kg}\\approx${tex((MELT * s.m) / 1000, 1)}\\ \\mathrm{kJ}$$\n\nHöyrystäminen, $Q=rm$:\n\n$$2\\,260\\ \\frac{\\mathrm{kJ}}{\\mathrm{kg}}\\cdot${tex(s.m, 2)}\\ \\mathrm{kg}\\approx${tex((BOIL * s.m) / 1000)}\\ \\mathrm{kJ}$$\n\nSuure $r$ on [[ominaishöyrystymislämpö]]. Höyrystymisessä hiukkaset irtoavat kokonaan toisistaan. Siksi se vaatii paljon enemmän energiaa kuin sulaminen.\n\nKun höyry muuttuu takaisin vedeksi, tapahtuu [[tiivistyminen]]. Silloin sama energia vapautuu.\n\nVaro virhettä: laske jokainen vaihe erikseen. Vaakasuoralla osalla kaavaa $Q=cm\\Delta t$ ei voi käyttää, koska $\\Delta t=0$.`,
  limits: { m: [0.05, 1], Q: [0, 3100] },
})

// ------------------------------------------------------------------ 4 · which metal is it?
const METALS: { [k: string]: { name: string; of: string; c: number } } = { Al: { name: 'alumiini', of: 'alumiinia', c: 900 }, Fe: { name: 'rauta', of: 'rautaa', c: 450 }, Cu: { name: 'kupari', of: 'kuparia', c: 390 }, Pb: { name: 'lyijy', of: 'lyijyä', c: 130 } }
type Pot = { metal: string; m: number; ran: boolean; guess: string; Q: string; c: string; which: string }
const WET = 0.2
const last = (s: Pick<Pot, 'metal' | 'm'>) => mixed({ m: WET, c: C.water, T: 20 }, { m: s.m, c: METALS[s.metal].c, T: 100 })
/** as the thermometer shows it */
const read = (s: Pick<Pot, 'metal' | 'm'>) => Number(last(s).toFixed(1))
const took = (s: Pot) => WET * C.water * (read(s) - 20)
const own = (s: Pot) => took(s) / (s.m * (100 - read(s)))
function PotScene({ s, set, solved }: SceneProps<Pot>) {
  const run = useRun({ end: 60, at: s.ran ? 60 : 0, rate: 12, onEnd: () => set({ ran: true }) })
  const u = run.t >= 60 ? 0 : Math.exp(-run.t / 9)
  const sunk = run.t > 0.5
  const T = run.t >= 60 ? read(s) : 20 + (last(s) - 20) * (1 - u)
  return (
    <>
      <Calorimeter sunk={sunk} T={T} metal={sunk ? last(s) + (100 - last(s)) * u : 100} label={`Kalorimetrissä on vettä. Kuuma metallipala on ${sunk ? 'vedessä' : 'veden yläpuolella'}. Veden lämpötila on ${fi(T, 1)} astetta.`} />
      <RunBar run={{ ...run, rate: run.rate / 12, setRate: (r) => run.setRate(r * 12) }} step={5} digits={0} disabled={!s.guess && !solved} />
      <Fixed items={[`vettä ${fi(WET, 3)} kg, 20,0 °C`, `metallia ${fi(s.m, 3)} kg, 100,0 °C`, 'veden c = 4 190 J/(kg·K)']} />
    </>
  )
}
const pot = step<Pot>({
  text: '[[kalorimetri|Kalorimetri]] on hyvin eristetty astia. Kuuma metallipala laitetaan veteen. Metalli luovuttaa lämpöä, ja vesi vastaanottaa saman verran. Mitä metallia pala on?',
  start: { metal: 'Fe', m: 0.3, ran: false, guess: '', Q: '', c: '', which: '' },
  tasks: [
    {
      text: 'Ennusta: vesi on 20 °C ja metalli 100 °C. Missä loppulämpötila on?',
      key: 'guess',
      options: [
        ['water', 'lähempänä veden lämpötilaa'],
        ['half', 'puolivälissä, 60 °C'],
        ['metal', 'lähempänä metallin lämpötilaa'],
      ],
      lock: (s) => s.ran,
    },
    { text: 'Laita pala veteen ja lue loppulämpötila.', done: (s) => s.ran },
    { text: 'Kuinka paljon lämpöä vesi sai?', key: 'Q', unit: 'kJ' },
    { text: 'Laske metallin ominaislämpökapasiteetti.', key: 'c', unit: 'J/(kg·K)' },
    {
      text: 'Mitä metallia pala on?',
      key: 'which',
      options: Object.entries(METALS).map(([k, x]) => [k, `${x.name}, c = ${fi(x.c)}`] as [string, string]),
    },
  ],
  Scene: PotScene,
  hint: 'Luovutettu lämpö = vastaanotettu lämpö. Laske ensin veden saama lämpö. Metalli jäähtyi 100 asteesta loppulämpötilaan.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.ran) return { ok: false, say: 'Laita pala veteen: käynnistä koe ja odota 60 sekuntia.' }
    const [Q, T, c] = [took(s) / 1000, read(s), own(s)]
    const { of } = METALS[s.metal]
    const near = Object.entries(METALS).filter(([k]) => k !== s.metal)
    return (
      first(
        wrongNumber(s.Q, Q, Q * 0.02, {
          at: 'Q',
          unit: 'kJ',
          empty: `Vesi lämpeni 20,0 asteesta ${fi(T, 1)} asteeseen. Käytä kaavaa Q = cmΔt.`,
          far: `Kerro 4 190 J/(kg·K), 0,200 kg ja lämpötilan muutos ${fi(T - 20, 1)} K. Muunna kilojouleiksi.`,
          usual: [
            [Q * 1000, 'Tämä on jouleina. Muunna se kilojouleiksi.', 200],
            [(WET * C.water * T) / 1000, 'Käytit loppulämpötilaa. Kaavassa on lämpötilan muutos.', 0.3],
            [(s.m * C.water * (T - 20)) / 1000, 'Käytit metallin massaa. Kuinka paljon vettä on?', 0.2],
          ],
        }),
        wrongNumber(s.c, c, c * 0.04, {
          at: 'c',
          unit: 'J/(kg·K)',
          empty: `Metalli luovutti saman lämmön, ${fi(Q, 1)} kJ. Kuinka monta astetta se jäähtyi?`,
          far: `Jaa lämpö jouleina metallin massalla ${fi(s.m, 3)} kg ja sen lämpötilan muutoksella ${fi(100 - T, 1)} K.`,
          usual: [
            [took(s) / (s.m * (T - 20)), 'Käytit veden lämpötilan muutosta. Kuinka paljon **metalli** jäähtyi?', 60],
            [took(s) / (s.m * 100), 'Metalli ei jäähtynyt sataa astetta. Mikä sen loppulämpötila on?', 5],
            [c / 1000, 'Tämä on kilojouleina. Kirjoita vastaus jouleina.', 0.02],
          ],
        }),
        wrongChoice(s.which, s.metal, { at: 'which', empty: `Vertaa tulostasi ${fi(c)} J/(kg·K) metallien arvoihin.`, wrong: Object.fromEntries(near.map(([k, x]) => [k, `Tämän metallin arvo on ${fi(x.c)}. Laskit arvon ${fi(c)}. Onko jokin toinen lähempänä?`])) }),
      ) ?? { ok: true, say: `Metallin ominaislämpökapasiteetti on noin ${fi(c)} J/(kg·K). Pala on siis ${of}.${s.guess === 'water' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, ran: true, guess: s.guess || 'water', Q: fi(took(s) / 1000, 2), c: fi(own(s)), which: s.metal }),
  vary: (n) => [{ metal: 'Al', m: 0.2 }, { metal: 'Cu', m: 0.4 }, { metal: 'Pb', m: 0.5 }][(n - 1) % 3],
  after: (s) => {
    const T = read(s)
    return `Luovutettu lämpö = vastaanotettu lämpö:\n\n$$c_\\mathrm m m_\\mathrm m\\,\\Delta t_\\mathrm m=c_\\mathrm v m_\\mathrm v\\,\\Delta t_\\mathrm v$$\n\n$$Q=4\\,190\\cdot0{,}200\\cdot${tex(T - 20, 1)}\\ \\mathrm J\\approx${tex(took(s))}\\ \\mathrm J$$\n\n$$c_\\mathrm m=\\frac{${tex(took(s))}\\ \\mathrm J}{${tex(s.m, 2)}\\ \\mathrm{kg}\\cdot${tex(100 - T, 1)}\\ \\mathrm K}\\approx${tex(own(s))}\\ \\frac{\\mathrm J}{\\mathrm{kg\\cdot K}}$$\n\nLoppulämpötila on lähellä veden lämpötilaa, koska veden ominaislämpökapasiteetti on paljon suurempi.\n\nOikeassa kokeessa tulos on usein liian pieni: pala jäähtyy jo ilmassa, ja osa lämmöstä menee astiaan.`
  },
  limits: { m: [0.05, 1] },
})

// ------------------------------------------------------------------ 5 · boiling below a hundred degrees
type Boil = { T: number; p: number; seen: boolean; guess: string; peak: string; cook: string }
const PEAK = 54
function BoilScene({ s, set, solved }: SceneProps<Boil>) {
  const boils = s.p <= boilsAt(s.T) + 0.05
  const done = (next: Partial<Boil>) => {
    const now = { ...s, ...next }
    set({ ...next, seen: s.seen || (now.T === 60 && now.p <= boilsAt(60) + 0.05) })
  }
  return (
    <>
      <div className="sim-two even">
        <Bell T={s.T} p={s.p} boils={boils} label={`Vettä lasikuvun alla. Lämpötila on ${fi(s.T)} astetta ja paine ${fi(s.p)} kilopascalia. ${boils ? 'Vesi kiehuu.' : 'Vesi ei kiehu.'}`} />
        <MeasurePlot x={{ max: 130, sym: 't', unit: '°C', ticks: [0, 20, 40, 60, 80, 100, 120] }} y={{ max: 250, sym: 'p', unit: 'kPa', ticks: [0, 50, 100, 150, 200, 250] }} cursor={[s.T, s.p]} height={286} label="Kuvaaja: paine ja lämpötila, joissa vesi kiehuu.">
          {(X, Y) => (
            <>
              <path className="use" d={`${curve(boilsAt, 1, 126, X, Y)}V${Y(0)}H${X(1)}z`} />
              <path className="line fit" d={curve(boilsAt, 1, 126, X, Y)} />
              <text className="sim-small strong" x={X(34)} y={Y(150)}>
                neste
              </text>
              <text className="sim-small strong" x={X(112)} y={Y(22)} textAnchor="middle">
                höyry
              </text>
            </>
          )}
        </MeasurePlot>
      </div>
      <Slider label="Paine" sym="p" unit="kPa" value={s.p} min={5} max={240} step={1} nudge={5} disabled={!s.guess && !solved} onLive={(p) => set({ p }, true)} onDone={(p) => done({ p })} />
      <Slider label="Veden lämpötila" sym="t" unit="°C" value={s.T} min={20} max={125} step={1} nudge={5} disabled={!s.guess && !solved} onLive={(T) => set({ T }, true)} onDone={(T) => done({ T })} />
    </>
  )
}
const boil = step<Boil>({
  text: '[[kiehuminen|Kiehuminen]] tarkoittaa, että höyrykuplia syntyy koko nesteessä. Ulkoinen paine painaa kuplia kasaan. Astia on lasikuvun alla, ja pumpulla voit muuttaa painetta.',
  start: { T: 60, p: 101, seen: false, guess: '', peak: '', cook: '' },
  tasks: [
    {
      text: 'Ennusta: voiko 60-asteinen vesi kiehua?',
      key: 'guess',
      options: [
        ['no', 'Ei koskaan.'],
        ['low', 'Kyllä, jos paine on pieni.'],
        ['high', 'Kyllä, jos paine on suuri.'],
      ],
      lock: (s) => s.seen,
    },
    { text: 'Pidä vesi 60-asteisena. Muuta painetta, kunnes vesi alkaa kiehua.', done: (s) => s.seen },
    { text: 'Korkealla vuorella ilmanpaine on 54 kPa. Missä lämpötilassa vesi kiehuu siellä? Säädä ja lue.', key: 'peak', unit: '°C' },
    {
      text: 'Painekattilassa paine on noin 200 kPa. Miksi ruoka kypsyy siinä nopeammin?',
      key: 'cook',
      options: [
        ['hot', 'Vesi kiehuu vasta noin 120 asteessa, joten se on kuumempaa.'],
        ['cold', 'Vesi kiehuu jo noin 80 asteessa.'],
        ['press', 'Paine puristaa ruoan pehmeäksi.'],
      ],
    },
  ],
  Scene: BoilScene,
  hint: 'Käyrällä vesi juuri kiehuu. Käyrän yläpuolella se on nestettä. Etsi käyrältä kohta, jossa paine on 54 kPa.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.seen) return { ok: false, say: s.T !== 60 ? 'Säädä veden lämpötilaksi 60 °C ja muuta sitten painetta.' : 'Vesi ei vielä kiehu. Pienennä painetta.' }
    const T = boiling(PEAK)
    return (
      first(
        wrongNumber(s.peak, T, 1.6, {
          at: 'peak',
          unit: '°C',
          empty: 'Säädä paineeksi 54 kPa. Lämmitä sitten vettä, kunnes se kiehuu.',
          far: 'Säädä paine tasan arvoon 54 kPa. Etsi pienin lämpötila, jossa vesi kiehuu.',
          usual: [
            [100, 'Vesi kiehuu 100 asteessa, kun paine on 101 kPa. Vuorella paine on pienempi.'],
            [60, 'Tämä on edellisen kokeen lämpötila. Säädä nyt paineeksi 54 kPa.'],
          ],
        }),
        wrongChoice(s.cook, 'hot', { at: 'cook', empty: 'Säädä paineeksi 200 kPa. Missä lämpötilassa vesi kiehuu?', wrong: { cold: 'Kokeile: kiehuuko 80-asteinen vesi, kun paine on 200 kPa?', press: 'Paine vaikuttaa ruokaan joka puolelta. Mitä se tekee kiehumispisteelle?' } }),
      ) ?? { ok: true, say: `60-asteinen vesi kiehuu, kun paine on alle ${fi(boilsAt(60))} kPa. Vuorella vesi kiehuu noin ${fi(T)} asteessa.${s.guess === 'low' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, T: 84, p: PEAK, seen: true, guess: s.guess || 'low', peak: fi(boiling(PEAK)), cook: 'hot' }),
  after:
    'Kupla voi syntyä vain, jos höyryn paine kuplassa on yhtä suuri kuin ulkoinen paine. Pienessä paineessa siihen riittää matalampi lämpötila.\n\n- Merenpinnalla: 101 kPa, vesi kiehuu 100 °C:ssa.\n- Vuorella: 54 kPa, vesi kiehuu noin 83 °C:ssa. Ruoka kypsyy hitaasti.\n- Painekattilassa: 200 kPa, vesi kiehuu noin 120 °C:ssa. Ruoka kypsyy nopeasti.\n\nKuvaajan käyrä on osa veden **faasikaaviota**. Käyrällä neste ja höyry ovat tasapainossa.\n\nKiehuminen on eri asia kuin **haihtuminen**. Haihtuminen tapahtuu nesteen pinnalta kaikissa lämpötiloissa.',
  limits: { T: [20, 125], p: [5, 240] },
})

// ------------------------------------------------------------------ 6 · how much ice?
type Cool = { m: number; T: number; to: number; ice: number; Q: string; need: string; much: string }
const heat = (s: Cool) => s.m * C.water * (s.T - s.to)
const need = (s: Cool) => iceFor(s.m, s.T, s.to) * 1000
const right = (s: Cool) => Math.abs(iced(s.m, s.T, s.ice / 1000).T - s.to) <= 0.6
function CoolScene({ s, set, solved }: SceneProps<Cool>) {
  const now = iced(s.m, s.T, s.ice / 1000)
  const typed = solved || !!s.need.trim()
  return (
    <>
      <Drink T={now.T} ice={s.ice} left={now.left * 1000} label={`Lasissa on juomaa ${fi(s.m, 2)} kilogrammaa. Jäätä lisätään ${fi(s.ice)} grammaa. Loppulämpötila on ${fi(now.T, 1)} astetta.`} />
      <Slider label="Jäätä (0 °C)" unit="g" value={s.ice} min={0} max={160} step={1} nudge={5} disabled={solved || !typed} {...moves(set, 'ice')} />
      <Readings
        items={[
          { label: 'Loppulämpötila', value: `${fi(now.T, 1)} °C` },
          { label: 'Jäätä jää sulamatta', value: `${fi(now.left * 1000)} g` },
        ]}
      />
      <Fixed items={[`juomaa ${fi(s.m, 2)} kg, ${fi(s.T)} °C`, 'juoma on lähes vettä', 's = 333 kJ/kg']} />
      {!typed && <p className="muted small">Laske ensin. Sitten voit lisätä jäitä ja tarkistaa.</p>}
    </>
  )
}
const cool = step<Cool>({
  text: 'Juoma on liian lämmintä. Lisäät siihen nolla-asteista jäätä. Jää ottaa energiaa kahdessa vaiheessa: ensin se sulaa, sitten sulanut vesi lämpenee.',
  start: { m: 0.4, T: 22, to: 6, ice: 0, Q: '', need: '', much: '' },
  tasks: [
    { text: 'Juoman pitää jäähtyä 6 asteeseen. Kuinka paljon lämpöä se luovuttaa?', key: 'Q', unit: 'kJ' },
    { text: 'Kuinka paljon jäätä tarvitaan?', key: 'need', unit: 'g' },
    { text: 'Lisää jäät ja tarkista loppulämpötila.', done: right },
    {
      text: 'Mitä tapahtuu, jos jäätä on 160 g? Voit kokeilla.',
      key: 'much',
      options: [
        ['below', 'Juoman lämpötila laskee alle 0 °C.'],
        ['zero', 'Juoma jäähtyy 0 asteeseen, ja osa jäästä jää sulamatta.'],
        ['all', 'Koko juoma jäätyy.'],
      ],
    },
  ],
  Scene: CoolScene,
  hint: 'Yksi kilogramma jäätä ottaa ensin 333 kJ sulaessaan. Sitten se ottaa vielä 4,19 kJ jokaista astetta kohti.',
  check: (s) => {
    const [Q, g] = [heat(s) / 1000, need(s)]
    return (
      first(
        wrongNumber(s.Q, Q, Q * 0.02, {
          at: 'Q',
          unit: 'kJ',
          empty: 'Juoma jäähtyy 22 asteesta 6 asteeseen. Käytä kaavaa Q = cmΔt.',
          far: 'Kerro 4,19 kJ/(kg·K), juoman massa ja lämpötilan muutos.',
          usual: [
            [Q * 1000, 'Tämä on jouleina. Muunna se kilojouleiksi.', 600],
            [(s.m * C.water * s.T) / 1000, 'Käytit alkulämpötilaa. Kuinka monta astetta juoma jäähtyy?', 0.8],
          ],
        }),
        wrongNumber(s.need, g, g * 0.025, {
          at: 'need',
          unit: 'g',
          empty: 'Merkitse jään massaa kirjaimella m. Jään saama lämpö on sm + cmΔt. Se on yhtä suuri kuin juoman luovuttama lämpö.',
          far: `Yksi kilogramma jäätä ottaa 333 kJ + 4,19 kJ · ${fi(s.to)} = ${fi((MELT + C.water * s.to) / 1000)} kJ. Kuinka monta kilogrammaa tarvitaan?`,
          usual: [
            [((Q * 1000) / MELT) * 1000, 'Laskit vain sulamisen. Sulanut vesi lämpenee vielä loppulämpötilaan.', 1.2],
            [g / 1000, 'Tämä on kilogrammoina. Muunna se grammoiksi.', 0.002],
            [((Q * 1000) / (C.water * s.to)) * 1000, 'Unohditko sulamisen? Se vaatii suurimman osan energiasta.', 40],
          ],
        }),
        !right(s) && { ok: false, say: `Laskit oikein. Lisää nyt noin ${fi(g)} g jäätä ja katso loppulämpötila.` },
        wrongChoice(s.much, 'zero', { at: 'much', empty: 'Lisää jäätä 160 g ja katso, mitä lukemat näyttävät.', wrong: { below: 'Kokeile. Meneekö lukema alle nollan?', all: 'Juoma antaa energiaa jäälle, kunnes molemmat ovat 0 °C. Riittääkö se jäädyttämään juoman?' } }),
      ) ?? { ok: true, say: `Juoma luovuttaa ${fi(Q, 1)} kJ lämpöä. Siihen tarvitaan noin ${fi(g)} g jäätä. Jos jäätä on liikaa, lämpötila jää nollaan.` }
    )
  },
  solve: (s) => ({ ...s, ice: Math.round(need(s)), Q: fi(heat(s) / 1000, 1), need: fi(need(s)), much: 'zero' }),
  after: (s) =>
    `Juoma luovuttaa lämpöä:\n\n$$Q=cm\\Delta t=4{,}19\\cdot${tex(s.m, 2)}\\cdot${tex(s.T - s.to)}\\ \\mathrm{kJ}\\approx${tex(heat(s) / 1000, 1)}\\ \\mathrm{kJ}$$\n\nJää ottaa saman lämmön: $Q=sm+cm\\Delta t$. Ratkaise $m$:\n\n$$m=\\frac{Q}{s+c\\Delta t}$$\n\n$$m=\\frac{${tex(heat(s) / 1000, 1)}\\ \\mathrm{kJ}}{${tex((MELT + C.water * s.to) / 1000)}\\ \\mathrm{kJ/kg}}\\approx${tex(need(s) / 1000, 3)}\\ \\mathrm{kg}$$\n\nSulaminen vie yli 90 % energiasta. Siksi jää jäähdyttää paljon paremmin kuin sama määrä nolla-asteista vettä.`,
  limits: { m: [0.1, 1], T: [10, 40], to: [1, 15], ice: [0, 160] },
})

// ------------------------------------------------------------------ everything free
type Free = { m: number; P: number; T0: number }
function FreeScene({ s, set }: SceneProps<Free>) {
  const end = Math.ceil(all(s.m) / s.P / 100) * 100
  const run = useRun({ end, rate: end / 12 })
  const now = warmed(s.m, s.T0, s.P * run.t)
  const change = (next: Partial<Free>, live?: boolean) => {
    run.seek(0)
    set(next, live)
  }
  return (
    <>
      <MeltBox T={now.T} solid={now.solid} gas={now.gas} on={run.playing} height={264} label={`${PARTS[now.part]}. Lämpötila on ${fi(now.T)} astetta.`} />
      <RunBar run={{ ...run, rate: (run.rate * 12) / end, setRate: (r) => run.setRate((r * end) / 12) }} step={10} digits={0} />
      <Warming m={s.m} T0={s.T0} P={s.P} t={run.t} end={end} max={120} />
      <Readings
        items={[
          { label: 'Nyt', value: PARTS[now.part] },
          { label: 'Lämpötila', value: `${fi(now.T)} °C` },
          { label: 'Tuotu energia', value: `${fi((s.P * run.t) / 1000)} kJ` },
        ]}
      />
      <div className="sim-sliders">
        <Slider label="Massa" sym="m" unit="kg" value={s.m} min={0.1} max={1} step={0.05} digits={2} onLive={(m) => change({ m }, true)} onDone={(m) => change({ m })} />
        <Slider label="Teho" sym="P" unit="W" value={s.P} min={100} max={2000} step={50} nudge={100} onLive={(P) => change({ P }, true)} onDone={(P) => change({ P })} />
        <Slider label="Jään lämpötila alussa" unit="°C" value={s.T0} min={-25} max={-1} step={1} onLive={(T0) => change({ T0 }, true)} onDone={(T0) => change({ T0 })} />
      </div>
    </>
  )
}

export default {
  terms: TERMS['fy3-olomuoto'],
  steps: { hiekka: beach, sulaminen: melting, hoyry: steam, metalli: pot, kiehuminen: boil, juoma: cool },
  free: {
    text: 'Lämmitä jäätä höyryksi asti. Kokeile: mitkä kuvaajan osat muuttuvat, kun teho kaksinkertaistuu? Entä kun massa kaksinkertaistuu?',
    start: { m: 0.3, P: 800, T0: -15 },
    Scene: FreeScene,
  },
  remember: [
    'Kun lämpötila muuttuu: $Q=cm\\Delta t$.',
    'Kun olomuoto muuttuu, lämpötila pysyy samana: $Q=sm$ tai $Q=rm$.',
    'Laske jokainen vaihe erikseen ja summaa energiat.',
    'Eristetyssä astiassa luovutettu lämpö = vastaanotettu lämpö.',
    'Kiehumispiste riippuu paineesta: pieni paine, matala kiehumispiste.',
  ],
  limits: 'Lämpöä ei pääse ympäristöön, eikä astia lämpene. Todellisuudessa lämmitys kestää kauemmin. Hiukkaskuvassa jää on astian pohjalla. Oikeasti jää kelluu. Hiukkasia on kuvassa 48. Yhdessä vesipisarassa niitä on noin 10²¹. Todellisuudessa höyry vie yli tuhat kertaa enemmän tilaa kuin vesi.',
} satisfies Lesson
