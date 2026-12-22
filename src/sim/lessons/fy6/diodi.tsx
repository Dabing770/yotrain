import { about, fi, near, num, tex } from '../../format'
import { bestLoad, inLoop, led, ledAt, lowest, onLoad, panelCurrent, rectified, resistorFor, SILICON, source, through, wavelength, type Panel } from '../../physics/diode'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, moves, Readings, RunBar, Slider, Toggle } from '../../player/Controls'
import { curve, Plot, Stage } from '../../player/Svg'
import { useRun } from '../../player/useRun'
import { MeasurePlot, Record, type Point } from '../../scenes/bench'
import { BranchesView, brightness, HUES, JunctionView, LoopView, milli, PanelView } from '../../scenes/diode'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

// ------------------------------------------------------------------ 1 · one way only
type Way = { plus: string; seen: string[]; guess: string; why: string; branch: number; lamps: string }
const BRANCHES: number[][] = [
  [1, -1, 1],
  [-1, 1, 1],
  [1, 1, -1],
]
const litOf = (n: number) => (BRANCHES[n] ?? BRANCHES[0]).flatMap((k, i) => (k > 0 ? [i + 1] : [])).join('')
function WayScene({ s, set, solved }: SceneProps<Way>) {
  const plus = s.plus === 'n' ? 'n' : 'p'
  const run = useRun({ end: 6, onEnd: () => set({ seen: [...new Set([...s.seen, plus])] }) })
  return (
    <>
      <JunctionView plus={plus} t={run.t} label={`Diodi: vasemmalla p-puoli, oikealla n-puoli. Pariston plusnapa on ${plus}-puolella. ${run.t > 0.3 ? (plus === 'p' ? 'Lamppu palaa.' : 'Lamppu ei pala.') : ''}`} />
      <RunBar run={run} digits={1} disabled={!s.guess} />
      <div className="sim-row spread">
        <Toggle
          label="Pariston plusnapa"
          value={plus}
          options={[
            ['p', 'plus p-puolella'],
            ['n', 'plus n-puolella'],
          ]}
          disabled={!s.guess || solved}
          onPick={(v) => {
            run.seek(0)
            set({ plus: v })
          }}
        />
      </div>
      <Fixed items={['rengas: aukko', 'täysi pallo: elektroni']} />
      {(solved || s.seen.length > 1) && (
        <>
          <BranchesView dirs={BRANCHES[s.branch] ?? BRANCHES[0]} show={solved} label="Paristo ja kolme lamppua rinnakkain. Jokaisen lampun kanssa sarjassa on diodi. Diodien suunnat ovat erilaiset." />
          <p className="sim-caption">Kolmio näyttää, mihin suuntaan diodi päästää virran.</p>
        </>
      )}
    </>
  )
}
const way = step<Way>({
  text: '[[puolijohde|Puolijohteen]] p-puolella on [[aukko|aukkoja]]: elektroneja puuttuu, ja aukko toimii kuin positiivinen varaus. n-puolella on ylimääräisiä elektroneja. Näiden liitos on [[diodi]].',
  start: { plus: 'p', seen: [], guess: '', why: '', branch: 0, lamps: '' },
  tasks: [
    {
      text: 'Ennusta: milloin lamppu palaa?',
      key: 'guess',
      options: [
        ['p', 'kun plus on p-puolella'],
        ['n', 'kun plus on n-puolella'],
        ['both', 'molemmissa tapauksissa'],
      ],
      lock: (s) => s.seen.length > 1,
    },
    { text: 'Aja koe loppuun molemmilla kytkennöillä.', done: (s) => s.seen.length > 1 },
    {
      text: 'Miksi virta ei kulje, kun plusnapa on n-puolella?',
      key: 'why',
      options: [
        ['empty', 'Elektronit loppuvat.'],
        ['away', 'Aukot ja elektronit siirtyvät pois rajalta.'],
        ['weak', 'Pariston jännite pienenee.'],
      ],
    },
    {
      text: 'Alemmassa kuvassa on kolme lamppua. Mitkä niistä palavat?',
      key: 'lamps',
      options: [
        ['12', '1 ja 2'],
        ['13', '1 ja 3'],
        ['23', '2 ja 3'],
        ['123', 'kaikki'],
      ],
      when: (s) => s.seen.length > 1,
    },
  ],
  Scene: WayScene,
  hint: 'Plusnapa hylkii aukkoja ja vetää elektroneja. Merkin kolmio on kuin nuoli: virta kulkee siihen suuntaan. Virta lähtee pariston plusnavasta.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (s.seen.length < 2) return { ok: false, say: `Aja koe loppuun myös niin, että plusnapa on ${s.seen.includes('p') ? 'n' : 'p'}-puolella.` }
    const right = litOf(s.branch)
    const blocked = (BRANCHES[s.branch] ?? BRANCHES[0]).findIndex((k) => k < 0) + 1
    return (
      first(
        wrongChoice(s.why, 'away', { at: 'why', empty: 'Katso rajaa, kun plusnapa on n-puolella. Mihin aukot ja elektronit liikkuvat?', wrong: { empty: 'Elektroneja on yhä n-puolella. Missä kohdassa niitä ei enää ole?', weak: 'Paristo on sama kuin ennen. Katso, mitä rajan lähellä tapahtuu.' } }),
        wrongChoice(s.lamps, right, {
          at: 'lamps',
          empty: 'Seuraa virtaa plusnavasta ylös ja sitten jokaista haaraa alas.',
          wrong: Object.fromEntries(['12', '13', '23', '123'].filter((k) => k !== right).map((k) => [k, k.includes(String(blocked)) ? `Virta kulkee haaroissa ylhäältä alas. Mihin suuntaan kolmio ${blocked} näyttää?` : 'Yksi kolmio näyttää väärään suuntaan. Kumpi muista haaroista vielä johtaa?'])),
        }),
      ) ?? { ok: true, say: `Diodi päästää virran vain p-puolelta n-puolelle. Lamppu ${blocked} ei pala.${s.guess === 'p' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'p', seen: ['p', 'n'], why: 'away', lamps: litOf(s.branch) }),
  vary: (n) => [{ branch: 1 }, { branch: 2 }, { branch: 1, plus: 'n' }][(n - 1) % 3],
  after:
    '**[[myötäsuunta|Myötäsuunta]]:** plusnapa on p-puolella. Aukot ja elektronit kohtaavat rajalla, ja virta kulkee. Tätä suuntaa kutsutaan myös päästösuunnaksi.\n\n**[[estosuunta|Estosuunta]]:** plusnapa on n-puolella. Aukot ja elektronit siirtyvät pois rajalta. Väliin jää **tyhjennysalue**, jossa ei ole liikkuvia varauksia. Virta ei kulje.\n\nPii ei itse johda hyvin. Siihen lisätään hyvin vähän toista ainetta: fosfori antaa ylimääräisiä elektroneja (n-tyyppi) ja boori aukkoja (p-tyyppi).',
  limits: { branch: [0, 2] },
})

// ------------------------------------------------------------------ 2 · the threshold
type Knee = { U: number; list: Point[]; guess: string; Ut: string; at: number; P: string }
const mA = (U: number) => through(SILICON, U) * 1000
const milliwatts = (U: number) => U * mA(U)
const enough = (list: Point[]) => list.length >= 6 && list.some((p) => p.U <= 0.5) && list.filter((p) => p.U >= 0.7).length >= 3
function KneeScene({ s, set, solved }: SceneProps<Knee>) {
  const I = mA(s.U)
  return (
    <>
      <LoopView E={`${fi(s.U, 2)} V`} flow={I / 60} I={`${fi(I, I < 9.95 ? 1 : 0)} mA`} U={`${fi(s.U, 2)} V`} label={`Piirissä on säädettävä jännitelähde ja piidiodi myötäsuunnassa. Jännite on ${fi(s.U, 2)} volttia ja virta ${fi(I, 1)} milliampeeria.`} />
      <Slider label="Lähteen jännite" sym="U" unit="V" value={s.U} min={0} max={0.8} step={0.02} digits={2} disabled={solved || !s.guess} onLive={(U) => set({ U }, true)} onDone={(U) => set({ U })} />
      <Record by="U" list={s.list} now={{ U: s.U, I }} set={(list) => set({ list })} disabled={solved || !s.guess} />
      <MeasurePlot
        x={{ max: 0.9, sym: 'U', unit: 'V', ticks: [0, 0.2, 0.4, 0.6, 0.8], digits: 1 }}
        y={{ max: 80, sym: 'I', unit: 'mA' }}
        points={s.list.map((p) => [p.U, p.I] as [number, number])}
        height={240}
        label={`Kuvaaja: diodin virta jännitteen funktiona. Mittauksia on ${s.list.length}.`}
      >
        {(X, Y) => (solved || enough(s.list)) && <path className="line other" d={curve(mA, 0, 0.815, X, Y, 160)} />}
      </MeasurePlot>
      <Fixed items={['piidiodi, myötäsuunta', `tehon mittaus: U = ${fi(s.at, 2)} V`]} />
    </>
  )
}
const knee = step<Knee>({
  text: 'Vastuksen kuvaaja on suora. Millainen on diodin kuvaaja? Nosta jännitettä pienin askelin ja mittaa virta. Jännite, jolla virta alkaa kulkea, on [[kynnysjännite]].',
  start: { U: 0, list: [], guess: '', Ut: '', at: 0.76, P: '' },
  tasks: [
    {
      text: 'Ennusta: nostat jännitettä nollasta. Miten virta muuttuu?',
      key: 'guess',
      options: [
        ['line', 'Se kasvaa tasaisesti.'],
        ['late', 'Se on ensin nolla ja kasvaa sitten nopeasti.'],
        ['early', 'Se kasvaa ensin nopeasti ja sitten hitaasti.'],
      ],
      lock: (s) => s.list.length > 2,
    },
    { text: 'Tallenna ainakin kuusi mittausta. Mittaa tiheästi siellä, missä virta kasvaa.', done: (s) => enough(s.list) },
    { text: 'Arvioi kynnysjännite.', key: 'Ut', unit: 'V' },
    { text: 'Säädä jännite, joka on kuvan alla. Laske diodin teho.', key: 'P', unit: 'mW' },
  ],
  Scene: KneeScene,
  hint: 'Kynnysjännite: missä kohdassa kuvaaja lähtee nousemaan? Teho on P = UI.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!enough(s.list)) return { ok: false, say: s.list.length < 6 ? `Mittauksia on ${s.list.length}. Tallenna ainakin kuusi.` : !s.list.some((p) => p.U <= 0.5) ? 'Tee mittaus myös pienellä jännitteellä.' : 'Virta kasvaa vasta lopussa. Tee ainakin kolme mittausta välillä 0,70 V – 0,80 V.' }
    const P = milliwatts(s.at)
    return (
      first(
        wrongNumber(s.Ut, 0.7, 0.045, {
          at: 'Ut',
          unit: 'V',
          empty: 'Katso kuvaajaa: missä virta alkaa kasvaa?',
          far: 'Kynnysjännite on vaaka-akselilla. Virta on siihen asti melkein nolla.',
          usual: [
            [0.8, 'Tällä jännitteellä virta on jo suuri. Missä se alkoi kasvaa?', 0.04],
            [0.6, 'Tällä jännitteellä virta on vielä nolla. Katso vähän pitemmälle.', 0.045],
          ],
        }),
        wrongNumber(s.P, P, P * 0.05, {
          at: 'P',
          unit: 'mW',
          empty: `Säädä ${fi(s.at, 2)} V, lue virta ja laske P = UI.`,
          far: `Virta on ${fi(mA(s.at))} mA. Kerro se jännitteellä ${fi(s.at, 2)} V.`,
          usual: [
            [mA(s.at), 'Tämä on virta. Kerro se vielä jännitteellä.', P * 0.03],
            [P / 1000, 'Tämä on watteina. Kysytty yksikkö on milliwatti.', P / 15000],
          ],
        }),
      ) ?? { ok: true, say: `Virta alkaa kulkea, kun jännite on noin 0,7 V. Teho on ${fi(P)} mW.${s.guess === 'late' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'late', U: s.at, list: [0.2, 0.5, 0.66, 0.7, 0.72, 0.74, 0.76, 0.8].map((U) => ({ U, I: mA(U) })), Ut: '0,70', P: fi(milliwatts(s.at)) }),
  vary: (n) => [{ at: 0.78 }, { at: 0.74 }, { at: 0.72 }][(n - 1) % 3],
  after: (s) =>
    `$$P=UI=${tex(s.at, 2)}\\ \\mathrm V\\cdot${tex(mA(s.at))}\\ \\mathrm{mA}\\approx${tex(milliwatts(s.at))}\\ \\mathrm{mW}$$\n\nDiodi **ei noudata Ohmin lakia**: kuvaaja ei ole suora. Kynnysjännitteen jälkeen pieni jännitteen kasvu muuttaa virtaa paljon. Esimerkiksi 0,72 V antaa ${fi(mA(0.72))} mA ja 0,80 V jo ${fi(mA(0.8))} mA.\n\nMyötäsuunnassa piidiodin jännite on tavallisesti noin 0,7 V. Voit käyttää tätä arvoa, kun lasket virtapiirejä.`,
  limits: { U: [0, 0.8], at: [0.71, 0.8] },
})

// ------------------------------------------------------------------ 3 · the colour of a LED
type Colour = { pick: string; U: number; cam: boolean; found: { [k: string]: number }; guess: string; ir: number; nm: string; saw: boolean }
const LEDS: { [k: string]: { name: string; Ut: number } } = { red: { name: 'punainen', Ut: 1.9 }, green: { name: 'vihreä', Ut: 2.4 }, blue: { name: 'sininen', Ut: 2.7 } }
const THREE = Object.keys(LEDS)
const startsAt = (s: Pick<Colour, 'pick' | 'ir'>) => LEDS[s.pick]?.Ut ?? s.ir
const nano = (U: number) => wavelength(U) * 1e9
const found = (s: Colour) => THREE.every((k) => near(s.found[k] ?? 0, LEDS[k].Ut, 0.04))
function ColourScene({ s, set, solved }: SceneProps<Colour>) {
  const I = through(led(startsAt(s)), s.U)
  const glow = brightness(I * 1000)
  const infra = !(s.pick in LEDS)
  const hue = infra ? HUES.infra : HUES[s.pick as keyof typeof HUES]
  const settle = (U: number) => {
    const mine = brightness(through(led(startsAt(s)), U) * 1000) > 0
    if (infra) return set({ U })
    const best = s.found[s.pick]
    set({ U, found: mine && (!best || U < best) ? { ...s.found, [s.pick]: U } : s.found })
  }
  const pick = (v: string) => set({ pick: v, U: 0, cam: false })
  return (
    <>
      <LoopView
        E={`${fi(s.U, 1)} V`}
        hue={infra ? '#8a8f98' : hue}
        glow={glow}
        seen={infra ? (s.cam ? HUES.infra : null) : undefined}
        flow={I / 0.04}
        I={milli(I)}
        label={`Piirissä on säädettävä jännitelähde ja led: ${infra ? 'kaukosäätimen led' : LEDS[s.pick].name}. Jännite on ${fi(s.U, 1)} volttia. ${glow === 0 ? 'Led on pimeä.' : infra && !s.cam ? 'Virta kulkee, mutta valoa ei näy.' : 'Led valaisee.'}`}
      />
      <div className="sim-row spread">
        <Toggle label="Led" value={s.pick} options={[...THREE.map((k) => [k, LEDS[k].name] as [string, string]), ...(solved || (found(s) && about(num(s.nm, 'nm'), nano(s.ir), 0.03)) ? [['infra', 'säädin'] as [string, string]] : [])]} disabled={!s.guess} onPick={pick} />
      </div>
      <Slider label="Lähteen jännite" sym="U" unit="V" value={s.U} min={0} max={3.2} step={0.1} digits={1} disabled={!s.guess} onLive={(U) => set({ U }, true)} onDone={settle} />
      {infra && (
        <div className="sim-row spread">
          <Toggle
            label="Katso lediä"
            value={s.cam ? 'cam' : 'eye'}
            options={[
              ['eye', 'silmällä'],
              ['cam', 'puhelimen kameralla'],
            ]}
            onPick={(v) => set({ cam: v === 'cam', saw: s.saw || (v === 'cam' && glow > 0) })}
          />
        </div>
      )}
      <Readings items={THREE.map((k) => ({ label: LEDS[k].name, value: s.found[k] ? `${fi(s.found[k], 1)} V` : '–' }))} />
      <Fixed items={[`kaukosäätimen led: ${fi(s.ir, 2)} V`, 'h = 6,63 · 10⁻³⁴ Js', 'c = 3,00 · 10⁸ m/s', 'e = 1,60 · 10⁻¹⁹ C']} />
    </>
  )
}
const colour = step<Colour>({
  text: 'Ledissä elektroni ja aukko yhdistyvät, ja energia lähtee valona. Yksi elektroni antaa yhden **fotonin** eli pienen paketin valoa: $eU\\approx\\frac{hc}\\lambda$. Taulukko muistaa pienimmän jännitteen, jolla näit valon.',
  start: { pick: 'red', U: 0, cam: false, found: { red: 0, green: 0, blue: 0 }, guess: '', ir: 1.3, nm: '', saw: false },
  tasks: [
    {
      text: 'Ennusta: mikä led tarvitsee suurimman jännitteen?',
      key: 'guess',
      options: [
        ['red', 'punainen'],
        ['green', 'vihreä'],
        ['blue', 'sininen'],
      ],
      lock: (s) => THREE.filter((k) => s.found[k] > 0).length > 1,
    },
    { text: 'Etsi jokaiselle ledille pienin jännite, jolla se valaisee.', done: found },
    { text: 'Kaukosäätimessäkin on led. Sen kynnysjännite on kuvan alla. Laske valon aallonpituus.', key: 'nm', unit: 'nm' },
    { text: 'Valitse kaukosäätimen led ja sytytä se. Katso sitä silmällä ja sitten kameralla.', done: (s) => s.saw },
  ],
  Scene: ColourScene,
  hint: 'Nosta jännitettä 0,1 V kerrallaan. Aallonpituus on λ = hc/(eU). 1 nm = 10⁻⁹ m. Silmä näkee noin 400–700 nm.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!found(s)) {
      const k = THREE.find((c) => !near(s.found[c] ?? 0, LEDS[c].Ut, 0.04))!
      return { ok: false, say: s.found[k] ? `Pienikin valo riittää. Etsi vielä pienempi jännite, jolla ${LEDS[k].name} led valaisee.` : `Valitse ${LEDS[k].name} led ja nosta jännitettä, kunnes se valaisee.` }
    }
    const nm = nano(s.ir)
    return (
      first(
        wrongNumber(s.nm, nm, nm * 0.02, {
          at: 'nm',
          unit: 'nm',
          empty: 'Ratkaise λ kaavasta eU = hc/λ.',
          far: `Laske 6,63 · 10⁻³⁴ · 3,00 · 10⁸ : (1,60 · 10⁻¹⁹ · ${fi(s.ir, 2)}). Muunna nanometreiksi.`,
          usual: [
            [nm / 1000, 'Tämä on mikrometreinä. Muunna nanometreiksi.', nm / 20000],
            [nm * s.ir * s.ir, 'Jaa jännitteellä, älä kerro.', nm * 0.03],
            [nm * s.ir, 'Muista jakaa myös jännitteellä.', nm * 0.02],
          ],
        }),
        !s.saw && { ok: false, say: 'Laskit oikein. Näkeekö silmä tämän valon? Sytytä kaukosäätimen led ja katso sitä myös kameralla.' },
      ) ?? { ok: true, say: `Aallonpituus on noin ${fi(nm)} nm. Se on infrapunaa: silmä ei näe sitä, mutta kamera näkee.${s.guess === 'blue' ? ' Ennusteesi sinisestä ledistä piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'blue', found: { red: 1.9, green: 2.4, blue: 2.7 }, nm: fi(nano(s.ir)).replace(/\s/g, ''), pick: 'infra', U: 1.6, cam: true, saw: true }),
  vary: (n) => [{ ir: 1.4 }, { ir: 1.35 }, { ir: 1.45 }][(n - 1) % 3],
  after: (s) =>
    `$$\\lambda=\\frac{hc}{eU}\\approx\\frac{6{,}63\\cdot10^{-34}\\cdot3{,}00\\cdot10^8}{1{,}60\\cdot10^{-19}\\cdot${tex(s.ir, 2)}}\\ \\mathrm m\\approx${tex(nano(s.ir))}\\ \\mathrm{nm}$$\n\n- punainen, 1,9 V: noin ${fi(nano(1.9))} nm\n- vihreä, 2,4 V: noin ${fi(nano(2.4))} nm\n- sininen, 2,7 V: noin ${fi(nano(2.7))} nm\n\nSuuri kynnysjännite antaa fotonille paljon energiaa, ja silloin aallonpituus on lyhyt. Siksi sininen led tarvitsee enemmän jännitettä kuin punainen.\n\nKokeile kotona: katso kaukosäätimen etuosaa puhelimen kameralla ja paina nappia.`,
  limits: { U: [0, 3.2], ir: [1.2, 1.5] },
})

// ------------------------------------------------------------------ 4 · the resistor before the LED
type Guard = { E: number; Ul: number; I: number; R: number; with: boolean; on: boolean; burnt: boolean; broke: boolean; ok: boolean; guess: string; UR: string; Rx: string }
const needed = (s: Pick<Guard, 'E' | 'Ul' | 'I'>) => resistorFor(s.E, s.Ul, s.I / 1000)
const works = (s: Guard, R = s.with ? s.R : 0) => inLoop(ledAt(s.Ul, s.I / 1000), s.E, R)
function GuardScene({ s, set, solved }: SceneProps<Guard>) {
  const right = needed(s)
  const known = solved || (s.broke && about(num(s.Rx, 'Ω'), right, 0.02))
  const now = works(s)
  const I = s.on && !s.burnt ? now.I * 1000 : 0
  const press = () => {
    if (s.on) return set({ on: false })
    const burnt = now.I * 1000 > 2 * s.I
    set({ on: true, burnt, broke: s.broke || burnt, ok: s.ok || (!burnt && Math.abs(s.R - right) <= right * 0.03) })
  }
  const max = Math.ceil((s.I * 2.4) / 10) * 10
  return (
    <>
      <LoopView
        E={`${fi(s.E, 1)} V`}
        R={s.with ? `${fi(s.R)} Ω` : undefined}
        hue="#f2f6ff"
        seen="#ffe9a8"
        glow={brightness(I, s.I)}
        burnt={s.burnt}
        open={!s.on}
        flow={I / 40}
        I={s.burnt ? '0,0 mA' : `${fi(I, 1)} mA`}
        label={`Auton akku, ${s.with ? `vastus ${fi(s.R)} ohmia ja ` : ''}led. ${s.burnt ? 'Led on rikki.' : s.on ? `Virta on ${fi(I, 1)} milliampeeria.` : 'Kytkin on auki.'}`}
      />
      <div className="sim-row spread">
        <button type="button" className="btn small" disabled={!s.guess || solved || s.burnt} onClick={press}>
          {s.on && !s.burnt ? 'Avaa kytkin' : 'Sulje kytkin'}
        </button>
        {s.burnt && (
          <button type="button" className="btn ghost small" onClick={() => set({ burnt: false, on: false })}>
            Vaihda uusi led
          </button>
        )}
      </div>
      <div className="sim-row spread">
        <Toggle
          label="Etuvastus"
          value={s.with ? 'yes' : 'no'}
          options={[
            ['no', 'ei vastusta'],
            ['yes', 'etuvastus'],
          ]}
          disabled={!known || solved}
          onPick={(v) => set({ with: v === 'yes', on: false, burnt: false })}
        />
      </div>
      {s.with && <Slider label="Etuvastus" sym="R" unit="Ω" value={s.R} min={50} max={1000} step={10} nudge={10} disabled={!known || solved} onLive={(R) => set({ R, on: false, burnt: false }, true)} onDone={(R) => set({ R, on: false, burnt: false })} />}
      {solved && (
        <Stage height={230} label="Kuvaaja: ledin virta jännitteen funktiona ja etuvastuksen suora. Ne leikkaavat toimintapisteessä.">
          {(w, h) => (
            <Plot w={w} h={h} x={{ max: s.E + 1, sym: 'U', unit: 'V' }} y={{ max, sym: 'I', unit: 'mA' }}>
              {(X, Y) => (
                <>
                  <path className="line fit" d={`M${X(0)} ${Y((s.E / s.R) * 1000)}L${X(s.E)} ${Y(0)}`} />
                  <path className="line other" d={curve((U) => through(ledAt(s.Ul, s.I / 1000), U) * 1000, 0, s.Ul + (max - s.I) * 0.014, X, Y, 160)} />
                  <path className="line part" d={`M${X(0)} ${Y(now.I * 1000)}H${X(now.U)}V${Y(0)}`} />
                  <circle className="dot read" cx={X(now.U)} cy={Y(now.I * 1000)} r={6} />
                </>
              )}
            </Plot>
          )}
        </Stage>
      )}
      <Fixed items={[`auton akku ${fi(s.E, 1)} V`, `led: ${fi(s.Ul, 1)} V, kun virta on ${fi(s.I)} mA`]} />
    </>
  )
}
const guard = step<Guard>({
  text: 'Haluat laittaa autoon pienen ledivalon. Led toimii hyvin, kun sen virta on sopiva. Akun jännite on paljon suurempi kuin ledin jännite. Mitä tapahtuu?',
  start: { E: 12, Ul: 3.2, I: 20, R: 1000, with: false, on: false, burnt: false, broke: false, ok: false, guess: '', UR: '', Rx: '' },
  tasks: [
    {
      text: 'Ennusta: kytket ledin suoraan akkuun. Mitä tapahtuu?',
      key: 'guess',
      options: [
        ['fine', 'Se valaisee normaalisti.'],
        ['dark', 'Se jää pimeäksi.'],
        ['burn', 'Virta on liian suuri, ja led menee rikki.'],
      ],
      lock: (s) => s.broke,
    },
    { text: 'Sulje kytkin ja katso.', done: (s) => s.broke },
    { text: 'Uusi led saa sarjaan [[etuvastus|etuvastuksen]]. Kuinka suuri jännite vastukselle jää?', key: 'UR', unit: 'V' },
    { text: 'Laske etuvastuksen resistanssi.', key: 'Rx', unit: 'Ω' },
    { text: 'Vaihda uusi led. Kytke laskemasi etuvastus ja sulje kytkin.', done: (s) => s.ok },
  ],
  Scene: GuardScene,
  hint: 'Sarjassa jännitteet lasketaan yhteen: akku = led + vastus. Vastuksen virta on sama kuin ledin virta. Käytä Ohmin lakia vain vastukselle.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.broke) return { ok: false, say: 'Sulje kytkin. Ledejä on varastossa lisää.' }
    const [UR, R] = [s.E - s.Ul, needed(s)]
    return (
      first(
        wrongNumber(s.UR, UR, 0.06, {
          at: 'UR',
          unit: 'V',
          empty: `Akku antaa ${fi(s.E, 1)} V. Led ottaa siitä ${fi(s.Ul, 1)} V.`,
          far: `Vähennä ledin jännite ${fi(s.Ul, 1)} V akun jännitteestä.`,
          usual: [[s.E, 'Osa jännitteestä on ledissä. Vähennä se.', 0.2], [s.Ul, 'Tämä on ledin jännite. Kuinka paljon jää vastukselle?', 0.2]],
        }),
        wrongNumber(s.Rx, R, R * 0.025, {
          at: 'Rx',
          unit: 'Ω',
          empty: 'Laske R = U/I vastukselle.',
          far: `Jaa jännite ${fi(UR, 1)} V virralla ${fi(s.I / 1000, 3)} A.`,
          usual: [
            [(s.E / s.I) * 1000, 'Käytit koko akun jännitettä. Vastuksella on vain osa siitä.', R * 0.02],
            [(s.Ul / s.I) * 1000, 'Tämä on ledin jännite jaettuna virralla. Laske vastukselle.', R * 0.02],
            [R / 1000, 'Muunna milliampeerit ampeereiksi.', R / 20000],
          ],
        }),
        !s.ok && { ok: false, say: s.burnt ? 'Laskit oikein. Vaihda uusi led, kytke etuvastus ja kokeile.' : 'Laskit oikein. Säädä nyt etuvastus ja sulje kytkin.' },
      ) ?? { ok: true, say: `Etuvastus on ${fi(R)} Ω. Virta on ${fi(s.I)} mA, ja led valaisee normaalisti.${s.guess === 'burn' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'burn', broke: true, burnt: false, on: true, with: true, R: Math.round(needed(s) / 10) * 10, ok: true, UR: fi(s.E - s.Ul, 1), Rx: fi(needed(s)) }),
  vary: (n) => [{ E: 12, Ul: 2, I: 25 }, { E: 9, Ul: 3, I: 15 }, { E: 6, Ul: 2.4, I: 20 }][(n - 1) % 3],
  after: (s) =>
    `$$U_R=E-U_{\\text{led}}=${tex(s.E, 1)}\\ \\mathrm V-${tex(s.Ul, 1)}\\ \\mathrm V=${tex(s.E - s.Ul, 1)}\\ \\mathrm V$$\n\n$$R=\\frac{U_R}{I}=\\frac{${tex(s.E - s.Ul, 1)}\\ \\mathrm V}{${tex(s.I / 1000, 3)}\\ \\mathrm A}=${tex(needed(s))}\\ \\Omega$$\n\nKuvaajassa on ledin käyrä ja etuvastuksen suora $U=E-RI$. Piiri toimii siinä pisteessä, jossa ne leikkaavat.\n\nVastus lämpenee: sen teho on ${fi((s.E - s.Ul) * s.I)} mW, mutta ledin vain ${fi(s.Ul * s.I)} mW. Siksi kirkkaissa valoissa käytetään vastuksen sijasta elektronista virtalähdettä.`,
  limits: { E: [5, 14], Ul: [1.8, 3.4], I: [10, 30], R: [50, 1000] },
})

// ------------------------------------------------------------------ 5 · a solar panel
type Sun = { G: number; A: number; R: number; found: boolean; guess: string; Pin: string; eta: string }
const panelAt = (G: number): Panel => ({ Isc: (3.2 * G) / 800, Uoc: 21.6, a: 1.5 })
const shareOf = (s: Pick<Sun, 'G' | 'A'>) => (100 * bestLoad(panelAt(s.G)).P) / (s.G * s.A)
function SunScene({ s, set, solved }: SceneProps<Sun>) {
  const p = panelAt(s.G)
  const best = bestLoad(p)
  const now = onLoad(p, s.R)
  return (
    <>
      <PanelView sun={s.G} power={now.P / best.P} label={`Aurinkopaneeli ja kuorma, jonka resistanssi on ${fi(s.R, 1)} ohmia. Paneelin teho on ${fi(now.P, 1)} wattia.`} />
      <Slider label="Kuorman resistanssi" sym="R" unit="Ω" value={s.R} min={1} max={20} step={0.2} digits={1} disabled={solved || !s.guess} onLive={(R) => set({ R }, true)} onDone={(R) => set({ R, found: s.found || onLoad(p, R).P > 0.99 * best.P })} />
      <Stage height={240} label={`Kuvaaja: paneelin virta jännitteen funktiona. Suorakulmion pinta-ala on teho, nyt ${fi(now.P, 1)} wattia.`}>
        {(w, h) => (
          <Plot w={w} h={h} x={{ max: 24, sym: 'U', unit: 'V' }} y={{ max: 4.5, sym: 'I', unit: 'A', digits: 0 }}>
            {(X, Y) => (
              <>
                <g className="sim-energy-area">
                  <path d={`M${X(0)} ${Y(0)}H${X(now.U)}V${Y(now.I)}H${X(0)}z`} />
                </g>
                <path className="line fit" d={curve((U) => panelCurrent(p, U), 0, p.Uoc, X, Y, 160)} />
                <circle className="dot read" cx={X(now.U)} cy={Y(now.I)} r={6} />
              </>
            )}
          </Plot>
        )}
      </Stage>
      <Readings items={[{ label: 'Jännite', value: `${fi(now.U, 1)} V` }, { label: 'Virta', value: `${fi(now.I, 2)} A` }, { label: 'Teho', value: `${fi(now.P, 1)} W`, tone: 'v' }]} />
      <Fixed items={[`auringon säteily ${fi(s.G)} W/m²`, `paneelin pinta-ala ${fi(s.A, 2)} m²`]} />
    </>
  )
}
const sun = step<Sun>({
  text: '[[aurinkokenno|Aurinkokenno]] on kuin led toisin päin: valo irrottaa elektroneja rajan lähellä, ja syntyy jännite. Kesämökin paneelissa on monta kennoa sarjassa. Muuta kuormaa. Keltaisen suorakulmion pinta-ala on teho $P=UI$.',
  start: { G: 800, A: 0.3, R: 2, found: false, guess: '', Pin: '', eta: '' },
  tasks: [
    {
      text: 'Ennusta: milloin paneelin teho on suurin?',
      key: 'guess',
      options: [
        ['I', 'kun virta on suurin'],
        ['U', 'kun jännite on suurin'],
        ['mid', 'käyrän kulmassa: kun molemmat ovat melko suuria'],
      ],
      lock: (s) => s.found,
    },
    { text: 'Etsi kuorma, jolla teho on mahdollisimman suuri.', done: (s) => s.found },
    { text: 'Kuinka suuri säteilyteho osuu paneeliin?', key: 'Pin', unit: 'W' },
    { text: 'Laske paneelin hyötysuhde suurimmalla teholla.', key: 'eta', unit: '%' },
  ],
  Scene: SunScene,
  hint: 'Säteilyteho on intensiteetti kertaa pinta-ala. Hyötysuhde on sähköteho jaettuna säteilyteholla.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    const best = bestLoad(panelAt(s.G))
    if (!s.found) return { ok: false, say: s.R < best.R ? 'Virta on suuri, mutta jännite on pieni. Kasvata kuorman resistanssia ja seuraa tehoa.' : 'Jännite on suuri, mutta virta on pieni. Pienennä kuorman resistanssia ja seuraa tehoa.' }
    const Pin = s.G * s.A
    const eta = shareOf(s)
    return (
      first(
        wrongNumber(s.Pin, Pin, Pin * 0.02, { at: 'Pin', unit: 'W', empty: 'Yhdelle neliömetrille osuva teho on kuvan alla. Kuinka suuri paneeli on?', far: `Kerro ${fi(s.G)} W/m² pinta-alalla ${fi(s.A, 2)} m².`, usual: [[s.G / s.A, 'Kerro pinta-alalla, älä jaa.', Pin * 0.1]] }),
        wrongNumber(s.eta, eta, 0.7, {
          at: 'eta',
          unit: '%',
          empty: 'Jaa suurin sähköteho säteilyteholla.',
          far: `Suurin sähköteho on noin ${fi(best.P)} W ja säteilyteho ${fi(Pin)} W. Muunna prosenteiksi.`,
          usual: [[eta / 100, 'Muunna prosenteiksi: kerro sadalla.', 0.01], [10000 / eta, 'Jaa toisin päin: hyöty jaettuna otetulla teholla.', 25]],
        }),
      ) ?? { ok: true, say: `Paneelin suurin teho on noin ${fi(best.P)} W ja hyötysuhde noin ${fi(eta)} %. Suurin teho on käyrän kulmassa.${s.guess === 'mid' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'mid', R: Math.round(bestLoad(panelAt(s.G)).R * 5) / 5, found: true, Pin: fi(s.G * s.A), eta: fi(shareOf(s), 1) }),
  vary: (n) => [{ G: 900 }, { G: 1000, A: 0.32 }, { G: 700, A: 0.28 }][(n - 1) % 3],
  after: (s) => {
    const b = bestLoad(panelAt(s.G))
    return `$$P=UI\\approx${tex(b.U, 1)}\\ \\mathrm V\\cdot${tex(b.I, 2)}\\ \\mathrm A\\approx${tex(b.P)}\\ \\mathrm W$$\n\n$$\\eta=\\frac{${tex(b.P)}\\ \\mathrm W}{${tex(s.G * s.A)}\\ \\mathrm W}\\approx${tex(shareOf(s))}\\ \\%$$\n\n- Pieni resistanssi: virta on suuri, mutta jännite on melkein nolla.\n- Suuri resistanssi: jännite on suuri, mutta virta on melkein nolla.\n\nAurinkovoimaloissa laite etsii tätä pistettä koko ajan, koska auringonvalo muuttuu.\n\nYhden kennon jännite on vain noin 0,5 V. Siksi kennoja kytketään sarjaan.`
  },
  limits: { G: [500, 1100], A: [0.2, 0.4], R: [1, 20] },
})

// ------------------------------------------------------------------ 6 · from an alternating to a direct voltage
type Smooth = { peak: number; R: number; C: number; guess: string; ran: boolean; I: string; need: number; done: boolean }
const NET = 0.02
const circuit = (s: Pick<Smooth, 'peak' | 'R' | 'C'>) => ({ peak: s.peak, drop: 0.7, R: s.R, C: s.C * 1e-6, T: NET })
const peakI = (s: Pick<Smooth, 'peak' | 'R'>) => ((s.peak - 0.7) / s.R) * 1000
function SmoothScene({ s, set, solved }: SceneProps<Smooth>) {
  const end = 3 * NET
  const run = useRun({ end, rate: end / 6, onEnd: () => set({ ran: true }) })
  const known = solved || (s.ran && about(num(s.I, 'mA'), peakI(s), 0.03))
  const c = circuit(s)
  const all = rectified(c, end, 480)
  const to = s.ran ? end : run.t
  const shown = all.filter(([t]) => t <= to + 1e-9)
  const now = shown[shown.length - 1]?.[1] ?? 0
  const low = lowest(c)
  return (
    <>
      <Stage height={280} label={`Kuvaaja: katkoviiva on vaihtojännite, jonka huippuarvo on ${fi(s.peak)} volttia. Yhtenäinen viiva on vastuksen jännite.${s.ran && s.C > 0 ? ` Pienimmillään se on ${fi(low, 1)} volttia.` : ''}`}>
        {(w, h) => (
          <Plot w={w} h={h} x={{ max: end * 1000, sym: 't', unit: 'ms', ticks: [0, 20, 40, 60] }} y={{ min: -Math.ceil(s.peak / 5) * 5, max: Math.ceil(s.peak / 5) * 5, sym: 'U', unit: 'V', ticks: [-10, -5, 0, 5, 10].filter((v) => Math.abs(v) <= Math.ceil(s.peak / 5) * 5) }}>
            {(X, Y) => (
              <>
                <path className="line other dashed" d={curve((t) => source(c, t / 1000), 0, end * 1000, X, Y, 180)} />
                {known && s.C > 0 && <path className="line goal" d={`M${X(0)} ${Y(s.need)}H${X(end * 1000)}`} />}
                {shown.length > 1 && <path className="line fit" d={shown.map(([t, u], i) => `${i ? 'L' : 'M'}${X(t * 1000).toFixed(1)} ${Y(u).toFixed(1)}`).join('')} />}
                {!s.ran && run.t > 0 && <circle className="dot read" cx={X(run.t * 1000)} cy={Y(now)} r={6} />}
              </>
            )}
          </Plot>
        )}
      </Stage>
      <p className="sim-caption">Katkoviiva: lähteen jännite. Yhtenäinen viiva: vastuksen jännite.</p>
      <RunBar run={{ ...run, rate: (run.rate * 6) / end, setRate: (r) => run.setRate((r * end) / 6) }} scale={1000} step={end / 60} digits={0} unit="ms" speak="millisekuntia" disabled={!s.guess} />
      <Slider label="Kondensaattori vastuksen rinnalla" sym="C" unit="µF" value={s.C} min={0} max={1000} step={50} disabled={solved || !known} onLive={(C) => set({ C }, true)} onDone={(C) => set({ C, done: s.done || (known && lowest(circuit({ ...s, C })) >= s.need) })} />
      <Readings items={[{ label: 'Vastuksen pienin jännite', value: s.ran ? `${fi(low, 1)} V` : '?', tone: 'v' }]} />
      <Fixed items={[`huippujännite ${fi(s.peak, 1)} V`, `vastus ${fi(s.R)} Ω`, 'diodilla 0,7 V', `tavoite: aina yli ${fi(s.need, 1)} V`]} />
    </>
  )
}
const smooth = step<Smooth>({
  text: 'Pistorasiasta tulee vaihtovirtaa: sen suunta vaihtuu 100 kertaa sekunnissa. Puhelin tarvitsee tasavirtaa. Laturissa on diodeja. Tämä on [[tasasuuntaus]]. Tässä on yksi diodi ja vastus sarjassa.',
  start: { peak: 12, R: 150, C: 0, guess: '', ran: false, I: '', need: 9, done: false },
  tasks: [
    {
      text: 'Ennusta: mitä vastuksen jännitteestä jää jäljelle, kun diodi on piirissä?',
      key: 'guess',
      options: [
        ['half', 'Vain positiiviset puolet jäävät.'],
        ['all', 'Kaikki jää, mutta pienempänä.'],
        ['flat', 'Jännite on koko ajan sama.'],
      ],
      lock: (s) => s.ran,
    },
    { text: 'Aja koe loppuun.', done: (s) => s.ran },
    { text: 'Laske virran suurin arvo.', key: 'I', unit: 'mA' },
    { text: 'Lisää kondensaattori. Kasvata sitä, kunnes jännite pysyy koko ajan tavoitteen yläpuolella.', done: (s) => s.done },
  ],
  Scene: SmoothScene,
  hint: 'Diodi ottaa huippujännitteestä 0,7 V. Loput on vastuksella. Käytä sitten Ohmin lakia.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.ran) return { ok: false, say: 'Aja koe loppuun ja vertaa viivoja.' }
    const I = peakI(s)
    return (
      first(
        wrongNumber(s.I, I, I * 0.02, {
          at: 'I',
          unit: 'mA',
          empty: 'Kuinka suuri jännite vastuksella on huipussa?',
          far: `Vastuksella on ${fi(s.peak - 0.7, 1)} V. Jaa se resistanssilla ${fi(s.R)} Ω.`,
          usual: [
            [(s.peak / s.R) * 1000, 'Unohdit diodin jännitteen 0,7 V.', I * 0.02],
            [I / 1000, 'Tämä on ampeereina. Muunna milliampeereiksi.', I / 30000],
          ],
        }),
        !s.done && { ok: false, say: 'Laskit oikein. Kasvata nyt kondensaattorin kapasitanssia. Mitä jännitteelle tapahtuu huippujen välissä?' },
      ) ?? { ok: true, say: `Virran huippuarvo on ${fi(I)} mA. Kondensaattori antaa virtaa huippujen välissä, joten jännite on tasaisempi.${s.guess === 'half' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => {
    let C = 0
    while (C < 1000 && lowest(circuit({ ...s, C })) < s.need) C += 50
    return { ...s, guess: s.guess || 'half', ran: true, I: fi(peakI(s), 1), C, done: true }
  },
  vary: (n) => [{ peak: 15, R: 200, need: 11 }, { peak: 10, R: 250, need: 8 }, { peak: 14, R: 300, need: 11 }][(n - 1) % 3],
  after: (s) =>
    `$$I_{\\text{max}}=\\frac{${tex(s.peak, 1)}\\ \\mathrm V-0{,}7\\ \\mathrm V}{${tex(s.R)}\\ \\Omega}\\approx${tex(peakI(s))}\\ \\mathrm{mA}$$\n\n- **Positiivinen puoli:** diodi on myötäsuunnassa, ja virta kulkee.\n- **Negatiivinen puoli:** diodi on estosuunnassa. Vastuksen jännite on nolla.\n- **Kondensaattori** latautuu huipussa ja purkautuu vastuksen läpi huippujen välissä.\n\nMitä suurempi on $RC$, sitä vähemmän jännite pienenee. Oikeassa laturissa on neljä diodia. Silloin myös negatiiviset puolet kääntyvät positiivisiksi.`,
  limits: { peak: [8, 15], R: [100, 400], C: [0, 1000], need: [5, 13] },
})

// ------------------------------------------------------------------ everything free
type Free = { pick: string; E: number; R: number; flip: boolean; burnt: boolean }
const FREE: { [k: string]: { name: string; Ut?: number } } = { si: { name: 'piidiodi' }, ...LEDS }
function FreeScene({ s, set }: SceneProps<Free>) {
  const kind = FREE[s.pick] ? s.pick : 'si'
  const d = kind === 'si' ? SILICON : led(LEDS[kind].Ut)
  const now = s.burnt ? { U: 0, I: 0 } : s.flip ? { U: 0, I: 0 } : inLoop(d, s.E, s.R)
  const mA = now.I * 1000
  const put = (patch: Partial<Free>, live?: boolean) => {
    const next = { ...s, ...patch, burnt: false }
    const k = FREE[next.pick] ? next.pick : 'si'
    const I = next.flip ? 0 : inLoop(k === 'si' ? SILICON : led(LEDS[k].Ut), next.E, next.R).I * 1000
    set({ ...patch, burnt: !live && k !== 'si' && I > 45 }, live)
  }
  return (
    <>
      <LoopView
        E={`${fi(s.E, 1)} V`}
        R={`${fi(s.R)} Ω`}
        hue={kind === 'si' ? undefined : HUES[kind as keyof typeof HUES]}
        glow={kind === 'si' ? 0 : brightness(mA)}
        burnt={s.burnt}
        flip={s.flip}
        flow={mA / 40}
        I={`${fi(mA, 1)} mA`}
        U={s.burnt ? '– V' : `${s.flip ? '−' : ''}${fi(s.flip ? s.E : now.U, 2)} V`}
        label={`Paristo ${fi(s.E, 1)} volttia, vastus ${fi(s.R)} ohmia ja ${FREE[kind].name}${kind === 'si' ? '' : ' led'} ${s.flip ? 'estosuunnassa' : 'myötäsuunnassa'}. Virta on ${fi(mA, 1)} milliampeeria.${s.burnt ? ' Led on rikki.' : ''}`}
      />
      <div className="sim-row spread">
        <Toggle label="Osa" value={kind} options={Object.entries(FREE).map(([k, v]) => [k, v.name] as [string, string])} onPick={(v) => put({ pick: v })} />
        <Toggle
          label="Suunta"
          value={s.flip ? 'back' : 'on'}
          options={[
            ['on', 'myötäsuunta'],
            ['back', 'estosuunta'],
          ]}
          onPick={(v) => put({ flip: v === 'back' })}
        />
      </div>
      {s.burnt && <p className="sim-note warn">Led meni rikki: virta oli yli 45 mA. Muuta jotakin, niin saat uuden ledin.</p>}
      <div className="sim-sliders">
        <Slider label="Pariston jännite" sym="E" unit="V" value={s.E} min={0} max={12} step={0.1} nudge={0.5} digits={1} onLive={(E) => put({ E }, true)} onDone={(E) => put({ E })} />
        <Slider label="Etuvastus" sym="R" unit="Ω" value={s.R} min={50} max={1000} step={10} onLive={(R) => put({ R }, true)} onDone={(R) => put({ R })} />
      </div>
    </>
  )
}

export default {
  terms: TERMS['fy6-diodi'],
  steps: { suunta: way, kynnys: knee, vari: colour, etuvastus: guard, kenno: sun, tasasuuntaus: smooth },
  free: {
    text: 'Kokeile eri ledejä, jännitteitä ja vastuksia. Millä pienimmällä etuvastuksella sininen led kestää 9 voltin pariston?',
    start: { pick: 'blue', E: 9, R: 500, flip: false, burnt: false },
    Scene: FreeScene,
  },
  remember: [
    'Diodi päästää virran vain myötäsuuntaan: p-puolelta n-puolelle.',
    'Virta alkaa kulkea kynnysjännitteellä. Piidiodilla se on noin 0,7 V.',
    'Ledin väri: $eU\\approx\\frac{hc}\\lambda$. Suuri jännite, lyhyt aallonpituus.',
    'Etuvastus: $R=\\frac{E-U_{\\text{led}}}{I}$.',
    'Aurinkokennon teho on suurin käyrän kulmassa.',
    'Tasasuuntaus: diodi poistaa toisen suunnan, kondensaattori tasoittaa.',
  ],
  limits: 'Kuvassa on vain vähän aukkoja ja elektroneja. Diodin käyrä on yksinkertaistettu: lämpötila ei muuta sitä, ja estosuunnassa virta on nolla. Oikea diodi voi mennä rikki, jos estosuunnan jännite on hyvin suuri.',
} satisfies Lesson
