import { about, fi, num, tex } from '../../format'
import { best, coffee, cop, evened, leaks, squeezed, type Mug } from '../../physics/heatwork'
import { kelvin } from '../../physics/state'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, moves, Readings, RunBar, Slider, Switches, Toggle } from '../../player/Controls'
import { useRun } from '../../player/useRun'
import { MeasurePlot } from '../../scenes/bench'
import { EnergyFlow } from '../../scenes/energy'
import { Cylinder } from '../../scenes/gas'
import { Blocks, House, MugView } from '../../scenes/heatflow'
import { WorkBar } from '../../scenes/work'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

// ------------------------------------------------------------------ 1 · why does a pump get hot?
type Way = 'quick' | 'slow' | 'out'
type Pump = { way: Way; seen: Way[]; guess: string; where: string; why: string }
const LARGE = 250e-6
const SMALL = 100e-6
const WAYS: { [k in Way]: { name: string; end: number; scale: number } } = {
  quick: { name: 'nopea puristus', end: 1, scale: 0.3 },
  slow: { name: 'hidas puristus', end: 5, scale: 12 },
  out: { name: 'nopea laajeneminen', end: 1, scale: 0.3 },
}
function PumpScene({ s, set, solved }: SceneProps<Pump>) {
  const { end, scale } = WAYS[s.way]
  const run = useRun({ end, onEnd: () => set({ seen: [...new Set([...s.seen, s.way])] }) })
  const u = Math.min(1, run.t / end)
  const [V1, V2] = s.way === 'out' ? [SMALL, LARGE] : [LARGE, SMALL]
  const V = V1 + (V2 - V1) * u
  const now = squeezed({ V1, V2: V, quick: s.way !== 'slow' })
  return (
    <>
      <div className="sim-row spread">
        <Toggle
          label="Koe"
          value={s.way}
          options={(['quick', 'slow', 'out'] as const).map((k) => [k, WAYS[k].name])}
          disabled={!s.guess && !solved}
          onPick={(way) => {
            run.seek(0)
            set({ way })
          }}
        />
      </div>
      <Cylinder fill={V / LARGE} T={now.T} p={now.p} pmax={400} push={u < 1 ? (s.way === 'out' ? 'up' : 'down') : undefined} tmin={173} tmax={493} label={`Ilmaa männän alla. Tilavuus on ${fi(V * 1e6)} kuutiosenttimetriä, lämpötila ${fi(now.T - 273.15)} astetta ja paine ${fi(now.p / 1000)} kilopascalia.`} />
      <RunBar run={run} step={end / 10} scale={scale} digits={scale < 1 ? 2 : 0} disabled={!s.guess && !solved} />
      <WorkBar W={now.W} max={30} label="Kaasuun tehty työ W" digits={1} />
      <WorkBar W={now.Q} max={30} label="Kaasuun siirtynyt lämpö Q" digits={1} />
      <Readings
        items={[
          { label: 'Lämpötila', value: `${fi(now.T - 273.15)} °C` },
          { label: 'Tilavuus', value: `${fi(V * 1e6)} cm³` },
        ]}
      />
    </>
  )
}
const pump = step<Pump>({
  text: 'Pyöräpumpussa on ilmaa. Männän painaminen on työtä. Kaasun kaikkien hiukkasten energia yhteensä on [[sisäenergia]] $U$. Mihin työn energia menee?',
  start: { way: 'quick', seen: [], guess: '', where: '', why: '' },
  tasks: [
    {
      text: 'Ennusta: painat mäntää nopeasti. Mitä ilman lämpötilalle tapahtuu?',
      key: 'guess',
      options: [
        ['up', 'Se nousee.'],
        ['same', 'Se pysyy samana.'],
        ['down', 'Se laskee.'],
      ],
      lock: (s) => s.seen.length > 0,
    },
    { text: 'Aja kaikki kolme koetta: nopea puristus, hidas puristus ja nopea laajeneminen.', done: (s) => s.seen.length === 3 },
    {
      text: 'Hitaassa puristuksessa lämpötila ei muutu. Minne työn energia menee?',
      key: 'where',
      options: [
        ['out', 'Se siirtyy lämpönä ympäristöön.'],
        ['stays', 'Se jää kaasuun.'],
        ['gone', 'Se katoaa.'],
      ],
    },
    {
      text: 'Miksi lämpötila laskee, kun kaasu laajenee nopeasti?',
      key: 'why',
      options: [
        ['work', 'Kaasu tekee työtä ja menettää energiaa.'],
        ['heat', 'Kaasu luovuttaa lämpöä.'],
        ['fewer', 'Hiukkasia pääsee ulos.'],
      ],
    },
  ],
  Scene: PumpScene,
  hint: 'Katso palkkeja W ja Q. Jos lämpöä ei ehdi siirtyä, kaikki työ muuttaa kaasun sisäenergiaa.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    const left = (['quick', 'slow', 'out'] as const).filter((k) => !s.seen.includes(k))
    if (left.length) return { ok: false, say: `Aja vielä loppuun: ${left.map((k) => WAYS[k].name).join(' ja ')}.` }
    return (
      first(
        wrongChoice(s.where, 'out', { at: 'where', empty: 'Vertaa hitaassa puristuksessa kahta palkkia: työ W ja lämpö Q.', wrong: { stays: 'Jos energia jäisi kaasuun, mitä lämpötilalle tapahtuisi?', gone: 'Energia ei voi kadota. Mitä palkki Q näyttää?' } }),
        wrongChoice(s.why, 'work', { at: 'why', empty: 'Kumpi palkki on negatiivinen, kun kaasu laajenee nopeasti?', wrong: { heat: 'Laajeneminen on nopea. Mitä palkki Q näyttää?', fewer: 'Mäntä on tiivis koko ajan. Mitä kaasu tekee männälle?' } }),
      ) ?? { ok: true, say: `Nopea puristus lämmittää ilman noin ${fi(squeezed({ V1: LARGE, V2: SMALL, quick: true }).T - 273.15)} asteeseen. Hitaassa puristuksessa energia ehtii siirtyä pois lämpönä.${s.guess === 'up' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, way: 'quick', seen: ['quick', 'slow', 'out'], guess: s.guess || 'up', where: 'out', why: 'work' }),
  after:
    'Sisäenergia voi muuttua kahdella tavalla: työllä ja lämmöllä.\n\n- Nopea puristus: lämpö ei ehdi siirtyä, joten $Q\\approx0$. Kaikki työ kasvattaa sisäenergiaa, ja ilma lämpenee. Tällainen muutos on **adiabaattinen**.\n- Hidas puristus: kaasuun tehdään työtä, mutta yhtä paljon energiaa siirtyy pois lämpönä. Sisäenergia ei muutu.\n- Nopea laajeneminen: kaasu tekee työtä omalla energiallaan ja jäähtyy. Siksi suihkepullo tuntuu kylmältä.\n\n[[lämpö|Lämpö]] $Q$ on energiaa, joka **siirtyy**. Kaasussa ei ole lämpöä. Siinä on sisäenergiaa.',
})

// ------------------------------------------------------------------ 2 · ΔU = Q + W
type Account = { Q: number; W: number; sign: string; a: string; b: string }
const CASE = { a: { Q: 650, W: -240 }, b: { Q: -180, W: 300 } }
const GOAL = 400
const sum = (x: { Q: number; W: number }) => x.Q + x.W
function AccountScene({ s, set, solved }: SceneProps<Account>) {
  const dU = sum(s)
  const known = solved || (about(num(s.a, 'J'), sum(CASE.a), 0.01) && about(num(s.b, 'J'), sum(CASE.b), 0.01))
  const T = 320 + dU * 0.2
  return (
    <>
      <Cylinder fill={0.56 - s.W * 0.00055} T={T} under={s.Q > 0 ? 'flame' : s.Q < 0 ? 'ice' : undefined} push={s.W > 0 ? 'down' : undefined} tmin={120} tmax={520} celsius={false} label={`Kaasua männän alla. Lämpö Q on ${fi(s.Q)} joulea ja työ W ${fi(s.W)} joulea.`} />
      <Slider label="Kaasuun siirtyvä lämpö" sym="Q" unit="J" value={s.Q} min={-800} max={800} step={10} nudge={50} {...moves(set, 'Q')} />
      <Slider label="Kaasuun tehty työ" sym="W" unit="J" value={s.W} min={-800} max={800} step={10} nudge={50} {...moves(set, 'W')} />
      <WorkBar W={dU} max={1600} label="Sisäenergian muutos ΔU" hidden={!known} />
    </>
  )
}
const account = step<Account>({
  text: '[[lämpöopin ensimmäinen pääsääntö|Lämpöopin ensimmäinen pääsääntö]] on energian säilymislaki: $\\Delta U=Q+W$. Etumerkki kertoo suunnan. Plus: energia tulee kaasuun. Miinus: energia lähtee kaasusta.',
  start: { Q: 0, W: 0, sign: '', a: '', b: '' },
  tasks: [
    {
      text: 'Tilanne A: kaasu saa lämpöä 650 J. Se laajenee, työntää mäntää ja tekee työn 240 J. Kuinka suuri on $W$?',
      key: 'sign',
      options: [
        ['plus', '+240 J'],
        ['minus', '−240 J'],
      ],
    },
    { text: 'Laske tilanteessa A sisäenergian muutos.', key: 'a', unit: 'J' },
    { text: 'Tilanne B: kaasu luovuttaa lämpöä 180 J. Samalla mäntä puristaa kaasua ja tekee työn 300 J. Laske sisäenergian muutos.', key: 'b', unit: 'J' },
    { text: 'Säädä: kaasu saa lämpöä 400 J, mutta sen lämpötila ei muutu.', done: (s) => s.Q === GOAL && s.W === -GOAL },
  ],
  Scene: AccountScene,
  hint: 'Kysy aina: tuleeko energiaa kaasuun vai lähteekö sitä? Kun kaasu tekee itse työtä, se menettää energiaa.',
  check: (s) => {
    const [a, b] = [sum(CASE.a), sum(CASE.b)]
    return (
      first(
        wrongChoice(s.sign, 'minus', { at: 'sign', empty: 'Kaasu tekee työtä. Saako vai menettääkö se silloin energiaa?', wrong: { plus: 'Plus tarkoittaa, että ympäristö tekee työtä kaasuun. Kuka tässä tekee työtä?' } }),
        wrongNumber(s.a, a, 2, {
          at: 'a',
          unit: 'J',
          empty: 'Laske Q ja W yhteen. Muista työn etumerkki.',
          far: 'Kaasu saa 650 J ja menettää 240 J. Kuinka paljon jää?',
          usual: [
            [CASE.a.Q - CASE.a.W, 'Laskit työn lisäksi. Kaasu tekee työtä, joten se menettää energiaa.'],
            [-a, 'Tarkista etumerkki. Saako kaasu enemmän energiaa kuin se menettää?'],
          ],
        }),
        wrongNumber(s.b, b, 2, {
          at: 'b',
          unit: 'J',
          empty: 'Mieti kummankin etumerkki. Lämpö lähtee kaasusta, ja mäntä tekee työtä kaasuun.',
          far: 'Kaasu menettää 180 J ja saa 300 J. Kuinka paljon se on yhteensä?',
          usual: [
            [480, 'Laskit molemmat plussaksi. Lämpö lähtee kaasusta: mikä sen etumerkki on?'],
            [-480, 'Laskit molemmat miinukseksi. Mäntä tekee työtä **kaasuun**: mikä sen etumerkki on?'],
            [-b, 'Tarkista etumerkki. Kumpi luku on suurempi: saatu vai luovutettu energia?'],
          ],
        }),
        s.Q !== GOAL && { ok: false, say: `Säädä vielä lämpö: kaasu saa 400 J, siis Q = +400 J.` },
        s.W !== -GOAL && { ok: false, say: 'Lämpötila ei muutu, kun sisäenergia ei muutu. Kuinka suuri W on silloin?' },
      ) ?? { ok: true, say: 'A: +410 J, kaasu lämpenee. B: +120 J, kaasu lämpenee, vaikka se luovuttaa lämpöä. Kun W = −400 J, sisäenergia ei muutu.' }
    )
  },
  solve: (s) => ({ ...s, Q: GOAL, W: -GOAL, sign: 'minus', a: '410', b: '120' }),
  after:
    '$$\\Delta U_\\mathrm A=650\\ \\mathrm J-240\\ \\mathrm J=410\\ \\mathrm J$$\n\n$$\\Delta U_\\mathrm B=-180\\ \\mathrm J+300\\ \\mathrm J=120\\ \\mathrm J$$\n\nSisäenergia riippuu lämpötilasta. Kun $\\Delta U>0$, kaasu lämpenee.\n\nHuomaa tilanne B: kaasu voi lämmetä, vaikka se **luovuttaa** lämpöä. Työ tuo silloin enemmän energiaa kuin lämpö vie.\n\nVaro virhettä: joissakin kirjoissa $W$ on kaasun tekemä työ. Silloin kaava on $\\Delta U=Q-W$. Lue aina, kumpi on tarkoitettu.',
  limits: { Q: [-800, 800], W: [-800, 800] },
})

// ------------------------------------------------------------------ 3 · three ways out of a mug
type Cup = Mug & { bare: boolean; warm: boolean; lidStops: string; empty: string }
const HOUR = 60
const HOT = 70
const lost = (m: Mug, T: number) => {
  const k = leaks(m)
  return { top: k.top * (T - 20), wall: k.wall * (T - 20), glow: k.glow * (T - 20) }
}
function CupScene({ s, set, solved }: SceneProps<Cup>) {
  const T = coffee(s, HOUR)
  const run = useRun({
    end: HOUR,
    at: solved ? HOUR : 0,
    rate: 12,
    onEnd: () => set({ bare: s.bare || (!s.lid && !s.gap && !s.shiny), warm: s.warm || T > HOT }),
  })
  const now = coffee(s, run.t)
  return (
    <>
      <MugView mug={s} T={now} P={lost(s, now)} label={`Kahvikuppi. Aikaa on kulunut ${fi(run.t)} minuuttia, ja kahvin lämpötila on ${fi(now)} astetta.`} />
      <Switches
        label="Kupin suojat"
        disabled={solved || !s.bare}
        items={[
          { id: 'lid', label: 'kansi', on: s.lid },
          { id: 'gap', label: 'tyhjiö seinässä', on: s.gap },
          { id: 'shiny', label: 'kiiltävä pinta', on: s.shiny },
        ]}
        onPick={(k) => {
          run.seek(0)
          set({ [k]: !s[k] })
        }}
      />
      <RunBar run={{ ...run, rate: run.rate / 12, setRate: (r) => run.setRate(r * 12) }} step={5} digits={0} unit="min" speak="minuuttia" />
      <Fixed items={['kahvi alussa 85 °C', 'huone 20 °C']} />
    </>
  )
}
const cup = step<Cup>({
  text: 'Lämpö siirtyy kolmella tavalla: [[johtuminen|johtumalla]] aineen läpi, [[kuljettuminen|kuljettumalla]] liikkuvan aineen mukana ja [[säteily|säteilemällä]]. Miten kahvi pysyy kuumana?',
  start: { lid: false, gap: false, shiny: false, bare: false, warm: false, lidStops: '', empty: '' },
  tasks: [
    { text: 'Jätä kuppi ilman suojaa ja anna tunnin kulua.', done: (s) => s.bare },
    { text: 'Suojaa kuppi niin, että kahvi on tunnin päästä vielä yli 70 °C.', done: (s) => s.warm },
    {
      text: 'Kansi estää lämmintä ilmaa ja höyryä nousemasta. Mitä siirtymistapaa se vähentää?',
      key: 'lidStops',
      options: [
        ['conduct', 'johtumista'],
        ['convect', 'kuljettumista'],
        ['radiate', 'säteilyä'],
      ],
    },
    {
      text: 'Tyhjiössä ei ole hiukkasia. Mikä siirtymistapa toimii silti?',
      key: 'empty',
      options: [
        ['conduct', 'johtuminen'],
        ['convect', 'kuljettuminen'],
        ['radiate', 'säteily'],
      ],
    },
  ],
  Scene: CupScene,
  hint: 'Katso, mikä nuoli ohenee, kun lisäät yhden suojan. Kokeile suojia yksi kerrallaan.',
  check: (s) => {
    if (!s.bare) return { ok: false, say: 'Aja koe ensin ilman suojia. Kuinka kuumaa kahvi on tunnin päästä?' }
    if (!s.warm) return { ok: false, say: `Kahvi ei vielä pysy tarpeeksi kuumana. Mikä kolmesta nuolesta on nyt paksuin? Suojaa se ja aja koe loppuun.` }
    return (
      first(
        wrongChoice(s.lidStops, 'convect', { at: 'lidStops', empty: 'Mikä nuoli oheni, kun laitoit kannen?', wrong: { conduct: 'Johtuessaan lämpö kulkee paikallaan olevan aineen läpi. Liikkuuko lämmin ilma ja höyry?', radiate: 'Säteily ei tarvitse ainetta. Kansi pysäyttää ilman ja höyryn: mikä siirtymistapa se on?' } }),
        wrongChoice(s.empty, 'radiate', { at: 'empty', empty: 'Miten Auringon energia tulee Maahan tyhjän avaruuden läpi?', wrong: { conduct: 'Johtumisessa hiukkaset törmäilevät toisiinsa. Onko tyhjiössä hiukkasia?', convect: 'Kuljettumisessa lämmin aine liikkuu. Onko tyhjiössä ainetta?' } }),
      ) ?? { ok: true, say: `Ilman suojia kahvi on tunnin päästä ${fi(coffee({ lid: false, gap: false, shiny: false }, HOUR))} °C. Kaikilla kolmella suojalla se on ${fi(coffee({ lid: true, gap: true, shiny: true }, HOUR))} °C.` }
    )
  },
  solve: (s) => ({ ...s, lid: true, gap: true, shiny: true, bare: true, warm: true, lidStops: 'convect', empty: 'radiate' }),
  after:
    '- **Johtuminen**: hiukkaset törmäilevät ja antavat energiaa toisilleen. Metalli johtaa hyvin, ilma ja villa huonosti. Tyhjiö pysäyttää johtumisen.\n- **Kuljettuminen**: lämmin neste tai kaasu liikkuu ja vie energian mukanaan. Kansi pysäyttää sen.\n- **Säteily**: energia kulkee sähkömagneettisena säteilynä myös tyhjiössä. Kiiltävä pinta lähettää vähän säteilyä.\n\nTermospullossa on kaikki kolme suojaa. Talossa villa estää ilmaa liikkumasta: pienet ilmataskut johtavat huonosti.',
})

// ------------------------------------------------------------------ 4 · which way does it go by itself?
type Film = { film: 'one' | 'two'; seen: string[]; real: string; kept: string; why: string }
const HOLD = 0.5 * 390
const ends = (film: string, u: number) => (film === 'two' ? evened(80, 20, u) : evened(80, 20, 1 - u))
function FilmScene({ s, set }: SceneProps<Film>) {
  const run = useRun({ end: 5, onEnd: () => set({ seen: [...new Set([...s.seen, s.film])] }) })
  const u = run.t / 5
  const [A, B] = ends(s.film, u)
  const [A0, B0] = ends(s.film, 0)
  const heat = ((A - B) / 60) * (s.film === 'two' ? 1 : -1)
  const points = (k: 0 | 1, X: (v: number) => number, Y: (v: number) => number) =>
    Array.from({ length: 41 }, (_, i) => (i / 40) * u)
      .map((v, i) => `${i ? 'L' : 'M'}${X(v * 10).toFixed(1)} ${Y(ends(s.film, v)[k]).toFixed(1)}`)
      .join('')
  return (
    <>
      <div className="sim-row spread">
        <Toggle
          label="Filmi"
          value={s.film}
          options={[
            ['one', 'filmi 1'],
            ['two', 'filmi 2'],
          ]}
          onPick={(film) => {
            run.seek(0)
            set({ film })
          }}
        />
      </div>
      <Blocks A={A} B={B} heat={run.t > 0 && run.t < 5 ? heat : 0} label={`Kaksi kuparipalaa koskettaa toisiaan. Pala A on ${fi(A)} astetta ja pala B ${fi(B)} astetta.`} />
      <RunBar run={run} step={0.5} scale={2} unit="min" speak="minuuttia" />
      <MeasurePlot x={{ max: 10, sym: 't', unit: 'min', ticks: [0, 2, 4, 6, 8, 10] }} y={{ max: 100, sym: 't', unit: '°C', ticks: [0, 20, 40, 60, 80, 100] }} height={200} label="Kuvaaja: palojen lämpötilat ajan funktiona.">
        {(X, Y) => (
          <>
            <path className="line fit" d={points(0, X, Y)} />
            <path className="line other" d={points(1, X, Y)} />
            <text className="sim-small strong" x={X(10 * u) + (u > 0.9 ? -4 : 8)} y={Y(A) - 8} textAnchor={u > 0.9 ? 'end' : 'start'}>
              A
            </text>
            <text className="sim-small strong" x={X(10 * u) + (u > 0.9 ? -4 : 8)} y={Y(B) + 18} textAnchor={u > 0.9 ? 'end' : 'start'}>
              B
            </text>
          </>
        )}
      </MeasurePlot>
      <Readings
        items={[
          { label: 'A:n energian muutos', value: `${fi(((A - A0) * HOLD) / 1000, 1)} kJ` },
          { label: 'B:n energian muutos', value: `${fi(((B - B0) * HOLD) / 1000, 1)} kJ` },
        ]}
      />
    </>
  )
}
const film = step<Film>({
  text: 'Kaksi samanlaista kuparipalaa koskettaa toisiaan. Kokeesta on kaksi filmiä. Toinen niistä on väärin päin. Kumpi?',
  start: { film: 'one', seen: [], real: '', kept: '', why: '' },
  tasks: [
    { text: 'Katso molemmat filmit loppuun.', done: (s) => s.seen.length === 2 },
    {
      text: 'Kumpi filmi on oikein päin?',
      key: 'real',
      options: [
        ['one', 'filmi 1'],
        ['two', 'filmi 2'],
      ],
    },
    {
      text: 'Säilyykö energia myös väärässä filmissä?',
      key: 'kept',
      options: [
        ['yes', 'Kyllä: toinen pala saa sen, minkä toinen luovuttaa.'],
        ['no', 'Ei: energiaa syntyy lisää.'],
      ],
    },
    {
      text: 'Miksi väärä filmi ei silti voi olla totta?',
      key: 'why',
      options: [
        ['first', 'Se rikkoo energian säilymislakia.'],
        ['second', 'Lämpö ei siirry itsestään kylmästä kuumaan.'],
        ['cold', 'Kylmässä palassa ei ole energiaa.'],
      ],
    },
  ],
  Scene: FilmScene,
  hint: 'Laske kummassakin filmissä palojen energian muutokset yhteen. Mitä huomaat?',
  check: (s) => {
    if (s.seen.length < 2) return { ok: false, say: s.seen.length ? 'Katso vielä toinen filmi loppuun.' : 'Käynnistä filmi ja katso se loppuun. Vaihda sitten filmiä.' }
    return (
      first(
        wrongChoice(s.real, 'two', { at: 'real', empty: 'Kummassa filmissä kuuma pala jäähtyy ja kylmä lämpenee?', wrong: { one: 'Filmissä 1 palat ovat ensin yhtä lämpimiä. Oletko nähnyt, että toinen kuumenee silloin itsestään?' } }),
        wrongChoice(s.kept, 'yes', { at: 'kept', empty: 'Vertaa palojen energian muutoksia filmin 1 lopussa.', wrong: { no: 'Laske filmissä 1 energian muutokset yhteen. Paljonko summa on?' } }),
        wrongChoice(s.why, 'second', { at: 'why', empty: 'Energia säilyy kummassakin filmissä. Mikä niissä on erilaista?', wrong: { first: 'Vastasit juuri, että energia säilyy. Mikä muu filmissä 1 on outoa?', cold: 'Kylmänkin palan hiukkaset liikkuvat, joten siinä on energiaa. Mihin suuntaan lämpö kulki filmissä 1?' } }),
      ) ?? { ok: true, say: 'Filmi 2 on oikein päin. Energia säilyy molemmissa, mutta lämpö siirtyy itsestään vain kuumasta kylmään.' }
    )
  },
  solve: (s) => ({ ...s, film: 'two', seen: ['one', 'two'], real: 'two', kept: 'yes', why: 'second' }),
  after:
    '[[lämpöopin toinen pääsääntö|Lämpöopin toinen pääsääntö]]: lämpö siirtyy itsestään vain kuumasta kylmään.\n\nEnsimmäinen pääsääntö kertoo, että energia säilyy. Toinen pääsääntö kertoo **suunnan**. Lopulta palat ovat lämpötasapainossa: lämpötilat ovat samat.\n\nEnergia leviää monelle hiukkaselle, eikä se keräänny itsestään takaisin. Fyysikot sanovat, että **entropia** eli epäjärjestys kasvaa.\n\nJääkaappi siirtää lämpöä kylmästä kuumaan. Se ei tapahdu itsestään: siihen tarvitaan työtä.',
})

// ------------------------------------------------------------------ 5 · a heat engine
type Engine = { Q1: number; Q2: number; T1: number; T2: number; W: string; eta: string; top: string; why: string }
const HIGH = 540
const LOW = 25
const WISH = 0.75
const ideal = (s: { T1: number; T2: number }) => best(kelvin(s.T1), kelvin(s.T2))
function EngineScene({ s, set, solved }: SceneProps<Engine>) {
  const W = s.Q1 - s.Q2
  const known = solved || about(num(s.W, 'J'), W, 0.01)
  const open = solved || about(num(s.top, '%'), ideal({ T1: HIGH, T2: LOW }) * 100, 0.015)
  return (
    <>
      <EnergyFlow from={{ name: 'kuuma säiliö', kind: 'q', value: s.Q1 }} steps={[{ name: 'kone', kind: 'e', out: W, hidden: !known }]} unit="J" digits={0} label={`Lämpövoimakone ottaa kuumasta säiliöstä ${fi(s.Q1)} joulea lämpöä ja luovuttaa kylmään säiliöön ${fi(s.Q2)} joulea.`} />
      <p className="sim-caption">Vasemmalta tulee lämpö Q₁. Oikealle lähtee työ W. Alas kylmään säiliöön lähtee lämpö Q₂.</p>
      <div className="sim-sliders">
        <Slider label="Kuuma säiliö" sym={<>T<sub>1</sub></>} unit="°C" value={s.T1} min={100} max={1200} step={5} nudge={20} disabled={solved || !open} {...moves(set, 'T1')} />
        <Slider label="Kylmä säiliö" sym={<>T<sub>2</sub></>} unit="°C" value={s.T2} min={0} max={90} step={1} nudge={5} disabled={solved || !open} {...moves(set, 'T2')} />
      </div>
      <Readings items={[{ label: 'Paras mahdollinen hyötysuhde', value: open ? `${fi(ideal(s) * 100)} %` : '? %' }]} />
      {!open && <p className="muted small">Laske ensin. Sitten voit säätää lämpötiloja.</p>}
    </>
  )
}
const engine = step<Engine>({
  text: '[[lämpövoimakone|Lämpövoimakone]] muuttaa osan lämmöstä työksi. Se ottaa lämpöä kuumasta säiliöstä ja luovuttaa osan siitä kylmään. Voiko kone käyttää kaiken lämmön?',
  start: { Q1: 900, Q2: 570, T1: HIGH, T2: LOW, W: '', eta: '', top: '', why: '' },
  tasks: [
    { text: 'Kuinka suuren työn kone tekee?', key: 'W', unit: 'J' },
    { text: 'Laske koneen hyötysuhde.', key: 'eta', unit: '%' },
    { text: 'Kuuma säiliö on 540 °C ja kylmä 25 °C. Laske paras mahdollinen hyötysuhde.', key: 'top', unit: '%' },
    { text: 'Säädä lämpötiloja niin, että paras mahdollinen hyötysuhde on vähintään 75 %.', done: (s) => ideal(s) >= WISH - 1e-6 },
    {
      text: 'Miksi hyötysuhde ei voi olla 100 %?',
      key: 'why',
      options: [
        ['rub', 'Koska koneessa on kitkaa.'],
        ['cold', 'Koska osa lämmöstä siirtyy aina kylmään säiliöön.'],
        ['gone', 'Koska osa energiasta katoaa.'],
      ],
    },
  ],
  Scene: EngineScene,
  hint: 'Energia säilyy: lämpö Q₁ on yhtä suuri kuin työ W ja lämpö Q₂ yhteensä. Parhaassa hyötysuhteessa lämpötilat ovat kelvineinä.',
  check: (s) => {
    const W = s.Q1 - s.Q2
    const eta = (W / s.Q1) * 100
    const top = ideal({ T1: HIGH, T2: LOW }) * 100
    return (
      first(
        wrongNumber(s.W, W, 4, {
          at: 'W',
          unit: 'J',
          empty: 'Kone saa lämmön Q₁. Osa menee kylmään säiliöön. Mitä jää työksi?',
          far: 'Vähennä lämmöstä Q₁ lämpö Q₂.',
          usual: [[s.Q1 + s.Q2, 'Laskit lämmöt yhteen. Voiko työ olla suurempi kuin koneen saama energia?', 10]],
        }),
        wrongNumber(s.eta, eta, 0.7, {
          at: 'eta',
          unit: '%',
          empty: 'Hyötysuhde on työ jaettuna lämmöllä, jonka kone ottaa.',
          far: `Jaa työ ${fi(W)} J lämmöllä ${fi(s.Q1)} J.`,
          usual: [
            [eta / 100, 'Tämä on hyötysuhde desimaalilukuna. Kirjoita se prosentteina.', 0.01],
            [(s.Q2 / s.Q1) * 100, 'Tämä osuus menee kylmään säiliöön. Kuinka suuri osa muuttuu työksi?', 0.8],
            [(W / s.Q2) * 100, 'Jaoit lämmöllä Q₂. Jaa lämmöllä, jonka kone ottaa.', 0.8],
          ],
        }),
        wrongNumber(s.top, top, 0.8, {
          at: 'top',
          unit: '%',
          empty: 'Muunna lämpötilat ensin kelvineiksi. Paras hyötysuhde on 1 − T₂ : T₁.',
          far: `Lämpötilat ovat ${fi(kelvin(HIGH))} K ja ${fi(kelvin(LOW))} K. Laske 1 − T₂ : T₁.`,
          usual: [
            [(1 - LOW / HIGH) * 100, 'Käytit celsiusasteita. Muunna lämpötilat kelvineiksi.', 0.8],
            [(kelvin(LOW) / kelvin(HIGH)) * 100, 'Laskit osuuden T₂ : T₁. Vähennä se vielä ykkösestä.', 0.8],
            [top / 100, 'Kirjoita vastaus prosentteina.', 0.01],
          ],
        }),
        ideal(s) < WISH - 1e-6 && { ok: false, say: `Nyt paras mahdollinen on ${fi(ideal(s) * 100)} %. Kumman säiliön lämpötilaa kannattaa nostaa? Entä laskea?` },
        wrongChoice(s.why, 'cold', { at: 'why', empty: 'Mihin lämpö Q₂ menee?', wrong: { rub: 'Myös kitkattomalla koneella on yläraja. Mihin lämpö Q₂ menee?', gone: 'Energia ei katoa. Mihin lämpö Q₂ menee?' } }),
      ) ?? { ok: true, say: `Kone tekee työn ${fi(W)} J, ja sen hyötysuhde on ${fi(eta)} %. Näillä lämpötiloilla paras mahdollinen olisi ${fi(top)} %.` }
    )
  },
  solve: (s) => ({ ...s, W: fi(s.Q1 - s.Q2), eta: fi((1 - s.Q2 / s.Q1) * 100, 1), top: fi(ideal({ T1: HIGH, T2: LOW }) * 100, 1), T1: 1000, T2: 25, why: 'cold' }),
  after: (s) => {
    const W = s.Q1 - s.Q2
    return `$$W=Q_1-Q_2=${tex(s.Q1)}\\ \\mathrm J-${tex(s.Q2)}\\ \\mathrm J=${tex(W)}\\ \\mathrm J$$\n\n$$\\eta=\\frac{W}{Q_1}=\\frac{${tex(W)}\\ \\mathrm J}{${tex(s.Q1)}\\ \\mathrm J}\\approx${tex((W / s.Q1) * 100)}\\ \\%$$\n\n$$\\eta_\\text{max}=1-\\frac{T_2}{T_1}=1-\\frac{${tex(kelvin(LOW))}\\ \\mathrm K}{${tex(kelvin(HIGH))}\\ \\mathrm K}\\approx${tex(ideal({ T1: HIGH, T2: LOW }) * 100)}\\ \\%$$\n\nLämpö virtaa koneen läpi vain, kun toinen puoli on kylmempi. Siksi moottori tarvitsee jäähdytyksen ja voimala jäähdytysveden.\n\nMitä suurempi lämpötilaero on, sitä parempi hyötysuhde voi olla.`
  },
  limits: { T1: [100, 1200], T2: [0, 90], Q1: [10, 100000], Q2: [1, 100000] },
})

// ------------------------------------------------------------------ 6 · a heat pump
type Pumped = { out: number; el: number; warm: string; air: string; cold: boolean; why: string }
const MILD = -5
function HouseScene({ s, set, solved }: SceneProps<Pumped>) {
  const k = cop(s.out)
  const [warm, air] = [cop(MILD) * s.el, (cop(MILD) - 1) * s.el]
  const known = [solved || about(num(s.warm, 'kW'), warm, 0.03), solved || about(num(s.air, 'kW'), air, 0.03)]
  return (
    <>
      <House outside={s.out} el={s.el} warm={k * s.el} air={(k - 1) * s.el} hidden={{ warm: !known[0], air: !known[1] }} label={`Talo ja lämpöpumppu. Ulkona on ${fi(s.out)} astetta. Pumppu käyttää sähköä ${fi(s.el, 1)} kilowattia, ja sen lämpökerroin on ${fi(k, 1)}.`} />
      <Slider label="Ulkolämpötila" unit="°C" value={s.out} min={-30} max={15} step={1} nudge={5} disabled={solved} onLive={(out) => set({ out }, true)} onDone={(out) => set({ out, cold: s.cold || out <= -25 })} />
      <Readings items={[{ label: 'Lämpökerroin', value: fi(k, 1) }]} />
      <Fixed items={[`sähköteho ${fi(s.el, 1)} kW`]} />
    </>
  )
}
const house = step<Pumped>({
  text: '[[lämpöpumppu|Lämpöpumppu]] siirtää lämpöä kylmästä ulkoilmasta lämpimään taloon. Siihen se tarvitsee sähköä. [[lämpökerroin|Lämpökerroin]] kertoo, kuinka monta joulea lämpöä talo saa yhdellä joulella sähköä.',
  start: { out: MILD, el: 1.6, warm: '', air: '', cold: false, why: '' },
  tasks: [
    { text: 'Ulkona on −5 °C. Kuinka suurella teholla talo saa lämpöä?', key: 'warm', unit: 'kW' },
    { text: 'Kuinka suuri osa tästä tehosta tulee ulkoilmasta?', key: 'air', unit: 'kW' },
    { text: 'Laske ulkolämpötila −25 asteeseen. Miten lämpökerroin muuttuu?', done: (s) => s.cold },
    {
      text: 'Miksi talo saa enemmän lämpöä kuin pumppu käyttää sähköä?',
      key: 'why',
      options: [
        ['make', 'Pumppu luo lisää energiaa.'],
        ['move', 'Pumppu siirtää lämpöä ulkoilmasta.'],
        ['law', 'Energia ei säily pumpussa.'],
      ],
    },
  ],
  Scene: HouseScene,
  hint: 'Kerro sähköteho lämpökertoimella. Energia säilyy: talon lämpö on sähkö ja ulkoilman lämpö yhteensä.',
  check: (s) => {
    const k = cop(MILD)
    const [warm, air] = [k * s.el, (k - 1) * s.el]
    return (
      first(
        wrongNumber(s.warm, warm, warm * 0.025, {
          at: 'warm',
          unit: 'kW',
          empty: `Lämpökerroin on ${fi(k, 1)}. Yhdellä joulella sähköä talo saa siis ${fi(k, 1)} J lämpöä.`,
          far: `Säädä ulkolämpötilaksi −5 °C. Kerro sitten sähköteho ${fi(s.el, 1)} kW lämpökertoimella.`,
          usual: [
            [s.el / k, 'Jaoit lämpökertoimella. Saako talo enemmän vai vähemmän energiaa kuin pumppu ottaa sähköverkosta?', 0.03],
            [s.el, 'Tämä on sähköteho. Kuinka moninkertainen lämpöteho on?', 0.02],
          ],
        }),
        wrongNumber(s.air, air, air * 0.03, {
          at: 'air',
          unit: 'kW',
          empty: 'Talon lämpö tulee kahdesta lähteestä: sähköstä ja ulkoilmasta.',
          far: `Vähennä talon lämpötehosta ${fi(warm, 1)} kW sähköteho ${fi(s.el, 1)} kW.`,
          usual: [[warm + s.el, 'Laskit yhteen. Sähkön energia on jo mukana talon saamassa lämmössä.', 0.1], [warm, 'Tämä on koko lämpöteho. Osa siitä tulee sähköstä.', 0.05]],
        }),
        !s.cold && { ok: false, say: 'Laskut ovat oikein. Laske nyt ulkolämpötila −25 asteeseen ja katso lämpökerrointa.' },
        wrongChoice(s.why, 'move', { at: 'why', empty: 'Mistä suurin osa talon lämmöstä tulee?', wrong: { make: 'Energiaa ei voi luoda. Mistä loput energiasta tulee?', law: 'Laske sähkö ja ulkoilman lämpö yhteen. Säilyykö energia?' } }),
      ) ?? { ok: true, say: `Talo saa lämpöä ${fi(warm, 1)} kW. Siitä ${fi(air, 1)} kW tulee ulkoilmasta. Kun ulkona on −25 °C, lämpökerroin on enää ${fi(cop(-25), 1)}.` }
    )
  },
  solve: (s) => ({ ...s, out: -25, warm: fi(cop(MILD) * s.el, 1), air: fi((cop(MILD) - 1) * s.el, 1), cold: true, why: 'move' }),
  vary: (n) => [{ el: 2 }, { el: 1.2 }, { el: 2.4 }][(n - 1) % 3],
  after: (s) => {
    const k = cop(MILD)
    return `$$P_\\text{lämpö}=${tex(k, 2)}\\cdot${tex(s.el, 1)}\\ \\mathrm{kW}\\approx${tex(k * s.el, 1)}\\ \\mathrm{kW}$$\n\n$$P_\\text{ulkoilma}=${tex(k * s.el, 1)}\\ \\mathrm{kW}-${tex(s.el, 1)}\\ \\mathrm{kW}=${tex((k - 1) * s.el, 1)}\\ \\mathrm{kW}$$\n\nKylmässäkin ilmassa on sisäenergiaa. Pumppu siirtää sitä sisään, ja siihen tarvitaan työtä.\n\nMitä kylmempää ulkona on, sitä enemmän työtä tarvitaan samaan lämpömäärään. Siksi lämpökerroin pienenee pakkasella. Jääkaappi on samanlainen pumppu: se siirtää lämpöä kaapista keittiöön.`
  },
  limits: { out: [-30, 15], el: [0.5, 4] },
})

// ------------------------------------------------------------------ everything free
type Free = { Q: number; W: number }
function FreeScene({ s, set }: SceneProps<Free>) {
  const dU = sum(s)
  // two grams of air: 1.44 J for a kelvin
  const T = kelvin(20) + dU / 1.44
  return (
    <>
      <Cylinder fill={0.56 - s.W * 0.0022} T={T} under={s.Q > 0 ? 'flame' : s.Q < 0 ? 'ice' : undefined} push={s.W > 0 ? 'down' : undefined} tmin={0} tmax={600} kelvins label={`Kaasun lämpötila on ${fi(T - 273.15)} astetta.`} />
      <Slider label="Kaasuun siirtyvä lämpö" sym="Q" unit="J" value={s.Q} min={-200} max={200} step={5} nudge={10} {...moves(set, 'Q')} />
      <Slider label="Kaasuun tehty työ" sym="W" unit="J" value={s.W} min={-200} max={200} step={5} nudge={10} {...moves(set, 'W')} />
      <WorkBar W={dU} max={400} label="Sisäenergian muutos ΔU" />
      <Readings items={[{ label: 'Lämpötila', value: `${fi(T - 273.15)} °C` }]} />
    </>
  )
}

export default {
  terms: TERMS['fy3-sisaenergia'],
  steps: { pumppu: pump, saldo: account, kuppi: cup, suunta: film, kone: engine, talo: house },
  free: {
    text: 'Männän alla on kaksi grammaa ilmaa, ja sen lämpötila on aluksi 20 °C. Kokeile: miten saat kaasun kylmäksi, vaikka annat sille lämpöä?',
    start: { Q: 50, W: -20 },
    Scene: FreeScene,
  },
  remember: [
    'Sisäenergia on hiukkasten energia yhteensä. Lämpö on energiaa, joka siirtyy.',
    'Ensimmäinen pääsääntö: $\\Delta U=Q+W$. Plus: energia tulee systeemiin.',
    'Toinen pääsääntö: lämpö siirtyy itsestään vain kuumasta kylmään.',
    'Lämpö siirtyy johtumalla, kuljettumalla ja säteilemällä.',
    'Lämpövoimakone: $W=Q_1-Q_2$ ja $\\eta=\\frac{W}{Q_1}\\le1-\\frac{T_2}{T_1}$.',
    'Lämpöpumppu siirtää lämpöä. Se ei luo energiaa.',
  ],
  limits: 'Hidas puristus on mallissa niin hidas, että ilma pysyy koko ajan huoneen lämpöisenä. Kahvikupin luvut ovat suuntaa antavia. Todellinen lämpöpumppu käyttää pakkasella energiaa myös jään sulattamiseen.',
} satisfies Lesson
