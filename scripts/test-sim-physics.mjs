/** The models of the simulations against numbers worked out by hand, extreme cases, and what must never change. */
import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'

const server = await createServer({ configFile: false, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, watch: null } })
const bend = await server.ssrLoadModule('/src/sim/physics/bend.ts')
const { solve, beside, joined } = await server.ssrLoadModule('/src/sim/physics/circuit.ts')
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
