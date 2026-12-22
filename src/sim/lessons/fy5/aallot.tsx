import { about, clamp, fi, num, tex } from '../../format'
import { depthFrom, lakeAt, lengthOf, passes, refracted, ropeAt, shaken, type Rope } from '../../physics/wave'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, moves, Readings, RunBar, Slider, Toggle } from '../../player/Controls'
import { useRun } from '../../player/useRun'
import { RopeView, Sonar, Tank, WaveRuler } from '../../scenes/wave'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

// ------------------------------------------------------------------ 1 · what moves along?
type Pulse = { v: number; kind: string; seen: string[]; guess: string; along: string; what: string }
const ROPE: Rope = { L: 6, v: 4, A: 1, w: 0.42, back: 0 }
function PulseScene({ s, set, solved }: SceneProps<Pulse>) {
  const rope = { ...ROPE, v: s.v }
  const run = useRun({ end: (rope.L + 1.2) / rope.v, rate: 0.6, onEnd: () => set({ seen: [...new Set([...s.seen, s.kind])] }) })
  const along = s.kind === 'along'
  return (
    <>
      <RopeView L={rope.L} A={1} u={(x) => ropeAt(rope, x, run.t)} along={along} mark={3} end="far" label={`Pulssi kulkee ${along ? 'jousessa' : 'köydessä'}. Punainen merkki on keskellä.`} />
      <RunBar run={{ ...run, rate: run.rate / 0.6, setRate: (r) => run.setRate(r * 0.6) }} digits={2} step={0.02} disabled={!s.guess && !solved} />
      <div className="sim-row spread">
        <Toggle
          label="Väliaine"
          value={s.kind}
          options={[
            ['across', 'köysi'],
            ['along', 'pitkä jousi'],
          ]}
          onPick={(kind) => {
            run.seek(0)
            set({ kind })
          }}
          disabled={!s.guess && !solved}
        />
      </div>
    </>
  )
}
const pulse = step<Pulse>({
  text: 'Köysi ja pitkä jousi ovat [[väliaine|väliaineita]]: niissä [[aalto]] voi kulkea. Käsi tekee yhden pulssin. Seuraa punaista merkkiä, kun pulssi kulkee sen ohi.',
  start: { v: 4, kind: 'across', seen: [], guess: '', along: '', what: '' },
  tasks: [
    {
      text: 'Ennusta: mitä punainen merkki tekee köydessä?',
      key: 'guess',
      options: [
        ['with', 'Se kulkee pulssin mukana.'],
        ['back', 'Se nousee ja palaa takaisin paikalleen.'],
        ['still', 'Se ei liiku ollenkaan.'],
      ],
      lock: (s) => s.seen.includes('across'),
    },
    { text: 'Lähetä pulssi sekä köydessä että jousessa. Seuraa merkkiä loppuun asti.', done: (s) => s.seen.length > 1 },
    {
      text: 'Mihin suuntaan merkki liikkuu jousessa?',
      key: 'along',
      options: [
        ['same', 'edestakaisin aallon kulkusuunnassa'],
        ['across', 'kohtisuorassa kulkusuuntaa vastaan'],
      ],
    },
    {
      text: 'Mitä aalto kuljettaa paikasta toiseen?',
      key: 'what',
      options: [
        ['matter', 'ainetta'],
        ['energy', 'energiaa'],
        ['both', 'ainetta ja energiaa'],
      ],
    },
  ],
  Scene: PulseScene,
  hint: 'Katso merkin paikkaa ennen pulssia ja pulssin jälkeen.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (s.seen.length < 2) return { ok: false, say: `Aja pulssi loppuun myös ${s.seen.includes('across') ? 'jousessa' : 'köydessä'}.` }
    return (
      first(
        wrongChoice(s.along, 'same', { at: 'along', empty: 'Katso merkkiä jousessa uudelleen.', wrong: { across: 'Näin on köydessä. Liikkuuko merkki jousessa ylöspäin?' } }),
        wrongChoice(s.what, 'energy', { at: 'what', empty: 'Missä merkki on pulssin jälkeen?', wrong: { matter: 'Jäikö merkki paikalleen vai lähtikö se aallon mukaan?', both: 'Jäikö merkki paikalleen vai lähtikö se aallon mukaan?' } }),
      ) ?? { ok: true, say: `Merkki jää paikalleen. Aalto kuljettaa energiaa, ei ainetta.${s.guess === 'back' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'back', seen: ['across', 'along'], along: 'same', what: 'energy' }),
  vary: (n) => [{ v: 5 }, { v: 3 }, { v: 6 }][(n - 1) % 3],
  after:
    '- **Köysi:** aine liikkuu kohtisuorassa aallon kulkusuuntaa vastaan. Aalto on [[poikittainen]].\n- **Jousi:** aine liikkuu edestakaisin samassa suunnassa kuin aalto. Aalto on [[pitkittäinen]]. Syntyy tihentymiä ja harventumia.\n\nÄäni ilmassa on pitkittäinen aalto. Maanjäristyksen P-aallot ovat pitkittäisiä ja S-aallot poikittaisia.\n\nAallon nopeus ja merkin nopeus ovat eri asioita. Aalto etenee, merkki vain värähtelee.',
  limits: { v: [2, 8] },
})

// ------------------------------------------------------------------ 2 · the length of a wave
type Long = { v: number; f0: number; f: number; x1: number; x2: number; tried: boolean; speed: string; guess: string }
const SPAN = 4.5
const apart = (s: Pick<Long, 'x1' | 'x2'>) => Math.abs(s.x2 - s.x1)
const single = (s: Long) => about(apart(s), lengthOf(s.v, s.f0), 0.04)
function LongScene({ s, set, solved }: SceneProps<Long>) {
  const run = useRun({ end: 4, rate: 0.5 })
  const lambda = lengthOf(s.v, s.f)
  const ready = solved || (single(s) && !!s.guess)
  const mark = (i: 0 | 1, x: number, live?: boolean) => set({ [i ? 'x2' : 'x1']: Math.round(x * 20) / 20 } as Partial<Long>, live)
  return (
    <>
      <WaveRuler L={SPAN} lambda={lambda} phase={s.f * run.t} marks={[s.x1, s.x2]} onMark={solved ? undefined : (i, x, live) => mark(i, x, live)} label={`Aalto kulkee köydessä. Merkit ovat ${fi(s.x1, 2)} ja ${fi(s.x2, 2)} metrin kohdalla.`} />
      <RunBar run={{ ...run, rate: run.rate / 0.5, setRate: (r) => run.setRate(r * 0.5) }} digits={2} step={0.02} />
      <div className="sim-sliders">
        <Slider label="Merkki 1" sym={<>x<sub>1</sub></>} unit="m" value={s.x1} min={0} max={SPAN} step={0.05} digits={2} disabled={solved} onLive={(x) => mark(0, x, true)} onDone={(x) => mark(0, x)} />
        <Slider label="Merkki 2" sym={<>x<sub>2</sub></>} unit="m" value={s.x2} min={0} max={SPAN} step={0.05} digits={2} disabled={solved} onLive={(x) => mark(1, x, true)} onDone={(x) => mark(1, x)} />
      </div>
      <Slider label="Käden taajuus" sym="f" unit="Hz" value={s.f} min={1} max={6} step={0.1} digits={1} disabled={!ready || solved} onLive={(f) => set({ f }, true)} onDone={(f) => set({ f, tried: s.tried || Math.abs(f - 2 * s.f0) < 0.11 })} />
      <Readings items={[{ label: 'Merkkien väli', value: `${fi(apart(s), 2)} m` }]} />
      <Fixed items={[`käden taajuus alussa ${fi(s.f0, 1)} Hz`, 'köysi ja sen kireys eivät muutu']} />
    </>
  )
}
const long = step<Long>({
  text: '[[aallonpituus|Aallonpituus]] $\\lambda$ on lyhin matka kahden samanlaisen kohdan välillä. Yhdessä jaksonajassa aalto etenee yhden aallonpituuden. Siksi nopeus on $v=\\lambda f$.',
  start: { v: 3.6, f0: 2.4, f: 2.4, x1: 0.5, x2: 1.25, tried: false, speed: '', guess: '' },
  tasks: [
    { text: 'Siirrä merkit niin, että niiden väli on yksi aallonpituus.', done: single },
    { text: 'Laske aallon nopeus köydessä.', key: 'speed', unit: 'm/s' },
    {
      text: 'Ennusta: taajuus kaksinkertaistuu. Mitä aallonpituudelle tapahtuu?',
      key: 'guess',
      options: [
        ['half', 'Se puolittuu.'],
        ['same', 'Se pysyy samana.'],
        ['double', 'Se kaksinkertaistuu.'],
      ],
      lock: (s) => s.tried,
    },
    { text: 'Nosta taajuus kaksinkertaiseksi ja tarkista.', done: (s) => s.tried },
  ],
  Scene: LongScene,
  hint: 'Mittaa huipusta seuraavaan huippuun. Väliaine määrää nopeuden, ja käsi määrää taajuuden.',
  check: (s) => {
    const lambda = lengthOf(s.v, s.f0)
    if (!single(s) && !s.tried) {
      const n = apart(s) / lambda
      return { ok: false, say: about(n, 0.5, 0.08) ? 'Merkit ovat vastakkaisissa kohdissa. Tämä on vain puolet aallonpituudesta.' : about(n, 2, 0.04) ? 'Merkkien välissä on kaksi aaltoa.' : 'Aseta merkit kahteen peräkkäiseen huippuun.' }
    }
    return (
      first(
        wrongNumber(s.speed, s.v, s.v * 0.05, {
          at: 'speed',
          unit: 'm/s',
          empty: 'Kerro aallonpituus taajuudella.',
          far: `Aallonpituus on ${fi(lambda, 2)} m, ja aaltoja syntyy ${fi(s.f0, 1)} sekunnissa. Kuinka pitkän matkan aalto kulkee sekunnissa?`,
          usual: [
            [lambda / s.f0, 'Jaoit taajuudella. Kerro sillä.', 0.03],
            [s.f0 / lambda, 'Kerro aallonpituus ja taajuus.', 0.04],
            [s.v / 2, 'Mittasitko vain puolikkaan aallon?', 0.08],
          ],
        }),
        !s.guess && { ok: false, at: 'guess', say: 'Ennusta, mitä aallonpituudelle tapahtuu.' },
        !s.tried && { ok: false, say: `Nosta taajuus arvoon ${fi(2 * s.f0, 1)} Hz ja katso köyttä.` },
      ) ?? { ok: true, say: `Nopeus on ${fi(s.v, 1)} m/s. Kun taajuus kaksinkertaistuu, aallonpituus puolittuu. Nopeus ei muutu.${s.guess === 'half' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => {
    const lambda = lengthOf(s.v, s.f0)
    return { ...s, x1: lambda / 4, x2: 1.25 * lambda, speed: fi(s.v, 1), guess: s.guess || 'half', f: 2 * s.f0, tried: true }
  },
  vary: (n) => [{ v: 3, f0: 2.5, f: 2.5, x1: 0.3, x2: 0.9 }, { v: 4.2, f0: 2.1, f: 2.1, x1: 0.5, x2: 1.5 }, { v: 3.9, f0: 3, f: 3, x1: 0.4, x2: 1.05 }][(n - 1) % 3],
  after: (s) =>
    `$$v=\\frac{\\lambda}{T}=\\lambda f$$\n\n$$v=${tex(lengthOf(s.v, s.f0), 2)}\\ \\mathrm m\\cdot${tex(s.f0, 1)}\\ \\mathrm{Hz}=${tex(s.v, 1)}\\ \\mathrm{\\frac ms}$$\n\n- **Väliaine** määrää nopeuden. Kireässä köydessä aalto kulkee nopeammin.\n- **Aaltolähde** määrää taajuuden.\n\nVaro kuvaajaa: jos vaaka-akseli on paikka, luet siitä aallonpituuden. Jos se on aika, luet jaksonajan.`,
  limits: { v: [2, 6], f0: [1, 3], f: [1, 6], x1: [0, SPAN], x2: [0, SPAN] },
})

// ------------------------------------------------------------------ 3 · back from the end
type Back = { L: number; v: number; end: string; seen: string[]; guess: string; free: string; speed: string }
function BackScene({ s, set, solved }: SceneProps<Back>) {
  const rope: Rope = { L: s.L, v: s.v, A: 1, w: 0.075 * s.L, back: s.end === 'tied' ? -1 : 1 }
  const T = passes(rope, 0, true)
  const run = useRun({ end: T, rate: T / 4, onEnd: () => set({ seen: [...new Set([...s.seen, s.end])] }) })
  return (
    <>
      <RopeView L={s.L} A={1.9} u={(x) => ropeAt(rope, x, run.t)} end={s.end as 'tied'} height={220} label={`Pulssi kulkee köydessä. Köyden pää on ${s.end === 'tied' ? 'sidottu seinään' : 'vapaa'}.`} />
      <RunBar run={{ ...run, rate: (run.rate * 4) / T, setRate: (r) => run.setRate((r * T) / 4) }} digits={2} step={0.02} disabled={!s.guess && !solved} />
      <div className="sim-row spread">
        <Toggle
          label="Köyden pää"
          value={s.end}
          options={[
            ['tied', 'kiinni seinässä'],
            ['free', 'vapaa rengas'],
          ]}
          onPick={(end) => {
            run.seek(0)
            set({ end })
          }}
          disabled={!s.guess && !solved}
        />
      </div>
      <Readings items={[{ label: 'Pulssi palasi käteen', value: run.t >= T || s.seen.length > 0 || solved ? `${fi(T, 2)} s kuluttua` : '? s' }]} />
      <Fixed items={[`köyden pituus ${fi(s.L, 1)} m`]} />
    </>
  )
}
const back = step<Back>({
  text: 'Pulssi tulee köyden päähän ja palaa takaisin. Tämä on [[heijastuminen|heijastumista]]. Pää voi olla sidottu tiukasti seinään, tai siinä voi olla rengas, joka liukuu tangossa.',
  start: { L: 9, v: 6, end: 'tied', seen: [], guess: '', free: '', speed: '' },
  tasks: [
    {
      text: 'Ennusta: köysi on kiinni seinässä. Millaisena pulssi palaa?',
      key: 'guess',
      options: [
        ['up', 'samoin päin'],
        ['down', 'ylösalaisin'],
        ['none', 'Se ei palaa.'],
      ],
      lock: (s) => s.seen.includes('tied'),
    },
    { text: 'Lähetä pulssi molemmissa tapauksissa. Aja koe loppuun.', done: (s) => s.seen.length > 1 },
    {
      text: 'Millaisena pulssi palaa vapaasta päästä?',
      key: 'free',
      options: [
        ['up', 'samoin päin'],
        ['down', 'ylösalaisin'],
      ],
    },
    { text: 'Laske pulssin nopeus paluuajan avulla.', key: 'speed', unit: 'm/s' },
  ],
  Scene: BackScene,
  hint: 'Pulssi kulkee köyden päähän ja takaisin. Kuinka pitkä matka on yhteensä?',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (s.seen.length < 2) return { ok: false, say: `Aja koe loppuun myös, kun pää on ${s.seen.includes('tied') ? 'vapaa' : 'kiinni seinässä'}.` }
    const T = (2 * s.L) / s.v
    return (
      first(
        wrongChoice(s.free, 'up', { at: 'free', empty: 'Katso pulssin suuntaa ennen heijastusta ja sen jälkeen.', wrong: { down: 'Näin käy seinässä. Katso uudelleen vapaata päätä.' } }),
        wrongNumber(s.speed, s.v, s.v * 0.02, {
          at: 'speed',
          unit: 'm/s',
          empty: 'Jaa pulssin koko matka ajalla.',
          far: `Pulssi palasi ${fi(T, 2)} s kuluttua. Köyden pituus on ${fi(s.L, 1)} m. Kuinka pitkän matkan pulssi kulki?`,
          usual: [
            [s.v / 2, 'Laskit vain matkan seinään. Pulssi kulkee myös takaisin.', 0.1],
            [T / (2 * s.L), 'Jaoit väärin päin. Nopeus on matka jaettuna ajalla.', 0.02],
          ],
        }),
      ) ?? { ok: true, say: `Nopeus on ${fi(s.v, 1)} m/s. Kiinteästä päästä pulssi palaa ylösalaisin ja vapaasta päästä samoin päin.${s.guess === 'down' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'down', seen: ['tied', 'free'], free: 'up', speed: fi(s.v, 1) }),
  vary: (n) => [{ L: 8, v: 5 }, { L: 10, v: 8 }, { L: 7, v: 4 }][(n - 1) % 3],
  after: (s) =>
    `$$v=\\frac{2L}{t}=\\frac{2\\cdot${tex(s.L, 1)}\\ \\mathrm m}{${tex((2 * s.L) / s.v, 2)}\\ \\mathrm s}=${tex(s.v, 1)}\\ \\mathrm{\\frac ms}$$\n\n**Miksi pulssi kääntyy seinässä?** Pulssi vetää seinää ylöspäin. Seinä vetää köyttä yhtä suurella voimalla alaspäin. Siksi syntyy pulssi alaspäin.\n\nVapaa rengas ei vedä takaisin. Se nousee pulssin mukana, eikä pulssi käänny.`,
  limits: { L: [5, 14], v: [3, 12] },
})

// ------------------------------------------------------------------ 4 · an echo from the bottom
type Echo = { v: number; flip: boolean; x: number; list: { x: number; t: number }[]; guess: string; d: string }
const WIDE = 400
const bed = (flip: boolean) => (x: number) => lakeAt(flip ? WIDE - x : x)
const deepest = Math.max(...Array.from({ length: 401 }, (_, i) => lakeAt(i)))
const best = (s: Pick<Echo, 'list'>) => s.list.reduce<{ x: number; t: number } | undefined>((m, p) => (!m || p.t > m.t ? p : m), undefined)
const found = (s: Echo) => {
  const b = best(s)
  return s.list.length >= 3 && !!b && bed(s.flip)(b.x) > deepest - 1.6
}
function EchoScene({ s, set, solved }: SceneProps<Echo>) {
  const depth = bed(s.flip)
  const T = (2 * depth(s.x)) / s.v
  const run = useRun({ end: T, rate: 0.036, onEnd: () => set({ list: [...s.list.filter((p) => p.x !== s.x), { x: s.x, t: T }].slice(-10) }) })
  const b = best(s)
  const free = !!s.guess && !solved
  const go = (x: number, live?: boolean) => {
    run.seek(0)
    set({ x }, live)
  }
  return (
    <>
      <Sonar depth={depth} wide={WIDE} deep={68} x={s.x} s={run.t < T ? s.v * run.t : 0} hits={s.list} label={`Vene on ${fi(s.x)} metrin päässä rannasta. Se lähettää äänen kohti järven pohjaa.`} />
      <RunBar run={{ ...run, rate: run.rate / 0.036, setRate: (r) => run.setRate(r * 0.036) }} scale={1000} step={0.002} digits={1} unit="ms" speak="millisekuntia" disabled={!free} />
      <Slider label="Veneen paikka" sym="x" unit="m" value={s.x} min={20} max={380} step={5} disabled={!free} onLive={(x) => go(x, true)} onDone={(x) => go(x)} />
      <Readings
        items={[
          { label: 'Kaiku täällä', value: run.t >= T || s.list.some((p) => p.x === s.x) ? `${fi(T * 1000, 1)} ms` : '? ms' },
          { label: 'Pisin kaiku', value: b ? `${fi(b.t * 1000, 1)} ms (x = ${fi(b.x)} m)` : '–' },
        ]}
      />
      <Fixed items={[`ääni kulkee vedessä ${fi(s.v)} m/s`]} />
    </>
  )
}
const echo = step<Echo>({
  text: 'Vene lähettää lyhyen äänen. Ääni heijastuu järven pohjasta ja palaa veneeseen. Tämä on [[kaiku]]. Etsi järven syvin kohta.',
  start: { v: 1450, flip: false, x: 60, list: [], guess: '', d: '' },
  tasks: [
    {
      text: 'Ennusta: millä kaavalla syvyys lasketaan, kun kaiku palaa ajan $t$ kuluttua?',
      key: 'guess',
      options: [
        ['full', 's = vt'],
        ['half', 's = vt : 2'],
        ['twice', 's = 2vt'],
      ],
      lock: (s) => s.list.length > 0,
    },
    { text: 'Mittaa kaiku ainakin kolmessa paikassa. Etsi syvin kohta.', done: found },
    { text: 'Laske syvyys siinä paikassa, jossa kaiku kesti kauimmin.', key: 'd', unit: 'm' },
  ],
  Scene: EchoScene,
  hint: 'Mitä syvempi vesi, sitä pidempi aika. Muunna millisekunnit sekunneiksi. Ääni kulkee matkan kaksi kertaa.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!found(s)) return { ok: false, say: s.list.length < 3 ? 'Mittaa kaiku ainakin kolmessa eri paikassa.' : 'Järvessä on vielä syvempi kohta. Siirrä venettä siihen suuntaan, jossa kaiku kestää kauemmin.' }
    const b = best(s)!
    const d = depthFrom(s.v, b.t)
    return (
      wrongNumber(s.d, d, d * 0.02, {
        at: 'd',
        unit: 'm',
        empty: 'Laske syvyys pisimmästä kaiusta.',
        far: `Kaiku kesti ${fi(b.t * 1000, 1)} ms. Muunna aika sekunneiksi ja laske matka.`,
        usual: [
          [2 * d, 'Tämä on äänen koko matka. Ääni kulkee pohjaan ja takaisin.', 2],
          [d * 1000, 'Muunna millisekunnit sekunneiksi.', d * 20],
          [2000 * d, 'Muunna millisekunnit sekunneiksi ja puolita matka.', d * 40],
        ],
      }) ?? { ok: true, say: `Syvin kohta on noin ${fi(d)} metriä syvä.${s.guess === 'half' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => {
    const depth = bed(s.flip)
    const at = s.flip ? 110 : 290
    const list = [at - 60, at + 60, at].map((x) => ({ x, t: (2 * depth(x)) / s.v }))
    return { ...s, guess: s.guess || 'half', list, x: at, d: fi(depth(at), 1) }
  },
  vary: (n) => [{ v: 1430, flip: true, x: 340 }, { v: 1470, flip: false, x: 100 }, { v: 1410, flip: true, x: 300 }][(n - 1) % 3],
  after: (s) => {
    const b = best(s)
    const t = b ? b.t : 0.08
    return `$$s=\\frac{vt}2=\\frac{${tex(s.v)}\\ \\mathrm{\\frac ms}\\cdot${tex(t, 4)}\\ \\mathrm s}2\\approx${tex(depthFrom(s.v, t))}\\ \\mathrm m$$\n\nSamalla tavalla toimivat kaikuluotain, auton pysäköintitutka, ultraäänikuva ja lepakko. Jokainen mittaa ajan ja tuntee aallon nopeuden.\n\nMaanjäristyksen etäisyys lasketaan kahden aallon aikaerosta: nopea P-aalto tulee ensin ja hidas S-aalto myöhemmin.`
  },
  limits: { v: [1400, 1500], x: [20, 380] },
})

// ------------------------------------------------------------------ 5 · into shallow water
type Shore = { f: number; v1: number; v2: number; deg: number; slant: boolean; guess: string; lam: string; turn: string }
function ShoreScene({ s, set, solved }: SceneProps<Shore>) {
  const run = useRun({ end: 2, rate: 0.1 })
  const [l1, l2] = [lengthOf(s.v1, s.f) * 100, lengthOf(s.v2, s.f) * 100]
  const known = solved || about(num(s.lam, 'cm'), l2, 0.02)
  return (
    <>
      <Tank l1={l1} l2={l2} deg={s.deg} out={refracted(s.v1, s.v2, s.deg)} phase={s.f * run.t} hidden={!known} label={`Vesiaalto tulee syvästä vedestä matalaan. Tulokulma on ${fi(s.deg)} astetta.`} />
      <RunBar run={{ ...run, rate: run.rate / 0.1, setRate: (r) => run.setRate(r * 0.1) }} digits={2} step={0.01} />
      <Slider label="Aallon tulokulma" sym="α" unit="°" value={s.deg} min={0} max={60} step={1} nudge={5} disabled={!known || solved} onLive={(deg) => set({ deg }, true)} onDone={(deg) => set({ deg, slant: s.slant || deg >= 20 })} />
      <Readings
        items={[
          { label: 'Aaltoja sekunnissa, syvä', value: `${fi(s.f)}` },
          { label: 'Aaltoja sekunnissa, matala', value: s.guess || solved ? `${fi(s.f)}` : '?' },
          ...(known && s.deg > 2 ? [{ label: 'Kulma matalassa', value: `${fi(refracted(s.v1, s.v2, s.deg))}°` }] : []),
        ]}
      />
      <Fixed items={[`nopeus syvässä ${fi(s.v1, 2)} m/s`, `nopeus matalassa ${fi(s.v2, 2)} m/s`]} />
    </>
  )
}
const shore = step<Shore>({
  text: 'Vesiaalto tulee syvästä vedestä matalaan. Matalassa vedessä aalto on hitaampi. Kuva on ylhäältä: jokainen viiva on aallonharja.',
  start: { f: 8, v1: 0.36, v2: 0.24, deg: 0, slant: false, guess: '', lam: '', turn: '' },
  tasks: [
    {
      text: 'Ennusta: mikä pysyy samana, kun aalto tulee matalaan veteen?',
      key: 'guess',
      options: [
        ['f', 'taajuus'],
        ['v', 'nopeus'],
        ['l', 'aallonpituus'],
      ],
      lock: (s) => !!s.lam.trim(),
    },
    { text: 'Laske aallonpituus matalassa vedessä.', key: 'lam', unit: 'cm' },
    { text: 'Käännä aaltoa niin, että se tulee rajaan vinosti. Tulokulma on ainakin 20°.', done: (s) => s.slant },
    {
      text: 'Mihin aallon suunta kääntyy rajalla?',
      key: 'turn',
      options: [
        ['to', 'lähemmäs normaalia'],
        ['from', 'kauemmas normaalista'],
        ['none', 'ei mihinkään'],
      ],
    },
  ],
  Scene: ShoreScene,
  hint: 'Jokainen harja, joka tulee rajalle, jatkaa sen yli. Siksi taajuus ei muutu. Normaali on katkoviiva kohtisuorassa rajaa vastaan.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    const l2 = lengthOf(s.v2, s.f) * 100
    const l1 = lengthOf(s.v1, s.f) * 100
    return (
      first(
        wrongNumber(s.lam, l2, l2 * 0.02, {
          at: 'lam',
          unit: 'cm',
          empty: 'Jaa nopeus matalassa vedessä taajuudella.',
          far: `Laske ${fi(s.v2, 2)} m/s : ${fi(s.f)} Hz ja muunna tulos senttimetreiksi.`,
          usual: [
            [l1, 'Tämä on aallonpituus syvässä vedessä. Matalassa aalto on hitaampi.', 0.05],
            [l2 / 100, 'Tulos on metreinä. Muunna se senttimetreiksi.', 0.001],
            [s.v2 * s.f, 'Kerroit taajuudella. Aallonpituus on nopeus jaettuna taajuudella.', 0.04],
          ],
        }),
        !s.slant && { ok: false, say: 'Laskit oikein. Käännä nyt aaltoa ainakin 20 astetta.' },
        wrongChoice(s.turn, 'to', { at: 'turn', empty: 'Vertaa nuolia rajan molemmilla puolilla. Kumpi on lähempänä katkoviivaa?', wrong: { from: 'Vertaa nuolien kulmia katkoviivaan. Kumpi kulma on pienempi?', none: 'Kasvata tulokulmaa. Ovatko nuolet vielä samalla suoralla?' } }),
      ) ?? { ok: true, say: `Taajuus ei muutu. Aallonpituus lyhenee: ${fi(l1, 1)} cm → ${fi(l2, 1)} cm. Kun aalto hidastuu, se kääntyy lähemmäs normaalia.${s.guess === 'f' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'f', lam: fi(lengthOf(s.v2, s.f) * 100, 2), deg: 45, slant: true, turn: 'to' }),
  vary: (n) => [{ f: 6, v1: 0.3, v2: 0.18, deg: 0 }, { f: 10, v1: 0.45, v2: 0.28, deg: 0 }, { f: 5, v1: 0.24, v2: 0.15, deg: 0 }][(n - 1) % 3],
  after: (s) =>
    `$$\\lambda_2=\\frac{v_2}f=\\frac{${tex(s.v2, 2)}\\ \\mathrm{m/s}}{${tex(s.f)}\\ \\mathrm{Hz}}=${tex(lengthOf(s.v2, s.f) * 100, 1)}\\ \\mathrm{cm}$$\n\nSuunnan muuttuminen rajalla on [[taittuminen|taittumista]]. Kulmille pätee\n\n$$\\frac{\\sin\\alpha_1}{\\sin\\alpha_2}=\\frac{v_1}{v_2}$$\n\nKulmat mitataan normaalista, ei rajasta. Sama laki koskee valoa. Siihen palataan kurssilla FY7.`,
  limits: { f: [4, 12], v1: [0.2, 0.6], v2: [0.1, 0.4], deg: [0, 60] },
})

// ------------------------------------------------------------------ everything free
type Free = { f: number; v: number; end: string }
function FreeScene({ s, set }: SceneProps<Free>) {
  const L = 6
  const run = useRun({ end: 12, rate: 0.6 })
  const ways = s.end === 'tied' ? -1 : s.end === 'free' ? 1 : 0
  return (
    <>
      <RopeView L={L} A={2.1} u={(x) => shaken(L, s.v, s.f, ways, x, run.t)} end={s.end as 'far'} mark={3} height={230} label={`Käsi heiluttaa köyttä. Taajuus on ${fi(s.f, 1)} hertsiä ja aallon nopeus ${fi(s.v, 1)} metriä sekunnissa.`} />
      <RunBar run={{ ...run, rate: run.rate / 0.6, setRate: (r) => run.setRate(r * 0.6) }} digits={1} step={0.05} />
      <Toggle
        label="Köyden pää"
        value={s.end}
        options={[
          ['far', 'hyvin kaukana'],
          ['tied', 'kiinni seinässä'],
          ['free', 'vapaa rengas'],
        ]}
        onPick={(end) => set({ end })}
      />
      <Readings items={[{ label: 'Aallonpituus', value: `${fi(clamp(s.v / s.f, 0, 99), 2)} m`, tone: 'v' }]} />
      <div className="sim-sliders">
        <Slider label="Käden taajuus" sym="f" unit="Hz" value={s.f} min={0.5} max={4} step={0.1} digits={1} {...moves(set, 'f')} />
        <Slider label="Aallon nopeus (köyden kireys)" sym="v" unit="m/s" value={s.v} min={2} max={8} step={0.2} digits={1} {...moves(set, 'v')} />
      </div>
    </>
  )
}

export default {
  terms: TERMS['fy5-aallot'],
  steps: { pulssi: pulse, pituus: long, heijastus: back, kaiku: echo, matala: shore },
  free: {
    text: 'Heiluta köyttä jatkuvasti. Mitä köydessä tapahtuu, kun aalto palaa seinästä? Muuta taajuutta hitaasti ja etsi kohdat, joissa köysi ei liiku.',
    start: { f: 1.5, v: 4, end: 'far' },
    Scene: FreeScene,
  },
  remember: [
    'Aalto kuljettaa energiaa, ei ainetta.',
    'Poikittainen aalto: aine värähtelee kohtisuorassa kulkusuuntaa vastaan. Pitkittäinen: samassa suunnassa.',
    '$v=\\lambda f$. Väliaine määrää nopeuden ja lähde taajuuden.',
    'Kiinteästä päästä pulssi palaa ylösalaisin, vapaasta samoin päin.',
    'Kaiku kulkee matkan kaksi kertaa: $s=\\frac{vt}2$.',
    'Kun väliaine vaihtuu, taajuus pysyy samana. Nopeus ja aallonpituus muuttuvat.',
  ],
  limits: 'Köysi ei vaimenna aaltoa, ja pulssin muoto säilyy. Kaikuluotaimen ääni kulkee suoraan alas. Vesiaallon nopeus muuttuu vain rajalla.',
} satisfies Lesson
