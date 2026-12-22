// Run with Node 24: node --test scripts/test-sim-lessons.mjs
// The content of every simulation lesson: tasks that can be done, examples that are right, texts that can be shown.
import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'

globalThis.window = { addEventListener() {}, setTimeout, clearTimeout }
const server = await createServer({
  configFile: false,
  logLevel: 'silent',
  server: { middlewareMode: true, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
})
const load = (path) => server.ssrLoadModule(path)
const { LESSONS } = await load('/src/sim/catalogue.ts')
const { LOAD, loadLesson } = await load('/src/sim/load.ts')
const { TERMS } = await load('/src/sim/terms.ts')
const { termsIn } = await load('/src/sim/player/Text.tsx')
const { fresh, revive, stopOf } = await load('/src/sim/player/work.ts')
const { renderQuestion } = await load('/src/lib/markdown.ts')
const lessons = Object.fromEntries(await Promise.all(LESSONS.map(async (l) => [l.id, await loadLesson(l.id)])))
test.after(() => server.close())

const CJK = /[\u3000-\u9fff\uff00-\uffef]/
/** Shown as it should be: no formula that failed, no $ or mark left over, no Chinese. */
function readable(md, where) {
  assert.ok(typeof md === 'string' && md.trim(), `${where}: no text`)
  assert.ok(!CJK.test(md), `${where}: Chinese in the lesson`)
  const html = renderQuestion(md.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, a, b) => b ?? a))
  assert.ok(!/katex-error/.test(html), `${where}: formula cannot be shown: ${md}`)
  const text = html.replace(/<annotation[^>]*>[\s\S]*?<\/annotation>/g, '').replace(/<[^>]+>/g, '')
  assert.ok(!/[$\\]|\[\[|\]\]|\*\*|undefined|NaN|Infinity/.test(text), `${where}: left over in "${text.slice(0, 200)}"`)
  // a decimal point where Finnish has a comma
  assert.ok(!/\d\.\d/.test(text), `${where}: decimal point in "${text.slice(0, 200)}"`)
}
const say = (x, s) => (typeof x === 'string' ? x : x(s))

test('every lesson of the list can be loaded, and has the steps of the list', () => {
  assert.deepEqual(Object.keys(LOAD).sort(), LESSONS.map((l) => l.id).sort())
  assert.deepEqual(Object.keys(TERMS).sort(), LESSONS.map((l) => l.id).sort())
  for (const l of LESSONS) assert.deepEqual(Object.keys(lessons[l.id].steps), l.steps.map((s) => s.id), l.id)
})

for (const l of LESSONS) {
  const lesson = lessons[l.id]
  test(`${l.id}: words and texts`, () => {
    for (const x of [l.title, l.about, ...l.steps.map((s) => s.title)]) readable(x, l.id)
    const used = new Set()
    const words = (md, where) => {
      readable(md, where)
      for (const w of termsIn(md)) {
        assert.ok(lesson.terms[w], `${where}: no word "${w}"`)
        used.add(w)
      }
    }
    for (const [id, step] of Object.entries(lesson.steps)) {
      const where = `${l.id}/${id}`
      words(step.text, where)
      for (const task of step.tasks) {
        words(task.text, `${where} task`)
        for (const [, label] of task.options ?? []) readable(label, `${where} option`)
      }
      for (let n = 0; n <= 3; n++) {
        const s = step.solve(fresh(step, n).s)
        words(say(step.after, s), `${where} explanation ${n}`)
        readable(say(step.hint, fresh(step, n).s), `${where} hint`)
      }
    }
    words(lesson.free.text, `${l.id} free`)
    for (const x of [...lesson.remember, lesson.limits]) words(x, `${l.id} end`)
    for (const [key, w] of Object.entries(lesson.terms)) {
      assert.ok(used.has(key), `${l.id}: the word "${key}" is never used`)
      for (const x of [w.fi, w.en, w.say]) readable(x, `${l.id} "${key}"`)
    }
  })

  for (const { id } of l.steps)
    test(`${l.id}/${id}: open at first, right after the example, also with other numbers`, () => {
      const step = lesson.steps[id]
      const numbers = new Set()
      for (let n = 0; n <= (step.vary ? 3 : 0); n++) {
        const where = `${l.id}/${id} numbers ${n}`
        const { s } = fresh(step, n)
        numbers.add(JSON.stringify(s))
        const first = step.check(s)
        assert.equal(first.ok, false, `${where}: done before anything was done`)
        readable(first.say, `${where} first answer`)
        assert.ok(step.tasks.some((t) => (t.when ? t.when(s) : true) && ('done' in t ? !t.done(s) : !String(s[t.key] ?? '').trim())), `${where}: nothing to do`)
        const before = JSON.stringify(s)
        const done = step.solve(structuredClone(s))
        assert.equal(JSON.stringify(s), before, `${where}: the example changes the experiment it is given`)
        const v = step.check(done)
        assert.equal(v.ok, true, `${where}: the example is wrong: ${v.say}`)
        readable(v.say, `${where} right answer`)
        for (const t of step.tasks) {
          if (t.when && !t.when(done)) continue
          assert.ok('done' in t ? t.done(done) : String(done[t.key] ?? '').trim(), `${where}: the example leaves "${t.text}" open`)
          if (t.options) assert.ok(t.options.some(([value]) => value === done[t.key]), `${where}: "${done[t.key]}" is no option`)
        }
        // saved, read back and shown again
        const back = revive(stopOf(lesson, id), { s: JSON.parse(JSON.stringify(done)), n, tries: 0 })
        assert.deepEqual(back.s, JSON.parse(JSON.stringify(done)), `${where}: comes back changed`)
        for (const [k, [min, max]] of Object.entries(step.limits ?? {}))
          for (const x of [s[k], done[k]]) assert.ok(x === null || (x >= min && x <= max), `${where}: ${k} = ${x} outside its limits`)
        // every wrong choice is answered with something to think about
        for (const t of step.tasks.filter((x) => x.options))
          for (const [value] of t.options) {
            const w = step.check({ ...done, [t.key]: value })
            readable(w.say, `${where} ${t.key}=${value}`)
          }
        // and so is a number that is none, or far off
        for (const t of step.tasks.filter((x) => x.unit !== undefined))
          for (const x of ['', 'abc', '0', '-3', '1e9', '99999']) {
            const w = step.check({ ...done, [t.key]: x })
            assert.equal(w.ok, false, `${where}: takes "${x}" for ${t.key}`)
            readable(w.say, `${where} ${t.key}="${x}"`)
          }
      }
      if (step.vary) assert.equal(numbers.size, 4, `${l.id}/${id}: the same numbers come again`)
    })
}

// ------------------------------------------------------------------ the usual mistakes, one lesson after the other
const at = (lesson, step, patch) => {
  const s = lessons[lesson].steps[step]
  return s.check({ ...s.solve(structuredClone(s.start)), ...patch })
}
const wrong = (lesson, step, patch, about) => {
  const v = at(lesson, step, patch)
  assert.equal(v.ok, false, `${lesson}/${step} takes ${JSON.stringify(patch)}`)
  assert.match(v.say, about)
}

test('bend: outwards, along the road, no acceleration, centrifugal force, twice the speed, mass', () => {
  const L = 'fy5-kaarteessa'
  wrong(L, 'suunta', { dir: 140 }, /ulospäin/)
  wrong(L, 'suunta', { dir: 10 }, /kaarteen mukana/)
  wrong(L, 'suunta', { dir: 230 }, /taaksepäin/)
  for (const dir of [41, 50, 59]) assert.equal(at(L, 'suunta', { dir }).ok, true)
  wrong(L, 'kiihtyvyys', { zero: true }, /Muuttuuko suunta/)
  wrong(L, 'kiihtyvyys', { acc: 68 }, /vauhti kasvaisi/)
  wrong(L, 'kiihtyvyys', { acc: 158 }, /sisään vai ulos/)
  const all = { paino: 'alas', tuki: 'ylos', lepo: 'sisaan' }
  wrong(L, 'kitka', { way: { ...all, pako: 'ulos' } }, /Mikä kappale työntää/)
  wrong(L, 'kitka', { way: { ...all, haku: 'sisaan' } }, /tuttu voima/)
  wrong(L, 'kitka', { way: { ...all, liuku: 'sisaan' } }, /Rengas pyörii/)
  wrong(L, 'vauhti', { ratio: '2' }, /Vauhti kaksinkertaistui/)
  wrong(L, 'vauhti', { f2: '6700' }, /1000 N/)
  assert.equal(at(L, 'vauhti', { guess: '2' }).ok, true)
  wrong(L, 'sade', { guess: '123,5' }, /neliöjuuren/)
  wrong(L, 'sade', { guess: '61,8' }, /vanha raja/)
  wrong(L, 'sade', { guess: '24,3' }, /3,6/)
  wrong(L, 'sade', { guess: '43,7' }, /jyrkkä vai loiva/)
  wrong(L, 'sade', { mass: 'down' }, /molemmilla puolilla/)
  const run = (v, ok) => ({ v, r: 50, mu: 0.6, m: 1200, ok })
  wrong(L, 'raja', { runs: [run(50, true), run(80, false)] }, /50–80/)
  assert.equal(at(L, 'raja', { runs: [run(61, true), run(62, false)] }).ok, true)
})

test('meters: open loop, short circuit, meter not in the loop, wrong place, wrong reading', () => {
  const L = 'fy6-mittarit'
  const loop = [['P.a', 'L.a'], ['L.b', 'P.b']]
  wrong(L, 'piiri', { closed: false }, /kytkin on auki/)
  wrong(L, 'piiri', { wires: [['P.a', 'P.b']] }, /Oikosulku/)
  wrong(L, 'virta', { moved: false, wires: loop }, /mittarin ohi/)
  wrong(L, 'virta', { moved: false, wires: [...loop, ['A.a', 'L.a'], ['A.b', 'L.b']] }, /Oikosulku/)
  wrong(L, 'virta', { i: '6' }, /jännite/)
  assert.equal(at(L, 'virta', { guess: 'less' }).ok, true)
  // the other way round and on the other side it is just as right
  assert.equal(at(L, 'virta', { moved: false, wires: [['L.a', 'P.a'], ['A.b', 'L.b'], ['P.b', 'A.a']], guess: 'same' }).ok, false)
  wrong(L, 'jannite', { tested: false, wires: [['P.a', 'V.a'], ['V.b', 'L.a'], ['L.b', 'P.b']] }, /sarjassa/)
  wrong(L, 'jannite', { tested: false, wires: [...loop, ['V.a', 'L.a']] }, /kahdessa päässä/)
  wrong(L, 'resistanssit', { ra: 1 }, /Virtamittari jarruttaa/)
  wrong(L, 'resistanssit', { rv: 1 }, /jännitemittarin läpi/)
  wrong(L, 'vika', { why: 'battery' }, /6 V/)
  wrong(L, 'vika', { wires: [...loop, ['A.a', 'L.a'], ['A.b', 'L.b']] }, /Oikosulku/)
  wrong(L, 'uusi', { u: '9' }, /pariston jännite/)
  wrong(L, 'uusi', { u: '3' }, /vastuksen jännite/)
  wrong(L, 'uusi', { why: 'used' }, /ei kulu/)
})
