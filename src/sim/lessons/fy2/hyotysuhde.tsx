import { about, brief, clamp, digitsFor, fi, near, num, tex } from '../../format'
import { lineCurrent, lineLoss, potential } from '../../physics/energy'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, moves, Readings, RunBar, Slider, Toggle } from '../../player/Controls'
import { useRun } from '../../player/useRun'
import { EnergyFlow } from '../../scenes/energy'
import { DayPlot, PowerLine, Stairs, Winch } from '../../scenes/supply'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

const three = (x: number) => fi(x, digitsFor(x))

// ------------------------------------------------------------------ 1 · the same stairs, a different power
type Climb = { m: number; high: number; slow: number; quick: number; ran: boolean; guess: string; p: string }
const gain = (s: Climb) => potential(s.m, s.high)
function ClimbScene({ s, set, solved }: SceneProps<Climb>) {
  const run = useRun({ end: s.slow, rate: 2, onEnd: () => set({ ran: true }) })
  const [a, b] = [clamp(run.t / s.slow, 0, 1), clamp(run.t / s.quick, 0, 1)]
  const clock = (T: number) => (run.t >= T || solved ? `${fi(T, 1)} s` : `${fi(run.t, 1)} s`)
  return (
    <>
      <Stairs a={a} b={b} high={s.high} names={[`kävelijä ${clock(s.slow)}`, `juoksija ${clock(s.quick)}`]} label={`Kaksi oppilasta nousee samat portaat, korkeus ${fi(s.high, 1)} metriä. Kävelijä on noussut ${fi(a * 100)} prosenttia matkasta, juoksija ${fi(b * 100)} prosenttia.`} />
      <RunBar run={run} step={0.5} />
      <Readings
        items={[
          { label: 'Kävelijän energia', value: `${fi(a * gain(s))} J` },
          { label: 'Juoksijan energia', value: `${fi(b * gain(s))} J` },
        ]}
      />
      <Fixed items={[`kummankin massa ${fi(s.m)} kg`, `portaiden korkeus ${fi(s.high, 1)} m`]} />
    </>
  )
}
const climb = step<Climb>({
  text: 'Kaksi oppilasta nousee samat portaat. Toinen kävelee, toinen juoksee. Kumpi tarvitsee enemmän energiaa? Entä kummalla on suurempi [[teho]]?',
  start: { m: 60, high: 6, slow: 15, quick: 6, ran: false, guess: '', p: '' },
  tasks: [
    {
      text: 'Ennusta: kumpi saa portaissa enemmän potentiaalienergiaa?',
      key: 'guess',
      options: [
        ['walk', 'kävelijä'],
        ['run', 'juoksija'],
        ['same', 'yhtä paljon'],
      ],
      lock: (s) => s.ran,
    },
    { text: 'Aja koe loppuun ja lue ajat.', done: (s) => s.ran },
    { text: 'Laske juoksijan teho.', key: 'p', unit: 'W' },
  ],
  Scene: ClimbScene,
  hint: 'Teho on energia jaettuna ajalla. Watti on joule sekunnissa.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.ran) return { ok: false, say: 'Aja koe loppuun asti: odota, kunnes kävelijäkin on ylhäällä.' }
    const E = gain(s)
    const right = E / s.quick
    return (
      wrongNumber(s.p, right, right * 0.02, {
        at: 'p',
        unit: 'W',
        empty: `Juoksija sai ${fi(E)} J energiaa ajassa ${fi(s.quick, 1)} s. Kuinka paljon se on sekunnissa?`,
        far: 'Jaa juoksijan energia juoksijan ajalla.',
        usual: [
          [E / s.slow, 'Tämä on kävelijän teho. Mikä juoksijan aika on?'],
          [E * s.quick, 'Kerroit energian ajalla. Teho kertoo, kuinka paljon energiaa muuttuu **yhdessä** sekunnissa.', 200],
          [s.quick / E, 'Jaoit väärin päin. Teho on energia jaettuna ajalla.', 0.001],
          [E, 'Tämä on energia. Jaa se vielä ajalla.', 20],
          [right / 1000, 'Tämä on teho kilowatteina. Kirjoita se watteina.', 0.01],
        ],
      }) ?? { ok: true, say: `Energia on sama, mutta juoksijan teho on suurempi: ${fi(right)} W. Kävelijän teho on ${fi(E / s.slow)} W.${s.guess === 'same' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, ran: true, guess: s.guess || 'same', p: fi(gain(s) / s.quick) }),
  vary: (n) => [{ m: 70, high: 4, slow: 11, quick: 5 }, { m: 55, high: 8, slow: 20, quick: 10 }, { m: 65, high: 5, slow: 12, quick: 4 }][(n - 1) % 3],
  after: (s) =>
    `Molemmat nousevat yhtä korkealle, ja massa on sama. Siksi energia $E=mgh$ on sama. Juoksija tekee sen nopeammin:\n\n$$P=\\frac Et=\\frac{${tex(gain(s))}\\ \\mathrm J}{${tex(s.quick, 1)}\\ \\mathrm s}\\approx${tex(gain(s) / s.quick)}\\ \\mathrm W$$\n\nTehon yksikkö on watti: $1\\ \\mathrm W=1\\ \\mathrm{J/s}$. Suuri teho ei tarkoita suurta energiaa. Se tarkoittaa, että energia muuttuu nopeasti.`,
  limits: { m: [20, 150], high: [1, 20], slow: [2, 60], quick: [1, 60] },
})

// ------------------------------------------------------------------ 2 · kilowatt-hours
type Bill = { P: number; min: number; W: number; t: number; e: string; h: string }
const kettle = (s: Bill) => (s.P / 1000) * (s.min / 60)
const lampTime = (s: Bill) => (kettle(s) * 1000) / s.W
function BillScene({ s, set, solved }: SceneProps<Bill>) {
  const [A, B] = [kettle(s), (s.W / 1000) * s.t]
  const seen = solved || about(num(s.e, 'kWh'), A, 0.02)
  const typed = solved || !!s.h.trim()
  const top = Math.max(A * 1.35, B)
  return (
    <>
      <div className="sim-meters">
        {[
          { name: 'Vedenkeitin', what: `${fi(s.P)} W, ${fi(s.min)} min`, E: A, on: seen, icon: 'M14 40h26l-3-26H17zM40 18h6q5 0 4 6l-3 9h-6M20 14v-4h14v4', kind: 'a' },
          { name: 'Led-lamppu', what: `${fi(s.W)} W, ${brief(s.t)} h`, E: B, on: true, icon: 'M27 6a13 13 0 0 1 8 23q-2 2-2 6h-12q0-4-2-6A13 13 0 0 1 27 6zM21 40h12M23 45h8', kind: 'b' },
        ].map((x) => (
          <div key={x.name} className={`sim-meter ${x.kind}`}>
            <svg viewBox="0 0 54 50" aria-hidden focusable="false">
              <path d={x.icon} />
            </svg>
            <div>
              <b>{x.name}</b>
              <span className="muted small">{x.what}</span>
            </div>
            <output>{x.on ? `${fi(x.E, 3)} kWh` : '? kWh'}</output>
            <span className="track">
              <i style={{ width: x.on ? `${clamp((x.E / top) * 100, 0, 100)}%` : 0 }} />
            </span>
          </div>
        ))}
      </div>
      <Slider label="Kuinka kauan lamppu palaa?" sym="t" unit="h" value={s.t} min={0} max={48} step={0.5} nudge={1} digits={1} disabled={solved || !typed} {...moves(set, 't')} />
      {!typed && <p className="muted small">Laske ensin. Sitten voit säätää lampun aikaa ja tarkistaa.</p>}
    </>
  )
}
const bill = step<Bill>({
  text: 'Sähkölaskussa energian yksikkö on [[kilowattitunti]] (kWh). Kun teho on kilowatteina ja aika tunteina, tulo $E=Pt$ on kilowattitunteina.',
  start: { P: 2200, min: 6, W: 10, t: 0, e: '', h: '' },
  tasks: [
    { text: 'Kuinka paljon energiaa vedenkeitin käyttää?', key: 'e', unit: 'kWh' },
    { text: 'Kuinka monta tuntia led-lamppu voi palaa samalla energialla? Laske.', key: 'h', unit: 'h', lock: (s) => s.t > 0 },
    { text: 'Säädä lampun aika niin, että energiat ovat yhtä suuret.', done: (s) => s.t > 0 && about(s.W * s.t, kettle(s) * 1000, 0.03) },
  ],
  Scene: BillScene,
  hint: 'Muuta ensin keittimen teho kilowateiksi ja aika tunneiksi. Kuusi minuuttia on kymmenesosa tunnista.',
  check: (s) => {
    const E = kettle(s)
    const t = lampTime(s)
    return (
      first(
        wrongNumber(s.e, E, E * 0.02, {
          at: 'e',
          unit: 'kWh',
          empty: `Teho on ${fi(s.P)} W. Kuinka monta kilowattia se on? Kuinka suuri osa tunnista on ${fi(s.min)} minuuttia?`,
          far: 'Kerro teho kilowatteina ja aika tunteina.',
          usual: [
            [(s.P / 1000) * s.min, 'Aika pitää olla tunteina, ei minuutteina.', 0.1],
            [E * 1000, 'Tämä on energia wattitunteina. Muuta teho ensin kilowateiksi.', 3],
            [E * 3600, 'Tämä on energia kilojouleina. Nyt tarvitaan kilowattitunteja: käytä aikaa tunteina.', 5],
            [E * 3.6, 'Tämä on energia megajouleina. Nyt tarvitaan kilowattitunteja.', 0.01],
            [s.P / 1000, 'Tämä on teho kilowatteina. Kerro se vielä ajalla.', 0.01],
          ],
        }),
        wrongNumber(s.h, t, t * 0.02, {
          at: 'h',
          unit: 'h',
          empty: `Lampun teho on ${fi(s.W)} W. Kuinka monta kilowattia se on? Jaa energia sillä.`,
          far: `Ratkaise aika: t = E : P. Energia on ${fi(E, 2)} kWh ja lampun teho ${fi(s.W / 1000, 3)} kW.`,
          usual: [
            [E / s.W, 'Lampun teho pitää muuttaa kilowateiksi ennen laskua.', 0.002],
            [E * s.W, 'Kerroit energian ja tehon. Aika on energia **jaettuna** teholla.', 0.05],
            [s.P / s.W, 'Unohdit, kuinka kauan keitin on päällä.', 2],
          ],
        }),
        !about(s.W * s.t, E * 1000, 0.03) && { ok: false, say: 'Laskit oikein. Säädä vielä lampun aika ja katso, ovatko energiat yhtä suuret.' },
      ) ?? { ok: true, say: `Keitin käyttää ${fi(s.min)} minuutissa yhtä paljon energiaa kuin lamppu ${brief(t)} tunnissa.` }
    )
  },
  solve: (s) => ({ ...s, e: fi(kettle(s), 3).replace(/0$/, ''), h: brief(lampTime(s)), t: Math.round(lampTime(s) * 2) / 2 }),
  vary: (n) => [{ P: 2000, min: 9, W: 12 }, { P: 1800, min: 10, W: 8 }, { P: 1500, min: 12, W: 15 }][(n - 1) % 3],
  after: (s) =>
    `$$E=Pt=${tex(s.P / 1000, 1)}\\ \\mathrm{kW}\\cdot\\frac{${tex(s.min)}}{60}\\ \\mathrm h=${tex(kettle(s), 2)}\\ \\mathrm{kWh}$$\n\n$$t=\\frac EP=\\frac{${tex(kettle(s), 2)}\\ \\mathrm{kWh}}{${tex(s.W / 1000, 3)}\\ \\mathrm{kW}}=${brief(lampTime(s)).replace(',', '{,}')}\\ \\mathrm h$$\n\nKilowattitunnin voi muuttaa jouleiksi: $1\\ \\mathrm{kWh}=1000\\ \\mathrm W\\cdot3600\\ \\mathrm s=3{,}6\\ \\mathrm{MJ}$.\n\nVaro virhettä: **kW** on tehon yksikkö ja **kWh** energian yksikkö. Voimala ei tuota ”5 MW vuodessa”.`,
  limits: { P: [100, 4000], min: [1, 60], W: [1, 100], t: [0, 48] },
})

// ------------------------------------------------------------------ 3 · how much of the electricity lifts?
type Hoisting = { m: number; h: number; P: number; T: number; up: boolean; use: string; eta: string; rest: string }
const taken = (s: Hoisting) => (s.P * s.T) / 1000
const useful = (s: Hoisting) => potential(s.m, s.h) / 1000
function HoistingScene({ s, set, solved }: SceneProps<Hoisting>) {
  const run = useRun({ end: s.T, at: s.up ? Infinity : 0, onEnd: () => set({ up: true }) })
  return (
    <>
      <Winch h={(run.t / s.T) * s.h} top={s.h} m={s.m} E={(run.t * s.P) / 1000} on={run.playing} />
      <RunBar run={run} step={0.5} />
      <Fixed items={[`massa ${fi(s.m)} kg`, `nosto ${fi(s.h, 1)} m`, `moottori ottaa ${fi(s.P / 1000, 1)} kW`]} />
      {(solved || about(num(s.eta, '%'), (useful(s) / taken(s)) * 100, 0.03)) && (
        <EnergyFlow from={{ name: 'sähkö', kind: 'e', value: taken(s) }} steps={[{ name: 'moottori', kind: 'p', out: useful(s) }]} label={`Moottori ottaa ${fi(taken(s), 1)} kilojoulea. Taakka saa ${fi(useful(s), 1)} kilojoulea, loput on lämpöä.`} />
      )}
    </>
  )
}
const hoisting = step<Hoisting>({
  text: 'Sähkömoottori nostaa taakan. Energiamittari näyttää, kuinka paljon sähköenergiaa moottori ottaa. [[hyötysuhde|Hyötysuhde]] kertoo, kuinka suuri osa siitä nostaa taakkaa.',
  start: { m: 120, h: 5, P: 1100, T: 7.5, up: false, use: '', eta: '', rest: '' },
  tasks: [
    { text: 'Nosta taakka ylös ja lue energiamittari.', done: (s) => s.up },
    { text: 'Kuinka paljon potentiaalienergiaa taakka sai?', key: 'use', unit: 'kJ' },
    { text: 'Laske hyötysuhde prosentteina.', key: 'eta', unit: '%' },
    {
      text: 'Mihin loput energiasta menivät?',
      key: 'rest',
      options: [
        ['gone', 'Energia katosi moottorissa.'],
        ['heat', 'Moottori ja laakerit lämpenivät.'],
        ['load', 'Taakka sai sen liike-energiana.'],
      ],
    },
  ],
  Scene: HoistingScene,
  hint: 'Hyöty on taakan potentiaalienergia mgh. Jaa se energialla, jonka mittari näyttää.',
  check: (s) => {
    if (!s.up) return { ok: false, say: 'Nosta taakka ensin ylös asti.' }
    const [use, all] = [useful(s), taken(s)]
    const eta = (use / all) * 100
    return (
      first(
        wrongNumber(s.use, use, use * 0.02, {
          at: 'use',
          unit: 'kJ',
          empty: 'Laske taakan potentiaalienergia: mgh. Anna se kilojouleina.',
          far: `Kerro massa ${fi(s.m)} kg, g = 9,81 m/s² ja korkeus ${fi(s.h, 1)} m. Muuta tulos kilojouleiksi.`,
          usual: [[use * 1000, 'Tämä on energia jouleina. Kuinka monta kilojoulea se on?', 90], [all, 'Tämän moottori otti sähköverkosta. Kuinka paljon taakka sai?', 0.05], [(s.m * s.h) / 1000, 'Kaavassa on myös g = 9,81 m/s².', 0.02]],
        }),
        wrongNumber(s.eta, eta, 1.6, {
          at: 'eta',
          unit: '%',
          empty: `Taakka sai ${fi(use, 1)} kJ, ja moottori otti ${fi(all, 1)} kJ. Kuinka suuri osa siitä on hyötyä?`,
          far: 'Jaa taakan saama energia moottorin ottamalla energialla. Kerro luvulla 100.',
          usual: [[(all / use) * 100, 'Jaoit väärin päin. Hyötysuhde ei voi olla yli 100 %.', 2], [eta / 100, 'Suhde on oikein. Muuta se vielä prosenteiksi.', 0.016], [100 - eta, 'Tämä osuus meni hukkaan. Kuinka suuri osuus oli hyötyä?', 1.6]],
        }),
        wrongChoice(s.rest, 'heat', { at: 'rest', empty: 'Energia ei voi kadota. Miltä moottori tuntuu pitkän noston jälkeen?', wrong: { gone: 'Energian säilymislain mukaan energia ei voi kadota. Miltä moottori tuntuu pitkän noston jälkeen?', load: 'Liikkuuko taakka vielä noston jälkeen?' } }),
      ) ?? { ok: true, say: `Hyötysuhde on noin ${fi(eta)} %. Loput ${fi(100 - eta)} % muuttuivat lämmöksi.` }
    )
  },
  solve: (s) => ({ ...s, up: true, use: fi(useful(s), 2), eta: fi((useful(s) / taken(s)) * 100), rest: 'heat' }),
  vary: (n) => [{ m: 80, h: 6, P: 900, T: 7 }, { m: 150, h: 4, P: 1200, T: 7 }, { m: 200, h: 3, P: 1000, T: 8 }][(n - 1) % 3],
  after: (s) =>
    `Hyötysuhteen tunnus on $\\eta$ (eeta):\n\n$$\\eta=\\frac{E_\\text{hyöty}}{E_\\text{otto}}=\\frac{${tex(useful(s), 2)}\\ \\mathrm{kJ}}{${tex(taken(s), 2)}\\ \\mathrm{kJ}}\\approx${tex(useful(s) / taken(s), 2)}=${tex((useful(s) / taken(s)) * 100)}\\ \\%$$\n\nHyötysuhteella ei ole yksikköä. Se on aina pienempi kuin 1 eli 100 %.\n\nVoit laskea sen myös tehoista, koska aika on sama: $\\eta=\\frac{P_\\text{hyöty}}{P_\\text{otto}}$.`,
  limits: { m: [10, 1000], h: [1, 20], P: [100, 9000], T: [1, 60] },
})

// ------------------------------------------------------------------ 4 · one machine after another
type Row = { a: number; b: number; c: number; now: [number, number, number]; guess: string; eta: string; best: string }
const NAMES = ['voimala', 'verkko', 'lamppu']
const chained = (x: readonly number[]) => x.reduce((n, k) => (n * k) / 100, 100)
const tried = (s: Row) => near(s.now[0], 40, 0.1) && near(s.now[1], 100, 0.1) && near(s.now[2], 50, 0.1)
function RowScene({ s, set, solved }: SceneProps<Row>) {
  const put = (i: number, x: number, live?: boolean) => set({ now: s.now.map((y, k) => (k === i ? x : y)) as Row['now'] }, live)
  const outs = [chained(s.now.slice(0, 1)), chained(s.now.slice(0, 2)), chained(s.now)]
  const kinds = ['e', 'e', 'l'] as const
  return (
    <>
      <EnergyFlow
        from={{ name: 'polttoaine', kind: 'f', value: 100 }}
        steps={NAMES.map((name, i) => ({ name, kind: kinds[i], out: outs[i] }))}
        unit="J"
        digits={1}
        label={`Polttoaineesta tulee 100 joulea. ${NAMES.map((n, i) => `${n}: jäljellä ${fi(outs[i], 1)} joulea`).join(', ')}.`}
      />
      <div className="sim-sliders">
        {NAMES.map((name, i) => (
          <Slider key={name} label={`Hyötysuhde: ${name}`} unit="%" value={s.now[i]} min={5} max={100} step={1} nudge={5} disabled={!s.guess} onLive={(x) => put(i, x, true)} onDone={(x) => put(i, x)} />
        ))}
      </div>
      {!s.guess && <p className="muted small">Ennusta ensin. Sitten voit säätää hyötysuhteita.</p>}
      {(solved || s.eta.trim()) && (
        <div className="sim-row">
          <button type="button" className="btn small" onClick={() => set({ now: [s.a, s.b, s.c] })}>
            Palauta: {s.a} %, {s.b} % ja {s.c} %
          </button>
        </div>
      )}
    </>
  )
}
const row = step<Row>({
  text: 'Lampun valo alkaa voimalasta. Energia kulkee kolmen laitteen läpi: voimala, sähköverkko ja lamppu. Jokaisessa syntyy häviötä. Polttoaineesta tulee 100 J.',
  start: { a: 40, b: 95, c: 30, now: [80, 100, 100], guess: '', eta: '', best: '' },
  tasks: [
    {
      text: 'Ennusta: voimalan hyötysuhde on 40 %, verkossa ei ole häviöitä ja lampun hyötysuhde on 50 %. Kuinka monta joulea on lopussa valoa?',
      key: 'guess',
      options: [
        ['add', '90 J'],
        ['mean', '45 J'],
        ['product', '20 J'],
      ],
      lock: tried,
    },
    { text: 'Säädä kuvaan nämä hyötysuhteet ja tarkista.', done: tried },
    { text: 'Voimala 40 %, verkko 95 % ja lamppu 30 %. Laske koko ketjun hyötysuhde.', key: 'eta', unit: '%' },
    {
      text: 'Voit parantaa yhtä laitetta. Mikä parannus auttaa eniten? Voit kokeilla.',
      key: 'best',
      options: [
        ['a', 'voimala: 40 % → 50 %'],
        ['b', 'verkko: 95 % → 100 %'],
        ['c', 'lamppu: 30 % → 60 %'],
      ],
    },
  ],
  Scene: RowScene,
  hint: 'Seuraa energiaa laite kerrallaan. Voimalan jälkeen on 40 J. Lamppu saa siis 40 J, ei 100 J.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!tried(s) && !s.eta.trim()) return { ok: false, say: 'Säädä hyötysuhteet: voimala 40 %, verkko 100 % ja lamppu 50 %. Lue sitten, kuinka paljon valoa tulee.' }
    const eta = chained([s.a, s.b, s.c])
    return (
      first(
        wrongNumber(s.eta, eta, 0.25, {
          at: 'eta',
          unit: '%',
          empty: 'Voimalan jälkeen on jäljellä 40 J. Kuinka paljon siitä on jäljellä verkon jälkeen? Entä lampun jälkeen?',
          far: 'Kerro hyötysuhteet keskenään desimaalilukuina: 0,40 · 0,95 · 0,30.',
          usual: [[(s.a + s.b + s.c) / 3, 'Laskit keskiarvon. Energia kulkee laitteiden läpi yksi kerrallaan.', 1], [s.a + s.b + s.c, 'Laskit hyötysuhteet yhteen. Hyötysuhde ei voi olla yli 100 %.', 1], [eta / 100, 'Suhde on oikein. Muuta se vielä prosenteiksi.', 0.003], [(s.a * s.b) / 100, 'Lamppu puuttuu vielä.', 0.5]],
        }),
        wrongChoice(s.best, 'c', {
          at: 'best',
          empty: 'Laske tai kokeile, kuinka paljon valoa tulee kunkin parannuksen jälkeen.',
          wrong: { a: `Silloin valoa tulisi ${fi(chained([50, s.b, s.c]), 1)} J. Kokeile vielä muita parannuksia.`, b: `Silloin valoa tulisi ${fi(chained([s.a, 100, s.c]), 1)} J. Kokeile vielä muita parannuksia.` },
        }),
      ) ?? { ok: true, say: `Koko ketjun hyötysuhde on ${fi(eta, 1)} %. Uusi lamppu kaksinkertaistaa sen: ${fi(chained([s.a, s.b, 60]), 1)} %.` }
    )
  },
  solve: (s) => ({ ...s, now: [40, 100, 50], guess: s.guess || 'product', eta: fi(chained([s.a, s.b, s.c]), 1), best: 'c' }),
  after: (s) =>
    `Joka laite saa vain sen, mitä edellinen jättää jäljelle. Siksi hyötysuhteet **kerrotaan**:\n\n$$\\eta=${tex(s.a / 100, 2)}\\cdot${tex(s.b / 100, 2)}\\cdot${tex(s.c / 100, 2)}\\approx${tex(chained([s.a, s.b, s.c]) / 100, 3)}=${tex(chained([s.a, s.b, s.c]), 1)}\\ \\%$$\n\nKetjun hyötysuhde on aina pienempi kuin huonoimman laitteen. Siksi kannattaa usein parantaa ensin huonointa.\n\nVanha hehkulamppu muutti valoksi vain noin 5 % sähköstä. Led-lamppu tekee saman valon paljon pienemmällä teholla.`,
})

// ------------------------------------------------------------------ 5 · why the voltage of a line is high
type Grid = { P: number; R: number; kV: number; seen: number[]; guess: string; P2: number; kV2: number; loss: string }
const VOLTS = [10, 20, 40, 110]
const say = (W: number) => (W >= 1e6 ? `${fi(W / 1e6, 2)} MW` : `${three(W / 1000)} kW`)
const loss2 = (s: Grid) => lineLoss(s.P2 * 1e6, s.kV2 * 1000, s.R) / 1000
function GridScene({ s, set, solved }: SceneProps<Grid>) {
  const [P, U] = [s.P * 1e6, s.kV * 1000]
  const lost = lineLoss(P, U, s.R)
  return (
    <>
      <PowerLine
        kV={s.kV}
        share={lost / P}
        sent={`${fi(s.P, 1)} MW`}
        got={`${fi((P - lost) / 1e6, 2)} MW`}
        label={`Voimala lähettää kaupunkiin ${fi(s.P, 1)} megawattia jännitteellä ${fi(s.kV)} kilovolttia. Johdossa muuttuu lämmöksi ${say(lost)}.`}
      />
      <div className="sim-row">
        <span className="small">Jännite:</span>
        <Toggle label="Siirtojännite" value={String(s.kV)} disabled={solved || !s.guess} options={VOLTS.map((v) => [String(v), `${v} kV`] as const)} onPick={(v) => set({ kV: Number(v), seen: [...s.seen.filter((x) => x !== Number(v)), Number(v)] })} />
      </div>
      <Readings
        items={[
          { label: 'Virta johdossa', value: `${three(lineCurrent(P, U))} A` },
          { label: 'Johdossa lämmöksi', value: say(lost), tone: lost / P > 0.05 ? 'bad' : undefined },
        ]}
      />
      <Fixed items={[`johdon resistanssi ${fi(s.R, 1)} Ω`]} />
      {!s.guess && <p className="muted small">Ennusta ensin. Sitten voit vaihtaa jännitettä.</p>}
    </>
  )
}
const both = (s: Grid) => s.seen.some((x) => s.seen.includes(2 * x))
const grid = step<Grid>({
  text: 'Voimala lähettää kaupunkiin tehon $P=UI$. Johdossa on resistanssi, joten osa tehosta muuttuu lämmöksi: $P_\\text{häviö}=RI^2$. Tämä on [[siirtohäviö]].',
  start: { P: 6, R: 5, kV: 10, seen: [10], guess: '', P2: 12, kV2: 110, loss: '' },
  tasks: [
    {
      text: 'Ennusta: jännite kaksinkertaistuu ja siirrettävä teho pysyy samana. Mitä häviölle tapahtuu?',
      key: 'guess',
      options: [
        ['double', 'Se kaksinkertaistuu.'],
        ['half', 'Se puolittuu.'],
        ['quarter', 'Se pienenee neljäsosaan.'],
      ],
      lock: (s) => s.seen.length > 1,
    },
    { text: 'Testaa: lue häviö, kun jännite on 10 kV ja kun se on 20 kV.', done: both },
    { text: 'Toinen linja siirtää 12 MW jännitteellä 110 kV. Resistanssi on 5,0 Ω. Laske häviö.', key: 'loss', unit: 'kW' },
  ],
  Scene: GridScene,
  hint: 'Laske ensin virta: I = P : U. Laske sitten häviö: R kertaa I toiseen potenssiin.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!both(s)) return { ok: false, say: 'Vaihda jännitteeksi 20 kV ja vertaa häviötä.' }
    const right = loss2(s)
    const I = lineCurrent(s.P2 * 1e6, s.kV2 * 1000)
    return (
      wrongNumber(s.loss, right, right * 0.03, {
        at: 'loss',
        unit: 'kW',
        empty: 'Laske ensin toisen linjan virta. Muista muuttaa megawatit wateiksi ja kilovoltit volteiksi.',
        far: `Virta on 12 000 000 W : 110 000 V ≈ ${fi(I)} A. Laske nyt RI².`,
        usual: [
          [right * 1000, 'Tämä on häviö watteina. Kuinka monta kilowattia se on?', 2000],
          [(s.kV2 * 1000) ** 2 / s.R / 1000, 'Jännite 110 kV ei ole johdon päiden välillä. Käytä kaavaa RI².', 1e5],
          [(s.R * I) / 1000, 'Korota virta toiseen potenssiin.', 0.05],
          [I, 'Tämä on virta ampeereina. Laske vielä RI².', 2],
          [lineLoss(s.P * 1e6, s.kV2 * 1000, s.R) / 1000, 'Laskit ensimmäisen linjan häviön. Toinen linja siirtää 12 MW.', 0.5],
        ],
      }) ?? { ok: true, say: `Häviö on noin ${fi(right)} kW. Se on vain ${fi((right / (s.P2 * 1000)) * 100, 1)} % siirretystä tehosta.${s.guess === 'quarter' ? ' Ennusteesi piti paikkansa: häviö pieneni neljäsosaan.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, kV: 20, seen: [10, 20], guess: s.guess || 'quarter', loss: fi(loss2(s)) }),
  after: (s) => {
    const I = lineCurrent(s.P2 * 1e6, s.kV2 * 1000)
    return `$$I=\\frac PU=\\frac{12\\cdot10^6\\ \\mathrm W}{110\\cdot10^3\\ \\mathrm V}\\approx${tex(I)}\\ \\mathrm A$$\n\n$$P_\\text{häviö}=RI^2=5{,}0\\ \\Omega\\cdot(${tex(I)}\\ \\mathrm A)^2\\approx${tex(loss2(s))}\\ \\mathrm{kW}$$\n\nKun jännite kaksinkertaistuu, sama teho kulkee puolella virralla. Häviö riippuu virran neliöstä, joten se pienenee neljäsosaan.\n\nSiksi pitkillä matkoilla käytetään suurta jännitettä, Suomessa jopa 400 kV. Jännite muutetaan [[muuntaja|muuntajalla]].`
  },
  limits: { P: [1, 50], R: [0.5, 50], kV: [10, 110] },
})

// ------------------------------------------------------------------ 6 · a day of a small town
type Town = { load: number[]; plant: number; day: string; need: string; when: string }
const LOSS = 0.1
const daily = (s: Town) => s.load.reduce((a, P) => a + P, 0) * (24 / s.load.length)
const even = (s: Town) => daily(s) / (1 - LOSS) / 24
/** the plant's power that gets through the line */
const through = (s: Town) => s.plant * (1 - LOSS)
function TownScene({ s, set, solved }: SceneProps<Town>) {
  const ready = solved || about(num(s.need, 'MWh'), daily(s) / (1 - LOSS), 0.006)
  const got = through(s) * 24
  const spare = got - daily(s)
  return (
    <>
      <DayPlot load={s.load} plant={ready ? through(s) : undefined} shown={ready} label={`Kuvaaja: kaupungin teho vuorokauden aikana, kuusi tuntia kerrallaan: ${s.load.map((P) => fi(P, 1)).join(', ')} megawattia.${ready ? ` Voimalasta tulee kaupunkiin tasaisesti ${fi(through(s), 1)} megawattia.` : ''}`} />
      {ready ? (
        <>
          {solved && (
            <p className="sim-caption">Vihreä alue (+): energiaa jää yli, ja se menee varastoon. Violetti alue (−): energiaa otetaan varastosta.</p>
          )}
          <Slider label="Voimalan teho" sym="P" unit="MW" value={s.plant} min={0} max={9} step={0.1} nudge={0.5} digits={1} disabled={solved} {...moves(set, 'plant')} />
          <Readings
            items={[
              { label: 'Voimala tuottaa', value: `${fi(s.plant * 24)} MWh` },
              { label: 'Kaupunkiin tulee', value: `${fi(got)} MWh` },
              { label: spare < 0 ? 'Puuttuu' : 'Yli jää', value: `${fi(Math.abs(spare))} MWh`, tone: Math.abs(spare) > 2.5 ? 'bad' : 'good' },
            ]}
          />
        </>
      ) : (
        <p className="muted small">Voimala tulee mukaan, kun olet laskenut, kuinka paljon sen pitää tuottaa.</p>
      )}
    </>
  )
}
const town = step<Town>({
  text: 'Kuvaaja näyttää, kuinka suurella teholla pikkukaupunki käyttää sähköä vuorokauden aikana. Matkalla voimalasta kaupunkiin 10 % voimalan energiasta menee hukkaan.',
  start: { load: [2, 5, 4, 7], plant: 2, day: '', need: '', when: '' },
  tasks: [
    { text: 'Kuinka paljon energiaa kaupunki käyttää vuorokaudessa?', key: 'day', unit: 'MWh' },
    { text: 'Kuinka paljon voimalan pitää tuottaa vuorokaudessa?', key: 'need', unit: 'MWh' },
    { text: 'Voimala käy koko ajan samalla teholla. Säädä teho niin, että energiaa tulee juuri tarpeeksi.', done: (s) => about(num(s.need, 'MWh'), daily(s) / (1 - LOSS), 0.006) && near(s.plant, even(s), 0.11) },
    {
      text: 'Milloin kaupunki tarvitsee sähköä varastosta?',
      key: 'when',
      options: [
        ['night', 'yöllä kello 0–6'],
        ['evening', 'illalla kello 18–24'],
        ['never', 'ei koskaan, koska energiaa on tarpeeksi'],
      ],
    },
  ],
  Scene: TownScene,
  hint: 'Energia on teho kertaa aika. Kuvaajassa se on pinta-ala: laske neljä suorakulmiota ja summaa ne.',
  check: (s) => {
    const E = daily(s)
    const need = E / (1 - LOSS)
    return (
      first(
        wrongNumber(s.day, E, E * 0.015, {
          at: 'day',
          unit: 'MWh',
          empty: 'Laske energia joka kuuden tunnin jaksolle: teho kertaa kuusi tuntia.',
          far: 'Laske neljä suorakulmiota. Leveys on 6 h, ja korkeus on teho megawatteina.',
          usual: [[E / 6, 'Laskit tehot yhteen. Kerro jokainen teho vielä kuudella tunnilla.', 0.2], [E / 24, 'Tämä on keskiteho. Kuinka paljon energiaa kuluu 24 tunnissa?', 0.1], [Math.max(...s.load) * 24, 'Kaupunki ei käytä suurinta tehoa koko vuorokautta.', 1]],
        }),
        wrongNumber(s.need, need, need * 0.006, {
          at: 'need',
          unit: 'MWh',
          empty: `Kaupunkiin pitää tulla ${fi(E)} MWh. Se on 90 % siitä, mitä voimala tuottaa.`,
          far: `${fi(E)} MWh on 90 % voimalan energiasta. Kuinka paljon on 100 %?`,
          usual: [
            [E * (1 + LOSS), 'Lisäsit 10 % kaupungin energiasta. Häviö on 10 % **voimalan** energiasta. Tarkista: kuinka paljon tästä jää, kun 10 % menee hukkaan?', 0.4],
            [E * (1 - LOSS), 'Voimalan pitää tuottaa enemmän kuin kaupunki käyttää, ei vähemmän.', 0.5],
            [E, 'Matkalla menee osa hukkaan. Riittääkö tämä?', 0.5],
          ],
        }),
        !near(s.plant, even(s), 0.11) && { ok: false, say: through(s) * 24 < E ? 'Energiaa tulee liian vähän. Suurenna voimalan tehoa.' : 'Energiaa tulee liikaa. Pienennä voimalan tehoa.' },
        wrongChoice(s.when, 'evening', { at: 'when', empty: 'Katso kuvaajaa. Milloin kaupungin teho on suurempi kuin voimalan teho?', wrong: { night: 'Yöllä kaupunki käyttää vähän sähköä. Onko voimalan teho silloin liian pieni?', never: 'Koko vuorokaudessa energiaa on tarpeeksi. Riittääkö voimalan teho myös kello 20?' } }),
      ) ?? { ok: true, say: `Voimalan teho on ${fi(even(s), 1)} MW. Yöllä ylimääräinen energia varastoidaan, ja illalla se käytetään.` }
    )
  },
  solve: (s) => ({ ...s, day: fi(daily(s)), need: fi(daily(s) / (1 - LOSS)), plant: Number(even(s).toFixed(1)), when: 'evening' }),
  vary: (n) => [{ load: [3, 6, 5, 9.4] }, { load: [2, 4, 5, 8.8] }, { load: [2.4, 5, 6, 8.2] }][(n - 1) % 3],
  after: (s) =>
    `Teho–aika-kuvaajassa pinta-ala on energia:\n\n$$E=(${s.load.map((P) => brief(P).replace(',', '{,}')).join('+')})\\ \\mathrm{MW}\\cdot6\\ \\mathrm h=${brief(daily(s)).replace(',', '{,}')}\\ \\mathrm{MWh}$$\n\n$$E_\\text{voimala}=\\frac{${brief(daily(s)).replace(',', '{,}')}\\ \\mathrm{MWh}}{0{,}90}=${tex(daily(s) / (1 - LOSS))}\\ \\mathrm{MWh}$$\n\nSähköä pitää tuottaa joka hetki yhtä paljon kuin sitä käytetään. Siksi tarvitaan [[energiavarasto|energiavarastoja]]: akkuja, pumppuvoimaloita tai vetyä. Myös niissä on häviöitä.`,
  limits: { plant: [0, 9] },
})

// ------------------------------------------------------------------ everything free
type Plan = { people: number; km: number; kV: number; eta: number }
/** MW for a town where every inhabitant uses 1.5 kW on average, houses and services together */
const PER = 0.0015
const OHM = 0.08
function PlanScene({ s, set }: SceneProps<Plan>) {
  const town = s.people * PER
  const R = OHM * s.km
  // what has to be sent so that the town gets its share: P − R(P/U)² = town
  const U = s.kV * 1000
  const root = 1 - (4 * R * town * 1e6) / (U * U)
  const sent = root < 0 ? NaN : ((1 - Math.sqrt(root)) / (2 * R)) * U * U * 1e-6
  const fuel = sent / (s.eta / 100)
  const ok = Number.isFinite(sent)
  return (
    <>
      {ok ? (
        <EnergyFlow
          from={{ name: 'polttoaine', kind: 'f', value: fuel }}
          steps={[
            { name: 'voimala', kind: 'e', out: sent },
            { name: 'linja', kind: 'e', out: town },
          ]}
          unit="MW"
          label={`Polttoaineteho ${fi(fuel, 1)} megawattia, voimalan sähköteho ${fi(sent, 1)}, kaupunkiin ${fi(town, 1)}.`}
        />
      ) : (
        <p className="sim-note warn">Tällä jännitteellä linja ei pysty siirtämään näin suurta tehoa: häviö kasvaisi suuremmaksi kuin hyöty. Suurenna jännitettä.</p>
      )}
      <Readings
        items={[
          { label: 'Virta', value: ok ? `${three(sent * 1e6 / U)} A` : '–' },
          { label: 'Siirtohäviö', value: ok ? `${fi(((sent - town) / sent) * 100, 1)} %` : '–', tone: ok && (sent - town) / sent < 0.05 ? undefined : 'bad' },
          { label: 'Koko ketjun hyötysuhde', value: ok ? `${fi((town / fuel) * 100)} %` : '–' },
        ]}
      />
      <div className="sim-sliders">
        <Slider label="Asukkaita" value={s.people} min={1000} max={20000} step={500} nudge={1000} {...moves(set, 'people')} />
        <Slider label="Matka voimalasta" unit="km" value={s.km} min={5} max={200} step={5} nudge={10} {...moves(set, 'km')} />
        <Slider label="Voimalan hyötysuhde" unit="%" value={s.eta} min={20} max={90} step={1} nudge={5} {...moves(set, 'eta')} />
      </div>
      <div className="sim-row">
        <span className="small">Jännite:</span>
        <Toggle label="Siirtojännite" value={String(s.kV)} options={[20, 45, 110, 400].map((v) => [String(v), `${v} kV`] as const)} onPick={(v) => set({ kV: Number(v) })} />
      </div>
    </>
  )
}

export default {
  terms: TERMS['fy2-hyotysuhde'],
  steps: { teho: climb, kwh: bill, nosturi: hoisting, ketju: row, linja: grid, kaupunki: town },
  free: {
    text: 'Suunnittele kaupungin sähkö. Kokeile: milloin jännitteen kannattaa olla suuri? Kumpi auttaa enemmän, parempi linja vai parempi voimala?',
    start: { people: 5000, km: 50, kV: 45, eta: 40 },
    Scene: PlanScene,
  },
  remember: [
    'Teho: $P=\\frac Et$. Watti on joule sekunnissa.',
    'Energia: $E=Pt$. $1\\ \\mathrm{kWh}=3{,}6\\ \\mathrm{MJ}$.',
    'Hyötysuhde: $\\eta=\\frac{E_\\text{hyöty}}{E_\\text{otto}}$. Se on aina alle 100 %.',
    'Peräkkäisten laitteiden hyötysuhteet kerrotaan.',
    'Siirtohäviö on $RI^2$. Suuri jännite tekee virrasta ja häviöstä pieniä.',
  ],
  limits: 'Portaissa on otettu huomioon vain potentiaalienergia: ihmisen lihakset tuottavat paljon myös lämpöä. Voimajohdossa on yksi resistanssi, ja jännite on sama koko matkalla. Oikeassa verkossa on kolmivaiheinen vaihtovirta. Kaupungin luvut on keksitty.',
} satisfies Lesson
