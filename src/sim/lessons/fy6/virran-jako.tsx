import { fi, near, tex } from '../../format'
import { beside, solve, type Wire } from '../../physics/circuit'
import { first, wrongNumber } from '../../player/checks'
import { Fixed, Readings, Slider } from '../../player/Controls'
import { Arrow, Stage, Sym } from '../../player/Svg'
import { Board, Dial, type Placed } from '../../scenes/Board'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

const V1 = (x: number) => `${fi(x, 1)} V`
const A1 = (x: number) => `${fi(x, 1)} A`
const Ω = (x: number) => `${fi(x, x % 1 ? 1 : 0)} Ω`
/** Pixels in a second for an ampere: 2 A and 4 A must look different. */
const PACE = 17
const HEIGHT = 330
/** Wires of a drawn circuit, each with its corners */
type Lead = [from: string, to: string, corners?: [number, number][]]
const wiresOf = (list: Lead[]) => list.map(([a, b]) => [a, b] as Wire)
const viaOf = (list: Lead[]) => list.map((x) => x[2] ?? [])

const battery = (U: number): Placed => ({ id: 'P', kind: 'battery', U, x: 0.5, y: 0.77, name: 'paristo', value: V1(U) })
const resistor = (id: string, R: number, x: number, y: number, name: string): Placed => ({ id, kind: 'resistor', R, x, y, name, value: Ω(R) })

/** The buttons that move the meter; the places in the picture do the same. */
function Places({ list, at, set, disabled }: { list: [id: string, name: string][]; at: string; set: (id: string) => void; disabled?: boolean }) {
  return (
    <div className="sim-row">
      <span className="small muted">Mittarin paikka:</span>
      <span className="sim-toggle" role="group" aria-label="Mittarin paikka">
        {list.map(([id, name]) => (
          <button key={id} type="button" aria-pressed={at === id} disabled={disabled} onClick={() => set(id)}>
            {name}
          </button>
        ))}
      </span>
    </div>
  )
}
const plus = (list: string[], x: string) => (list.includes(x) ? list : [...list, x])

// ------------------------------------------------------------------ 1 · one after the other
type Series = { U: number; R1: number; R2: number; at: string; seen: string[]; guess: string; i: string }
const SPOTS: [string, string][] = [
  ['P', 'paristo'],
  ['R1', 'R₁'],
  ['R2', 'R₂'],
]
const PLACE: Record<string, [number, number]> = { P: [0.5, 0.55], R1: [0.29, 0.1], R2: [0.71, 0.1] }

function SeriesScene({ s, set, solved }: SceneProps<Series>) {
  const at = PLACE[s.at] ? s.at : 'P'
  const free = solved || !!s.guess
  const go = (id: string) => free && set({ at: id, seen: plus(s.seen, id) })
  const parts: Placed[] = [
    battery(s.U),
    resistor('R1', s.R1, 0.29, 0.36, 'R₁'),
    resistor('R2', s.R2, 0.71, 0.36, 'R₂'),
    { id: 'A', kind: 'ammeter', x: 0.9, y: 0.58, turn: 1, name: '', value: solved ? A1(s.U / (s.R1 + s.R2)) : '? A' },
    ...SPOTS.map(([id, name]): Placed => ({ id: `V${id}`, kind: 'voltmeter', x: PLACE[id][0], y: PLACE[id][1], name: id === at ? '' : name, ghost: id !== at })),
  ]
  const leads: Lead[] = [
    ['P.a', 'R1.a', [[0.1, 0.77], [0.1, 0.36]]],
    ['R1.b', 'R2.a'],
    ['R2.b', 'A.a', [[0.9, 0.36]]],
    ['A.b', 'P.b', [[0.9, 0.77]]],
    [`V${at}.a`, `${at}.a`],
    [`V${at}.b`, `${at}.b`],
  ]
  const c = solve(parts, wiresOf(leads))
  const U = (id: string) => (solved || s.seen.includes(id) ? V1(c.U(id)) : '? V')
  return (
    <>
      <div className="sim-two board">
        <Board parts={parts} wires={wiresOf(leads)} via={viaOf(leads)} solution={c} onPick={(id) => go(id.slice(1))} pace={PACE} height={HEIGHT} label={`Paristo ja kaksi vastusta sarjassa. Jännitemittari on kytketty: ${SPOTS.find(([id]) => id === at)![1]}.`} />
        <div className="sim-dials">
          <Dial value={c.U(`V${at}`)} max={12} unit="V" name="Jännitemittari" show={solved} />
        </div>
      </div>
      <Places list={SPOTS} at={at} set={go} disabled={!free} />
      {!free && <p className="muted small">Ennusta ensin. Sitten voit siirtää mittaria.</p>}
      <Readings
        items={[
          { label: 'Paristo', value: U('P'), tone: 'v' },
          { label: 'Vastus R₁', value: U('R1'), tone: 'v' },
          { label: 'Vastus R₂', value: U('R2'), tone: 'v' },
        ]}
      />
    </>
  )
}

const series = step<Series>({
  text: 'Kaksi vastusta on [[sarjaan|sarjassa]] eli peräkkäin. Virralla on vain yksi reitti, joten sama virta kulkee molempien läpi. Entä jännite? Mittaa se.',
  start: { U: 12, R1: 4, R2: 8, at: 'P', seen: ['P'], guess: '', i: '' },
  tasks: [
    {
      text: 'Ennusta: kuinka suuri osa pariston jännitteestä on pienemmän vastuksen R₁ päiden välillä?',
      key: 'guess',
      options: [
        ['all', 'koko jännite'],
        ['half', 'puolet'],
        ['less', 'alle puolet'],
      ],
      lock: (s) => s.seen.includes('R1'),
    },
    { text: 'Mittaa kummankin vastuksen jännite: siirrä mittari.', done: (s) => s.seen.includes('R1') && s.seen.includes('R2') },
    { text: 'Laske piirin virta.', key: 'i', unit: 'A' },
  ],
  Scene: SeriesScene,
  hint: 'Virran saat kummasta tahansa vastuksesta, kun jaat **sen** jännitteen **sen** resistanssilla. Voit myös jakaa pariston jännitteen kokonaisresistanssilla.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.seen.includes('R1') || !s.seen.includes('R2')) return { ok: false, say: 'Siirrä mittari vielä kummankin vastuksen kohdalle. Käytä painikkeita tai napauta kuvaa.' }
    const I = s.U / (s.R1 + s.R2)
    return (
      wrongNumber(s.i, I, 0.03, {
        at: 'i',
        unit: 'A',
        empty: 'Jännitteet on mitattu. Laske vielä virta.',
        far: `Vastuksen R₁ jännite on ${V1(I * s.R1)} ja resistanssi ${Ω(s.R1)}. Laske siitä virta.`,
        usual: [
          [s.U / s.R1, 'Laskit pariston koko jännitteellä, mutta vastuksella R₁ on vain osa siitä.'],
          [s.U / s.R2, 'Laskit pariston koko jännitteellä, mutta vastuksella R₂ on vain osa siitä.'],
          [s.U / s.R1 + s.U / s.R2, 'Laskit kaksi virtaa yhteen. Sarjassa on vain yksi virta: sama kummassakin vastuksessa.'],
        ],
      }) ?? { ok: true, say: `${V1(I * s.R1)} + ${V1(I * s.R2)} = ${V1(s.U)}. ${s.guess === 'less' ? 'Ennusteesi piti paikkansa.' : 'Pienempi vastus sai vain osan jännitteestä.'}` }
    )
  },
  solve: (s) => ({ ...s, guess: s.guess || 'less', at: 'R1', seen: ['P', 'R1', 'R2'], i: fi(s.U / (s.R1 + s.R2), 1) }),
  vary: (n) => [{ U: 12, R1: 2, R2: 4 }, { U: 9, R1: 3, R2: 6 }, { U: 10, R1: 4, R2: 6 }][(n - 1) % 3],
  after: (s) => {
    const I = s.U / (s.R1 + s.R2)
    return `Pariston jännite jakautuu vastuksille. Kun kierrät koko [[silmukka|silmukan]], jännitteet täsmäävät: ${V1(s.U)} = ${V1(I * s.R1)} + ${V1(I * s.R2)}. Tämä on [[Kirchhoffin 2. laki]].\n\nVirta on sama, joten suurempi vastus tarvitsee suuremman jännitteen: $U=RI$. Sarjassa resistanssit lasketaan yhteen:\n\n$$I=\\frac{U}{R_1+R_2}=\\frac{${tex(s.U)}\\ \\mathrm V}{${tex(s.R1)}\\ \\Omega+${tex(s.R2)}\\ \\Omega}=${tex(I, 1)}\\ \\mathrm A$$`
  },
  limits: { U: [1, 12], R1: [1, 50], R2: [1, 50] },
})

// ------------------------------------------------------------------ 2 · another one beside it
type Beside = { U: number; R: number; wires: Wire[]; guess: string; i: string; r: string }
const ONE: Wire[] = [['P.a', 'R1.a'], ['R1.b', 'A.a'], ['A.b', 'P.b']]
const BOTH: Wire[] = [...ONE, ['R2.a', 'R1.a'], ['R2.b', 'R1.b']]
const besideParts = (s: { U: number; R: number }): Placed[] => [
  { ...battery(s.U), y: 0.8 },
  resistor('R1', s.R, 0.5, 0.13, 'R₁'),
  resistor('R2', s.R, 0.5, 0.46, 'R₂'),
  { id: 'A', kind: 'ammeter', x: 0.87, y: 0.5, turn: 1, name: 'virtamittari', brief: true },
]
const isBeside = (s: Beside) => {
  const parts = besideParts(s)
  const c = solve(parts, s.wires)
  return !c.short && c.I('R1') > 0.01 && beside(parts, s.wires, 'R2', 'R1') && near(c.I('A'), c.I('P'), 0.01)
}

function BesideScene({ s, set, solved }: SceneProps<Beside>) {
  const parts = besideParts(s)
  const c = solve(parts, s.wires)
  return (
    <>
      <div className="sim-two board">
        <div>
          <Board parts={parts} wires={s.wires} solution={c} pace={PACE} height={350} note={c.short ? 'Oikosulku!' : undefined} onWires={s.guess || solved ? (wires) => set({ wires }) : undefined} label={`Paristo, virtamittari ja kaksi samanlaista vastusta. ${isBeside(s) ? 'Vastukset ovat rinnan.' : 'Vastusta R₂ ei ole vielä kytketty rinnalle.'}`} />
          <p className="muted small">{s.guess || solved ? 'Vedä johto navasta napaan. Napauta johtoa, jos haluat poistaa sen.' : 'Ennusta ensin. Sitten voit kytkeä.'}</p>
        </div>
        <div className="sim-dials">
          <Dial value={c.short ? undefined : c.I('A')} max={6} unit="A" name="Virtamittari" show={solved} />
        </div>
      </div>
      <Readings
        items={[
          { label: 'Päävirta, kun vastuksia on yksi', value: A1(s.U / s.R), tone: 'i' },
          ...(solved ? [{ label: 'Kokonaisresistanssi', value: Ω(s.R / 2) }] : []),
        ]}
      />
    </>
  )
}

const parallel = step<Beside>({
  text: 'Paristoon on kytketty yksi vastus. Sen rinnalle lisätään toinen aivan samanlainen. Virtamittari on pariston vieressä, joten se mittaa koko virran eli **päävirran**.',
  start: { U: 12, R: 6, wires: ONE, guess: '', i: '', r: '' },
  tasks: [
    {
      text: 'Ennusta: mitä päävirralle tapahtuu, kun vastus R₂ lisätään rinnalle?',
      key: 'guess',
      options: [
        ['fall', 'Se pienenee.'],
        ['same', 'Se pysyy samana.'],
        ['grow', 'Se kasvaa.'],
      ],
      lock: isBeside,
    },
    { text: 'Kytke vastus R₂ vastuksen R₁ [[rinnan|rinnalle]]: johto kummastakin päästä.', done: isBeside },
    { text: 'Lue päävirta.', key: 'i', unit: 'A' },
    { text: 'Laske [[kokonaisresistanssi]]: pariston jännite jaettuna päävirralla.', key: 'r', unit: 'Ω' },
  ],
  Scene: BesideScene,
  hint: 'Vedä johto vastuksen R₂ vasemmasta päästä vastuksen R₁ vasempaan päähän ja toinen johto oikeasta päästä oikeaan päähän.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    const parts = besideParts(s)
    const c = solve(parts, s.wires)
    if (c.short) return { ok: false, say: 'Oikosulku! Virta pääsee paristosta takaisin ilman vastusta. Poista viimeinen johto.' }
    if (!isBeside(s)) {
      if (c.I('P') < 0.01) return { ok: false, say: 'Piiri on poikki. Vastus R₁ tarvitsee yhä samat johdot kuin alussa.' }
      if (c.I('R2') < 0.01) return { ok: false, say: 'Vastuksen R₂ läpi ei kulje virtaa. Se tarvitsee kaksi johtoa, yhden kumpaankin päähän.' }
      if (c.I('P') < s.U / s.R - 0.01) return { ok: false, say: 'Päävirta pieneni. Virta kulkee nyt vastuksesta toiseen, joten ne ovat sarjassa. Rinnan kytkettyinä niillä on samat päät.' }
      return { ok: false, say: 'Osa virrasta kulkee mittarin ohi. Kytke vastus R₂ samoihin napoihin kuin vastus R₁.' }
    }
    const I = (2 * s.U) / s.R
    return (
      first(
        wrongNumber(s.i, I, 0.11, {
          at: 'i',
          unit: 'A',
          empty: 'Kytkentä on oikein. Lue nyt mittari.',
          far: 'Katso neulan kärkeä. Kahden numeron välissä on viisi pientä väliä, joten yksi väli on 0,2 A.',
          usual: [[s.U / s.R, 'Tämä oli päävirta yhdellä vastuksella. Mitä mittari näyttää nyt?']],
        }),
        wrongNumber(s.r, s.R / 2, 0.06, {
          at: 'r',
          unit: 'Ω',
          empty: 'Lukema on oikein. Laske vielä kokonaisresistanssi.',
          far: `Pariston jännite on ${V1(s.U)} ja päävirta ${A1(I)}. Jaa jännite virralla.`,
          usual: [
            [2 * s.R, 'Laskit resistanssit yhteen. Niin tehdään sarjassa. Käytä nyt mitattua virtaa.'],
            [s.R, 'Tämä on yhden vastuksen resistanssi. Laske uudella päävirralla.'],
            [I / s.U, 'Jaoit väärin päin. Resistanssi on jännite jaettuna virralla.', 0.02],
          ],
        }),
      ) ?? { ok: true, say: `Kaksi ${Ω(s.R)}:n vastusta rinnan vastaa yhtä ${Ω(s.R / 2)}:n vastusta.${s.guess === 'grow' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, wires: BOTH, guess: s.guess || 'grow', i: fi((2 * s.U) / s.R, 1), r: fi(s.R / 2, s.R % 2 ? 1 : 0) }),
  vary: (n) => [{ U: 12, R: 8 }, { U: 12, R: 4 }, { U: 9, R: 9 }][(n - 1) % 3],
  after: (s) =>
    `Uusi vastus avaa virralle **toisen reitin**. Kummankin vastuksen päiden välillä on pariston koko jännite, joten kummankin läpi kulkee ${A1(s.U / s.R)}. Yhteensä virta on ${A1((2 * s.U) / s.R)}.\n\nKun virta kasvaa, kokonaisresistanssi pienenee. Se on rinnankytkennässä aina pienempi kuin pienin vastus:\n\n$$\\frac1R=\\frac1{R_1}+\\frac1{R_2}$$`,
  limits: { U: [1, 12], R: [4, 50] },
})

// ------------------------------------------------------------------ 3 · where the wires part
type Node = { U: number; R1: number; R2: number; at: string; seen: string[]; guess: string; i: string }
const TAPS: [string, string][] = [
  ['A1', 'haara 1'],
  ['A2', 'haara 2'],
  ['A0', 'päävirta'],
]
const BRANCHES: Lead[] = [
  ['P.a', 'A0.a', [[0.1, 0.77]]],
  ['A0.b', 'N.a'],
  ['N.a', 'A1.a', [[0.1, 0.14]]],
  ['A1.b', 'R1.a'],
  ['R1.b', 'M.a', [[0.9, 0.14]]],
  ['N.a', 'A2.a'],
  ['A2.b', 'R2.a'],
  ['R2.b', 'M.a'],
  ['M.a', 'P.b', [[0.9, 0.77]]],
]
const JOINTS: Placed[] = [
  { id: 'N', kind: 'node', x: 0.1, y: 0.45, name: 'solmu' },
  { id: 'M', kind: 'node', x: 0.9, y: 0.45, name: '' },
]
const SPOT: Record<string, Pick<Placed, 'x' | 'y' | 'turn'>> = { A0: { x: 0.1, y: 0.62, turn: 3 }, A1: { x: 0.345, y: 0.14 }, A2: { x: 0.345, y: 0.45 } }

function NodeScene({ s, set, solved }: SceneProps<Node>) {
  const at = SPOT[s.at] ? s.at : 'A1'
  const may = (id: string) => solved || (!!s.guess && (id !== 'A0' || !!s.i.trim()))
  const go = (id: string) => may(id) && set({ at: id, seen: plus(s.seen, id) })
  const known = (id: string) => solved || s.seen.includes(id)
  const now: Record<string, number> = { A0: s.U / s.R1 + s.U / s.R2, A1: s.U / s.R1, A2: s.U / s.R2 }
  const parts: Placed[] = [
    battery(s.U),
    resistor('R1', s.R1, 0.68, 0.14, 'R₁'),
    resistor('R2', s.R2, 0.68, 0.45, 'R₂'),
    ...TAPS.map(([id, name]): Placed => ({ id, kind: 'ammeter', ...SPOT[id], name: id === at ? '' : name, value: known(id) ? A1(now[id]) : undefined, ghost: id !== at })),
    ...JOINTS,
  ]
  const c = solve(parts, wiresOf(BRANCHES))
  return (
    <>
      <div className="sim-two board">
        <Board parts={parts} wires={wiresOf(BRANCHES)} via={viaOf(BRANCHES)} solution={c} onPick={go} pace={PACE} height={HEIGHT} label={`Paristo ja kaksi vastusta rinnan. Johto haarautuu solmussa. Virtamittari: ${TAPS.find(([id]) => id === at)![1]}.`} />
        <div className="sim-dials">
          <Dial value={c.I(at)} max={6} unit="A" name="Virtamittari" show={solved} />
        </div>
      </div>
      <div className="sim-row">
        <span className="small muted">Mittarin paikka:</span>
        <span className="sim-toggle" role="group" aria-label="Mittarin paikka">
          {TAPS.map(([id, name]) => (
            <button key={id} type="button" aria-pressed={at === id} disabled={!may(id)} onClick={() => go(id)}>
              {name}
            </button>
          ))}
        </span>
      </div>
      {!solved && !s.seen.includes('A0') && <p className="muted small">{s.guess ? 'Päävirtaa voi mitata vasta, kun olet laskenut sen.' : 'Ennusta ensin. Sitten voit siirtää mittaria.'}</p>}
    </>
  )
}

const node = step<Node>({
  text: 'Vastukset ovat rinnan. Johto haarautuu kohdassa, jonka nimi on [[solmu]]. Osa virrasta menee haaraan 1 ja osa haaraan 2.',
  start: { U: 12, R1: 6, R2: 3, at: 'A1', seen: ['A1'], guess: '', i: '' },
  tasks: [
    {
      text: 'Ennusta: kummassa haarassa virta on suurempi?',
      key: 'guess',
      options: [
        ['small', 'pienemmän vastuksen haarassa'],
        ['big', 'suuremman vastuksen haarassa'],
        ['same', 'yhtä suuri molemmissa'],
      ],
      lock: (s) => s.seen.includes('A2'),
    },
    { text: 'Mittaa kummankin haaran virta.', done: (s) => s.seen.includes('A1') && s.seen.includes('A2') },
    { text: 'Laske päävirta haarojen virroista.', key: 'i', unit: 'A', lock: (s) => s.seen.includes('A0') },
    { text: 'Siirrä mittari päävirran kohdalle ja vertaa.', done: (s) => s.seen.includes('A0') },
  ],
  Scene: NodeScene,
  hint: 'Ajattele solmua risteyksenä. Kaikki, mikä tulee risteykseen, myös lähtee siitä. Kuinka paljon siis tulee, jos tiedät, kuinka paljon kumpaankin haaraan lähtee?',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.seen.includes('A2')) return { ok: false, say: 'Siirrä mittari vielä haaraan 2.' }
    const [a, b] = [s.U / s.R1, s.U / s.R2]
    const v = wrongNumber(s.i, a + b, 0.06, {
      at: 'i',
      unit: 'A',
      empty: 'Haarojen virrat on mitattu. Laske niistä päävirta.',
      far: `Haarojen virrat ovat ${A1(a)} ja ${A1(b)}. Molemmat tulevat samasta johdosta.`,
      usual: [
        [(a + b) / 2, 'Tämä on virtojen keskiarvo. Kuinka paljon virtaa tarvitaan, jotta **molemmat** haarat saavat osansa?'],
        [Math.abs(a - b), 'Laskit virtojen erotuksen. Molemmat virrat lähtevät solmusta samaan aikaan.'],
        [Math.max(a, b), 'Tämä on vain toisen haaran virta. Mistä toisen haaran virta tulee?'],
      ],
    })
    // a wrong number that has been put to the test can be changed again
    if (v) return s.seen.includes('A0') && s.i.trim() ? { ...v, say: `Mittari näytti ${A1(a + b)}. ${v.say}` } : v
    if (!s.seen.includes('A0')) return { ok: false, say: 'Lasku on oikein. Tarkista se vielä mittarilla.' }
    return { ok: true, say: `${A1(a)} + ${A1(b)} = ${A1(a + b)}. ${s.guess === 'small' ? 'Ennusteesi piti paikkansa.' : 'Enemmän virtaa meni sinne, missä vastus on pienempi.'}` }
  },
  solve: (s) => ({ ...s, guess: s.guess || 'small', at: 'A0', seen: ['A1', 'A2', 'A0'], i: fi(s.U / s.R1 + s.U / s.R2, 1) }),
  vary: (n) => [{ U: 12, R1: 4, R2: 12 }, { U: 12, R1: 12, R2: 6 }, { U: 9, R1: 9, R2: 3 }][(n - 1) % 3],
  after: (s) =>
    `Solmuun tulee yhtä paljon virtaa kuin siitä lähtee: ${A1(s.U / s.R1 + s.U / s.R2)} = ${A1(s.U / s.R1)} + ${A1(s.U / s.R2)}. Tämä on [[Kirchhoffin 1. laki]]. Varaus ei katoa eikä kerry solmuun.\n\nKummallakin haaralla on pariston koko jännite. Siksi $I=\\frac UR$ on suurempi siellä, missä resistanssi on pienempi. Virta ei siis jakaudu aina tasan.`,
  limits: { U: [1, 12], R1: [3, 50], R2: [3, 50] },
})

// ------------------------------------------------------------------ 4 · the last current
type Last = { a: number; b: number; c: number; dir: string; i: string }
const missing = (s: Last) => Number((s.a - s.b - s.c).toFixed(2))

function LastScene({ s, solved }: SceneProps<Last>) {
  const x = missing(s)
  // I1 comes in; the rest leave. The last one as the student thinks, or as it is.
  const dir = solved ? (x > 0 ? 'out' : 'in') : s.dir
  const size = solved ? A1(Math.abs(x)) : '?'
  const into = s.a + (dir === 'in' && solved ? -x : 0)
  const out = s.b + s.c + (dir === 'out' && solved ? x : 0)
  return (
    <>
      <Stage height={290} label={`Solmu, jossa on neljä johtoa. Virta 1 tulee solmuun: ${A1(s.a)}. Virta 2 lähtee: ${A1(s.b)}. Virta 3 lähtee: ${A1(s.c)}. Virta 4 on tuntematon.`} className="sim-board">
        {(w, h) => {
          const [cx, cy] = [w / 2, h / 2]
          const [X, Y] = [Math.min(170, w / 2 - 14), h / 2 - 14]
          const wires: { ux: number; uy: number; in?: boolean; I: number; sym: string; text: string }[] = [
            { ux: -1, uy: 0, in: true, I: s.a, sym: 'I_1', text: A1(s.a) },
            { ux: 0, uy: -1, in: false, I: s.b, sym: 'I_2', text: A1(s.b) },
            { ux: 1, uy: 0, in: false, I: s.c, sym: 'I_3', text: A1(s.c) },
            { ux: 0, uy: 1, in: dir ? dir === 'in' : undefined, I: solved ? Math.abs(x) : 0, sym: 'I_4', text: size === '?' ? '= ?' : size },
          ]
          return (
            <>
              {wires.map((k) => {
                const [ex, ey] = [cx + k.ux * (k.ux ? X : 0), cy + k.uy * (k.uy ? Y : 0)]
                const [a, b] = k.in ? [`${ex} ${ey}`, `${cx} ${cy}`] : [`${cx} ${cy}`, `${ex} ${ey}`]
                // the arrow stands beside its wire
                const [mx, my] = [cx + k.ux * X * 0.55 + (k.uy ? 22 : 0), cy + k.uy * Y * 0.6 - (k.ux ? 20 : 0)]
                const way = k.in ? -1 : 1
                return (
                  <g key={k.sym} className="sim-wire">
                    <path className="cable" d={`M${a}L${b}`} />
                    {k.I > 0 && <path className="flow" d={`M${a}L${b}`} style={{ animationDuration: `${(18 / Math.min(110, k.I * 28)).toFixed(2)}s` }} />}
                    {k.in !== undefined && <Arrow x={mx - k.ux * way * 24} y={my - k.uy * way * 24} dx={k.ux * way * 48} dy={k.uy * way * 48} kind="mu" />}
                    <Sym x={k.ux ? mx : mx + 14} y={k.ux ? my - 14 : my + 5} s={k.sym} anchor={k.ux ? 'middle' : 'start'} size={17}>
                      {k.text.startsWith('=') ? k.text : `= ${k.text}`}
                    </Sym>
                  </g>
                )
              })}
              <g className="sim-part joint">
                <circle cx={cx} cy={cy} r={9} />
              </g>
            </>
          )
        }}
      </Stage>
      <Readings
        items={[
          { label: 'Tulee solmuun', value: `${A1(into)}${!solved && dir === 'in' ? ' + ?' : ''}`, tone: 'i' },
          { label: 'Lähtee solmusta', value: `${A1(out)}${!solved && dir === 'out' ? ' + ?' : ''}`, tone: 'i' },
        ]}
      />
    </>
  )
}

const last = step<Last>({
  text: 'Isossa piirissä solmuun voi tulla monta johtoa. Kolme virtaa tunnetaan. Nuoli näyttää, kumpaan suuntaan virta kulkee. Päättele neljäs virta.',
  start: { a: 3, b: 1.2, c: 2.3, dir: '', i: '' },
  tasks: [
    {
      text: 'Kumpaan suuntaan virta $I_4$ kulkee?',
      key: 'dir',
      options: [
        ['in', 'solmuun päin'],
        ['out', 'solmusta poispäin'],
      ],
    },
    { text: 'Laske virran $I_4$ suuruus.', key: 'i', unit: 'A' },
  ],
  Scene: LastScene,
  hint: 'Laske ensin, kuinka paljon virtaa tulee, ja sitten, kuinka paljon lähtee. Kumpaa on nyt liian vähän?',
  check: (s) => {
    const x = missing(s)
    const right = x > 0 ? 'out' : 'in'
    if (!s.dir) return { ok: false, at: 'dir', say: `Laske ensin tunnetut virrat. Solmuun tulee ${A1(s.a)}. Kuinka paljon siitä lähtee?` }
    if (s.dir !== right) return { ok: false, at: 'dir', say: `Solmuun tulee ${A1(s.a)}, ja siitä lähtee ${A1(s.b)} + ${A1(s.c)} = ${A1(s.b + s.c)}. Jos virta $I_4$ kulkisi valitsemaasi suuntaan, olisivatko summat yhtä suuret?` }
    return (
      wrongNumber(s.i, Math.abs(x), 0.02, {
        at: 'i',
        unit: 'A',
        empty: 'Suunta on oikein. Kuinka paljon virtaa puuttuu?',
        far: `Solmuun tulevien virtojen summan pitää olla sama kuin lähtevien. Nyt tulee ${A1(s.a)} ja lähtee ${A1(s.b + s.c)}.`,
        usual: [
          [s.a + s.b + s.c, 'Laskit kaikki virrat yhteen. Erottele ensin tulevat ja lähtevät virrat.'],
          [s.b + s.c, 'Tämä on lähtevien virtojen summa. Vertaa sitä tulevaan virtaan.'],
          [-Math.abs(x), 'Suunta on jo valittu. Kirjoita virran suuruus ilman miinusmerkkiä.'],
        ],
      }) ?? { ok: true, say: right === 'in' ? 'Solmusta lähtee enemmän kuin virta 1 tuo. Loput tulevat neljättä johtoa pitkin.' : 'Virta 1 tuo enemmän kuin kaksi muuta vievät. Loput lähtevät neljättä johtoa pitkin.' }
    )
  },
  solve: (s) => ({ ...s, dir: missing(s) > 0 ? 'out' : 'in', i: fi(Math.abs(missing(s)), 1) }),
  vary: (n) => [{ a: 4, b: 1.5, c: 1 }, { a: 2.5, b: 2, c: 1.1 }, { a: 5, b: 0.8, c: 3 }][(n - 1) % 3],
  after: (s) => {
    const x = missing(s)
    const sum = x > 0 ? `${tex(s.a, 1)}\\ \\mathrm A=${tex(s.b, 1)}\\ \\mathrm A+${tex(s.c, 1)}\\ \\mathrm A+I_4` : `${tex(s.a, 1)}\\ \\mathrm A+I_4=${tex(s.b, 1)}\\ \\mathrm A+${tex(s.c, 1)}\\ \\mathrm A`
    return `Kirjoita yhtälö: tulevat virrat vasemmalle, lähtevät oikealle.\n\n$$${sum}$$\n\n$$I_4=${tex(Math.abs(x), 1)}\\ \\mathrm A$$\n\nJos et tiedä suuntaa, voit arvata sen. Jos tulos on negatiivinen, virta kulkee vastakkaiseen suuntaan.`
  },
  limits: { a: [0.5, 6], b: [0.1, 6], c: [0.1, 6] },
})

// ------------------------------------------------------------------ 5 · one branch opens
type Open = { U: number; R: number; open: boolean; lamp: string; main: string; i: string }
const LAMPS: Lead[] = [
  ['P.a', 'A.a', [[0.1, 0.77]]],
  ['A.b', 'N.a'],
  ['N.a', 'L1.a', [[0.1, 0.14]]],
  ['L1.b', 'M.a', [[0.9, 0.14]]],
  ['N.a', 'K.a'],
  ['K.b', 'L2.a'],
  ['L2.b', 'M.a'],
  ['M.a', 'P.b', [[0.9, 0.77]]],
]

function OpenScene({ s, set, solved }: SceneProps<Open>) {
  const free = solved || (!!s.lamp && !!s.main)
  const full = (s.U * s.U) / s.R
  const parts: Placed[] = [
    battery(s.U),
    { id: 'A', kind: 'ammeter', ...SPOT.A0, name: 'päävirta' },
    { id: 'L1', kind: 'lamp', R: s.R, x: 0.5, y: 0.14, name: 'lamppu A', full },
    { id: 'K', kind: 'switch', closed: !s.open, x: 0.345, y: 0.45, name: 'kytkin' },
    { id: 'L2', kind: 'lamp', R: s.R, x: 0.68, y: 0.45, name: 'lamppu B', full },
    ...JOINTS.map((x) => ({ ...x, name: '' })),
  ]
  const c = solve(parts, wiresOf(LAMPS))
  const toggle = () => set({ open: !s.open })
  return (
    <>
      <div className="sim-two board">
        <Board parts={parts} wires={wiresOf(LAMPS)} via={viaOf(LAMPS)} solution={c} onToggle={free ? toggle : undefined} pace={PACE} height={HEIGHT} label={`Kaksi samanlaista lamppua rinnan. Lampun B haarassa on kytkin, joka on ${s.open ? 'auki. Lamppu B ei pala' : 'kiinni. Molemmat lamput palavat'}.`} />
        <div className="sim-dials">
          <Dial value={c.I('A')} max={6} unit="A" name="Päävirta" show={solved} />
          <button type="button" className="btn small" disabled={!free} onClick={toggle}>
            {s.open ? 'Sulje kytkin' : 'Avaa kytkin'}
          </button>
          {!free && <p className="muted small">Ennusta ensin molemmat. Sitten voit kokeilla.</p>}
        </div>
      </div>
      <Fixed items={[`pariston jännite ${V1(s.U)}`, `lampun resistanssi ${Ω(s.R)}`, `päävirta alussa ${A1((2 * s.U) / s.R)}`]} />
    </>
  )
}

const open = step<Open>({
  text: 'Kaksi samanlaista lamppua on rinnan. Toisessa haarassa on kytkin. Kun kytkin avataan, haara katkeaa ja lamppu B sammuu. Mitä muualla tapahtuu?',
  start: { U: 12, R: 6, open: false, lamp: '', main: '', i: '' },
  tasks: [
    {
      text: 'Ennusta: mitä lampulle A tapahtuu?',
      key: 'lamp',
      options: [
        ['more', 'Se kirkastuu.'],
        ['same', 'Se palaa kuten ennen.'],
        ['less', 'Se himmenee.'],
      ],
      lock: (s) => s.open,
    },
    {
      text: 'Ennusta: mitä päävirralle tapahtuu?',
      key: 'main',
      options: [
        ['more', 'Se kasvaa.'],
        ['same', 'Se pysyy samana.'],
        ['less', 'Se pienenee.'],
      ],
      lock: (s) => s.open,
    },
    { text: 'Avaa kytkin ja vertaa.', done: (s) => s.open },
    { text: 'Kuinka suuri päävirta on nyt?', key: 'i', unit: 'A' },
  ],
  Scene: OpenScene,
  hint: 'Kysy lampusta A: muuttuiko sen jännite? Se on yhä kytketty samaan paristoon samoilla johdoilla.',
  check: (s) => {
    if (!s.lamp || !s.main) return { ok: false, at: s.lamp ? 'main' : 'lamp', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.open) return { ok: false, say: 'Avaa nyt kytkin ja katso lamppua A ja mittaria.' }
    const I = s.U / s.R
    const v = wrongNumber(s.i, I, 0.11, {
      at: 'i',
      unit: 'A',
      empty: 'Lue vielä mittari, tai laske päävirta.',
      far: 'Vain lamppu A palaa. Laske sen virta: pariston jännite jaettuna lampun resistanssilla.',
      usual: [
        [2 * I, 'Tämä oli päävirta ennen. Silloin virtaa kulki kahteen haaraan.'],
        [I / 2, 'Lamppu A saa yhä pariston koko jännitteen. Käytä sitä.'],
      ],
    })
    if (v) return v
    const right = (s.lamp === 'same' ? 1 : 0) + (s.main === 'less' ? 1 : 0)
    return { ok: true, say: `Lamppu A palaa kuten ennen, ja päävirta on puolet entisestä.${right === 2 ? ' Molemmat ennusteesi pitivät paikkansa.' : right ? ' Toinen ennusteistasi piti paikkansa.' : ''}` }
  },
  solve: (s) => ({ ...s, open: true, lamp: s.lamp || 'same', main: s.main || 'less', i: fi(s.U / s.R, 1) }),
  vary: (n) => [{ U: 6, R: 3 }, { U: 9, R: 6 }, { U: 12, R: 4 }][(n - 1) % 3],
  after: (s) =>
    `Lampun A päiden välillä on yhä ${V1(s.U)}, joten sen virta ei muutu. Päävirrasta puuttuu vain lampun B osuus.\n\nLampun B virta ei siis siirry lamppuun A. Paristo ei työnnä piiriin aina samaa virtaa: virta riippuu siitä, mitä paristoon on kytketty.\n\nKodin laitteet ovat rinnan juuri tästä syystä. Kun sammutat yhden, muut toimivat kuten ennen.`,
  limits: { U: [1, 12], R: [3, 50] },
})

// ------------------------------------------------------------------ 6 · three lamps
type Three = { U: number; on: boolean; out: boolean; best: string; u: string; gone: string }
const THREE: Lead[] = [
  ['P.a', 'K.a', [[0.1, 0.77]]],
  ['K.b', 'N.a'],
  ['N.a', 'A.a', [[0.1, 0.14]]],
  ['A.b', 'M.a', [[0.9, 0.14]]],
  ['N.a', 'B.a'],
  ['B.b', 'C.a'],
  ['C.b', 'M.a'],
  ['M.a', 'P.b', [[0.9, 0.77]]],
]
const LAMP_R = 6

function ThreeScene({ s, set, solved }: SceneProps<Three>) {
  const full = (s.U * s.U) / LAMP_R
  const lamp = (id: string, x: number, y: number): Placed => ({ id, kind: 'lamp', R: LAMP_R, x, y, name: `lamppu ${id}`, full })
  const parts: Placed[] = [
    battery(s.U),
    { id: 'K', kind: 'switch', closed: s.on, ...SPOT.A0, name: 'kytkin' },
    lamp('A', 0.5, 0.14),
    s.out ? { id: 'B', kind: 'switch', closed: false, empty: true, x: 0.345, y: 0.45, name: 'B on irrotettu' } : lamp('B', 0.345, 0.45),
    lamp('C', 0.68, 0.45),
    ...JOINTS.map((x) => ({ ...x, name: '' })),
  ]
  const c = solve(parts, wiresOf(THREE))
  const light = (id: string) => (c.I(id) > 0.01 ? 'palaa' : 'ei pala')
  const toggle = () => set({ on: !s.on })
  return (
    <>
      <Board parts={parts} wires={wiresOf(THREE)} via={viaOf(THREE)} solution={c} onToggle={solved || s.best ? toggle : undefined} pace={PACE * 1.5} height={HEIGHT} label={`Lamppu A on yksin ylemmässä haarassa. Lamput B ja C ovat peräkkäin alemmassa haarassa. Lamppu A ${light('A')}, ${s.out ? 'lamppu B on irrotettu' : `lamppu B ${light('B')}`}, lamppu C ${light('C')}.`} />
      <div className="sim-row">
        <button type="button" className="btn small" disabled={!(solved || s.best)} onClick={toggle}>
          {s.on ? 'Avaa kytkin' : 'Sulje kytkin'}
        </button>
        <button type="button" className="btn small" disabled={!(solved || (s.on && s.gone))} onClick={() => set({ out: !s.out })}>
          {s.out ? 'Laita lamppu B takaisin' : 'Irrota lamppu B'}
        </button>
      </div>
      <Readings
        items={[
          { label: 'Paristo', value: V1(s.U), tone: 'v' },
          ...(solved ? ['A', 'B', 'C'].filter((id) => id !== 'B' || !s.out).map((id) => ({ label: `Lamppu ${id}`, value: `${V1(c.I(id) > 0.01 ? c.U(id) : 0)}, ${A1(c.I(id))}` })) : []),
        ]}
      />
    </>
  )
}

const three = step<Three>({
  text: 'Tässä piirissä on kolme samanlaista lamppua. Nyt tarvitset molempia sääntöjä: miten jännite jakautuu sarjassa ja mikä on sama rinnankytkennässä.',
  start: { U: 12, on: false, out: false, best: '', u: '', gone: '' },
  tasks: [
    {
      text: 'Ennusta: mikä lamppu palaa kirkkaimmin?',
      key: 'best',
      options: [
        ['A', 'A'],
        ['B', 'B'],
        ['C', 'C'],
        ['all', 'kaikki yhtä kirkkaasti'],
      ],
      lock: (s) => s.on,
    },
    { text: 'Sulje kytkin ja katso.', done: (s) => s.on },
    { text: 'Laske lampun B jännite.', key: 'u', unit: 'V' },
    {
      text: 'Ennusta: mitä tapahtuu, jos lamppu B irrotetaan?',
      key: 'gone',
      options: [
        ['c', 'Vain C sammuu.'],
        ['bright', 'C sammuu ja A kirkastuu.'],
        ['all', 'A ja C sammuvat.'],
      ],
      lock: (s) => s.out,
    },
    { text: 'Irrota lamppu B ja katso.', done: (s) => s.out },
  ],
  Scene: ThreeScene,
  hint: 'Kulje virran reittiä plusnavasta miinusnapaan. Ylemmässä haarassa on yksi lamppu, alemmassa kaksi peräkkäin. Kuinka suuri jännite kummankin haaran päiden välillä on?',
  check: (s) => {
    if (!s.best) return { ok: false, at: 'best', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.on) return { ok: false, say: s.u || s.gone ? 'Kytkin on auki. Sulje se.' : 'Sulje nyt kytkin ja vertaa lamppujen kirkkautta.' }
    const v = wrongNumber(s.u, s.U / 2, 0.06, {
      at: 'u',
      unit: 'V',
      empty: 'Lamppu A palaa kirkkaimmin. Laske vielä lampun B jännite.',
      far: `Alemman haaran päiden välillä on ${V1(s.U)}. Lamput B ja C ovat samanlaisia ja peräkkäin.`,
      usual: [
        [s.U, 'Tämä on koko haaran jännite. Haarassa on kaksi lamppua peräkkäin.'],
        [s.U / 3, 'Jaoit jännitteen kolmella. Lamppu A on kuitenkin omassa haarassaan.'],
        [s.U / LAMP_R / 2, 'Tämä on haaran virta. Laske siitä vielä jännite: $U=RI$.'],
      ],
    })
    if (v) return v
    if (!s.gone) return { ok: false, at: 'gone', say: 'Jännite on oikein. Ennusta vielä, mitä tapahtuu, jos lamppu B irrotetaan.' }
    if (!s.out) return { ok: false, say: 'Irrota nyt lamppu B ja katso, pitikö ennuste paikkansa.' }
    return { ok: true, say: `Lamppu C sammuu, ja lamppu A palaa kuten ennen.${s.gone === 'c' ? ' Ennusteesi piti paikkansa.' : ''}` }
  },
  solve: (s) => ({ ...s, on: true, out: true, best: s.best || 'A', u: fi(s.U / 2, 1), gone: s.gone || 'c' }),
  vary: (n) => ({ U: [9, 6, 10][(n - 1) % 3] }),
  after: (s) =>
    `**Rinnan:** kummallakin haaralla on pariston koko jännite. Lamppu A saa siis ${V1(s.U)}.\n\n**Sarjassa:** lamput B ja C jakavat saman jännitteen, joten kumpikin saa ${V1(s.U / 2)}. Myös niiden virta on puolet lampun A virrasta. Siksi ne palavat himmeämmin.\n\nKun B irrotetaan, koko alempi haara katkeaa. Lampun A jännite ei muutu.`,
  limits: { U: [1, 12] },
})

// ------------------------------------------------------------------ the end
type Free = { U: number; R1: number; R2: number; R3: number; closed: boolean }
const MIXED: Lead[] = [
  ['P.a', 'R1.a', [[0.1, 0.77]]],
  ['R1.b', 'N.a'],
  ['N.a', 'R2.a', [[0.1, 0.14]]],
  ['R2.b', 'M.a', [[0.9, 0.14]]],
  ['N.a', 'K.a'],
  ['K.b', 'R3.a'],
  ['R3.b', 'M.a'],
  ['M.a', 'P.b', [[0.9, 0.77]]],
]
function FreeScene({ s, set }: SceneProps<Free>) {
  const parts: Placed[] = [
    battery(s.U),
    { ...resistor('R1', s.R1, 0.1, 0.62, 'R₁'), turn: 3 },
    resistor('R2', s.R2, 0.5, 0.14, 'R₂'),
    { id: 'K', kind: 'switch', closed: s.closed, x: 0.345, y: 0.45, name: 'kytkin' },
    resistor('R3', s.R3, 0.68, 0.45, 'R₃'),
    ...JOINTS.map((x) => ({ ...x, name: '' })),
  ]
  const c = solve(parts, wiresOf(MIXED))
  const one = (id: string, name: string) => ({ label: name, value: `${fi(c.U(id), 1)} V, ${fi(c.I(id), 2)} A` })
  return (
    <>
      <Board parts={parts} wires={wiresOf(MIXED)} via={viaOf(MIXED)} solution={c} onToggle={() => set({ closed: !s.closed })} pace={PACE * 1.5} height={HEIGHT} label="Vastus R₁ on sarjassa. Sen jälkeen vastukset R₂ ja R₃ ovat rinnan." />
      <div className="sim-sliders">
        <Slider label="Pariston jännite" sym="U" unit="V" value={s.U} min={1} max={24} onLive={(U) => set({ U }, true)} onDone={(U) => set({ U })} />
        <Slider label="Vastus" sym={<>R<sub>1</sub></>} unit="Ω" value={s.R1} min={1} max={24} onLive={(R1) => set({ R1 }, true)} onDone={(R1) => set({ R1 })} />
        <Slider label="Vastus" sym={<>R<sub>2</sub></>} unit="Ω" value={s.R2} min={1} max={24} onLive={(R2) => set({ R2 }, true)} onDone={(R2) => set({ R2 })} />
        <Slider label="Vastus" sym={<>R<sub>3</sub></>} unit="Ω" value={s.R3} min={1} max={24} onLive={(R3) => set({ R3 }, true)} onDone={(R3) => set({ R3 })} />
      </div>
      <Readings
        items={[
          one('R1', 'Vastus R₁'),
          one('R2', 'Vastus R₂'),
          one('R3', 'Vastus R₃'),
          { label: 'Kokonaisresistanssi', value: `${fi(s.U / c.I('P'), 1)} Ω` },
        ]}
      />
    </>
  )
}

const lesson: Lesson = {
  terms: TERMS['fy6-virran-jako'],
  steps: { sarja: series, rinnan: parallel, solmu: node, suunta: last, katkos: open, lamput: three },
  free: {
    text: 'Vastus R₁ on sarjassa, ja sen jälkeen R₂ ja R₃ ovat rinnan. Muuta arvoja ja avaa kytkin. Kokeile: mitä vastuksen R₁ jännitteelle tapahtuu, kun kytkin avataan?',
    start: { U: 12, R1: 4, R2: 6, R3: 12, closed: true },
    Scene: FreeScene,
  },
  remember: [
    'Sarjassa virta on sama, ja jännitteet lasketaan yhteen. $R=R_1+R_2$.',
    'Rinnan jännite on sama, ja virrat lasketaan yhteen. $\\frac1R=\\frac1{R_1}+\\frac1{R_2}$.',
    'Kirchhoffin 1. laki: solmuun tulee yhtä paljon virtaa kuin siitä lähtee.',
    'Kirchhoffin 2. laki: silmukassa pariston jännite on yhtä suuri kuin vastusten jännitteet yhteensä.',
    'Rinnankytkennän kokonaisresistanssi on pienempi kuin pienin vastus.',
  ],
  limits: 'Johdoilla ja paristolla ei ole resistanssia. Lampun resistanssi on mallissa aina sama. Oikea hehkulamppu johtaa paremmin, kun se on himmeä ja viileä, joten todelliset arvot poikkeavat hieman.',
}
export default lesson
