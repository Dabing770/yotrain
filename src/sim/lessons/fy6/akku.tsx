import { about, fi, num, tex } from '../../format'
import { chargerFor, charging, currentOf, energyOf, innerOf, lasting, packOf, shine, startUp, terminal, type Way } from '../../physics/battery'
import { lineOf, miss } from '../../physics/fit'
import { error, shown } from '../../physics/noise'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, moves, Readings, RunBar, Slider, Toggle } from '../../player/Controls'
import { Plot, Stage } from '../../player/Svg'
import { useRun } from '../../player/useRun'
import { BikeView, CarAtNight, CellsView, ChargeBoard, SourceBoard } from '../../scenes/battery'
import { MeasurePlot, Record } from '../../scenes/bench'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

// ------------------------------------------------------------------ 1 · the lights go dim
type Start = { E: number; Rs: number; I: number; ran: boolean; guess: string; U: string; r: string }
const LAMPS = 10
const [FROM, TO, STOP] = [0.8, 2.8, 4]
function StartScene({ s, set }: SceneProps<Start>) {
  const run = useRun({ end: STOP, rate: 1, onEnd: () => set({ ran: true }) })
  const at = (t: number) => startUp(t, s.E, s.Rs, LAMPS, s.I, FROM, TO)
  const crank = run.t >= FROM && run.t <= TO
  const seen = s.ran ? STOP : run.t
  return (
    <>
      <CarAtNight light={shine(at(run.t), s.E)} crank={crank} t={run.t} label={`Auto pimeässä. Ajovalot palavat${crank ? ' himmeästi, ja käynnistysmoottori pyörii' : ''}.`} />
      <RunBar run={run} digits={2} step={0.05} disabled={!s.guess} />
      <Stage height={190} label="Kuvaaja: akun napajännite ajan funktiona.">
        {(w, h) => (
          <Plot w={w} h={h} x={{ max: STOP, sym: 't', unit: 's' }} y={{ min: 4, max: 14, sym: 'U', unit: 'V' }}>
            {(X, Y) => (
              <>
                <path className="line fit" d={Array.from({ length: 241 }, (_, i) => (i / 240) * seen).map((t, i) => `${i ? 'L' : 'M'}${X(t).toFixed(1)} ${Y(at(t)).toFixed(1)}`).join('')} />
                <circle className="dot read" cx={X(run.t)} cy={Y(at(run.t))} r={6} />
              </>
            )}
          </Plot>
        )}
      </Stage>
      <Readings items={[{ label: 'Napajännite nyt', value: `${fi(at(run.t), 1)} V`, tone: crank ? 'bad' : undefined }]} />
      <Fixed items={[`lähdejännite ${fi(s.E, 1)} V`, `virta käynnistyksessä ${fi(s.I)} A`]} />
    </>
  )
}
const lights = step<Start>({
  text: 'On kylmä aamu. Auton valot palavat, ja käännät avainta. Käynnistysmoottori ottaa akusta suuren virran. [[napajännite|Napajännite]] on jännite, jonka mittaat akun navoista.',
  start: { E: 12.4, Rs: 0.024, I: 150, ran: false, guess: '', U: '', r: '' },
  tasks: [
    {
      text: 'Ennusta: mitä valoille tapahtuu käynnistyksen aikana?',
      key: 'guess',
      options: [
        ['same', 'Ne palavat samalla tavalla.'],
        ['dim', 'Ne himmenevät.'],
        ['bright', 'Ne kirkastuvat.'],
      ],
      lock: (s) => s.ran,
    },
    { text: 'Käynnistä auto: aja koe loppuun.', done: (s) => s.ran },
    { text: 'Kuinka suuri napajännite on, kun moottori pyörii tasaisesti? Siirrä aikaa ja lue lukema.', key: 'U', unit: 'V' },
    { text: 'Puuttuva jännite jää akun sisään. Laske akun [[sisäinen resistanssi]].', key: 'r', unit: 'mΩ' },
  ],
  Scene: StartScene,
  hint: 'Jännitteen lasku on E − U. Jaa se virralla.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.ran) return { ok: false, say: 'Aja koe loppuun ja katso valoja ja kuvaajaa.' }
    const U = terminal(s.E, s.Rs, s.I)
    const r = innerOf(s.E, U, s.I) * 1000
    return (
      first(
        wrongNumber(s.U, U, 0.22, {
          at: 'U',
          unit: 'V',
          empty: 'Siirrä aika kohtaan, jossa moottori pyörii. Lue napajännite.',
          far: 'Lue jännite kohdasta, jossa kuvaaja on alhaalla ja tasainen.',
          usual: [
            [startUp(FROM + 0.01, s.E, s.Rs, LAMPS, s.I, FROM, TO), 'Tämä on aivan alun piikki. Katso vähän myöhempää kohtaa.', 0.5],
            [s.E - U, 'Tämä on jännitteen lasku. Mikä on napajännite?', 0.3],
            [terminal(s.E, s.Rs, LAMPS), 'Tämä on jännite ennen käynnistystä.', 0.2],
          ],
        }),
        wrongNumber(s.r, r, r * 0.07, {
          at: 'r',
          unit: 'mΩ',
          empty: 'Kuinka paljon jännite laskee? Jaa se virralla.',
          far: `Jännite laskee ${fi(s.E - U, 1)} V, kun virta on ${fi(s.I)} A. Vastaa milliohmeina.`,
          usual: [
            [r / 1000, 'Tämä on ohmeina. Muunna milliohmeiksi.', r / 9000],
            [(U / s.I) * 1000, 'Tämä on moottorin resistanssi. Käytä jännitettä, joka puuttuu navoista: E − U.', 3],
          ],
        }),
      ) ?? { ok: true, say: `Napajännite laski arvoon ${fi(U, 1)} V. Akun sisäinen resistanssi on ${fi(r)} mΩ.${s.guess === 'dim' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'dim', ran: true, U: fi(terminal(s.E, s.Rs, s.I), 1), r: fi(s.Rs * 1000, 1) }),
  vary: (n) => [{ E: 12.6, Rs: 0.03, I: 120 }, { E: 12.2, Rs: 0.018, I: 180 }, { E: 12.5, Rs: 0.025, I: 160 }][(n - 1) % 3],
  after: (s) =>
    `Jännite ilman virtaa on [[lähdejännite]] $E$. Kun virta kulkee, osa jännitteestä jää sisäiseen resistanssiin $R_s$:\n\n$$U=E-R_sI$$\n\n$$R_s=\\frac{E-U}{I}=\\frac{${tex(s.E, 1)}\\ \\mathrm V-${tex(terminal(s.E, s.Rs, s.I), 1)}\\ \\mathrm V}{${tex(s.I)}\\ \\mathrm A}\\approx${tex(s.Rs, 3)}\\ \\Omega$$\n\nKylmässä akussa $R_s$ on suurempi. Siksi auto käynnistyy huonosti pakkasella.`,
  limits: { E: [11, 13], Rs: [0.01, 0.05], I: [80, 200] },
})

// ------------------------------------------------------------------ 2 · a line that tells both
type Line = { E: number; Rs: number; R: number; list: { I: number; U: number }[]; a: number; k: number; guess: string; r: string; short: string }
const read = (s: Pick<Line, 'E' | 'Rs' | 'R'>) => {
  const I = currentOf(s.E, s.Rs, s.R)
  return { I: shown(I, 2), U: shown(terminal(s.E, s.Rs, I) + 0.018 * error(11, Math.round(s.R * 10)), 2) }
}
const enough = (s: Pick<Line, 'list'>) => s.list.length >= 4 && s.list[s.list.length - 1].I - s.list[0].I >= 1.1
const fitted = (s: Line) => enough(s) && miss(s.list.map((p) => [p.I, p.U]), (I) => s.a + s.k * I) <= 0.055
function LineScene({ s, set, solved }: SceneProps<Line>) {
  const now = read(s)
  const free = !!s.guess && !solved
  return (
    <>
      <SourceBoard E={s.E} Rs={s.Rs} R={s.R} load={`${fi(s.R, 1)} Ω`} label={`Akku ja säätövastus. Virta on ${fi(now.I, 2)} ampeeria ja napajännite ${fi(now.U, 2)} volttia.`} />
      <Slider label="Säätövastus" sym="R" unit="Ω" value={s.R} min={2} max={20} step={0.5} digits={1} disabled={!free} {...moves(set, 'R')} />
      <Readings
        items={[
          { label: 'Virta', value: `${fi(now.I, 2)} A`, tone: 'i' },
          { label: 'Napajännite', value: `${fi(now.U, 2)} V`, tone: 'v' },
        ]}
      />
      <Record list={s.list} now={now} by="I" set={(list) => set({ list })} disabled={!free} />
      <MeasurePlot x={{ max: 2.5, sym: 'I', unit: 'A' }} y={{ max: 8, sym: 'U', unit: 'V' }} points={s.list.map((p) => [p.I, p.U])} height={240} label={`Kuvaaja: napajännite virran funktiona, ${s.list.length} mittausta.`}>
        {(X, Y) => (enough(s) ? <path className="line fit" d={`M${X(0)} ${Y(s.a)}L${X(2.5)} ${Y(s.a + s.k * 2.5)}`} /> : null)}
      </MeasurePlot>
      <div className="sim-sliders">
        <Slider label="Suoran alku, kun I = 0" unit="V" value={s.a} min={4} max={8} step={0.05} digits={2} disabled={!enough(s) || !free} {...moves(set, 'a')} />
        <Slider label="Suoran kulmakerroin" unit="V/A" value={s.k} min={-2} max={0} step={0.02} digits={2} disabled={!enough(s) || !free} {...moves(set, 'k')} />
      </div>
    </>
  )
}
const line = step<Line>({
  text: 'Akun sisään ei voi laittaa mittaria. Voit kuitenkin mitata $E$:n ja $R_s$:n ulkoa. Muuta säätövastusta ja mittaa virta ja napajännite. Piirrä niistä suora $U=E-R_sI$.',
  start: { E: 6.3, Rs: 0.9, R: 12, list: [], a: 5, k: -0.3, guess: '', r: '', short: '' },
  tasks: [
    {
      text: 'Ennusta: virta kasvaa. Mitä napajännitteelle tapahtuu?',
      key: 'guess',
      options: [
        ['up', 'Se kasvaa.'],
        ['same', 'Se pysyy samana.'],
        ['down', 'Se pienenee.'],
      ],
      lock: (s) => s.list.length > 1,
    },
    { text: 'Tallenna ainakin neljä mittausta. Käytä pieniä ja suuria virtoja.', done: enough },
    { text: 'Sovita suora pisteisiin.', done: fitted },
    { text: 'Kuinka suuri sisäinen resistanssi on?', key: 'r', unit: 'Ω' },
    { text: 'Jatka suoraa ajatuksissa: kuinka suuri virta on, kun napajännite on nolla?', key: 'short', unit: 'A' },
  ],
  Scene: LineScene,
  hint: 'Vertaa kaavoja U = E − RₛI ja y = b + kx. Suora alkaa kohdasta E. Kulmakerroin on −Rₛ.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!enough(s)) return { ok: false, say: s.list.length < 4 ? 'Tallenna ainakin neljä mittausta.' : 'Mittaukset ovat liian lähellä toisiaan. Käytä myös pientä vastusta: silloin virta on suuri.' }
    if (!fitted(s)) {
      const best = lineOf(s.list.map((p) => [p.I, p.U]))
      const flat = s.k - best.k
      return { ok: false, say: Math.abs(flat) > 0.09 ? `Suora laskee liian ${flat > 0 ? 'loivasti' : 'jyrkästi'}. Muuta kulmakerrointa.` : `Suora on liian ${s.a > best.b ? 'korkealla' : 'matalalla'}. Siirrä sen alkua.` }
    }
    const [r, short] = [s.Rs, s.E / s.Rs]
    return (
      first(
        wrongNumber(s.r, r, r * 0.09, {
          at: 'r',
          unit: 'Ω',
          empty: 'Lue suoran kulmakerroin. Mikä se on kaavassa U = E − RₛI?',
          far: 'Kaavassa U = E − RₛI virran kerroin on −Rₛ. Mikä on suoran kulmakerroin?',
          usual: [
            [-r, 'Kulmakerroin on negatiivinen, mutta resistanssi on aina positiivinen.', r * 0.09],
            [s.E, 'Tämä on lähdejännite: kohta, josta suora alkaa.', 0.3],
          ],
        }),
        wrongNumber(s.short, short, short * 0.1, {
          at: 'short',
          unit: 'A',
          empty: 'Aseta U = 0 kaavaan U = E − RₛI. Ratkaise I.',
          far: 'Kun U = 0, on E = RₛI. Jaa lähdejännite sisäisellä resistanssilla.',
          usual: [
            [s.E * s.Rs, 'Jaa, älä kerro.', 0.4],
            [s.Rs / s.E, 'Jaoit väärin päin.', 0.02],
          ],
        }),
      ) ?? { ok: true, say: `Suorasta saat E ≈ ${fi(s.a, 1)} V ja Rₛ ≈ ${fi(-s.k, 2)} Ω. Oikosulussa virta olisi noin ${fi(short, 1)} A.${s.guess === 'down' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'down', list: [20, 8, 5, 3, 2].map((R) => read({ ...s, R })), R: 2, a: Math.round(s.E * 20) / 20, k: -Math.round(s.Rs * 50) / 50, r: fi(s.Rs, 2), short: fi(s.E / s.Rs, 1) }),
  vary: (n) => [{ E: 6.1, Rs: 0.7 }, { E: 6.6, Rs: 1.1 }, { E: 5.8, Rs: 0.8 }][(n - 1) % 3],
  after: (s) =>
    `$$U=E-R_sI$$\n\n- Suora alkaa kohdasta $E\\approx${tex(s.E, 1)}\\ \\mathrm V$. Silloin virtaa ei kulje.\n- Kulmakerroin on $-R_s\\approx-${tex(s.Rs, 2)}\\ \\mathrm{\\frac VA}$, joten $R_s\\approx${tex(s.Rs, 2)}\\ \\Omega$.\n- Kun $U=0$, akku on oikosulussa:\n\n$$I=\\frac E{R_s}\\approx\\frac{${tex(s.E, 1)}\\ \\mathrm V}{${tex(s.Rs, 2)}\\ \\Omega}\\approx${tex(s.E / s.Rs, 1)}\\ \\mathrm A$$\n\nMittaa nopeasti. Suuri virta tyhjentää ja lämmittää akkua, ja silloin arvot muuttuvat.`,
  limits: { E: [5, 7.5], Rs: [0.5, 1.4], R: [2, 20], a: [4, 8], k: [-2, 0] },
})

// ------------------------------------------------------------------ 3 · short circuit
type Short = { E: number; Rs: number; R: number; hit: boolean; guess: string; I: string; P: string }
function ShortScene({ s, set, solved }: SceneProps<Short>) {
  const [I0, P0] = [s.E / s.Rs, s.E ** 2 / s.Rs]
  const known = solved || (!!s.guess && about(num(s.I, 'A'), I0, 0.02) && about(num(s.P, 'W'), P0, 0.03))
  const I = currentOf(s.E, s.Rs, s.R)
  return (
    <>
      <SourceBoard E={s.E} Rs={s.Rs} R={s.R} known load={s.R ? `${fi(s.R, 1)} Ω` : '0 Ω'} hot={P0 * 0.8} pace={1.6} label={`Akku ja kuorma. Virta on ${fi(I, 1)} ampeeria. Akun sisällä lämmöksi muuttuu ${fi(s.Rs * I * I)} wattia.`} />
      <Slider label="Kuorman resistanssi" sym="R" unit="Ω" value={s.R} min={0} max={4} step={0.1} digits={1} disabled={!known} onLive={(R) => set({ R }, true)} onDone={(R) => set({ R, hit: s.hit || R === 0 })} />
      <Readings
        items={[
          { label: 'Virta', value: `${fi(I, 1)} A`, tone: 'i' },
          { label: 'Napajännite', value: `${fi(terminal(s.E, s.Rs, I), 1)} V`, tone: 'v' },
          { label: 'Teho kuormassa', value: `${fi(s.R * I * I)} W` },
          { label: 'Teho akun sisällä', value: `${fi(s.Rs * I * I)} W`, tone: s.Rs * I * I > 200 ? 'bad' : undefined },
        ]}
      />
    </>
  )
}
const short = step<Short>({
  text: 'Kuvassa on porakoneen akku ja kuorma. Jos navat yhdistetään paksulla johdolla, kuorman resistanssi on melkein nolla. Tämä on [[oikosulku]]. Laske ensin, kokeile sitten.',
  start: { E: 18, Rs: 0.2, R: 4, hit: false, guess: '', I: '', P: '' },
  tasks: [
    {
      text: 'Ennusta: navat yhdistetään johdolla. Missä energia muuttuu lämmöksi?',
      key: 'guess',
      options: [
        ['wire', 'johdossa'],
        ['inside', 'akun sisällä'],
        ['none', 'Ei missään: johdon resistanssi on nolla.'],
      ],
      lock: (s) => s.hit,
    },
    { text: 'Laske virta oikosulussa.', key: 'I', unit: 'A' },
    { text: 'Laske lämpöteho akun sisällä.', key: 'P', unit: 'W' },
    { text: 'Pienennä kuorman resistanssi nollaan ja tarkista.', done: (s) => s.hit },
  ],
  Scene: ShortScene,
  hint: 'Kun R = 0, piirissä on vain akun sisäinen resistanssi. Virta on E/Rₛ ja teho on RₛI².',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    const I = s.E / s.Rs
    const P = s.Rs * I * I
    return (
      first(
        wrongNumber(s.I, I, I * 0.02, {
          at: 'I',
          unit: 'A',
          empty: 'Mikä resistanssi piirissä on vielä, kun R = 0?',
          far: `Virta on ${fi(s.E, 1)} V jaettuna sisäisellä resistanssilla ${fi(s.Rs, 2)} Ω.`,
          usual: [
            [s.E / (s.R + s.Rs), 'Tämä on virta, kun kuorma on vielä mukana. Oikosulussa R = 0.', 0.2],
            [s.E * s.Rs, 'Jaa, älä kerro.', 0.1],
          ],
        }),
        wrongNumber(s.P, P, P * 0.03, {
          at: 'P',
          unit: 'W',
          empty: 'Laske P = RₛI².',
          far: `Korota virta ${fi(I)} A toiseen potenssiin ja kerro resistanssilla ${fi(s.Rs, 2)} Ω.`,
          usual: [
            [s.Rs * I, 'Unohdit neliön: P = RₛI².', 1],
            [(s.Rs * I) ** 2, 'Korota vain virta toiseen potenssiin.', 5],
          ],
        }),
        !s.hit && { ok: false, say: 'Laskit oikein. Pienennä nyt resistanssi nollaan ja katso, missä hehkuu.' },
      ) ?? { ok: true, say: `Virta on ${fi(I)} A ja koko teho ${fi(P)} W jää akun sisään. Akku kuumenee hyvin nopeasti.${s.guess === 'inside' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'inside', R: 0, hit: true, I: fi(s.E / s.Rs, 1), P: fi(s.E ** 2 / s.Rs) }),
  vary: (n) => [{ E: 14.4, Rs: 0.18 }, { E: 10.8, Rs: 0.12 }, { E: 18, Rs: 0.25 }][(n - 1) % 3],
  after: (s) =>
    `$$I=\\frac{E}{R_s}=\\frac{${tex(s.E, 1)}\\ \\mathrm V}{${tex(s.Rs, 2)}\\ \\Omega}=${tex(s.E / s.Rs)}\\ \\mathrm A$$\n\n$$P=R_sI^2\\approx${tex(s.E ** 2 / s.Rs)}\\ \\mathrm W$$\n\nTällainen teho on tavallisesti lämpöpatterissa tai vedenkeittimessä. Pieni akku voi syttyä palamaan. Siksi hyvässä akussa on suojapiiri, joka katkaisee virran.\n\nTavallisessa käytössä kuorman resistanssi on paljon suurempi kuin $R_s$. Silloin melkein kaikki teho menee laitteeseen.\n\nÄlä pidä irtonaista paristoa taskussa avainten kanssa.`,
  limits: { E: [7, 24], Rs: [0.1, 0.4], R: [0, 4] },
})

// ------------------------------------------------------------------ 4 · against the battery
type Charge = { E: number; Rs: number; want: number; U: number; zero: boolean; there: boolean; guess: string; V: string; P: string }
function ChargeScene({ s, set, solved }: SceneProps<Charge>) {
  const V = chargerFor(s.want, s.E, s.Rs)
  const known = solved || about(num(s.V, 'V'), V, 0.002)
  const I = charging(s.U, s.E, s.Rs)
  const low = s.E - 3
  const told = !!s.guess || solved
  const done = (U: number) => {
    const i = charging(U, s.E, s.Rs)
    set({ U, zero: s.zero || Math.abs(i) < 0.05, there: s.there || Math.abs(i - s.want) < 0.05 })
  }
  return (
    <>
      <ChargeBoard U={s.U} E={s.E} Rs={s.Rs} quiet={!told} label={`Laturin plusnapa on akun plusnavassa. Laturin jännite on ${fi(s.U, 1)} volttia. ${!told ? '' : Math.abs(I) < 0.05 ? 'Virtaa ei kulje' : I > 0 ? 'Virta kulkee akkuun' : 'Virta kulkee akusta laturiin'}.`} />
      <Slider label="Laturin jännite" sym="U" unit="V" value={s.U} min={low} max={known ? s.E + 3 : s.E + 0.4} step={0.1} digits={1} disabled={!s.guess || solved} onLive={(U) => set({ U }, true)} onDone={done} />
      <Readings
        items={[
          { label: 'Virta', value: told ? `${fi(Math.abs(I), 1)} A` : '? A', tone: 'i' },
          { label: 'Suunta', value: !told ? '?' : Math.abs(I) < 0.05 ? 'ei virtaa' : I > 0 ? 'akkuun' : 'akusta pois' },
        ]}
      />
      <Fixed items={[`haluttu latausvirta ${fi(s.want, 1)} A`, ...(known ? [] : ['laturi on lukittu, kunnes lasket jännitteen'])]} />
    </>
  )
}
const charge = step<Charge>({
  text: 'Lataat sähköpyörän akkua. Laturin plusnapa on akun plusnavassa, joten laturi ja akku työntävät virtaa **toisiaan vastaan**. Suurempi jännite voittaa.',
  start: { E: 36, Rs: 0.25, want: 4, U: 34.5, zero: false, there: false, guess: '', V: '', P: '' },
  tasks: [
    {
      text: 'Ennusta: laturin jännite on pienempi kuin akun lähdejännite. Mitä tapahtuu?',
      key: 'guess',
      options: [
        ['slow', 'Akku latautuu hitaasti.'],
        ['none', 'Virta ei kulje.'],
        ['back', 'Akku purkautuu laturiin.'],
      ],
      lock: (s) => s.zero,
    },
    { text: 'Nosta laturin jännitettä. Etsi jännite, jolla virta on nolla.', done: (s) => s.zero },
    { text: 'Laske, kuinka suuri jännite tarvitaan haluttuun latausvirtaan.', key: 'V', unit: 'V' },
    { text: 'Aseta laturiin tämä jännite.', done: (s) => s.there },
    { text: 'Laske teho, joka lämmittää akkua latauksen aikana.', key: 'P', unit: 'W' },
  ],
  Scene: ChargeScene,
  hint: 'Laturin pitää voittaa akun lähdejännite ja lisäksi sisäinen resistanssi: U = E + RₛI.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.zero) return { ok: false, say: 'Seuraa virran suuntaa. Millä jännitteellä se kääntyy?' }
    const V = chargerFor(s.want, s.E, s.Rs)
    const P = s.Rs * s.want ** 2
    return (
      first(
        wrongNumber(s.V, V, 0.06, {
          at: 'V',
          unit: 'V',
          empty: 'Laske U = E + RₛI.',
          far: `Lähdejännite on ${fi(s.E, 1)} V. Sisäinen resistanssi tarvitsee lisäksi ${fi(s.Rs, 2)} Ω · ${fi(s.want, 1)} A.`,
          usual: [
            [s.E - s.Rs * s.want, 'Näin lasket, kun akku antaa virtaa. Nyt virta työnnetään akkuun.', 0.06],
            [s.Rs * s.want, 'Tämä on vain sisäisen resistanssin osa. Lisää lähdejännite.', 0.06],
            [s.E, 'Tällä jännitteellä virta on nolla.', 0.04],
          ],
        }),
        !s.there && { ok: false, say: 'Laskit oikein. Aseta nyt laturiin tämä jännite ja katso virtaa.' },
        wrongNumber(s.P, P, P * 0.03, {
          at: 'P',
          unit: 'W',
          empty: 'Lämpöä syntyy sisäisessä resistanssissa: P = RₛI².',
          far: `Laske ${fi(s.Rs, 2)} Ω · (${fi(s.want, 1)} A)².`,
          usual: [
            [V * s.want, 'Tämä on laturin koko teho. Suurin osa varastoituu akkuun. Kuinka paljon jää sisäiseen resistanssiin?', 2],
            [s.E * s.want, 'Tämä teho varastoituu akkuun. Kysytään lämpöä.', 1.5],
            [s.Rs * s.want, 'Unohdit neliön: P = RₛI².', 0.02],
          ],
        }),
      ) ?? { ok: true, say: `Laturin jännite on ${fi(V, 1)} V. Lämmöksi muuttuu ${fi(P, 1)} W, ja ${fi(s.E * s.want)} W varastoituu akkuun.${s.guess === 'back' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => {
    const V = chargerFor(s.want, s.E, s.Rs)
    return { ...s, guess: s.guess || 'back', zero: true, there: true, U: V, V: fi(V, 1), P: fi(s.Rs * s.want ** 2, 2) }
  },
  vary: (n) => [{ E: 48, Rs: 0.4, want: 3, U: 46.5 }, { E: 24, Rs: 0.2, want: 6, U: 22.5 }, { E: 36, Rs: 0.3, want: 5, U: 34.5 }][(n - 1) % 3],
  after: (s) => {
    const V = chargerFor(s.want, s.E, s.Rs)
    return `Kierrä silmukka: laturi nostaa potentiaalia, akku ja sen sisäinen resistanssi laskevat sitä.\n\n$$U_{\\text{laturi}}=E+R_sI$$\n\n$$U=${tex(s.E, 1)}\\ \\mathrm V+${tex(s.Rs, 2)}\\ \\Omega\\cdot${tex(s.want, 1)}\\ \\mathrm A=${tex(V, 1)}\\ \\mathrm V$$\n\nLaturin teho jakautuu kahtia:\n\n- ${fi(s.E * s.want)} W varastoituu akkuun: $P=EI$\n- ${fi(s.Rs * s.want ** 2, 1)} W lämmittää akkua: $P=R_sI^2$\n\nKun akku täyttyy, sen lähdejännite kasvaa. Virta pienenee, ja viimeiset prosentit latautuvat hitaasti.\n\nOikeassa laturissa on osa, joka päästää virran vain yhteen suuntaan. Siksi akku ei purkaudu laturiin.`
  },
  limits: { E: [20, 50], Rs: [0.1, 0.6], want: [2, 8], U: [17, 53] },
})

// ------------------------------------------------------------------ 5 · how long it lasts
type Ride = { Ah: number; U: number; I: number; ran: boolean; Wh: string; h: string; more: string }
const KMH = 22
function RideScene({ s, set, solved }: SceneProps<Ride>) {
  const right = lasting(s.Ah, s.I)
  const known = solved || (about(num(s.h, 'h'), right, 0.03) && about(num(s.Wh, 'Wh'), energyOf(s.Ah, s.U), 0.02))
  const run = useRun({ end: right, rate: right / 8, onEnd: () => set({ ran: true }) })
  const left = Math.max(0, 1 - run.t / right)
  return (
    <>
      <BikeView charge={left} x={(run.t / right) * 64} on={left > 0} label={`Sähköpyörä. Akussa on varausta jäljellä ${fi(left * 100)} prosenttia.`} />
      <RunBar run={{ ...run, rate: (run.rate * 8) / right, setRate: (r) => run.setRate((r * right) / 8) }} unit="h" speak="tuntia" digits={2} step={0.02} disabled={!known} />
      <Readings
        items={[
          { label: 'Varausta jäljellä', value: `${fi(left * s.Ah, 1)} Ah`, tone: left < 0.21 ? 'bad' : undefined },
          { label: 'Matka', value: `${fi(run.t * KMH, 1)} km` },
        ]}
      />
      <Fixed items={[`akku: ${fi(s.U)} V, ${fi(s.Ah)} Ah`, `moottorin virta ${fi(s.I, 1)} A`, `nopeus ${KMH} km/h`]} />
    </>
  )
}
const ride = step<Ride>({
  text: '[[akku|Akun]] [[kapasiteetti]] kertoo, kuinka paljon varausta akku antaa. 14 ampeerituntia (Ah) tarkoittaa: 14 A yhden tunnin ajan tai 1 A 14 tunnin ajan. Kuinka pitkälle pääset sähköpyörällä?',
  start: { Ah: 14, U: 36, I: 5.6, ran: false, Wh: '', h: '', more: '' },
  tasks: [
    { text: 'Laske akun energia. Arvot ovat kuvan alla.', key: 'Wh', unit: 'Wh' },
    { text: 'Laske, kuinka kauan akku kestää.', key: 'h', unit: 'h' },
    { text: 'Aja, kunnes akku on tyhjä.', done: (s) => s.ran },
    {
      text: 'Vastatuulessa moottori ottaa kaksinkertaisen virran. Mitä ajalle tapahtuu?',
      key: 'more',
      options: [
        ['half', 'Se puolittuu.'],
        ['same', 'Se pysyy samana.'],
        ['quarter', 'Se pienenee neljäsosaan.'],
      ],
    },
  ],
  Scene: RideScene,
  hint: 'Energia on varaus kertaa jännite. Aika on varaus jaettuna virralla.',
  check: (s) => {
    const [Wh, h] = [energyOf(s.Ah, s.U), lasting(s.Ah, s.I)]
    return (
      first(
        wrongNumber(s.Wh, Wh, Wh * 0.02, {
          at: 'Wh',
          unit: 'Wh',
          empty: 'Laske energia: varaus kertaa jännite.',
          far: `Kerro ${fi(s.Ah)} Ah ja ${fi(s.U)} V. Tulos on wattitunteina.`,
          usual: [
            [Wh * 3600, 'Tämä on jouleina. Vastaa wattitunteina.', Wh * 100],
            [s.Ah * s.I, 'Tarvitset jännitteen, et virtaa.', 1],
            [s.U * s.I, 'Tämä on moottorin teho. Energia on varaus kertaa jännite.', 3],
          ],
        }),
        wrongNumber(s.h, h, h * 0.03, {
          at: 'h',
          unit: 'h',
          empty: 'Laske t = Q/I.',
          far: `Akussa on ${fi(s.Ah)} Ah. Virta on ${fi(s.I, 1)} A. Kuinka monta tuntia se riittää?`,
          usual: [
            [s.Ah * s.I, 'Jaa, älä kerro.', 1],
            [s.I / s.Ah, 'Jaoit väärin päin.', 0.02],
          ],
        }),
        !s.ran && { ok: false, say: 'Laskit oikein. Aja nyt, kunnes akku on tyhjä.' },
        wrongChoice(s.more, 'half', { at: 'more', empty: 'Varaus on sama. Mitä kaava t = Q/I kertoo?', wrong: { same: 'Varaus loppuu nopeammin, kun virta on suurempi.', quarter: 'Kaavassa t = Q/I virta ei ole neliössä.' } }),
      ) ?? { ok: true, say: `Akussa on ${fi(Wh)} Wh energiaa. Se riittää ${fi(h, 1)} tuntia ja noin ${fi(h * KMH)} kilometriä.` }
    )
  },
  solve: (s) => ({ ...s, Wh: fi(energyOf(s.Ah, s.U)), h: fi(lasting(s.Ah, s.I), 2), ran: true, more: 'half' }),
  vary: (n) => [{ Ah: 10, I: 4 }, { Ah: 17, I: 6.8 }, { Ah: 12, I: 7.5 }][(n - 1) % 3],
  after: (s) =>
    `$$E_{\\text{akku}}=QU=${tex(s.Ah)}\\ \\mathrm{Ah}\\cdot${tex(s.U)}\\ \\mathrm V=${tex(energyOf(s.Ah, s.U))}\\ \\mathrm{Wh}$$\n\n$$t=\\frac QI=\\frac{${tex(s.Ah)}\\ \\mathrm{Ah}}{${tex(s.I, 1)}\\ \\mathrm A}=${tex(lasting(s.Ah, s.I), 1)}\\ \\mathrm h$$\n\nAmpeeritunti on **varauksen** yksikkö: $1\\ \\mathrm{Ah}=1\\ \\mathrm A\\cdot3600\\ \\mathrm s=3600\\ \\mathrm C$. Wattitunti on energian yksikkö: $1\\ \\mathrm{Wh}=3600\\ \\mathrm J$.\n\nVertaa akkuja energian avulla, ei vain ampeerituntien. Kahdella akulla voi olla sama kapasiteetti mutta eri jännite.`,
  limits: { Ah: [8, 20], U: [36, 36], I: [3, 9] },
})

// ------------------------------------------------------------------ everything free
type Free = { n: number; way: string; R: number }
const CELL = { E: 1.5, Rs: 0.4, Ah: 2.5 }
function FreeScene({ s, set }: SceneProps<Free>) {
  const p = packOf(s.n, s.way as Way, CELL)
  const I = currentOf(p.E, p.Rs, s.R)
  const U = terminal(p.E, p.Rs, I)
  return (
    <>
      <CellsView n={s.n} way={s.way as Way} light={shine(U, 3)} label={`${s.n} paristoa ${s.way === 'series' ? 'sarjassa' : 'rinnan'} ja lamppu.`} />
      <div className="sim-row spread">
        <Toggle
          label="Kytkentä"
          value={s.way}
          options={[
            ['series', 'sarjaan'],
            ['parallel', 'rinnan'],
          ]}
          onPick={(way) => set({ way })}
        />
        <Toggle label="Paristoja" value={String(s.n)} options={['1', '2', '3', '4'].map((n) => [n, n] as [string, string])} onPick={(n) => set({ n: Number(n) })} />
      </div>
      <Slider label="Lampun resistanssi" sym="R" unit="Ω" value={s.R} min={2} max={20} step={0.5} digits={1} {...moves(set, 'R')} />
      <Readings
        items={[
          { label: 'Lähdejännite', value: `${fi(p.E, 1)} V` },
          { label: 'Napajännite', value: `${fi(U, 2)} V`, tone: 'v' },
          { label: 'Virta', value: `${fi(I, 2)} A`, tone: 'i' },
          { label: 'Kestää', value: `${fi(lasting(p.Ah, I), 1)} h` },
        ]}
      />
      <Fixed items={['yksi paristo: 1,5 V, 0,4 Ω, 2,5 Ah', 'lamppu on tehty 3 voltille']} />
    </>
  )
}

export default {
  terms: TERMS['fy6-akku'],
  steps: { valot: lights, suora: line, oikosulku: short, lataus: charge, kesto: ride },
  free: {
    text: 'Kytke paristoja sarjaan ja rinnan. Milloin lamppu palaa kirkkaasti? Milloin paristot kestävät kauan?',
    start: { n: 2, way: 'series', R: 6 },
    Scene: FreeScene,
  },
  remember: [
    'Akku antaa virtaa: $U=E-R_sI$. Akkua ladataan: $U=E+R_sI$.',
    'Kuvaajassa $U$ virran funktiona suora alkaa kohdasta $E$. Kulmakerroin on $-R_s$.',
    'Oikosulussa vain $R_s$ rajoittaa virtaa: $I=\\frac{E}{R_s}$.',
    '$Q=It$ ja $1\\ \\mathrm{Ah}=3600\\ \\mathrm C$. Akun energia on $QU$.',
    'Sarjaan: lähdejännitteet lasketaan yhteen. Rinnan: sama jännite, mutta paristot kestävät pidempään.',
  ],
  limits: 'Lähdejännite ja sisäinen resistanssi pysyvät samoina. Oikeasti lähdejännite pienenee, kun akku tyhjenee, ja sisäinen resistanssi kasvaa kylmässä ja vanhassa akussa.',
} satisfies Lesson
