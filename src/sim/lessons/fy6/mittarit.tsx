import { fi, near, num, tex } from '../../format'
import { beside, solve, type Part, type Solution, type Wire } from '../../physics/circuit'
import { Readings, Slider } from '../../player/Controls'
import { Board, Dial, type Placed } from '../../scenes/Board'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps, type Verdict } from '../../types'

const OHMS = 3
const V1 = (x: number) => `${fi(x, 1)} V`
const Ω = (x: number) => (x >= 1e6 ? `${fi(x / 1e6, x < 1e7 ? 1 : 0)} MΩ` : x >= 1000 ? `${fi(x / 1000, x < 1e4 ? 1 : 0)} kΩ` : `${fi(x, x < 0.1 ? 3 : x < 1 ? 2 : x < 10 ? 1 : 0)} Ω`)

const battery = (U: number): Placed => ({ id: 'P', kind: 'battery', U, x: 0.5, y: 0.83, name: 'paristo', value: V1(U) })
const lamp = (x = 0.5, y = 0.15): Placed => ({ id: 'L', kind: 'lamp', R: OHMS, x, y, name: 'lamppu', full: 12 })
const ammeter = (x: number, y: number, turn: 0 | 1 = 1, R?: number): Placed => ({ id: 'A', kind: 'ammeter', R, x, y, turn, name: 'virtamittari' })
const voltmeter = (x: number, y: number, turn: 0 | 1 = 0, R?: number): Placed => ({ id: 'V', kind: 'voltmeter', R, x, y, turn, name: 'jännitemittari' })

/** The lamp shines, and all of its current goes through the ammeter. */
const inLoop = (c: Solution) => !c.short && c.I('L') > 0.01 && near(c.I('A'), c.I('L'), 0.01 * c.I('L'))
const beLamp = (parts: Part[], wires: Wire[], c: Solution) => !c.short && c.I('L') > 0.01 && beside(parts, wires, 'V', 'L')

const SHORT = 'Oikosulku! Virta kulkee paristosta takaisin paristoon melkein ilman vastusta. Oikeassa kytkennässä johdot kuumenisivat. Poista viimeinen johto.'
const HOW = 'Vedä johto navasta napaan. Siirrä johtoa vetämällä sen päästä. Napauta johtoa, jos haluat poistaa sen.'

function Legend({ edit }: { edit?: boolean }) {
  return (
    <p className="sim-legend small muted">
      {edit && <span>{HOW}</span>}
      <span>
        <i aria-hidden>•••</i> Pisteet liikkuvat virran suuntaan.
      </span>
    </p>
  )
}

const reading = (c: Solution, x: number) => (c.short ? undefined : x)
const note = (c: Solution) => (c.short ? 'Oikosulku!' : undefined)
const lampSays = (c: Solution) => (c.I('L') > 0.01 ? 'Lamppu palaa.' : 'Lamppu ei pala.')

// ------------------------------------------------------------------ 1 · a closed loop
type Loop = { closed: boolean; wires: Wire[] }
const LOOP: Wire[] = [['P.a', 'K.a'], ['K.b', 'L.a'], ['L.b', 'P.b']]
/** Two meters side by side: on a narrow board their names would run into each other. */
const brief = (p: Placed): Placed => ({ ...p, brief: true })
const loopParts = (closed: boolean): Placed[] => [battery(6), { id: 'K', kind: 'switch', closed, x: 0.13, y: 0.5, turn: 3, name: 'kytkin' }, lamp()]

function LoopScene({ s, set, solved }: SceneProps<Loop>) {
  const parts = loopParts(s.closed)
  const c = solve(parts, s.wires)
  return (
    <>
      <Board
        parts={parts}
        wires={s.wires}
        solution={c}
        onWires={(wires) => set({ wires })}
        onToggle={() => set({ closed: !s.closed })}
        note={note(c)}
        label={`Virtapiiri, jossa on paristo, kytkin ja lamppu. Kytkin on ${s.closed ? 'kiinni' : 'auki'}. ${lampSays(c)}`}
      />
      <Legend edit />
      {solved && <p className="sr-only">{lampSays(c)}</p>}
    </>
  )
}

const loop = step<Loop>({
  text: 'Kuvassa on [[paristo]], kytkin ja lamppu. Lamppu ei pala. [[sähkövirta|Sähkövirta]] kulkee vain, jos reitti pariston navasta toiseen on yhtenäinen.',
  start: { closed: false, wires: LOOP.slice(0, 2) },
  tasks: [
    { text: 'Sulje kytkin. Paina sitä.', done: (s) => s.closed },
    { text: 'Etsi kohta, josta johto puuttuu, ja vedä siihen johto.', done: (s) => solve(loopParts(true), s.wires).I('L') > 0.01 },
  ],
  Scene: LoopScene,
  hint: 'Aloita pariston plusnavasta (+). Kulje johtoja pitkin miinusnapaan (−). Missä kohdassa reitti katkeaa?',
  check: (s) => {
    const c = solve(loopParts(s.closed), s.wires)
    if (c.short) return { ok: false, say: SHORT }
    if (c.I('L') > 0.01) return { ok: true, say: 'Lamppu palaa. Virtapiiri on nyt suljettu.' }
    const whole = solve(loopParts(true), s.wires).I('L') > 0.01
    if (whole) return { ok: false, say: 'Johdot ovat kunnossa, mutta kytkin on auki. Reitti katkeaa kytkimen kohdalla.' }
    return { ok: false, say: s.closed ? 'Kytkin on kiinni, mutta reitti katkeaa vielä jossakin. Kulje piiriä pitkin plusnavasta miinusnapaan.' : 'Reitti katkeaa kahdesta kohdasta. Yksi niistä on kytkin.' }
  },
  solve: () => ({ closed: true, wires: LOOP }),
  vary: (n) => [{ wires: [LOOP[1], LOOP[2]] }, { wires: [LOOP[0], LOOP[2]] }, { closed: true, wires: LOOP.slice(0, 2) }][(n - 1) % 3],
  after:
    '[[virtapiiri|Virtapiiri]] on suljettu reitti. Virta kulkee pariston plusnavasta kytkimen ja lampun läpi miinusnapaan. Jos reitti katkeaa yhdestäkin kohdasta, virta lakkaa heti koko piirissä.\n\nVirran suunta on sovittu: plusnavasta miinusnapaan. Johdossa liikkuvat elektronit, ja ne kulkevat vastakkaiseen suuntaan.',
})

// ------------------------------------------------------------------ 2 · the ammeter
type Amps = { U: number; wires: Wire[]; i: string; guess: string; moved: boolean }
const ampParts = (s: Amps): Placed[] => [battery(s.U), lamp(), ammeter(s.moved ? 0.13 : 0.87, 0.5)]
const RIGHT: Wire[] = [['P.a', 'L.a'], ['L.b', 'A.a'], ['A.b', 'P.b']]
const LEFT: Wire[] = [['P.a', 'A.b'], ['A.a', 'L.a'], ['L.b', 'P.b']]

function AmpScene({ s, set, solved }: SceneProps<Amps>) {
  const parts = ampParts(s)
  const c = solve(parts, s.wires)
  const ok = inLoop(c)
  const go = () => set({ moved: !s.moved, wires: s.moved ? RIGHT : LEFT })
  return (
    <div className="sim-two board">
      <div>
        <Board parts={parts} wires={s.wires} solution={c} note={note(c)} onWires={s.moved ? undefined : (wires) => set({ wires })} label={`Paristo, lamppu ja virtamittari. ${lampSays(c)}`} />
        <Legend edit={!s.moved} />
      </div>
      <div className="sim-dials">
        <Dial value={reading(c, c.I('A'))} max={3} unit="A" name="Virtamittari" show={solved} />
        {(ok || s.moved) && (
          <button type="button" className="btn small" disabled={!s.guess} onClick={go}>
            {s.moved ? 'Siirrä mittari takaisin' : 'Siirrä mittari lampun toiselle puolelle'}
          </button>
        )}
        {ok && !s.guess && <p className="muted small">Ennusta ensin. Sitten voit siirtää mittarin.</p>}
      </div>
    </div>
  )
}

const amps = step<Amps>({
  text: '[[virtamittari|Virtamittari]] näyttää, kuinka suuri virta kulkee sen läpi. Yksikkö on ampeeri (A). Lamppu palaa jo, mutta mittaria ei ole vielä kytketty.',
  start: { U: 6, wires: [['P.a', 'L.a'], ['L.b', 'P.b']], i: '', guess: '', moved: false },
  tasks: [
    { text: 'Kytke mittari [[sarjaan]] lampun kanssa: irrota yksi johdon pää ja laita mittari väliin.', done: (s) => inLoop(solve(ampParts(s), s.wires)) },
    { text: 'Lue virta mittarista.', key: 'i', unit: 'A' },
    {
      text: 'Ennusta: mitä mittari näyttää lampun toisella puolella?',
      key: 'guess',
      options: [
        ['less', 'vähemmän'],
        ['same', 'saman verran'],
        ['more', 'enemmän'],
      ],
      lock: (s) => s.moved,
    },
    { text: 'Siirrä mittari ja vertaa lukemia.', done: (s) => s.moved },
  ],
  Scene: AmpScene,
  hint: 'Tartu johtoon lampun oikean pään ja pariston välissä läheltä paristoa ja vedä pää mittariin. Vedä sitten uusi johto mittarin toisesta päästä paristoon.',
  check: (s) => {
    const c = solve(ampParts(s), s.wires)
    if (c.short) return { ok: false, say: 'Oikosulku! Virtamittarin läpi virta kulkee melkein esteettä. Siksi mittaria ei saa kytkeä lampun tai pariston rinnalle. Laita mittari samaan silmukkaan lampun kanssa.' }
    if (!(c.I('L') > 0.01)) return { ok: false, say: 'Lamppu ei pala, joten piiri on poikki. Kulje reittiä pitkin plusnavasta miinusnapaan.' }
    if (!inLoop(c)) return { ok: false, say: 'Virta kulkee mittarin ohi. Katkaise piiri yhdestä kohdasta ja laita mittari siihen väliin.' }
    const right = c.I('A')
    const x = num(s.i, 'A')
    if (Number.isNaN(x)) return { ok: false, at: 'i', say: 'Kytkentä on oikein. Lue nyt mittarin lukema.' }
    if (!near(x, right, 0.06)) return { ok: false, at: 'i', say: near(x, U_OF(right), 0.1) ? 'Tämä on jännite. Lue neulan kohta virtamittarista.' : 'Katso neulan kärkeä. Numeroiden välissä on viisi pientä väliä, joten yksi väli on 0,2 A.' }
    if (!s.guess) return { ok: false, at: 'guess', say: 'Lukema on oikein. Ennusta vielä, mitä mittari näyttää lampun toisella puolella.' }
    if (!s.moved) return { ok: false, say: 'Siirrä mittari lampun toiselle puolelle ja katso, pitikö ennuste paikkansa.' }
    return { ok: true, say: `Mittari näyttää ${tex(right, 1).replace('{,}', ',')} A lampun molemmilla puolilla.${s.guess === 'same' ? ' Ennusteesi piti paikkansa.' : ' Virta ei siis pienene lampussa.'}` }
  },
  solve: (s) => ({ ...s, wires: LEFT, moved: true, i: fi(s.U / OHMS, 1), guess: s.guess || 'same' }),
  vary: (n) => ({ U: [4.5, 7.5, 3.6][(n - 1) % 3] }),
  after:
    'Kun piirissä ei ole haaroja, virta on **sama joka kohdassa**. Virta ei kulu lampussa. Lamppu muuttaa sähköenergiaa valoksi ja lämmöksi, mutta sama virta palaa paristoon.\n\nVirtamittari kytketään **sarjaan**, koska koko mitattavan virran pitää kulkea sen läpi.',
  limits: { U: [1, 9] },
})
const U_OF = (i: number) => i * OHMS

// ------------------------------------------------------------------ 3 · the voltmeter
type Volts = { U: number; wires: Wire[]; u: string; guess: string; tested: boolean }
const voltParts = (s: Volts): Placed[] => [battery(s.U), lamp(), s.tested ? voltmeter(0.87, 0.5, 1) : voltmeter(0.5, 0.47)]
const BARE: Wire[] = [['P.a', 'L.a'], ['L.b', 'P.b']]
const BESIDE: Wire[] = [...BARE, ['V.a', 'L.a'], ['V.b', 'L.b']]
const INSIDE: Wire[] = [['P.a', 'L.a'], ['L.b', 'V.a'], ['V.b', 'P.b']]

function VoltScene({ s, set, solved }: SceneProps<Volts>) {
  const parts = voltParts(s)
  const c = solve(parts, s.wires)
  const ok = beLamp(parts, s.wires, c)
  return (
    <div className="sim-two board">
      <div>
        <Board parts={parts} wires={s.wires} solution={c} note={note(c)} onWires={s.tested ? undefined : (wires) => set({ wires })} label={`Paristo, lamppu ja jännitemittari. ${lampSays(c)}`} />
        <Legend edit={!s.tested} />
      </div>
      <div className="sim-dials">
        <Dial value={reading(c, c.U('V'))} max={10} unit="V" name="Jännitemittari" show={solved} />
        {(ok || s.tested) && (
          <button type="button" className="btn small" disabled={!s.guess} onClick={() => set({ tested: !s.tested, wires: s.tested ? BESIDE : INSIDE })}>
            {s.tested ? 'Kytke mittari takaisin rinnalle' : 'Kytke mittari sarjaan'}
          </button>
        )}
        {ok && !s.guess && <p className="muted small">Ennusta ensin. Sitten voit kokeilla.</p>}
      </div>
    </div>
  )
}

const volts = step<Volts>({
  text: '[[jännitemittari|Jännitemittari]] vertaa kahta pistettä. Se kertoo, kuinka suuri [[jännite]] niiden välillä on. Yksikkö on voltti (V).',
  start: { U: 6, wires: BARE, u: '', guess: '', tested: false },
  tasks: [
    { text: 'Kytke mittari lampun [[rinnan|rinnalle]]: yksi johto lampun kumpaankin päähän.', done: (s) => s.tested || beLamp(voltParts(s), s.wires, solve(voltParts(s), s.wires)) },
    { text: 'Lue lampun jännite.', key: 'u', unit: 'V' },
    {
      text: 'Ennusta: mitä lampulle tapahtuu, jos mittari kytketään sarjaan?',
      key: 'guess',
      options: [
        ['same', 'palaa kuten ennen'],
        ['dim', 'palaa himmeämmin'],
        ['off', 'sammuu'],
      ],
      lock: (s) => s.tested,
    },
    { text: 'Kokeile: kytke mittari sarjaan ja katso lamppua.', done: (s) => s.tested },
  ],
  Scene: VoltScene,
  hint: 'Älä katkaise piiriä. Vedä johto mittarin vasemmasta päästä lampun vasempaan päähän ja toinen johto oikeasta päästä oikeaan päähän.',
  check: (s) => {
    const parts = voltParts(s)
    const c = solve(parts, s.wires)
    const x = num(s.u, 'V')
    if (!s.tested) {
      if (c.short) return { ok: false, say: SHORT }
      if (!(c.I('L') > 0.01))
        return { ok: false, say: c.U('V') > 0.5 ? 'Lamppu sammui, koska mittari on nyt sarjassa. Kytke lamppu ensin takaisin paristoon ja mittari lampun rinnalle.' : 'Lamppu ei pala. Piiri on poikki. Jännitemittaria varten piiriä ei tarvitse katkaista.' }
      if (!beLamp(parts, s.wires, c)) return { ok: false, say: 'Mittarin kaksi johtoa eivät ole vielä lampun kahdessa päässä. Kumpikin tarvitsee oman johdon.' }
      if (Number.isNaN(x)) return { ok: false, at: 'u', say: 'Kytkentä on oikein. Lue nyt mittarin lukema.' }
    }
    if (!near(x, s.U, 0.26)) return { ok: false, at: 'u', say: Number.isNaN(x) ? 'Kirjoita lampun jännite lukuna.' : 'Katso neulan kärkeä. Kahden numeron välissä on neljä pientä väliä, joten yksi väli on 0,5 V.' }
    if (!s.guess) return { ok: false, at: 'guess', say: 'Lukema on oikein. Ennusta vielä, mitä lampulle tapahtuu, jos mittari on sarjassa.' }
    if (!s.tested) return { ok: false, say: 'Kokeile nyt: kytke mittari sarjaan ja katso, pitikö ennuste paikkansa.' }
    return { ok: true, say: s.guess === 'off' ? 'Ennusteesi piti paikkansa: lamppu sammuu.' : 'Koe näyttää, että lamppu sammuu kokonaan.' }
  },
  solve: (s) => ({ ...s, wires: INSIDE, tested: true, u: fi(s.U, 1), guess: s.guess || 'off' }),
  vary: (n) => ({ U: [4.5, 7.5, 9][(n - 1) % 3] }),
  after:
    'Jännitemittari kytketään **rinnan**, koska se vertaa lampun kahta päätä. Piiriä ei katkaista.\n\nJännitemittarin [[resistanssi]] on hyvin suuri. Sen läpi ei kulje juuri lainkaan virtaa. Jos mittari on sarjassa, se estää virran koko piirissä. Silloin lamppu sammuu, ja mittari näyttää pariston jännitteen.',
  limits: { U: [1, 10] },
})

// ------------------------------------------------------------------ 4 · what a good meter is like
type Good = { ra: number; rv: number; a: string; v: string }
const BOTH: Wire[] = [['P.a', 'L.a'], ['L.b', 'A.a'], ['A.b', 'P.b'], ['V.a', 'L.a'], ['V.b', 'L.b']]
const goodParts = (s: Good): Placed[] => [battery(6), lamp(), brief(ammeter(0.87, 0.58, 1, 10 ** s.ra)), voltmeter(0.5, 0.43, 0, 10 ** s.rv)]
const off = (s: Good) => {
  const c = solve(goodParts(s), BOTH)
  return { c, a: c.I('A') / 2 - 1, v: c.U('V') / 6 - 1 }
}
const percent = (x: number) => `${x < 0 ? '−' : '+'}${fi(Math.abs(x) * 100, Math.abs(x) < 0.1 ? 1 : 0)} %`

function GoodScene({ s, set }: SceneProps<Good>) {
  const { c, a, v } = off(s)
  return (
    <div className="sim-lab">
      <div className="sim-lab-map">
        <Board parts={goodParts(s)} wires={BOTH} solution={c} label={`Virtamittari on sarjassa ja jännitemittari lampun rinnalla. Mittarit näyttävät ${fi(c.I('A'), 2)} ampeeria ja ${fi(c.U('V'), 2)} volttia.`} />
      </div>
      <div className="sim-lab-set">
        <div className="sim-sliders">
          <Slider label="Virtamittarin resistanssi" value={s.ra} min={-2} max={2} step={0.1} show={Ω(10 ** s.ra)} onLive={(ra) => set({ ra }, true)} onDone={(ra) => set({ ra })} />
          <Slider label="Jännitemittarin resistanssi" value={s.rv} min={0} max={7} step={0.1} nudge={0.5} show={Ω(10 ** s.rv)} onLive={(rv) => set({ rv }, true)} onDone={(rv) => set({ rv })} />
        </div>
      </div>
      <div className="sim-lab-side">
        <p className="sim-caption">Ilman mittareita: 2,00 A ja 6,00 V</p>
        <Readings
          items={[
            { label: 'Virtamittari', value: `${fi(c.I('A'), 2)} A`, tone: Math.abs(a) < 0.01 ? 'good' : 'bad' },
            { label: 'Ero', value: percent(a), tone: Math.abs(a) < 0.01 ? 'good' : 'bad' },
          ]}
        />
        <Readings
          items={[
            { label: 'Jännitemittari', value: `${fi(c.U('V'), 2)} V`, tone: Math.abs(v) < 0.01 ? 'good' : 'bad' },
            { label: 'Ero', value: percent(v), tone: Math.abs(v) < 0.01 ? 'good' : 'bad' },
          ]}
        />
      </div>
    </div>
  )
}

const SIZES: [string, string][] = [
  ['small', 'hyvin pieni'],
  ['lamp', 'sama kuin lampun'],
  ['big', 'hyvin suuri'],
]
const good = step<Good>({
  text: 'Myös mittarilla on [[resistanssi]]. Huono mittari muuttaa piiriä, jota se mittaa. Lampun resistanssi on 3,0 Ω. Ilman mittareita sen virta olisi 2,00 A ja jännite 6,00 V.',
  start: { ra: 1, rv: 1, a: '', v: '' },
  tasks: [
    { text: 'Muuta mittareiden resistansseja. Kummankin lukeman eron pitää olla alle 1 %.', done: (s) => Math.abs(off(s).a) < 0.01 && Math.abs(off(s).v) < 0.01 },
    { text: 'Hyvän **virtamittarin** resistanssi on', key: 'a', options: SIZES },
    { text: 'Hyvän **jännitemittarin** resistanssi on', key: 'v', options: SIZES },
  ],
  Scene: GoodScene,
  hint: 'Muuta ensin vain yhtä mittaria. Kasvaako vai pieneneekö ero? Virtamittari on sarjassa, joten koko virta kulkee sen läpi. Jännitemittari on lampun rinnalla, joten osa virrasta voi kulkea sen kautta.',
  check: (s) => {
    const { a, v } = off(s)
    if (Math.abs(a) >= 0.01 || Math.abs(v) >= 0.01) {
      if (10 ** s.ra > 0.031) return { ok: false, say: 'Virtamittari jarruttaa vielä virtaa. Se on sarjassa, joten sen resistanssi pienentää koko piirin virtaa. Mihin suuntaan sitä pitää muuttaa?' }
      return { ok: false, say: 'Osa virrasta kulkee vielä jännitemittarin läpi lampun ohi. Siksi virtamittari näyttää liikaa. Millainen jännitemittari päästäisi läpi mahdollisimman vähän virtaa?' }
    }
    if (!s.a || !s.v) return { ok: false, at: s.a ? 'v' : 'a', say: 'Mittarit ovat nyt hyviä. Vastaa vielä kysymyksiin: katso liukusäätimien arvoja.' }
    if (s.a !== 'small') return { ok: false, at: 'a', say: `Katso virtamittarin arvoa: ${Ω(10 ** s.ra)}. Vertaa sitä lampun resistanssiin 3,0 Ω.` }
    if (s.v !== 'big') return { ok: false, at: 'v', say: `Katso jännitemittarin arvoa: ${Ω(10 ** s.rv)}. Vertaa sitä lampun resistanssiin 3,0 Ω.` }
    return { ok: true, say: 'Hyvät mittarit eivät juuri muuta piiriä.' }
  },
  solve: () => ({ ra: -2, rv: 4, a: 'small', v: 'big' }),
  vary: (n) => [{ ra: 2, rv: 0.5 }, { ra: 0.5, rv: 2 }, { ra: 1.5, rv: 0 }][(n - 1) % 3],
  after:
    '**Virtamittari** on sarjassa. Sen resistanssin pitää olla **hyvin pieni**, jotta virta ei pienene.\n\n**Jännitemittari** on rinnan. Sen resistanssin pitää olla **hyvin suuri**, jotta virta ei kulje mittarin kautta.\n\nSiksi virtamittaria ei saa kytkeä rinnan: pieni resistanssi aiheuttaa oikosulun. Sarjassa oleva jännitemittari taas estää virran.',
  limits: { ra: [-2, 2], rv: [0, 7] },
})

// ------------------------------------------------------------------ 5 · find what is wrong and mend it
type Mend = { wires: Wire[]; why: string }
const SWAPPED: Wire[] = [['P.a', 'L.a'], ['L.b', 'V.a'], ['V.b', 'P.b'], ['A.a', 'L.a'], ['A.b', 'L.b']]
const MENDED: Wire[] = [['P.a', 'L.a'], ['L.b', 'A.b'], ['A.a', 'P.b'], ['V.a', 'L.b'], ['V.b', 'L.a']]
const mendParts = (): Placed[] => [battery(6), lamp(), ammeter(0.5, 0.43, 0), brief(voltmeter(0.86, 0.58, 1))]
const right2 = (parts: Placed[], wires: Wire[]) => {
  const c = solve(parts, wires)
  return inLoop(c) && beLamp(parts, wires, c)
}

function MendScene({ s, set, solved }: SceneProps<Mend>) {
  const parts = mendParts()
  const c = solve(parts, s.wires)
  return (
    <div className="sim-two board">
      <div>
        <Board parts={parts} wires={s.wires} solution={c} note={note(c)} onWires={(wires) => set({ wires })} label={`Paristo, lamppu, virtamittari ja jännitemittari. ${lampSays(c)}`} />
        <Legend edit />
        <div className="sim-row">
          <button type="button" className="btn small" disabled={!s.wires.length} onClick={() => set({ wires: [] })}>
            Irrota kaikki johdot
          </button>
          <button type="button" className="btn ghost small" onClick={() => set({ wires: SWAPPED })}>
            Palauta viallinen kytkentä
          </button>
        </div>
      </div>
      <div className="sim-dials">
        <Dial value={reading(c, c.I('A'))} max={3} unit="A" name="Virtamittari" show={solved} />
        <Dial value={reading(c, c.U('V'))} max={10} unit="V" name="Jännitemittari" show={solved} />
      </div>
    </div>
  )
}

/** What is wrong with the two meters on this board; nothing: they are right. */
function meterFault(parts: Placed[], wires: Wire[]): Verdict | undefined {
  const c = solve(parts, wires)
  if (c.short) return { ok: false, say: 'Oikosulku! Virtamittari on nyt lampun tai pariston rinnalla. Sen pitää olla sarjassa.' }
  if (!(c.I('L') > 0.01)) return { ok: false, say: c.U('V') > 0.5 && c.I('V') > 1e-8 ? 'Lamppu ei pala, ja jännitemittari on virran reitillä. Voiko virta kulkea jännitemittarin läpi?' : 'Lamppu ei pala. Kulje reittiä pitkin plusnavasta miinusnapaan ja etsi katkos.' }
  if (!inLoop(c)) return { ok: false, say: 'Lamppu palaa, mutta sen virta kulkee virtamittarin ohi. Laita virtamittari samaan silmukkaan.' }
  if (!beLamp(parts, wires, c)) return { ok: false, say: 'Virtamittari on oikein. Kytke vielä jännitemittari lampun kumpaankin päähän.' }
}

const mend = step<Mend>({
  text: 'Oppilas halusi mitata lampun virran ja jännitteen. Lamppu ei kuitenkaan pala. Virtamittari näyttää nollaa ja jännitemittari noin 6 volttia.',
  start: { wires: SWAPPED, why: '' },
  tasks: [
    {
      text: 'Miksi lamppu ei pala?',
      key: 'why',
      options: [
        ['battery', 'Paristo on tyhjä.'],
        ['lamp', 'Lamppu on rikki.'],
        ['meters', 'Mittarit ovat väärissä paikoissa.'],
      ],
    },
    { text: 'Korjaa kytkentä niin, että lamppu palaa ja mittarit näyttävät sen virran ja jännitteen.', done: (s) => right2(mendParts(), s.wires) },
  ],
  Scene: MendScene,
  hint: 'Kysy kummastakin mittarista: onko se virran reitillä vai lampun rinnalla? Voit irrottaa kaikki johdot ja rakentaa piirin alusta: ensin paristo, lamppu ja virtamittari yhteen silmukkaan, sitten jännitemittari lampun päihin.',
  check: (s) => {
    if (!s.why) return { ok: false, at: 'why', say: 'Päättele ensin, miksi lamppu ei pala. Katso, minkä mittarin läpi virran pitäisi kulkea.' }
    if (s.why === 'battery') return { ok: false, at: 'why', say: 'Jännitemittari näytti noin 6 V. Voiko paristo silloin olla tyhjä?' }
    if (s.why === 'lamp') return { ok: false, at: 'why', say: 'Lampusta ei voi vielä sanoa mitään. Seuraa ensin virran reittiä: mikä mittari on lampun ja pariston välissä?' }
    return meterFault(mendParts(), s.wires) ?? { ok: true, say: 'Lamppu palaa. Mittarit näyttävät 2,0 A ja 6,0 V.' }
  },
  solve: () => ({ wires: MENDED, why: 'meters' }),
  after:
    'Jännitemittari oli sarjassa, ja sen suuri resistanssi esti virran. Virtamittari oli lampun rinnalla. Jos jännitemittaria ei olisi ollut, virtamittari olisi aiheuttanut oikosulun.\n\nTarkista kytkentä aina näin: ensin lamppu ja virtamittari samaan silmukkaan, vasta sitten jännitemittari lampun rinnalle.',
})

// ------------------------------------------------------------------ 6 · a new circuit
type Fresh = { U: number; R: number; wires: Wire[]; i: string; u: string; why: string }
const START6: Wire[] = [['P.a', 'R.a'], ['R.b', 'L.a'], ['L.b', 'P.b']]
const DONE6: Wire[] = [['P.a', 'R.a'], ['R.b', 'L.a'], ['L.b', 'A.a'], ['A.b', 'P.b'], ['V.a', 'L.a'], ['V.b', 'L.b']]
const freshParts = (s: Pick<Fresh, 'U' | 'R'>): Placed[] => [
  battery(s.U),
  { id: 'R', kind: 'resistor', R: s.R, x: 0.24, y: 0.15, name: 'vastus', value: Ω(s.R) },
  { ...lamp(0.68, 0.15), value: Ω(OHMS) },
  brief(ammeter(0.88, 0.6)),
  voltmeter(0.5, 0.44),
]

function FreshScene({ s, set, solved }: SceneProps<Fresh>) {
  const parts = freshParts(s)
  const c = solve(parts, s.wires)
  return (
    <div className="sim-two board">
      <div>
        <Board parts={parts} wires={s.wires} solution={c} note={note(c)} onWires={(wires) => set({ wires })} label={`Paristo, vastus ja lamppu sarjassa sekä kaksi mittaria. ${lampSays(c)}`} />
        <Legend edit />
      </div>
      <div className="sim-dials">
        <Dial value={reading(c, c.I('A'))} max={3} unit="A" name="Virtamittari" show={solved} />
        <Dial value={reading(c, c.U('V'))} max={10} unit="V" name="Jännitemittari" show={solved} />
      </div>
    </div>
  )
}

const another = step<Fresh>({
  text: 'Tässä piirissä on [[vastus]] ja lamppu peräkkäin. Pariston jännite on nyt suurempi. Käytä molempia mittareita. Ohjeita ei enää ole.',
  start: { U: 9, R: 1.5, wires: START6, i: '', u: '', why: '' },
  tasks: [
    { text: 'Mittaa piirin virta.', key: 'i', unit: 'A' },
    { text: 'Mittaa **lampun** jännite.', key: 'u', unit: 'V' },
    {
      text: 'Lampun jännite on pienempi kuin pariston. Miksi?',
      key: 'why',
      options: [
        ['meter', 'Mittari näyttää väärin.'],
        ['used', 'Virta kuluu vastuksessa.'],
        ['share', 'Osa jännitteestä on vastuksen päiden välillä.'],
      ],
    },
  ],
  Scene: FreshScene,
  hint: 'Virtamittari samaan silmukkaan, jännitemittari lampun rinnalle. Voit mitata myös vastuksen jännitteen ja verrata sitä pariston jännitteeseen.',
  check: (s) => {
    const parts = freshParts(s)
    const I = s.U / (s.R + OHMS)
    const [i, u] = [num(s.i, 'A'), num(s.u, 'V')]
    const okI = near(i, I, 0.06)
    const okU = near(u, I * OHMS, 0.26)
    // both numbers right: how they were found is up to the student
    if (!okI || !okU) {
      const c = solve(parts, s.wires)
      if (c.short) return { ok: false, say: 'Oikosulku! Virtamittari on väärässä paikassa. Sen pitää olla sarjassa.' }
      if (!okI) {
        if (!inLoop(c)) return { ok: false, at: 'i', say: 'Virtamittari ei näytä vielä lampun virtaa. Katkaise silmukka yhdestä kohdasta ja laita mittari väliin.' }
        return { ok: false, at: 'i', say: Number.isNaN(i) ? 'Virtamittari on oikein. Kirjoita lukema.' : 'Virtamittari on oikein. Lue neulan kohta uudelleen: yksi pieni väli on 0,2 A.' }
      }
      if (near(u, s.U, 0.26)) return { ok: false, at: 'u', say: 'Tämä on pariston jännite. Siirrä mittarin johdot lampun kahteen päähän.' }
      if (near(u, I * s.R, 0.26)) return { ok: false, at: 'u', say: 'Tämä on vastuksen jännite. Tehtävässä kysytään lampun jännitettä.' }
      if (!beLamp(parts, s.wires, c)) return { ok: false, at: 'u', say: 'Jännitemittari ei ole vielä lampun kahdessa päässä.' }
      return { ok: false, at: 'u', say: Number.isNaN(u) ? 'Jännitemittari on oikein. Kirjoita lukema.' : 'Jännitemittari on oikein. Lue neulan kohta uudelleen: yksi pieni väli on 0,5 V.' }
    }
    if (!s.why) return { ok: false, at: 'why', say: 'Molemmat lukemat ovat oikein. Vastaa vielä viimeiseen kysymykseen.' }
    if (s.why === 'used') return { ok: false, at: 'why', say: 'Virta on sama vastuksessa ja lampussa, joten se ei kulu. Mittaa vastuksen jännite. Mitä huomaat?' }
    if (s.why === 'meter') return { ok: false, at: 'why', say: 'Mittari on kunnossa. Mittaa myös vastuksen jännite ja laske jännitteet yhteen.' }
    return { ok: true, say: `${fi(I * s.R, 1)} V + ${fi(I * OHMS, 1)} V = ${fi(s.U, 1)} V.` }
  },
  solve: (s) => ({ ...s, wires: DONE6, i: fi(s.U / (s.R + OHMS), 1), u: fi((s.U / (s.R + OHMS)) * OHMS, 1), why: 'share' }),
  vary: (n) => [{ U: 6, R: 1 }, { U: 7.5, R: 2 }, { U: 4.5, R: 1.5 }][(n - 1) % 3],
  after: (s) => {
    const I = s.U / (s.R + OHMS)
    return `Virta on sama vastuksessa ja lampussa: $I=${tex(I, 1)}\\ \\mathrm{A}$.\n\nPariston jännite jakautuu osien kesken:\n\n$$${tex(s.U, 1)}\\ \\mathrm{V}=\\underbrace{${tex(I * s.R, 1)}\\ \\mathrm{V}}_{\\text{vastus}}+\\underbrace{${tex(I * OHMS, 1)}\\ \\mathrm{V}}_{\\text{lamppu}}$$\n\nSiksi on tärkeää, minkä osan rinnalle jännitemittari kytketään.`
  },
  limits: { U: [1, 12], R: [0.5, 10] },
})

// ------------------------------------------------------------------ the end · build freely
type Free = { U: number; R: number; closed: boolean; wires: Wire[] }
const freeParts = (s: Free): Placed[] => [
  battery(s.U),
  { id: 'K', kind: 'switch', closed: s.closed, x: 0.12, y: 0.56, turn: 3, name: 'kytkin' },
  { id: 'R', kind: 'resistor', R: s.R, x: 0.24, y: 0.15, name: 'vastus', value: Ω(s.R) },
  { ...lamp(0.68, 0.15), value: Ω(OHMS) },
  brief(ammeter(0.88, 0.6)),
  voltmeter(0.5, 0.44),
]

function FreeScene({ s, set }: SceneProps<Free>) {
  const parts = freeParts(s)
  const c = solve(parts, s.wires)
  return (
    <div className="sim-lab">
      <div className="sim-lab-map">
        <Board parts={parts} wires={s.wires} solution={c} note={note(c)} onWires={(wires) => set({ wires })} onToggle={() => set({ closed: !s.closed })} label={`Vapaa kytkentä. ${lampSays(c)}`} />
        <Legend edit />
      </div>
      <div className="sim-lab-set">
        <div className="sim-sliders">
          <Slider label="Pariston jännite" sym="U" unit="V" value={s.U} min={0} max={12} step={0.5} digits={1} onLive={(U) => set({ U }, true)} onDone={(U) => set({ U })} />
          <Slider label="Vastuksen resistanssi" sym="R" unit="Ω" value={s.R} min={0.5} max={10} step={0.5} digits={1} onLive={(R) => set({ R }, true)} onDone={(R) => set({ R })} />
        </div>
        <div className="sim-row">
          <button type="button" className="btn small" disabled={!s.wires.length} onClick={() => set({ wires: [] })}>
            Irrota kaikki johdot
          </button>
        </div>
      </div>
      <div className="sim-lab-side sim-dials">
        <Dial value={reading(c, c.I('A'))} max={5} unit="A" name="Virtamittari" show />
        <Dial value={reading(c, c.U('V'))} max={12} unit="V" name="Jännitemittari" show />
      </div>
    </div>
  )
}

const lesson: Lesson = {
  terms: TERMS['fy6-mittarit'],
  steps: { piiri: loop, virta: amps, jannite: volts, resistanssit: good, vika: mend, uusi: another },
  free: {
    text: 'Rakenna oma piiri. Kokeile esimerkiksi, miten vastus vaikuttaa lampun kirkkauteen. Mitä tapahtuu, jos kytket vastuksen lampun rinnalle?',
    start: { U: 6, R: 3, closed: true, wires: [['P.a', 'K.a'], ['K.b', 'R.a'], ['R.b', 'L.a'], ['L.b', 'P.b']] },
    Scene: FreeScene,
  },
  remember: [
    'Virta kulkee vain suljetussa virtapiirissä. Se ei kulu lampussa.',
    'Virtamittari kytketään sarjaan. Sen resistanssi on hyvin pieni.',
    'Jännitemittari kytketään rinnan. Sen resistanssi on hyvin suuri.',
    'Virtamittari rinnan aiheuttaa oikosulun. Jännitemittari sarjassa estää virran.',
  ],
  limits: 'Paristolla ja johdoilla ei ole resistanssia, ja lampun resistanssi on aina 3,0 Ω. Oikean lampun resistanssi kasvaa, kun se kuumenee. Älä koskaan mittaa verkkovirtaa.',
}
export default lesson
