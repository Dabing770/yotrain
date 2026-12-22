/** The models of the simulations against numbers worked out by hand, extreme cases, and what must never change. */
import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'

const server = await createServer({ configFile: false, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, watch: null } })
const bend = await server.ssrLoadModule('/src/sim/physics/bend.ts')
const { solve, beside, joined } = await server.ssrLoadModule('/src/sim/physics/circuit.ts')
const line = await server.ssrLoadModule('/src/sim/physics/line.ts')
const push = await server.ssrLoadModule('/src/sim/physics/push.ts')
const pull = await server.ssrLoadModule('/src/sim/physics/pull.ts')
const { resistance, current } = await server.ssrLoadModule('/src/sim/physics/component.ts')
const heat = await server.ssrLoadModule('/src/sim/physics/heat.ts')
const swing = await server.ssrLoadModule('/src/sim/physics/swing.ts')
const fit = await server.ssrLoadModule('/src/sim/physics/fit.ts')
const noise = await server.ssrLoadModule('/src/sim/physics/noise.ts')
const energy = await server.ssrLoadModule('/src/sim/physics/energy.ts')
const earth = await server.ssrLoadModule('/src/sim/physics/earth.ts')
const track = await server.ssrLoadModule('/src/sim/physics/track.ts')
const work = await server.ssrLoadModule('/src/sim/physics/work.ts')
const state = await server.ssrLoadModule('/src/sim/physics/state.ts')
const heatwork = await server.ssrLoadModule('/src/sim/physics/heatwork.ts')
const melt = await server.ssrLoadModule('/src/sim/physics/melt.ts')
const expand = await server.ssrLoadModule('/src/sim/physics/expand.ts')
const gaslaw = await server.ssrLoadModule('/src/sim/physics/gaslaw.ts')
const spring = await server.ssrLoadModule('/src/sim/physics/spring.ts')
const crash = await server.ssrLoadModule('/src/sim/physics/crash.ts')
const lever = await server.ssrLoadModule('/src/sim/physics/lever.ts')
const orbit = await server.ssrLoadModule('/src/sim/physics/orbit.ts')
const vibration = await server.ssrLoadModule('/src/sim/physics/vibration.ts')
const wave = await server.ssrLoadModule('/src/sim/physics/wave.ts')
const interfere = await server.ssrLoadModule('/src/sim/physics/interfere.ts')
const sound = await server.ssrLoadModule('/src/sim/physics/sound.ts')
const battery = await server.ssrLoadModule('/src/sim/physics/battery.ts')
const electro = await server.ssrLoadModule('/src/sim/physics/electro.ts')
const capacitor = await server.ssrLoadModule('/src/sim/physics/capacitor.ts')
const diode = await server.ssrLoadModule('/src/sim/physics/diode.ts')
const magnet = await server.ssrLoadModule('/src/sim/physics/magnet.ts')
const particle = await server.ssrLoadModule('/src/sim/physics/particle.ts')
const wire = await server.ssrLoadModule('/src/sim/physics/wire.ts')
const induction = await server.ssrLoadModule('/src/sim/physics/induction.ts')
const ac = await server.ssrLoadModule('/src/sim/physics/ac.ts')
const radiation = await server.ssrLoadModule('/src/sim/physics/radiation.ts')
const optics = await server.ssrLoadModule('/src/sim/physics/optics.ts')
const slits = await server.ssrLoadModule('/src/sim/physics/slits.ts')
const photon = await server.ssrLoadModule('/src/sim/physics/photon.ts')
const atom = await server.ssrLoadModule('/src/sim/physics/atom.ts')
const nucleus = await server.ssrLoadModule('/src/sim/physics/nucleus.ts')
const decay = await server.ssrLoadModule('/src/sim/physics/decay.ts')
const binding = await server.ssrLoadModule('/src/sim/physics/binding.ts')
const shield = await server.ssrLoadModule('/src/sim/physics/shield.ts')
const quarks = await server.ssrLoadModule('/src/sim/physics/quarks.ts')
const cosmos = await server.ssrLoadModule('/src/sim/physics/cosmos.ts')
test.after(() => server.close())

const near = (x, right, share = 0.002) => assert.ok(Math.abs(x - right) <= Math.max(Math.abs(right) * share, 1e-6), `${x} is not ${right}`)

test('a car on a bend: worked example, and the limit it leads to', () => {
  const car = { v: bend.ms(60), r: 50, mu: 0.6, m: 1200 }
  near(bend.need(car), 6666.67)
  near(bend.grip(car), 7063.2)
  near(bend.kmh(bend.fastest(car)), 61.76)
  near(bend.kmh(bend.fastest({ mu: 0.6, r: 100 })), 87.34)
  assert.equal(bend.holds({ ...car, v: bend.ms(61) }), true)
  assert.equal(bend.holds({ ...car, v: bend.ms(62) }), false)
  // twice the speed, four times the force; twice the radius, half of it
  near(bend.need({ ...car, v: 2 * car.v }) / bend.need(car), 4)
  near(bend.need({ ...car, r: 100 }) / bend.need(car), 0.5)
})

test('a car on a bend: mass makes no difference to the limit, and nothing breaks at the ends of the sliders', () => {
  for (const m of [600, 1200, 2400])
    for (const v of [40, 61, 62, 90]) assert.equal(bend.holds({ v: bend.ms(v), r: 50, mu: 0.6, m }), v < 62)
  assert.equal(bend.holds({ v: 0, r: 50, mu: 0, m: 1200 }), true)
  assert.equal(bend.holds({ v: 0.1, r: 50, mu: 0, m: 1200 }), false)
  assert.equal(bend.fastest({ mu: 0, r: 50 }), 0)
  // exactly at the limit it still holds
  const b = { r: 50, mu: 0.6, m: 1200 }
  assert.equal(bend.holds({ ...b, v: bend.fastest(b) * (1 - 1e-12) }), true)
})

test('the way of the car: smooth, equally fast everywhere, straight on without grip', () => {
  const track = bend.trackFor(50)
  let last = bend.along(track, 0)
  for (let s = 0.5; s < track.lead + 78 + track.tail; s += 0.5) {
    const p = bend.along(track, s)
    const d = Math.hypot(p.x - last.x, p.y - last.y)
    assert.ok(d > 0.499 && d < 0.5001, `jump of ${d} at ${s}`)
    last = p
  }
  const p = bend.along(track, track.lead + (Math.PI / 4) * 50)
  near(p.turned, 45)
  near(p.way, 45)
  near(Math.hypot(p.x, p.y), 50)
  const g = bend.glide(p, 10)
  near(Math.atan2(g.y - p.y, g.x - p.x), Math.PI / 4)
  // the change of velocity turns to the centre as the time gets shorter: v²/r
  const v = 16.67
  const { size, way } = bend.change(v, 60, 2)
  near(size / ((2 * Math.PI) / 180) / 50 * v, (v * v) / 50, 0.001)
  near(way, 60 - 1 - 90)
})

// ------------------------------------------------------------------ along a line
test('a line: the bus between two stops, and braking that does not turn back', () => {
  const bus = { v0: 0, legs: [{ a: 2, T: 5 }, { a: 0, T: 10 }, { a: -2.5, T: 4 }] }
  near(line.lasts(bus), 19)
  near(line.at(bus, 5).v, 10)
  near(line.at(bus, 5).s, 25)
  near(line.at(bus, 15).s, 125)
  near(line.at(bus, 19).s, 145)
  near(line.at(bus, 19).v, 0)
  // before and after
  assert.deepEqual([line.at(bus, -1).s, line.at(bus, -1).v], [0, 0])
  near(line.at(bus, 100).s, 145)
  const car = line.drive(12, -2, 10)
  near(line.lasts(car), 10)
  near(line.at(car, 6).s, 36)
  near(line.at(car, 9).s, 36)
  near(line.at(car, 9).v, 0)
  assert.equal(line.at(car, 9).a, 0)
  near(line.at(line.drive(3, 1.5, 4), 4).s, 24)
})

test('a line: the way is the area under the speed, whatever the legs are', () => {
  const m = { v0: 4, legs: [{ a: 1.5, T: 2.2 }, { a: -0.7, T: 3 }, { a: 0, T: 1 }] }
  let sum = 0
  const n = 20000
  for (let i = 0; i < n; i++) sum += (line.at(m, ((i + 0.5) / n) * 6.2).v * 6.2) / n
  near(line.at(m, 6.2).s, sum, 1e-6)
})

test('pushing apart: equal forces, equal momentum, no push after they let go', () => {
  for (const [a, b] of [[1, 2], [2, 2], [75, 25]]) {
    const p = { a, b, F: 6, T: 0.4 }
    const [x, y] = [line.at(push.away(p, a, 3), 3), line.at(push.away(p, b, 3), 3)]
    near(a * x.v, b * y.v)
    near(a * x.v, 6 * 0.4)
    near(push.gap(p, 3), x.s + y.s)
    near(line.at(push.away(p, a, 3), 0.4).v, x.v)
  }
  const p = { a: 1, b: 2, F: 6, T: 0.4 }
  assert.deepEqual([0, 0.2, 0.4, 1].map((t) => push.force(p, t)), [0, 6, 0, 0])
})

test('the sled: worked example, a level rope, and friction that only holds back', () => {
  const s = { m: 20, F: 80, deg: 30, R: 30 }
  near(pull.along(s), 69.28)
  near(pull.upward(s), 40)
  near(pull.support(s), 156.2)
  near(pull.speedsUp(s), 1.964)
  const flat = { ...s, deg: 0 }
  near(pull.support(flat), 196.2)
  near(pull.speedsUp(flat), 2.5)
  assert.equal(pull.speedsUp({ ...s, F: 30 }), 0)
  // the parts make up the whole again
  for (let deg = 0; deg <= 90; deg += 7) near(Math.hypot(pull.along({ F: 80, deg }), pull.upward({ F: 80, deg })), 80)
})

test('friction: as large as the pull until the peak, smaller once it slides, and no jump in the way', () => {
  const f = { m: 12, mu0: 0.45, mu: 0.34 }
  near(pull.most(f), 52.97)
  near(pull.sliding(f), 40.02)
  for (const P of [0, 10, 45, 52.9]) assert.equal(pull.friction(f, P), P)
  near(pull.friction(f, 53), 40.02)
  near(pull.friction(f, 500), 40.02)
  // twice the mass, twice the friction, the same coefficient
  near(pull.most({ ...f, m: 24 }) / pull.most(f), 2)
  const end = pull.rampEnd(f, 5, 1.15)
  near(pull.ramp(f, 5, end).x, 1.15)
  let last = 0
  for (let t = 0; t <= end; t += 0.01) {
    const { x, v, P, slides } = pull.ramp(f, 5, t)
    assert.ok(x >= last - 1e-12 && x - last < 0.05 && v >= 0, `jump at ${t}`)
    assert.equal(slides, P > pull.most(f))
    last = x
  }
})

// ------------------------------------------------------------------ components and heat
test('components: a resistor is straight, a lamp bends down, the thermistor up', () => {
  near(current({ kind: 'ohm', R: 15 }, 6), 0.4)
  const lamp = { kind: 'lamp', R0: 5, k: 5 / 3 }
  near(resistance(lamp, 1), 6.667)
  near(resistance(lamp, 6), 15)
  near(current(lamp, 6), 0.4)
  const ntc = { kind: 'ntc', R0: 80, k: 18 }
  for (let U = 1; U < 10; U++) {
    assert.ok(resistance(lamp, U + 1) > resistance(lamp, U) && current(lamp, U + 1) > current(lamp, U))
    assert.ok(resistance(ntc, U + 1) < resistance(ntc, U) && current(ntc, U + 1) > current(ntc, U))
  }
  assert.equal(current(lamp, 0), 0)
})

test('heat: P = RI², E = Pt, level once it is off, and the same heat in a quarter of the time', () => {
  near(heat.power({ R: 5, I: 2 }), 20)
  near(heat.power({ R: 5, I: 4 }) / heat.power({ R: 5, I: 2 }), 4)
  const [a, b] = [{ R: 10, I: 1, T: 120 }, { R: 10, I: 2, T: 30 }]
  near(heat.heat(a), 1200)
  near(heat.heat(b), 1200)
  near(heat.heat(b, 15), 600)
  near(heat.heat(b, 1000), 1200)
  assert.equal(heat.heat(a, -5), 0)
  near(heat.warmer(1200, 0.1), 2.864)
  near(heat.warmer(4190, 1), 1)
})

// ------------------------------------------------------------------ circuits
const ring = (...ids) => ids.map((id, k) => [`${id}.b`, `${ids[(k + 1) % ids.length]}.a`])
/** battery, then the parts one after the other, back to the battery */
const series = (...ids) => {
  const w = ids.slice(0, -1).map((id, k) => [`${id}.b`, `${ids[k + 1]}.a`])
  return [['P.a', `${ids[0]}.a`], ...w, [`${ids[ids.length - 1]}.b`, 'P.b']]
}
const P = (U) => ({ id: 'P', kind: 'battery', U })
const R = (id, R) => ({ id, kind: 'resistor', R })
const A = { id: 'A', kind: 'ammeter' }
const V = { id: 'V', kind: 'voltmeter' }

test('circuits: 6 V over 3 Ω gives 2 A, on both sides of the lamp', () => {
  const parts = [P(6), { id: 'L', kind: 'lamp', R: 3 }, A, { id: 'B', kind: 'ammeter' }, V]
  const wires = [...series('A', 'L', 'B'), ['V.a', 'L.a'], ['V.b', 'L.b']]
  const s = solve(parts, wires)
  assert.equal(s.short, false)
  near(s.I('A'), 2)
  near(s.I('B'), 2)
  near(s.I('P'), 2)
  near(s.U('V'), 6)
  assert.ok(s.I('V') < 1e-5)
  // out of the +, through the parts from a to b
  assert.ok(s.i.P > 0 && s.i.L > 0)
  near(s.wires[0], 2)
})

test('circuits: series and parallel', () => {
  near(solve([P(12), R('a', 6), R('b', 6)], series('a', 'b')).I('P'), 1)
  const s = solve([P(12), R('a', 4), R('b', 8)], series('a', 'b'))
  near(s.U('a'), 4)
  near(s.U('b'), 8)
  // two 6 Ω side by side: 3 Ω
  const two = solve([P(12), R('a', 6), R('b', 6)], [['P.a', 'a.a'], ['P.a', 'b.a'], ['a.b', 'P.b'], ['b.b', 'P.b']])
  near(12 / two.I('P'), 3)
  // the same with the second one hung on the first: its wire carries half
  const chain = solve([P(12), R('a', 6), R('b', 6)], [['P.a', 'a.a'], ['a.a', 'b.a'], ['b.b', 'a.b'], ['a.b', 'P.b']])
  near(chain.wires[0], 4)
  near(chain.wires[1], 2)
  // 6 Ω and 3 Ω: 2 A and 4 A, 6 A together
  const node = solve([P(12), R('a', 6), R('b', 3)], [['P.a', 'a.a'], ['P.a', 'b.a'], ['a.b', 'P.b'], ['b.b', 'P.b']])
  near(node.I('a'), 2)
  near(node.I('b'), 4)
  near(node.I('P'), 6)
})

test('circuits: what enters a point leaves it, and energy is kept', () => {
  const parts = [P(9), R('a', 2), R('b', 5), R('c', 7), R('d', 1.5), A]
  const wires = [['P.a', 'a.a'], ['a.b', 'b.a'], ['a.b', 'c.a'], ['b.b', 'A.a'], ['A.b', 'd.a'], ['c.b', 'd.a'], ['d.b', 'P.b']]
  const s = solve(parts, wires)
  for (const t of parts.flatMap((p) => [`${p.id}.a`, `${p.id}.b`])) {
    let sum = 0
    wires.forEach(([x, y], k) => (sum += x === t ? -s.wires[k] : y === t ? s.wires[k] : 0))
    const [id, end] = t.split('.')
    const through = id === 'P' ? -s.i.P : s.i[id]
    sum += end === 'a' ? -through : through
    assert.ok(Math.abs(sum) < 1e-6, `${sum} A left over at ${t}`)
  }
  const used = ['a', 'b', 'c', 'd'].reduce((w, id) => w + s.U(id) * s.I(id), 0)
  near(used, 9 * s.I('P'), 0.001)
  near(s.I('P'), 9 / (2 + 35 / 12 + 1.5))
})

test('circuits: meters in the wrong places', () => {
  const lamp = { id: 'L', kind: 'lamp', R: 3 }
  // ammeter beside the lamp
  const short = solve([P(6), lamp, A], [...series('L'), ['A.a', 'L.a'], ['A.b', 'L.b']])
  assert.equal(short.short, true)
  assert.equal(short.I('A'), 0)
  // voltmeter in the loop: no light, and nearly the whole voltage on the meter
  const dark = solve([P(6), lamp, V], series('V', 'L'))
  assert.equal(dark.short, false)
  assert.ok(dark.I('L') < 1e-5)
  near(dark.U('V'), 6)
})

test('circuits: open switches, loose leads, islands and nonsense are no trouble', () => {
  const lamp = { id: 'L', kind: 'lamp', R: 3 }
  const sw = (closed) => ({ id: 'K', kind: 'switch', closed })
  assert.equal(solve([P(6), lamp, sw(false)], series('K', 'L')).I('L'), 0)
  near(solve([P(6), lamp, sw(true)], series('K', 'L')).I('L'), 2)
  assert.equal(solve([P(6), lamp, V], [...series('L'), ['V.a', 'L.a']]).U('V'), 0)
  const apart = solve([P(6), lamp, R('x', 5), R('y', 5)], [...series('L'), ['x.a', 'y.a'], ['x.b', 'y.b']])
  near(apart.I('L'), 2)
  assert.equal(apart.I('x'), 0)
  const s = solve([P(6), lamp], [...series('L'), ['L.a', 'L.a'], ['nobody.a', 'L.b'], ['L.a', 'P.a']])
  near(s.I('L'), 2)
  assert.equal(solve([P(6), lamp], []).I('L'), 0)
  assert.equal(solve([P(6)], [['P.a', 'P.b']]).short, true)
})

test('circuits: bad meters disturb what they measure', () => {
  const parts = (ra, rv) => [P(6), { id: 'L', kind: 'lamp', R: 3 }, { ...A, R: ra }, { ...V, R: rv }]
  const wires = [...series('A', 'L'), ['V.a', 'L.a'], ['V.b', 'L.b']]
  near(solve(parts(1, 1e7), wires).I('A'), 1.5)
  const s = solve(parts(0.001, 3), wires)
  near(s.I('A'), 4)
  near(s.I('L'), 2)
  const good = solve(parts(0.03, 300), wires)
  assert.ok(Math.abs(good.I('A') - 2) / 2 < 0.0102 && Math.abs(good.U('V') - 6) / 6 < 0.0102)
})

test('circuits: is it beside, is it joined', () => {
  const parts = [P(6), { id: 'L', kind: 'lamp', R: 3 }, V, { id: 'K', kind: 'switch', closed: true }]
  const wires = [...series('K', 'L'), ['V.a', 'P.b'], ['V.b', 'K.b']]
  assert.equal(beside(parts, wires, 'V', 'L'), true)
  assert.equal(beside(parts, [...series('K', 'L'), ['V.a', 'L.a']], 'V', 'L'), false)
  assert.equal(joined(parts, wires, 'P.a', 'L.a'), true)
  assert.equal(joined(parts, wires, 'P.a', 'L.b'), false)
  assert.equal(ring('a', 'b').length, 2)
})

test('circuits: a drawn junction changes nothing, and what enters it leaves it', () => {
  const parts = [P(12), R('a', 6), R('b', 3), { id: 'N', kind: 'node' }, { id: 'M', kind: 'node' }]
  const wires = [['P.a', 'N.a'], ['N.a', 'a.a'], ['N.a', 'b.a'], ['a.b', 'M.a'], ['b.b', 'M.a'], ['M.a', 'P.b']]
  const s = solve(parts, wires)
  near(s.I('a'), 2)
  near(s.I('b'), 4)
  near(s.wires[0], 6)
  near(s.wires[1] + s.wires[2], s.wires[0])
  near(s.wires[5], 6)
  assert.equal(beside(parts, wires, 'a', 'b'), true)
  assert.equal(joined(parts, [['P.a', 'N.a'], ['N.b', 'a.a']], 'P.a', 'a.a'), true)
})

test('circuits: three lamps, one alone and two after each other; one taken out', () => {
  const lamp = (id) => ({ id, kind: 'lamp', R: 6 })
  const wires = [['P.a', 'A.a'], ['A.b', 'P.b'], ['P.a', 'B.a'], ['B.b', 'C.a'], ['C.b', 'P.b']]
  const s = solve([P(12), lamp('A'), lamp('B'), lamp('C')], wires)
  near(s.U('A'), 12)
  near(s.U('B'), 6)
  near(s.I('P'), 3)
  const out = solve([P(12), lamp('A'), { id: 'B', kind: 'switch', closed: false }, lamp('C')], wires)
  near(out.U('A'), 12)
  assert.equal(out.I('C'), 0)
  near(out.I('P'), 2)
})

test('a pendulum: the small-angle formula, wide swings, four times the length twice the time', () => {
  near(swing.period(1), 2.00607, 1e-4)
  near(swing.period(1.2) / swing.period(0.3), 2)
  // tables of the exact pendulum: 1.0174 at 30°, 1.18034 at 90°
  near(swing.period(1, 30) / swing.period(1), 1.01741, 1e-4)
  near(swing.period(1, 90) / swing.period(1), 1.18034, 1e-4)
  near(swing.angleAt(1, 10, 0), 10)
  near(swing.angleAt(1, 10, swing.period(1, 10) / 2), -10)
})

test('falling from rest: 2 m in 0.64 s, and back', () => {
  near(swing.fallTime(2), 0.63855, 1e-4)
  near(swing.fallen(swing.fallTime(7)), 7)
  assert.equal(swing.fallen(0), 0)
})

test('lines through measurements: exact ones are found again, and the mean distance is what it says', () => {
  const f = fit.lineOf([[1, 5], [2, 7], [4, 11]])
  near(f.k, 2)
  near(f.b, 3)
  near(fit.slopeOf([[2, 5], [4, 10], [10, 25]]), 2.5)
  // y = kx with one value off: sum(xy) / sum(xx)
  near(fit.slopeOf([[1, 1], [2, 3]]), 1.4)
  near(fit.miss([[1, 1], [2, 5]], (x) => 2 * x), 1)
})

test('random errors: the same again for the same seed, around nothing, never far', () => {
  assert.equal(noise.error(6, 3), noise.error(6, 3))
  assert.notEqual(noise.error(6, 3), noise.error(6, 4))
  assert.notEqual(noise.error(6, 3), noise.error(7, 3))
  const many = Array.from({ length: 4000 }, (_, i) => noise.error(5, i))
  assert.ok(Math.abs(noise.mean(many)) < 0.05)
  const wide = Math.sqrt(noise.mean(many.map((x) => x * x)))
  assert.ok(wide > 0.85 && wide < 1.05, `spread ${wide}`)
  assert.ok(many.every((x) => Math.abs(x) <= 2))
  assert.equal(noise.shown(1.24649, 2), 1.25)
  near(noise.half([0.62, 0.65, 0.63, 0.66, 0.64]), 0.02)
  near(noise.mean([0.62, 0.65, 0.63, 0.66, 0.64]), 0.64)
})

test('energy: mgh, half mv², and a line that loses a quarter at twice the voltage', () => {
  near(energy.potential(60, 3), 1765.8)
  near(energy.kinetic(1200, 25), 375_000)
  near(energy.kinetic(1200, 50) / energy.kinetic(1200, 25), 4)
  near(energy.lineCurrent(10e6, 10e3), 1000)
  // the textbook: 20 MW through 2 Ω
  near(energy.lineLoss(20e6, 110e3, 2), 66_116, 1e-3)
  near(energy.lineLoss(20e6, 20e3, 2), 2e6)
  near(energy.lineLoss(6e6, 20e3, 5) / energy.lineLoss(6e6, 10e3, 5), 0.25)
})

test('energy: wind in the third power, water by its flow and its fall', () => {
  // the textbook: 50 m blades, 10 m/s, 40 %
  near(energy.windPower(10, 50), 1.9635e6)
  near(energy.windPower(10, 50) / energy.windPower(5, 50), 8)
  near(energy.waterPower(200, 25, 0.9), 44.145e6)
})

test('a bouncing ball: every bounce keeps its share, and height and speed belong together', () => {
  const b = { H: 1.6, keep: 0.75 }
  near(energy.top(b, 1), 1.2)
  near(energy.top(b, 2), 0.9)
  assert.deepEqual(energy.bounceAt(b, 0), { h: 1.6, v: 0, n: 0 })
  for (const n of [1, 2, 3]) {
    const at = energy.bounceAt(b, energy.topTime(b, n))
    near(at.h, energy.top(b, n), 1e-6)
    assert.ok(at.v < 1e-6)
    assert.equal(at.n, n)
  }
  // between the bounces g·h + v²/2 stays the same
  for (let t = 0.02; t < 3; t += 0.07) {
    const at = energy.bounceAt(b, t)
    near(9.81 * at.h + (at.v * at.v) / 2, 9.81 * energy.top(b, at.n), 1e-6)
  }
})

test('a mix of electricity: the shares are weighed, and wind and sun do not count on a calm night', () => {
  const mix = { hiili: 50, kaasu: 20, ydin: 15, vesi: 15, tuuli: 0, aurinko: 0 }
  near(energy.emission(mix), 513.4)
  assert.equal(energy.whole(mix), 100)
  assert.equal(energy.steady({ ...mix, hiili: 0, tuuli: 40, aurinko: 10 }), 50)
})

test('the Earth: as warm as the textbook says, with and without the gases, and it settles there', () => {
  near(earth.balance(0) - earth.ZERO, -18.1, 0.02)
  near(earth.balance(0.78) - earth.ZERO, 15.5, 0.02)
  for (const a of [0, 0.4, 0.78, 0.95]) {
    near(earth.toSpace(earth.balance(a), a), earth.SUN, 1e-6)
    // what the ground gives off goes to space or comes back
    const T = 280
    near(earth.toSpace(T, a) + earth.back(T, a), earth.glow(T), 1e-9)
    // from above and from below to the same temperature
    near(earth.later(330, a, 60), earth.balance(a), 1e-4)
    near(earth.later(200, a, 60), earth.balance(a), 1e-4)
  }
  assert.ok(earth.later(earth.balance(0.78), 0.88, 5) > earth.balance(0.78) + 1)
})

test('a track: nothing gets lost without friction, and the time of a slope is the one of the formula', () => {
  // 30°: a = g/2, 20 m long
  const slope = { h: (x) => (20 * Math.cos(Math.PI / 6) - x) * Math.tan(Math.PI / 6), from: 0, to: 20 * Math.cos(Math.PI / 6) }
  const down = track.ride(slope, 0)
  const end = down[down.length - 1]
  near(end.t, Math.sqrt((2 * 20) / (9.81 / 2)), 1e-3)
  near(end.v, Math.sqrt(2 * 9.81 * 10), 1e-6)
  near(track.momentAt(down, end.t / 2).x, slope.to / 4, 3e-3)

  const h = track.hills([[4, 12], [24, 0], [40, 7], [56, 1]])
  near(h(4), 12)
  near(h(24), 0)
  near(h(40), 7)
  const list = track.ride({ h, from: 0, to: 56 }, 4)
  for (const m of list) near(9.81 * h(m.x) + (m.v * m.v) / 2, 9.81 * 12, 1e-6)
  near(track.whenAt(list, 24).v, Math.sqrt(2 * 9.81 * 12), 1e-3)
})

test('a track: it turns back at the height it came from, too high a hill cannot be climbed, a rough part stops it', () => {
  const bowl = { h: (x) => 0.2 * (x - 10) ** 2, from: 0, to: 20 }
  const list = track.ride(bowl, 6, 0, 30)
  const right = Math.max(...list.map((m) => m.x))
  near(right, 14, 1e-3)
  assert.ok(list.some((m) => m.v < -1), 'comes back')
  near(Math.min(...list.map((m) => m.x)), 6, 1e-2)

  const h = track.hills([[4, 8], [24, 0], [40, 9], [56, 1]])
  const small = track.ride({ h, from: 0, to: 56 }, 4, 0, 14)
  assert.equal(track.whenAt(small, 40), undefined)

  // μ·g·s = g·h: 2 m high, μ = 0.5, stops after 4 m of the rough floor
  const floor = { h: (x) => (x < 4 ? 2 * (1 - Math.sin((Math.PI * x) / 8)) : 0), from: 0, to: 20, rough: [[6, 20, 0.5]] }
  const stop = track.ride(floor, 0, 0, 60, 4000)
  const last = stop[stop.length - 1]
  near(last.x, 10, 1e-3)
  assert.equal(last.v, 0)
  near(last.q, 9.81 * 2, 1e-3)
})

test('work: along, across and against, the area under a force, and a slope that saves force but no work', () => {
  near(work.workOf(50, 100, 30), 4330)
  near(work.workOf(40, 5, 0), 200)
  assert.ok(Math.abs(work.workOf(40, 5, 90)) < 1e-9)
  near(work.workOf(40, 5, 180), -200)
  const c = [[0, 40], [3, 40], [7, 0]]
  near(work.forceAt(c, 2), 40)
  near(work.forceAt(c, 5), 20)
  near(work.areaTo(c, 3), 120)
  near(work.areaTo(c, 7), 200)
  near(work.areaTo(c, 5), 180)
  assert.equal(work.areaTo(c, 0), 0)
  const load = { m: 60, h: 1.2, R: 0 }
  near(work.pushUp({ ...load, L: 4 }) * 2, work.pushUp({ ...load, L: 2 }))
  near(work.workUp({ ...load, L: 4 }), 60 * 9.81 * 1.2)
  near(work.workUp({ ...load, L: 4, R: 50 }), 60 * 9.81 * 1.2 + 200)
  near(work.pedal(10), 300)
})

test('temperature and pressure: kelvins, soles on snow, a jar that cools, water in a tank', () => {
  near(state.kelvin(-78), 195.15)
  near(state.celsius(state.kelvin(21)), 21)
  near(state.standing(60, 0.3), 1962)
  // twice the kelvins, twice the pressure
  near(state.sealed(state.P0, 300, 600), 2 * state.P0)
  near(state.deep(1000, 10), 98100)
  // an open pot gets lighter, a closed one does not; the flask stays hot
  assert.ok(state.soup('pot', 60).m < 495)
  assert.equal(state.soup('jar', 60).m, 500)
  assert.ok(state.soup('flask', 60).T > 85 && state.soup('jar', 60).T < 60)
})

test('heat and work: a quick stroke keeps its work, a slow one gives it away, and they add up', () => {
  const quick = heatwork.squeezed({ V1: 250e-6, V2: 100e-6, quick: true })
  near(quick.T, 293.15 * 2.5 ** 0.4)
  assert.equal(quick.Q, 0)
  // p·V / T stays the same
  near((quick.p * 100e-6) / quick.T, (state.P0 * 250e-6) / 293.15)
  // the work is the area under p(V)
  let area = 0
  const n = 4000
  for (let i = 0; i < n; i++) {
    const V = 250e-6 - ((i + 0.5) * 150e-6) / n
    area += heatwork.squeezed({ V1: 250e-6, V2: V, quick: true }).p * (150e-6 / n)
  }
  near(quick.W, area)
  const slow = heatwork.squeezed({ V1: 250e-6, V2: 100e-6, quick: false })
  near(slow.W + slow.Q, 0)
  near(slow.p, 2.5 * state.P0)
  assert.ok(slow.W < quick.W)
  assert.ok(heatwork.squeezed({ V1: 100e-6, V2: 250e-6, quick: true }).W < 0)
})

test('heat: a covered mug stays hot, two blocks meet in the middle, engines and pumps between two temperatures', () => {
  const none = { lid: false, gap: false, shiny: false }
  assert.ok(heatwork.coffee(none, 60) < 30)
  assert.ok(heatwork.coffee({ lid: true, gap: true, shiny: true }, 60) > 75)
  // two of the three are not enough
  for (const k of ['lid', 'gap', 'shiny']) assert.ok(heatwork.coffee({ lid: true, gap: true, shiny: true, [k]: false }, 60) < 70, k)
  assert.deepEqual(heatwork.evened(80, 20, 0), [80, 20])
  near(heatwork.evened(80, 20, 1)[0], 50)
  for (const u of [0.1, 0.4, 0.8]) near(heatwork.evened(80, 20, u)[0] + heatwork.evened(80, 20, u)[1], 100)
  near(heatwork.best(800, 300), 0.625)
  assert.ok(heatwork.cop(-25) < heatwork.cop(-5) && heatwork.cop(-5) < heatwork.cop(7))
})

test('melting: energy for each part, a thermometer that stands still, mixtures that keep their energy', () => {
  // 0.20 kg of ice from -15 °C: warm it, melt it, warm the water, boil it away
  const parts = melt.costs(0.2, -15)
  near(parts[0], 6300)
  near(parts[1], 66600)
  near(parts[2], 83800)
  near(parts[3], 452000)
  // half of the ice has melted, and it is still 0 °C
  const mid = melt.warmed(0.2, -15, 6300 + 33300)
  assert.equal(mid.T, 0)
  near(mid.solid, 0.5)
  const steam = melt.warmed(0.2, -15, 6300 + 66600 + 83800 + 226000)
  assert.equal(steam.T, 100)
  near(steam.gas, 0.5)
  // the temperature never falls while heat comes in
  let last = -99
  for (let Q = 0; Q < 620e3; Q += 1500) {
    const { T, solid, gas } = melt.warmed(0.2, -15, Q)
    assert.ok(T >= last - 1e-9 && solid >= 0 && gas >= 0 && solid + gas <= 1 + 1e-9)
    last = T
  }
  // what one gives, the other takes
  const T = melt.mixed({ m: 0.25, c: 4190, T: 20 }, { m: 0.15, c: 450, T: 100 })
  near(0.25 * 4190 * (T - 20), 0.15 * 450 * (100 - T))
  // ice in a drink: just enough, and too much
  const ice = melt.iceFor(0.4, 22, 6)
  near(ice, 0.0749, 0.005)
  near(melt.iced(0.4, 22, ice).T, 6)
  assert.equal(melt.iced(0.4, 22, 0.16).T, 0)
  assert.ok(melt.iced(0.4, 22, 0.16).left > 0)
  near(melt.iced(0.4, 22, 0).T, 22)
  // boiling: 100 °C in the air down here, and there and back again
  near(melt.boilsAt(100), 101.3, 0.01)
  near(melt.boilsAt(60), 19.9, 0.03)
  for (const p of [20, 54, 101, 200]) near(melt.boilsAt(melt.boiling(p)), p, 0.01)
})

test('growing: a rail, a full tank, a strip that bends to the slower side, water that is heaviest at 4 °C', () => {
  near(expand.longer(expand.ALPHA.steel, 80, 25), 0.024)
  near(expand.longer(expand.ALPHA.cu, 1.6, 80), 2 * expand.longer(expand.ALPHA.cu, 0.8, 80))
  near(expand.more(expand.PETROL, 60, 24), 1.368)
  assert.ok(expand.bent(expand.ALPHA.al, expand.ALPHA.steel, 100, 1, 70) > 0)
  near(expand.bent(expand.ALPHA.al, expand.ALPHA.steel, 100, 1, -50), -expand.bent(expand.ALPHA.al, expand.ALPHA.steel, 100, 1, 50))
  // known densities of water
  near(expand.density(4), 999.97, 1e-5)
  near(expand.density(20), 998.2, 1e-5)
  for (let t = 0; t <= 12; t += 0.5) assert.ok(expand.density(t) <= expand.density(4) + 1e-9, t)
  // a lake: it turns over until all of it is at 4 °C, and only then it freezes, from the top
  const film = expand.lakeFilm(12, -8, 8)
  assert.equal(film.length, 81)
  let ice = 0
  for (const { layers, ice: now } of film) {
    const deep = layers[layers.length - 1]
    assert.ok(deep >= 3.9, `${deep} at the bottom`)
    if (now > 0) assert.ok(layers[0] < 0.01)
    assert.ok(now >= ice)
    ice = now
  }
  assert.ok(ice > 0.3 && ice < 0.8)
})

test('gases: one law for all changes, the standard atmosphere, a balloon that grows on its way up', () => {
  near(gaslaw.refit(3, 101, 288, 25, 223), (3 * 101 * 223) / (25 * 288))
  // the three ways keep p·V / T, and each keeps one thing as it was
  const from = { p: 100_000, V: 0.002, T: 300 }
  for (const way of ['bar', 'koo', 'ter'])
    for (const u of [0, 0.3, 1]) {
      const x = gaslaw.along(way, u, from)
      near((x.p * x.V) / x.T, 200 / 300)
      assert.equal(x[{ bar: 'p', koo: 'V', ter: 'T' }[way]], from[{ bar: 'p', koo: 'V', ter: 'T' }[way]])
    }
  near(gaslaw.pressureOf(0.1, 0.003, 300), 83140)
  // tables of the standard atmosphere
  near(gaslaw.sky(0).p, 101325)
  near(gaslaw.sky(5).p, 54020, 0.003)
  near(gaslaw.sky(11).p, 22632, 0.002)
  near(gaslaw.sky(12).p, 19330, 0.003)
  near(gaslaw.sky(20).p, 5475, 0.003)
  near(gaslaw.sky(25).p, 2511, 0.01)
  let last = 0
  for (let h = 0; h <= 25; h += 0.5) {
    const V = gaslaw.swollen(3, h)
    assert.ok(V > last)
    last = V
  }
  near(gaslaw.swollen(3, gaslaw.reaches(3, 40)), 40)
  // the gauge of the closed bottle is off by less than a kilopascal and shows the same every time
  for (let t = 0; t <= 95; t += 5) {
    const T = state.kelvin(t)
    assert.ok(Math.abs(gaslaw.gauge(T) - (101 * T) / 293.15) < 0.8)
    assert.equal(gaslaw.gauge(T), gaslaw.gauge(T))
  }
})

test('a spring: half kx², twice as far gives four times the height, and the cart gets as high as it says', () => {
  near(spring.stored(400, 0.1), 2, 1e-9)
  const s = { k: 400, x: 0.16, m: 0.4 }
  near(spring.topOf(s), 1.305, 0.001)
  near(spring.topOf({ ...s, x: 0.08 }) * 4, spring.topOf(s), 1e-9)
  near((s.m * spring.speedOf(s) ** 2) / 2, spring.stored(s.k, s.x), 1e-9)
  const hill = { h: (x) => (x < 3 ? 0 : x < 4 ? 0.3 * (x - 3) ** 2 : 0.3 + 0.6 * (x - 4)), from: 0, to: 8 }
  const run = spring.launch(s, hill, 1.5, 5)
  near(run[0].x, 1.5 - 5 * 0.16, 1e-9)
  assert.equal(run[0].v, 0)
  for (let i = 1; i < run.length; i++) assert.ok(run[i].t >= run[i - 1].t, 'the time goes on')
  near(spring.reached(run, hill, 99), spring.topOf(s), 0.01)
  assert.equal(spring.reached(run, hill, 0), 0)
})

test('crashes: the momentum always stays, the energy only when nothing sticks, and they never pass each other', () => {
  const c = { m1: 0.4, v1: 0.9, m2: 0.2, v2: 0 }
  const [u] = crash.after({ ...c, e: 0 })
  near(u, 0.6, 1e-9)
  const [a, b] = crash.after({ ...c, e: 1 })
  near(a, 0.3, 1e-9)
  near(b, 1.2, 1e-9)
  for (const m2 of [0.1, 0.4, 0.8]) for (const v2 of [-1, -0.3, 0, 0.4]) for (const e of [0, 0.5, 1]) {
    const x = { m1: 0.4, v1: 0.9, m2, v2, e }
    const all = crash.sums(x)
    assert.ok(Math.abs(all.p - all.q) < 1e-12, 'momentum')
    assert.ok(e === 1 ? Math.abs(all.E - all.F) < 1e-12 : all.F < all.E, 'energy')
    const long = crash.lasts(x, 0.6, 1, 2, 0.3)
    assert.ok(long > 0 && long <= 6)
    for (let t = 0; t <= long; t += long / 40) {
      const now = crash.along(x, 0.6, 1, t)
      assert.ok(now.a <= now.b + 1e-9, 'one through the other')
    }
  }
  // equal masses change their speeds
  assert.deepEqual(crash.after({ m1: 0.3, v1: 0.8, m2: 0.3, v2: 0, e: 1 }).map((v) => Number(v.toFixed(9))), [0, 0.8])
})

test('hits: the area is the impulse, the mean force is half the largest, and the head stops where it should', () => {
  const [I, T] = [60, 0.008]
  near(crash.peak(I, T), 15000, 1e-9)
  let area = 0
  const n = 2000
  for (let i = 0; i < n; i++) area += crash.triangle(I, T, ((i + 0.5) * T) / n) * (T / n)
  near(area, I, 1e-5)
  near(crash.upTo(I, T, T / 2), 30, 1e-9)
  assert.equal(crash.upTo(I, T, 1), I)
  // 5 kg from 12 m/s to rest: half of v·T
  near(crash.moved(12, 0, 0.08, 0.08), 0.48, 1e-9)
  // the way is smooth where the parts meet, and its slope is the speed
  for (const t of [0, 0.004, 0.008]) near(crash.moved(15, -10, 0.008, t + 1e-9) + 1, crash.moved(15, -10, 0.008, t - 1e-9) + 1, 1e-6)
  const v = (t) => (crash.moved(15, -10, 0.008, t + 1e-7) - crash.moved(15, -10, 0.008, t - 1e-7)) / 2e-7
  near(v(0.004), 15 - 12.5, 1e-3)
  near(v(0.02), -10, 1e-6)
  // a ball of clay into a block: 20 g at 50 m/s into 480 g
  near(crash.swingUp(0.02, 0.48, 50), 0.2039, 0.001)
})

test('things that turn: the worked examples, a plank over the edge, and a lorry on a slope', () => {
  near(lever.torque(60, 0.25), 15, 1e-9)
  near(lever.torque(50, 0.3, 60), 12.99, 0.001)
  near(lever.torque(50, 0.3, 120), lever.torque(50, 0.3, 60), 1e-9)
  assert.ok(Math.abs(lever.torque(50, 0.3, 180)) < 1e-9)
  assert.ok(lever.torque(50, 0.3, 270) < 0)
  // 4,0 m and 20 kg on both ends, 60 kg one metre from the left end
  const [N1, N2] = lever.supports({ L: 4, m: 20, a: 0, b: 4, M: 60, x: 1 })
  near(N2, 245.25, 1e-4)
  near(N1, 539.55, 1e-4)
  // wherever the supports are, forces and torques add up to nothing
  for (const p of [{ L: 5, m: 20, a: 0, b: 3.5, M: 60, x: 4.8 }, { L: 5, m: 30, a: 0, b: 1.5, M: 60, x: 5 }, { L: 6, m: 12, a: 0.5, b: 4, M: 80, x: 0 }]) {
    const [l, r] = lever.supports(p)
    near(l + r, (p.M + p.m) * 9.81, 1e-9)
    near(l * p.a + r * p.b, 9.81 * (p.M * p.x + (p.m * p.L) / 2), 1e-9)
  }
  // the plank tips over the right support where m·(b − L/2) = M·(x − b)
  const tip = 3.5 + (20 * 1) / 60
  assert.ok(lever.supports({ L: 5, m: 20, a: 0, b: 3.5, M: 60, x: tip - 0.01 })[0] > 0)
  assert.ok(lever.supports({ L: 5, m: 20, a: 0, b: 3.5, M: 60, x: tip + 0.01 })[0] < 0)
  near(lever.tipsAt(2, 1), 45, 1e-9)
  assert.ok(lever.tipsAt(2, 1.9) < lever.tipsAt(2, 1.1))
})

test('orbits: known satellites, energy and areas that stay, and what falls, stays and gets away', () => {
  const { EARTH, GAMMA, MARS, SUN } = orbit
  near(orbit.fallAt(EARTH.M, EARTH.R), 9.81, 0.002)
  near(orbit.circular(EARTH.M, EARTH.R + 410e3), 7664, 0.001)
  near(orbit.lap(EARTH.M, EARTH.R + 410e3) / 60, 92.6, 0.002)
  near(orbit.lap(EARTH.M, 4.216e7), 86164, 0.002)
  near(orbit.attraction(70, 60, 1), 2.8e-7, 0.001)
  // a circle stays a circle, and comes back on time
  const r = EARTH.R + 2e6
  const v = orbit.circular(EARTH.M, r)
  const round = orbit.fly(EARTH.M, EARTH.R, r, v, 86400)
  assert.equal(round.end, 'round')
  for (const p of round.list) near(Math.hypot(p.x, p.y), r, 1e-3)
  near(round.list.at(-1).t, orbit.lap(EARTH.M, r), 0.004)
  assert.equal(orbit.fly(EARTH.M, EARTH.R, r, 5000, 86400).end, 'ground')
  assert.equal(orbit.fly(EARTH.M, EARTH.R, r, 1.2 * v, 86400 * 3).end, 'round')
  assert.equal(orbit.fly(EARTH.M, EARTH.R, r, orbit.escape(EARTH.M, r) * 1.01, 86400 * 3).end, 'away')
  // energy per kilogram is the same all the way, falling or not
  for (const u of [0.7, 0.9, 1.1, 1.3]) {
    const e = (p) => (p.v * p.v) / 2 - (GAMMA * EARTH.M) / Math.hypot(p.x, p.y)
    const { list } = orbit.fly(EARTH.M, EARTH.R, r, u * v, 86400 * 2)
    for (const p of list.slice(0, -1)) near(e(p), e(list[0]), 1e-4)
  }
  // a comet: the speeds at both ends, equal areas in equal times, and a year like that of the Earth
  const [a, b] = [9e10, 5.4e11]
  near(orbit.onEllipse(SUN, a, b, 0).v * a, orbit.onEllipse(SUN, a, b, 0.5).v * b, 1e-6)
  near(orbit.onEllipse(SUN, a, b, 0.5).r, b, 1e-9)
  const area = (from) => {
    let sum = 0
    const n = 400
    for (let i = 0; i < n; i++) {
      const [p, q] = [orbit.onEllipse(SUN, a, b, from + (0.08 * i) / n), orbit.onEllipse(SUN, a, b, from + (0.08 * (i + 1)) / n)]
      sum += (p.x * q.y - q.x * p.y) / 2
    }
    return sum
  }
  near(area(-0.04), area(0.46), 1e-3)
  near(area(-0.04), Math.PI * ((a + b) / 2) * Math.sqrt(a * b) * 0.08, 1e-3)
  near(orbit.yearOf(SUN, 1.496e11, 1.496e11) / 86400, 365.2, 0.002)
  // Mars from the time of a lap
  const T = orbit.lap(MARS.M, 9e6)
  near((4 * Math.PI ** 2 * 9e6 ** 3) / (GAMMA * T ** 2), MARS.M, 1e-9)
})

test('vibrations: periods, energy that stays, damping, and the peak of resonance', () => {
  const v = vibration
  near(v.springTime(0.25, 40), 0.4967, 0.001)
  near(v.springTime(2, 20), v.springTime(0.5, 5), 1e-9)
  near(v.springTime(4 * 0.8, 20), 2 * v.springTime(0.8, 20), 1e-9)
  near(v.massFor(v.springTime(0.73, 31), 31), 0.73, 1e-9)
  near(v.pendulumTime(0.994, 9.81), 2, 0.001)
  near(v.pendulumTime(1, 1.62), 4.94, 0.002)
  near(v.energyOf(40, 0.05), 0.05, 1e-9)
  near(v.fastest(0.25, 40, 0.05), 0.632, 0.001)
  // without damping ½kx² + ½mv² is the same at every moment, and the speed is the slope of the place
  const [m, k, A] = [0.25, 90, 0.08]
  const T = v.springTime(m, k)
  for (let i = 0; i <= 40; i++) {
    const t = (i / 40) * 1.7 * T
    const p = v.swingAt(A, T, 0, t)
    near((k * p.x ** 2 + m * p.v ** 2) / 2, v.energyOf(k, A), 1e-9)
    const d = 1e-6
    assert.ok(Math.abs((v.swingAt(A, T, 0.4, t + d).x - v.swingAt(A, T, 0.4, t - d).x) / (2 * d) - v.swingAt(A, T, 0.4, t).v) < 1e-5)
  }
  near(v.swingAt(8, 1, 0, 1).x, 8, 1e-9)
  assert.ok(Math.abs(v.swingAt(8, 1, 0.5, 4).x) < 8 * Math.exp(-0.5 * 4) * 1.01)
  // pushed for a long time from rest, it swings as far as the formula says, and farthest near its own frequency
  const f0 = 0.315
  for (const f of [0.2, 0.28, 0.315, 0.4]) {
    const tail = v.pushed(f0, f, 0.1, 15.8, 120, 4000).slice(-700)
    near(Math.max(...tail.map(Math.abs)), v.driven(f0, f, 0.1, 15.8), 0.01)
  }
  const at = [0.2, 0.25, 0.3, 0.315, 0.33, 0.4, 0.5].map((f) => v.driven(f0, f, 0.1, 15.8))
  assert.equal(at.indexOf(Math.max(...at)), 3)
  near(at[3], 40, 0.03)
})

test('waves: what the ends of a rope do, echoes, a boundary, and the lake', () => {
  const rope = { L: 9, v: 6, A: 1, w: 0.6, back: -1 }
  for (let t = 0; t <= 3; t += 0.05) {
    // tied: the end never moves; free: it moves twice as far as the pulse alone
    assert.ok(Math.abs(wave.ropeAt(rope, 9, t)) < 1e-12)
    near(wave.ropeAt({ ...rope, back: 1 }, 9, t), 2 * wave.ropeAt({ ...rope, back: 0 }, 9, t), 1e-9)
    assert.ok(Math.abs(wave.shaken(9, 6, 1.3, -1, 9, t)) < 1e-12)
  }
  near(wave.ropeAt(rope, 3, 0.5), 1, 1e-6)
  near(wave.ropeAt(rope, 3, 2.5), -1, 1e-6)
  near(wave.passes(rope, 0, true), 3, 1e-9)
  assert.equal(wave.shaken(9, 6, 2, 0, 5, 0.5), 0)
  near(wave.lengthOf(340, 440), 0.7727, 0.001)
  near(wave.depthFrom(340, 1.8), 306, 1e-9)
  near(wave.depthFrom(1540, 52e-6), 0.04004, 1e-6)
  near(wave.refracted(0.4, 0.25, 40), 23.7, 0.003)
  assert.ok(Number.isNaN(wave.refracted(0.25, 0.4, 50)))
  near(wave.lag(201.6e3, 6000, 3500), 24, 0.001)
  const all = Array.from({ length: 401 }, (_, x) => wave.lakeAt(x))
  assert.ok(Math.min(...all) > 8 && Math.max(...all) < 62)
  assert.ok(Math.abs(all.indexOf(Math.max(...all)) - 290) < 8)
})

test('waves that meet: sums, two ways, an opening, a string and a tube', () => {
  const i = interfere
  // where both tops are in one place the heights add up, and later each goes on alone
  near(i.meeting(2.4, -1.5, 2.4, 2, 0.5, 0, 1.2), 0.9, 1e-9)
  near(i.meeting(2.4, -1.5, 2.4, 2, 0.5, 2.4, 2.4), 2.4, 1e-6)
  for (let x = -4; x <= 4; x += 0.1) assert.ok(Math.abs(i.meeting(2, -2, 2.4, 2, 0.5, x, 1.2)) < 1e-9)
  near(i.together(0, 1.7), 1, 1e-9)
  assert.ok(i.together(0.85, 1.7) < 1e-9)
  near(i.together(3.4, 1.7), 1, 1e-9)
  const x = i.placeFor(2, 3, 0.4)
  const [a, b] = i.ways(2, 3, x)
  near(a - b, 0.4, 1e-6)
  assert.deepEqual(i.ways(2, 3, 0)[0], i.ways(2, 3, 0)[1])
  // two sources: still water where the ways differ by half a wave, in the picture, too
  const pic = i.round([{ x: -1, y: 0, a: 0.75 }, { x: 1, y: 0, a: 0.75 }], 0.8, 520, 400, -2.6, -0.6, 5.2, 4)
  const size = (px, py) => {
    const at = Math.floor(((py + 0.6) / 4) * 400) * 520 + Math.floor(((px + 2.6) / 5.2) * 520)
    return Math.hypot(pic.C[at], pic.S[at])
  }
  assert.ok(size(x, 3) < 0.12 * size(0.005, 3), `${size(x, 3)} ${size(0.005, 3)}`)
  // the narrower the opening, the wider the wave behind it
  const wide = [8, 4, 2, 1.3].map((w) => i.halfWidth(w, 1))
  assert.ok(wide.every((d, k) => !k || d > wide[k - 1]), wide.join())
  assert.equal(i.halfWidth(0.5, 1), 90)
  const slim = i.opening(2, 2, 60, 44, 24, 4.5, 12)
  assert.ok(slim.C.every(Number.isFinite) && Math.max(...slim.C) < 2)
  // a string: large swings at its own tones only, nodes half a wave apart
  near(i.tone(3, 126, 0.9), 210, 1e-9)
  const big = (f) => Math.max(...Array.from({ length: 91 }, (_, k) => Math.abs(i.swingOf(k / 100, 0.9, 126, f))))
  assert.ok(big(70) > 15 && big(140) > 15 && big(210) > 15 && big(105) < 2 && big(180) < 3)
  for (const n of [0.3, 0.6]) assert.ok(Math.abs(i.swingOf(n, 0.9, 126, 210)) < 1e-6)
  // a tube: the exercise with 512 Hz, and what is loudest there
  near(i.tubeAt(2, 512, 340, 0.006) - i.tubeAt(1, 512, 340, 0.006), 0.332, 0.001)
  near(i.tubeLoud(i.tubeAt(1, 480, 343, 0.009), 480, 343, 0.009), 1, 1e-9)
  assert.ok(i.tubeLoud(0.35, 480, 343, 0.009) < 0.12)
})

test('sound: decibels of one and of many, near and far, and a source that moves', () => {
  const s = sound
  near(s.levelOf(1e-5), 70, 1e-9)
  near(s.levelOf(1e-12), 0, 1e-9)
  near(s.strengthOf(30), 1e-9, 1e-9)
  near(s.together(80, 2), 83, 0.0002)
  near(s.together(80, 10), 90, 1e-9)
  // the exercises: 100 dB at 2.0 m is 80 dB at 20 m; 105 dB at 5.0 m needs 9.9 W and leaves 85 dB at 50 m
  near(s.levelAt(100, 2, 20), 80, 1e-9)
  near(s.powerOf(105, 5), 9.93, 0.002)
  near(s.levelAt(105, 5, 50), 85, 1e-9)
  near(s.levelAt(90, 3, s.placeOf(90, 3, 71)), 71, 1e-9)
  // the same from the power: I = P/4πr²
  near(s.strengthOf(s.levelAt(105, 5, 12)), s.powerOf(105, 5) / (4 * Math.PI * 144), 1e-9)
  near(s.safeFor(85), 8, 1e-9)
  near(s.safeFor(94), 1, 1e-9)
  near(s.mixed([1, 0, 0.5], 0.25), 0.5, 1e-9)
  assert.ok(Math.abs(s.mixed([1, 0.3, 0.6], 1)) < 1e-9)
  assert.equal(s.heard(600, 343, 0), 600)
  assert.ok(s.heard(600, 343, 28) > 600 && s.heard(600, 343, -28) < 600)
})

test('batteries: inner resistance, charging, packs, and the same from the network', () => {
  const b = battery
  // the exercises: 9.0 V, 1.5 Ω and 16.5 Ω give 0.50 A and 8.25 V; 13.0 V charge a 12.0 V battery with 5.0 A
  near(b.currentOf(9, 1.5, 16.5), 0.5, 1e-9)
  near(b.terminal(9, 1.5, 0.5), 8.25, 1e-9)
  near(b.innerOf(9, 8.25, 0.5), 1.5, 1e-9)
  near(b.chargerFor(5, 12, 0.2), 13, 1e-9)
  near(b.charging(13, 12, 0.2), 5, 1e-9)
  assert.ok(b.charging(11, 12, 0.2) < 0)
  near(b.terminal(12, 0.2, -5), 13, 1e-9)
  near(b.energyOf(4, 3.7), 14.8, 1e-9)
  near(b.lasting(2.4, 0.12), 20, 1e-9)
  // the board with a charger against a battery says the same
  const c = solve(
    [{ id: 'C', kind: 'battery', U: 37 }, { id: 'E', kind: 'battery', U: 36 }, { id: 'S', kind: 'resistor', R: 0.25 }],
    [['C.a', 'E.a'], ['E.b', 'S.a'], ['S.b', 'C.b']],
  )
  near(c.wires[0], 4, 0.002)
  near(c.i.S, 4, 0.002)
  // two in a row, two side by side
  const one = { E: 1.5, Rs: 0.4, Ah: 2.5 }
  assert.deepEqual(b.packOf(2, 'series', one), { E: 3, Rs: 0.8, Ah: 2.5 })
  assert.deepEqual(b.packOf(2, 'parallel', one), { E: 1.5, Rs: 0.2, Ah: 5 })
  // lights before, at the start and while the motor turns
  const at = (t) => b.startUp(t, 12.4, 0.024, 10, 150, 0.8, 2.8)
  near(at(0.2), 12.16, 1e-9)
  near(at(2), 8.8, 1e-9)
  assert.ok(at(0.81) < 8 && at(3.2) > 12)
  assert.ok(b.shine(8.8, 12.4) < 0.35 && Math.abs(b.shine(12.4, 12.4) - 1) < 1e-9)
})

test('charges: Coulomb, fields that add up, lines from plus to minus, drops', () => {
  const e = electro
  // the exercises: 2.0 and 3.0 µC at 0.30 m: 0.60 N; an electron at 500 V and 2.0 cm: 25 kV/m and 4.4·10¹⁵ m/s²
  near(-e.coulomb(2e-6, -3e-6, 0.3), 0.6, 0.002)
  near(e.between(500, 0.02), 25000, 1e-9)
  near((e.E0 * 25000) / e.ELECTRON, 4.4e15, 0.003)
  near(e.equalCharge(e.coulomb(45e-9, 45e-9, 0.05), 0.05), 45e-9, 1e-9)
  // 4.9·10⁻¹⁵ kg at 1.0·10⁵ V/m: three electrons
  near(e.hover(4.9e-15, 0.01, 3) / 0.01, 1e5, 0.01)
  assert.equal(e.drift(300, 300, 0.9), 0)
  assert.ok(e.drift(400, 300, 0.9) > 0 && e.drift(200, 300, 0.9) < 0 && e.drift(-300, 300, 0.9) < -1)
  // half way between two equal charges there is no field; between unlike ones it is twice that of one
  const same = [{ x: -1, y: 0, q: 1 }, { x: 1, y: 0, q: 1 }]
  const unlike = [{ x: -1, y: 0, q: 1 }, { x: 1, y: 0, q: -1 }]
  assert.ok(Math.hypot(e.fieldAt(same, 0, 0).x, e.fieldAt(same, 0, 0).y) < 1e-9)
  near(e.fieldAt(unlike, 0, 0).x, 2, 1e-9)
  near(e.potentialAt(unlike, 0, 1.3), 0, 1e-9)
  const box = { x0: -3, x1: 3, y0: -2.2, y1: 2.2 }
  const lines = e.linesOf(unlike, box)
  // the ten that leave the plus, and those that come to the minus from far away; none starts at the minus
  assert.ok(lines.length >= 10 && lines.length < 20, String(lines.length))
  for (const l of lines) {
    const [a, b] = [l[0], l[l.length - 1]]
    assert.ok(Math.hypot(a[0] - 1, a[1]) > 0.11, 'starts at the minus')
    assert.ok(Math.hypot(b[0] + 1, b[1]) > 0.11, 'ends at the plus')
  }
  assert.equal(e.linesOf(same, box).length, 20)
})

test('capacitors: potential, a fast electron, plates, energy and emptying', () => {
  const c = capacitor
  near(c.potential(240, 0.08, 0.05), 90, 1e-9)
  assert.equal(c.potential(240, 0.08, 0), 240)
  assert.ok(Math.abs(c.potential(240, 0.08, 0.08)) < 1e-9)
  // the exercises: 200 V give 8.4·10⁶ m/s; 100 cm² and 1.0 mm are 89 pF; 470 µF at 12 V hold 5.6 mC and 34 mJ
  near(c.speedAfter(200), 8.39e6, 0.002)
  near(c.speedAfter(800), 2 * c.speedAfter(200), 1e-9)
  near(c.capacity(0.01, 0.001), 88.5e-12, 0.002)
  near(c.capacity(0.01, 0.001, 4), 354e-12, 0.002)
  near(c.chargeOf(470e-6, 12), 5.64e-3, 1e-9)
  near(c.stored(470e-6, 12), 33.84e-3, 1e-9)
  near(c.stored(150e-6, 1800), 243, 1e-9)
  // after one time constant 37 % is left, after three 5 %
  near(c.emptying(9, 4.95, 4.95) / 9, 0.3679, 0.001)
  near(c.emptying(9, 3 * 4.95, 4.95) / 9, 0.0498, 0.002)
  near(c.filling(9, 2, 5) + c.emptying(9, 2, 5), 9, 1e-9)
  // 1.5 cm of air need 45 kV
  assert.equal(c.sparks(44000, 0.015, 'air'), false)
  assert.equal(c.sparks(46000, 0.015, 'air'), true)
  assert.equal(c.sparks(46000, 0.015, 'paper'), false)
})

test('diodes: one way, the threshold, a LED with its resistor, a panel and a rectifier', () => {
  const d = diode
  assert.equal(d.through(d.SILICON, -5), 0)
  assert.ok(d.through(d.SILICON, 0.5) < 1e-6)
  // the exercise: 0.80 V give about 60 mA
  near(d.through(d.SILICON, 0.8), 0.0667, 0.02)
  // 12 V, a LED of 3.2 V and 20 mA: 440 Ω, and the loop agrees
  near(d.resistorFor(12, 3.2, 0.02), 440, 1e-9)
  near(d.inLoop(d.ledAt(3.2, 0.02), 12, 440).I, 0.02, 0.01)
  assert.ok(d.inLoop(d.ledAt(3.2, 0.02), 12, 0).I > 0.4)
  // 2.0 V: 620 nm
  near(d.wavelength(2), 621.6e-9, 0.0002)
  const p = { Isc: 3.2, Uoc: 21.6, a: 1.5 }
  near(d.panelCurrent(p, 0), 3.2, 1e-9)
  assert.ok(Math.abs(d.panelCurrent(p, 21.6)) < 1e-9)
  const best = d.bestLoad(p)
  near(d.onLoad(p, best.R).P, best.P, 0.001)
  assert.ok(d.onLoad(p, best.R / 2).P < best.P && d.onLoad(p, best.R * 2).P < best.P)
  // half a wave without a capacitor, always some voltage with one
  const r = { peak: 12, drop: 0.7, R: 150, C: 0, T: 0.02 }
  near(Math.max(...d.rectified(r, 0.06, 1200).map(([, u]) => u)), 11.3, 0.001)
  assert.equal(d.lowest(r), 0)
  assert.ok(d.lowest({ ...r, C: 1e-3 }) > d.lowest({ ...r, C: 2e-4 }))
})

test('magnets: a needle points out of N, the place without a field, domains, a compass as a meter', () => {
  const m = magnet
  const bar = [{ x: 0, y: 0, a: 0, l: 1.2 }]
  const way = (list, x, y) => m.needle(m.around(list, x, y))
  const same = (a, b) => assert.ok(Math.abs(((a - b + 540) % 360) - 180) < 1e-6, `${a} is not ${b}`)
  // the exercise: away from N, towards S, and from N to S beside the magnet
  same(way(bar, 2, 0), 0)
  same(way(bar, -2, 0), 0)
  same(way(bar, 0, -1), 180)
  same(way(bar, 0, 1), 180)
  same(way([{ ...bar[0], a: 180 }], 0, 1), 0)
  // like poles: nothing in the middle; unlike poles: twice as much as one of them
  const pair = (a) => [{ x: -1.9, y: 0, a: 0, l: 0.8 }, { x: 1.9, y: 0, a, l: 0.8 }]
  assert.ok(Math.hypot(...Object.values(m.around(pair(180), 0, 0))) < 1e-12)
  near(m.around(pair(0), 0, 0).x, 2 * m.around([pair(0)[0]], 0, 0).x, 1e-9)
  assert.ok(m.magnetLines(bar, { x0: -3, x1: 3, y0: -2.2, y1: 2.2 }).length >= 10)
  // domains cancel when left alone and all point the same way at best
  assert.ok(Math.abs(m.together(m.domains(21, 0))) < 1e-9)
  near(m.together(m.domains(21, 1)), 1, 1e-9)
  assert.equal(m.reach(20), 0)
  assert.equal(m.reach(0), 1)
  assert.ok(m.aligned('steel', 20, 1) > 0.7 && m.aligned('iron', 20, 1) < 0.1 && m.aligned('copper', 0, 1) === 0)
  // 17 µT to the north and 25 µT to the east: 56°
  near(m.deflection(25, 17), 55.8, 0.001)
  near(m.deflection(16, 16), 45, 1e-9)
  near(m.smallMagnet(80, 20), 10, 1e-9)
  near(m.between(20.5, 2) / m.between(20.5, 4), 16, 1e-9)
})

test('charged particles: the right hand, circles, plates, a velocity selector, a cyclotron', () => {
  const p = particle
  // to the right in a field away from the viewer: a proton goes up, an electron down
  assert.deepEqual(p.push(1, [1, 0, 0], [0, 0, -1]).map((x) => x + 0), [0, 1, 0])
  assert.ok(p.push(-1, [1, 0, 0], [0, 0, -1])[1] < 0)
  assert.ok(p.push(1, [1, 0, 0], [0, 0, 1])[1] < 0)
  // the exercises: 1.6·10⁻¹⁴ N, 5.2 cm, 1.3·10⁷ m/s, 2.0·10⁶ m/s, 5.0 ns, 3.5·10¹⁴ m/s², 4.4 mm, 19.2 and 20.1 cm
  near(Math.abs(p.push(p.E, [2e6, 0, 0], [0, 0, 0.05])[1]), 1.6e-14, 1e-9)
  near(p.radius(p.MP, 1e6, p.E, 0.2), 0.0522, 0.001)
  near(p.speedFor(500, p.ME), 1.325e7, 0.001)
  const a = p.across(0.05, 1e7, 2000)
  near(a.t, 5e-9, 1e-9)
  near(a.a, 3.51e14, 0.002)
  near(a.y, 4.39e-3, 0.002)
  const ne = (A) => p.radius(A * p.U, p.speedFor(2000, A * p.U), p.E, 0.15)
  near(ne(20), 0.192, 0.002)
  near(ne(22), 0.2014, 0.002)
  near(p.massOf(2 * p.radius(37 * p.U, 1.5e5, p.E, 0.3), 1.5e5, 0.3) / p.U, 37, 1e-9)
  // the right speed goes straight, a faster one up, a slower one down; charge and mass do not matter
  const y = (v, q = p.E, m = p.MP) => p.selector(5e-8, v, 3e4, 0.015, q, m).y
  assert.ok(Math.abs(y(2e6)) < 1e-12 && Math.abs(y(2e6, 2 * p.E, 4 * p.U)) < 1e-12)
  assert.ok(y(2.4e6) > 0 && y(1.6e6) < 0)
  // 40 times 50 kV; the turn takes as long at every speed
  const c = p.cyclotron(40, 5e4, 1)
  assert.equal(c.eV, 2e6)
  near(c.r, 0.2043, 0.002)
  near((2 * Math.PI * c.r) / c.v, p.turnTime(p.MP, p.E, 1), 1e-9)
  // along the field: a straight line; across it: a circle
  assert.ok(p.screw(0, 3, 1).every(([, y1, z]) => Math.abs(y1) < 1e-9 && Math.abs(z) < 1e-9))
  assert.ok(p.screw(90, 3, 1).every(([x]) => Math.abs(x) < 1e-9))
  const seen = p.look([0, 0, 1], 90, 0)
  near(seen.x, 1, 1e-9)
})

test('currents: around a wire, in a coil, the push on a wire, two wires, a motor', () => {
  const m = wire
  // the exercises: 40 µT, 3.0 mT, 0.10 N, 40 mN/m
  near(m.nearWire(10, 0.05), 40e-6, 1e-9)
  near(m.coil(400, 1.5, 0.25), 3.016e-3, 0.001)
  near(m.onWire(0.2, 5, 0.1), 0.1, 1e-9)
  assert.ok(Math.abs(m.onWire(0.2, 5, 0.1, 0)) < 1e-12)
  near(m.pair(100, 100, 0.05), 0.04, 1e-9)
  assert.ok(m.pair(100, -100, 0.05) < 0)
  // a current that comes nearer: to the left above the wire, up on its right side
  const f = (x, y, I = 10) => m.wireField([{ x: 0, y: 0, I }], x, y)
  near(f(0, 0.05).x, -40e-6, 1e-9)
  near(f(0.05, 0).y, 40e-6, 1e-9)
  assert.ok(f(0.05, 0, -10).y < 0)
  // equal currents the same way: nothing in the middle; the other way: both add
  const two = (b) => m.wireField([{ x: -0.03, y: 0, I: 50 }, { x: 0.03, y: 0, I: b }], 0, 0)
  assert.ok(Math.hypot(two(50).x, two(50).y) < 1e-12)
  near(Math.abs(two(-50).y), 2 * m.nearWire(50, 0.03), 1e-9)
  // without a commutator it comes to rest upright, with one it goes on
  const still = m.motor(false, 12, 600)
  near(still.at(-1), Math.PI / 2, 0.01)
  const goes = m.motor(true, 6, 360)
  assert.ok(goes.at(-1) > 4 * 2 * Math.PI * 0.9)
  assert.ok(goes.every((a, i) => !i || a > goes[i - 1]))
})

test('induction: flux, voltage, a rod on rails, a plate that swings, a magnet that falls', () => {
  const m = induction
  // the exercises: 1.0 and 0.50 mWb, 4.0 V, 0.30 and 0.60 V, 0.30 V and 0.50 A and 0.050 N, 0.39 V
  near(m.flux(0.4, 25e-4), 1e-3, 1e-9)
  near(m.flux(0.4, 25e-4, 60), 0.5e-3, 1e-9)
  assert.ok(Math.abs(m.flux(0.4, 25e-4, 90)) < 1e-15)
  near(m.induced(200, 1e-3, 0.05), 4, 1e-9)
  const graph = [[0, 0], [2, 6], [5, 6], [6, 0]]
  near(100 * m.slopeAt(graph, 1) * 1e-3, 0.3, 1e-9)
  assert.equal(m.slopeAt(graph, 3), 0)
  near(100 * m.slopeAt(graph, 5.5) * 1e-3, -0.6, 1e-9)
  near(m.fluxAt(graph, 1), 3, 1e-9)
  const r = m.rails(0.5, 0.2, 3, 0.6)
  near(r.e, 0.3, 1e-9)
  near(r.I, 0.5, 1e-9)
  near(r.F, 0.05, 1e-9)
  near(r.P, r.F * 3, 1e-9)
  near(m.rails(45e-6, 35, 250, 1).e, 0.394, 0.001)
  // the slope belongs to the curve; in and out are opposite; twice as fast, twice as much; still: nothing
  near((m.magnetFlux(2.001) - m.magnetFlux(1.999)) / 0.002, m.fluxSlope(2), 1e-4)
  assert.ok(m.pulse(600, 3, -20) > 0 && m.pulse(600, 3, 20) < 0)
  near(m.pulse(600, 3, -40), 2 * m.pulse(600, 3, -20), 1e-9)
  assert.ok(Math.abs(m.pulse(600, 0, -20)) < 1e-15 && Math.abs(m.pulse(600, 3, 0)) < 1e-15)
  // a whole plate stops first, one with slots later, plastic goes on
  const rest = (k) => m.restsAfter(m.swinging(k, 12, 600), 12)
  assert.ok(rest('solid') < 2 && rest('slots') > 3 && rest('slots') < 9 && rest('plastic') > 11)
  // a falling magnet: two peaks of opposite sign, the second one higher; both have the same area
  const u = Array.from({ length: 3201 }, (_, i) => m.fallPulse(300, 18, (i / 3200) * 0.32))
  assert.ok(Math.max(...u) > 0 && -Math.min(...u) > Math.max(...u))
  const area = u.reduce((s, x) => s + x, 0) / u.reduce((s, x) => s + Math.abs(x), 0)
  assert.ok(Math.abs(area) < 0.02, `${area}`)
})

test('alternating current: the peak, the effective value, a transformer and a power line', () => {
  // the exercises: 63 V and 44 V, 325 V, 60 turns, 43 and 51 mA, 72.7 A and 26 kW and 0.33 %
  near(ac.peakOf(200, 0.1, 0.01, 50), 62.8, 0.001)
  near(ac.rms(ac.peakOf(200, 0.1, 0.01, 50)), 44.4, 0.002)
  near(ac.rms(325.27), 230, 1e-4)
  near(ac.second(230, 1150, 60), 12, 1e-9)
  assert.equal(ac.second(230, 1150, 60, true), 0)
  near(ac.firstCurrent(230, 5, 2), 0.0435, 0.001)
  near(ac.firstCurrent(230, 5, 2, 0.85), 0.05115, 0.001)
  const l = ac.line(8e6, 110e3, 5)
  near(l.I, 72.7, 0.001)
  near(l.lost, 26.4e3, 0.002)
  near(l.share, 0.0033, 0.003)
  // twice the voltage: a quarter of the loss
  near(ac.line(2e6, 1e4, 4).lost / ac.line(2e6, 2e4, 4).lost, 4, 1e-9)
  // the mean of the power over a period is that of the effective value
  const n = 2000
  const mean = Array.from({ length: n }, (_, i) => ac.wave(8.5, 50, (i / n) * 0.02) ** 2 / 6).reduce((a, b) => a + b, 0) / n
  near(mean, ac.heat(ac.rms(8.5), 6), 1e-6)
})

test('radiation: bands, the peak of a black body, its power, a planet in balance', () => {
  const r = radiation
  // the exercises: 100 MHz is radio, 2.4 GHz a microwave of 12.5 cm
  assert.equal(r.bandOf(r.C / 100e6).id, 'radio')
  assert.equal(r.bandOf(r.C / 2.4e9).id, 'micro')
  assert.equal(r.bandOf(550e-9).id, 'light')
  assert.equal(r.bandOf(1e-10).id, 'xray')
  assert.deepEqual(r.BANDS.map((b) => b.to), [...r.BANDS.map((b) => b.to)].sort((a, b) => a - b))
  near(r.peakAt(5800), 500e-9, 1e-9)
  near(r.peakAt(306), 9.48e-6, 0.001)
  // the curve has its top where Wien's law says, and its area grows with the fourth power
  for (const T of [3000, 5800, 9000]) {
    const top = r.planck(r.peakAt(T), T)
    assert.ok(r.planck(r.peakAt(T) * 1.05, T) < top && r.planck(r.peakAt(T) * 0.95, T) < top)
  }
  const area = (T) => {
    let s = 0
    for (let nm = 50; nm < 60000; nm += 10) s += r.planck(nm * 1e-9, T) * 10e-9
    return s
  }
  near(area(5800), r.radiated(1, 5800), 0.01)
  near(r.radiated(1, 800) / r.radiated(1, 400), 16, 1e-9)
  near(r.radiated(0.2e-4, 2800), 69.7, 0.002)
  near(r.balance(1361, 0.3), 254.6, 0.002)
  near(r.sunAt(2), 1361 / 4, 1e-9)
  // red when it is cooler, blue when it is hotter
  const [cool, hot] = [r.heatColour(3000), r.heatColour(12000)].map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)))
  assert.ok(cool[0] > cool[2] && hot[2] > hot[0])
  assert.match(r.lightColour(650), /^#[c-f].0000$/)
  assert.equal(r.lightColour(1200), '#000000')
})

test('rays of light: refraction, the critical angle, a prism, a fibre', () => {
  const o = optics
  // the exercises: 28.9°, 1.53, 41.8° and 62°, 80.6°, 27.9° and 27.5°, 2.3 m
  near(o.refract(40, 1, 1.33), 28.9, 0.002)
  near(Math.sin((50 * Math.PI) / 180) / Math.sin((30 * Math.PI) / 180), 1.532, 0.001)
  near(o.critical(1.5, 1), 41.8, 0.001)
  near(o.critical(1.5, 1.33), 62.5, 0.001)
  near(o.critical(1.48, 1.46), 80.6, 0.001)
  near(o.refract(45, 1, 1.51), 27.9, 0.002)
  near(o.refract(45, 1, 1.53), 27.5, 0.002)
  near(2 * Math.tan((o.critical(1.33, 1) * Math.PI) / 180), 2.28, 0.002)
  assert.ok(Number.isNaN(o.critical(1, 1.5)))
  assert.ok(Number.isNaN(o.refract(45, 1.5, 1)))
  near(o.speedIn(1.5), 2e8, 1e-9)
  // glass reflects 4 % of light that comes straight on, everything beyond the critical angle
  near(o.reflected(0, 1, 1.5), 0.04, 1e-6)
  assert.equal(o.reflected(50, 1.5, 1), 1)
  // the same law with vectors
  const d = { x: Math.sin(0.7), y: Math.cos(0.7) }
  const b = o.bend(d, { x: 0, y: -1 }, 1, 1.5)
  near((Math.atan2(b.x, b.y) * 180) / Math.PI, o.refract((0.7 * 180) / Math.PI, 1, 1.5), 1e-9)
  // violet turns more than red; every colour that is drawn gets out of the prism
  for (const a of [54, 60, 75]) {
    const turned = [400, 500, 600, 700].map((nm) => o.prism(a, o.heavyGlass(nm)).turned)
    assert.ok(turned.every((x, i) => Number.isFinite(x) && (!i || x < turned[i - 1])), turned.join())
  }
  // a straight fibre keeps what is flat enough; a gentle turn keeps it too, a sharp one does not
  const L = o.critical(1.5, 1.35)
  assert.ok(o.bundle(20, 0, L).through && !o.bundle(30, 0, L).through)
  assert.ok(o.bundle(5, 25, L).through && !o.bundle(5, 120, L).through)
})

test('light behind slits: one, two, a grating, filters and a soap film', () => {
  const s = slits
  const nm = 1e-9
  // the exercises: 5.9 mm, 18°, 3 orders, 0.30 m at 1.50 m, 13.9° and 24.8°
  near(s.spacing(589 * nm, 2, 0.2e-3), 5.89e-3, 1e-9)
  near(s.orderAngle(1, 633 * nm, 2e-6), 18.45, 0.001)
  assert.equal(s.highest(589 * nm, 2e-6), 3)
  assert.ok(Number.isNaN(s.orderAngle(4, 589 * nm, 2e-6)))
  near(s.spotAt(1, 650 * nm, 1e-3 / 300, 1.5), 0.298, 0.002)
  near(s.orderAngle(1, 400 * nm, 1e-3 / 600), 13.9, 0.002)
  near(s.orderAngle(1, 700 * nm, 1e-3 / 600), 24.8, 0.002)
  // the pattern behind one slit is dark where its middle ends, and twice as wide for half the slit
  const w = s.middle(650 * nm, 2, 1e-4)
  assert.ok(s.single(w / 2, 650 * nm, 1e-4, 2) < 1e-6)
  near(w, 2 * s.middle(650 * nm, 2, 2e-4), 1e-9)
  // two slits: bright at every whole spacing, dark half way between
  const dx = s.spacing(532 * nm, 1.5, 0.15e-3)
  const f = (x) => s.double(x, 532 * nm, 0.15e-3, 30e-6, 1.5)
  assert.ok(f(dx) > 0.8 && f(dx / 2) < 1e-4 && f(0) === 1)
  near(s.filtered(60), 0.25, 1e-9)
  assert.ok(s.filtered(90) < 1e-12)
  // a film much thinner than a wave is dark
  assert.ok(s.film(5 * nm, 550 * nm) < 0.01)
  near(s.film((550 * nm) / (4 * 1.33), 550 * nm), 1, 1e-9)
})

test('photons, electrons set free by light, and matter waves', () => {
  const p = photon
  // the exercises: 2.48 eV, 290 nm for zinc, 2.68 eV from sodium, 1.6e16 photons in a second, 0.10 nm at 150 V
  near(p.photon(500), 2.48, 0.001)
  near(p.edge(4.3), 288, 0.002)
  near(p.kinetic(p.photon(250), 2.28), 2.68, 0.001)
  near(p.perSecond(5e-3, 650), 1.6e16, 0.03)
  near(p.matterWave(9.11e-31, Math.sqrt((2 * 1.6e-19 * 150) / 9.11e-31)), 1.0e-10, 0.01)
  // one constant in two units, and the handy value
  near(p.HE * 1.6e-19, p.H, 0.002)
  near(p.HE * 3e8 * 1e9, p.HC, 0.002)
  // no electron passes a voltage that takes all its energy
  assert.equal(p.passing(1.2, 1.2), 0)
  assert.equal(p.passing(0, 1.2), 1)
  assert.ok(p.passing(0.5, 1.2) > p.passing(1, 1.2))
  // one by one, but in the end bright in the middle and dark beside it
  const hits = Array.from({ length: 3000 }, (_, i) => p.landing(i, 2.5))
  const within = (a, b) => hits.filter((x) => x >= a && x < b).length
  assert.ok(within(-0.04, 0.04) > 8 * within(0.16, 0.24), `${within(-0.04, 0.04)} ${within(0.16, 0.24)}`)
  assert.ok(Math.abs(hits.reduce((s, x) => s + x, 0) / hits.length) < 0.03)
  assert.ok(hits.every((x) => Math.abs(x) <= 1))
})

test('hydrogen, a dye, a row of atoms and an electron in a box', () => {
  const a = atom
  // the exercises: 1.89 eV and 656 nm, 10.2 and 12.1 eV fit and 11.0 does not, 0.38 eV and 1100 nm in 1.0 nm
  near(a.drop(3, 2), 1.89, 1e-9)
  near(1240 / a.drop(3, 2), 656, 0.001)
  assert.equal(a.meets(10.2), 2)
  assert.equal(a.meets(12.09), 3)
  assert.equal(a.meets(11), 'through')
  assert.equal(a.meets(15), 'free')
  near(a.box(1, 1), 0.38, 0.01)
  near(1240 / (a.box(2, 1) - a.box(1, 1)), 1100, 0.01)
  near(a.box(1, 0.5), 4 * a.box(1, 1), 1e-9)
  // the clouds have the mean sizes of the theory: 1.5, 6 and 5 times the old radius
  const mean = (s) => Array.from({ length: 4000 }, (_, i) => a.place(s, i).r).reduce((x, y) => x + y) / 4000 / a.A0
  near(mean('s1'), 1.5, 0.03)
  near(mean('s2'), 6, 0.03)
  near(mean('p2'), 5, 0.03)
  assert.ok(a.inside('s1', 1000, 0.12) > 0.88 && a.inside('s2', 1000, 0.12) < 0.4)
  // photons: one more for every atom above, one less for every atom below, never fewer than none
  const out = (k) => a.amplify(4, a.pumped(k, 12))[12]
  assert.deepEqual([3, 6, 9, 10, 12].map(out), [0, 4, 10, 12, 16])
  assert.ok(a.pumped(7, 12).filter(Boolean).length === 7)
  assert.ok(a.glows(1240 / 450) && !a.glows(1240 / 650))
  // the light of the lamps is where the levels say
  a.LAMPS.vety.slice(1).forEach(([nm], i) => near(1240 / a.drop(5 - i, 2), nm, 0.002))
})

test('nuclei: decays, the thorium chain, alpha particles past gold and shared energy', () => {
  const n = nucleus
  // the exercises: radium-226, carbon-14, fluorine-18; uranium-238 through one alpha and two beta decays
  assert.deepEqual(n.daughter(88, 226, 'a'), [86, 222])
  assert.deepEqual(n.daughter(6, 14, 'b-'), [7, 14])
  assert.deepEqual(n.daughter(9, 18, 'b+'), [8, 18])
  assert.deepEqual(['a', 'b-', 'b-'].reduce(([Z, A], d) => n.daughter(Z, A, d), [92, 238]), [92, 234])
  assert.deepEqual([1, 6, 26, 79, 82, 86, 92].map(n.symbol), ['H', 'C', 'Fe', 'Au', 'Pb', 'Rn', 'U'])
  assert.ok(n.stable(6, 12) && n.stable(6, 13) && !n.stable(6, 14) && n.stable(82, 208) && !n.stable(43, 98) && n.stable(1, 1))
  assert.ok(n.STABLES.length > 240 && n.STABLES.length < 260, `${n.STABLES.length}`)
  // every step of the chain leads to the next nucleus
  n.THORIUM.slice(0, -1).forEach((x, i) => assert.deepEqual(n.daughter(x.Z, x.A, x.d), [n.THORIUM[i + 1].Z, n.THORIUM[i + 1].A]))
  // the path that is worked out in small steps turns by the angle of the formula, and comes no nearer than energy allows
  for (const b of [20, 60, 100]) {
    const way = n.flight(b, 5.5, 1200)
    const [p, q] = [way.at(-20), way.at(-1)]
    near((Math.atan2(Math.abs(q[1] - p[1]), q[0] - p[0]) * 180) / Math.PI, n.turned(b, 5.5), 0.06)
  }
  near(Math.min(...n.flight(0.001, 5.5, 1200).map(([x, y]) => Math.hypot(x, y))), n.nearest(5.5), 0.05)
  near(n.nearest(5.5), 41.4, 0.01)
  // most go nearly straight on
  const all = Array.from({ length: 600 }, (_, i) => Math.abs(n.scattered(i, 560, 5.5)))
  assert.ok(all.filter((a) => a < 15).length > 520)
  const back = all.filter((a) => a > 90).length
  assert.ok(back >= 1 && back <= 4, `${back}`)
  // beta particles: anything between nothing and all
  const E = Array.from({ length: 1000 }, (_, i) => n.shared(i, 1.16))
  assert.ok(E.every((x) => x >= 0 && x <= 1.16))
  assert.ok(E.filter((x) => x < 0.3).length > 200 && E.filter((x) => x > 0.8).length > 20)
})

test('samples that shrink: halves, chance, activity, carbon dating and two ways out', () => {
  const d = decay
  // the exercises: 80 -> 10 MBq, 1.00e-6 1/s for iodine-131, 236 MBq, 8700 years, 7.29 days
  near(80 * d.left(18, 6), 10, 1e-9)
  near(d.constant(8.02 * 86400), 1.0e-6, 0.001)
  near(500 * d.left(6.5, 6.01), 236, 0.002)
  near(d.age(0.35, 5730), 8700, 0.003)
  near(d.together(8.02, 80), 7.29, 0.001)
  near(1e9 / d.constant(8.02 * 86400), 1.0e15, 0.002)
  // the same trial again is the same, another one is not
  assert.deepEqual(d.moments(20, 10, 3), d.moments(20, 10, 3))
  assert.notDeepEqual(d.moments(20, 10, 3), d.moments(20, 10, 4))
  // half are left after a half-life, the more exactly the more there are
  const off = (n) => Math.max(...[1, 2, 3, 4, 5].map((k) => Math.abs(d.count(d.moments(n, 10, k), 10) / n - 0.5)))
  assert.ok(off(2000) < 0.035, `${off(2000)}`)
  assert.ok(off(20) > off(2000))
  // the counter: right on average, never below nothing
  const list = Array.from({ length: 400 }, (_, i) => d.pulses(40, i))
  near(list.reduce((a, b) => a + b) / 400, 40, 0.02)
  assert.ok(list.every((x) => x >= 0 && Number.isInteger(x)) && d.pulses(0, 3) === 0)
})

test('mass and energy: binding, reactions, a reactor and fusion', () => {
  const b = binding
  // the exercises: helium-4 0.03038 u and 28.3 MeV, polonium 5.40 MeV, helium from hydrogen 26.7 MeV
  near(b.defect(2, 4, b.MASS['He-4']), 0.030377, 0.0001)
  near(b.defect(2, 4, b.MASS['He-4']) * b.MEV, 28.3, 0.001)
  near(b.released(['Po-210'], ['Pb-206', 'He-4']), 5.4, 0.003)
  near((4 * b.MH - b.MASS['He-4']) * b.MEV, 26.7, 0.002)
  // the table of the curve and the masses say the same
  for (const [Z, name] of [[2, 'He-4'], [3, 'Li-7'], [4, 'Be-9'], [6, 'C-12'], [7, 'N-14'], [8, 'O-16'], [13, 'Al-27'], [26, 'Fe-56']]) {
    const [, A, E] = b.bound(name)
    near((b.defect(Z, A, b.MASS[name]) * b.MEV) / A, E, 0.002)
  }
  // the top of the curve is at iron and nickel
  const top = b.BOUND.reduce((x, y) => (y[2] > x[2] ? y : x))
  assert.equal(top[0], 'Ni-62')
  assert.equal(b.nucleusAt(57)[0], 'Fe-56')
  // two reactions give energy, one takes it
  near(b.released(['n', 'B-10'], ['Li-7', 'He-4']), 2.79, 0.002)
  near(b.released(['n', 'N-14'], ['C-14', 'H-1']), 0.626, 0.002)
  near(b.released(['He-4', 'Al-27'], ['P-30', 'n']), -2.64, 0.003)
  // the reactor: steady with the rods half way, dying without water
  assert.equal(b.power(50, true, 8), 100)
  assert.ok(b.power(40, true, 8) > 150 && b.power(60, true, 8) < 65 && b.power(20, false, 8) < 1)
  // fusion of deuterium and tritium at 10 keV: 1.1e-22 m3/s, and most readily near 70 keV
  near(b.reactivity(116), 1.136e-22, 0.002)
  assert.ok(b.reactivity(15) < 1e-25 && b.fusions(15) === 0 && b.fusions(150) >= 5)
})

test('shields, doses, an X-ray tube and radon in a house', () => {
  const s = shield
  // the exercises: 3 half-value layers leave 12.5 %, 0.58 1/cm for 1.2 cm, 6.0 cm of lead for 1 %
  near(s.behind(3.6, 1.2), 0.125, 1e-9)
  near(s.mu(1.2), 0.58, 0.005)
  near(s.thickness(0.01, Math.LN2 / 0.77), 6.0, 0.004)
  near(s.behind(s.thickness(0.05, 5.3), 5.3), 0.05, 1e-9)
  // paper stops alpha, aluminium stops beta, nothing stops gamma
  assert.ok(s.through('a', 'paper') === 0 && s.through('b', 'paper') > 0.9 && s.through('b', 'alu') === 0 && s.through('g', 'lead') > 0)
  near(s.rate(120, 2), 30, 1e-9)
  near(s.rate(120, 1, true), 12, 1e-9)
  // the tube: nothing above the voltage, peaks only when it is high enough
  assert.equal(s.tube(60, 59), 0)
  assert.ok(s.tube(59.3, 100) > 2 * s.tube(56, 100))
  assert.ok(Math.abs(s.tube(59.3, 65) - s.tube(58.3, 65)) < 0.05)
  near(s.shortest(60), 20.7, 0.002)
  // radon: more air, less radon; it decays slowly
  assert.ok(s.radon(100, 1) < s.radon(100, 0.5))
  near(s.radon(75.6, 0), 10000, 0.01)
})

test('quarks, what never changes, and photon pairs in a ring', () => {
  const q = quarks
  // the exercises: proton +1, neutron 0; n -> p + e is not possible, p -> e+ + photon is not
  assert.equal(q.charge(['u', 'u', 'd']), 1)
  assert.equal(q.charge(['u', 'd', 'd']), 0)
  assert.equal(q.charge(['u', 'D']), 1)
  assert.equal(q.charge(['u', 'u', 'u']), 2)
  assert.equal(q.hadron(['d', 'u', 'u']), 'protoni')
  assert.equal(q.hadron(['D', 'u']), 'pioni π⁺')
  assert.equal(q.hadron(['u', 'u', 'D']), undefined)
  assert.equal(q.broken({ before: ['n'], after: ['p', 'e'] }), 'L')
  assert.equal(q.broken({ before: ['p'], after: ['ep', 'g'] }), 'B')
  // one reaction of the lesson can happen, each of the others breaks one law of its own
  assert.deepEqual(q.REACTIONS.map(q.broken), ['', 'B', 'L', 'Q'])
  q.REACTIONS.forEach((r) => assert.ok(['Q', 'B', 'L'].filter((k) => q.sumOf(r.before, k) !== q.sumOf(r.after, k)).length <= 1))
  // both photons meet the ring, and the line between passes the place they come from
  for (let i = 0; i < 12; i++) {
    const [a, b] = q.pair(i, 0.26, 0.34)
    near(Math.hypot(...a), 1, 1e-9)
    near(Math.hypot(...b), 1, 1e-9)
    const L = Math.hypot(b[0] - a[0], b[1] - a[1])
    assert.ok(Math.abs((b[0] - a[0]) * (a[1] - 0.34) - (a[0] - 0.26) * (b[1] - a[1])) / L < 0.04)
  }
})

test('the universe: redshift, distances, the order of events, helium and unseen matter', () => {
  const c = cosmos
  // the exercises: z = 0.0200 and 6000 km/s, 86 Mpc, 1.8e41 kg
  near(c.redshift(669.4, 656.3), 0.02, 0.002)
  near(c.speedOf(0.02), 6000, 1e-9)
  near(6000 / c.H0, 86, 0.004)
  near(c.inside(220e3, 2.5e20), 1.8e41, 0.01)
  // the measured galaxies lie around the line of 70
  const k = fit.slopeOf(c.GALAXIES)
  assert.ok(k > 67 && k < 73, `${k}`)
  assert.ok(c.GALAXIES.some(([d, v]) => Math.abs(v - c.H0 * d) > 150))
  // later is colder, and every event has its own place on the axis
  const T = c.EPOCHS.map((e) => e.T)
  const t = c.EPOCHS.map((e) => e.t)
  assert.deepEqual([...T].sort((a, b) => b - a), T)
  assert.deepEqual([...t].sort((a, b) => a - b), t)
  c.EPOCHS.forEach((e, i) => {
    near(c.timeAt(i), e.t, 1e-9)
    near(c.heatAt(i), e.T, 1e-9)
    assert.equal(c.epochAt(i).id, e.id)
  })
  assert.ok(c.timeAt(2.5) > c.EPOCHS[2].t && c.timeAt(2.5) < c.EPOCHS[3].t)
  // one neutron for seven protons gives a quarter of helium
  near(c.helium(2, 16), 0.25, 1e-9)
  // seen matter alone: slower outside; with unseen matter as measured
  assert.ok(c.orbit(26) < 0.7 * c.orbit(6) && c.orbit(26, 1) > 0.9 * c.orbit(6, 1))
  assert.ok(c.offBy(1) < 5 && c.offBy(0) > 40 && c.offBy(2) > 30)
  // a heavy star is brighter but dies young
  near(c.life(1), 1e10, 1e-9)
  assert.ok(c.life(10) < 1e8)
  assert.deepEqual([1, 12, 30].map(c.leftover), ['dwarf', 'neutron', 'hole'])
})
