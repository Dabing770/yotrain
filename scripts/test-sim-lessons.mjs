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
          for (const x of ['', 'abc', '0', '-77', '1e9', '99999']) {
            if (x && Number(x) === Number(String(done[t.key]).replace(',', '.'))) continue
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

test('motion: km/h, end instead of a moment, wrong sign, rectangle for a triangle', () => {
  const L = 'fy4-auto'
  wrong(L, 'tasainen', { s4: '36' }, /6 sekunnin kohdalla/)
  wrong(L, 'tasainen', { sp: '21,6' }, /km\/h/)
  wrong(L, 'tasainen', { sp: '0,17' }, /Jaoit ajan matkalla/)
  assert.equal(at(L, 'tasainen', { sp: '6 m/s' }).ok, true)
  wrong(L, 'kiihtyva', { dv: '12' }, /yhdessä/)
  wrong(L, 'jarrutus', { ran: [{ v0: 12, a: 2 }] }, /etumerkki/)
  wrong(L, 'jarrutus', { ran: [{ v0: 12, a: -3 }] }, /yhdessä sekunnissa/)
  wrong(L, 'jarrutus', { minus: 'back' }, /taaksepäin/)
  wrong(L, 'pinta-ala', { s: '60' }, /loppunopeudella/)
  wrong(L, 'pinta-ala', { s: '20' }, /suorakulmion/)
  wrong(L, 'pinta-ala', { s: '8' }, /ruutujen määrä/)
  wrong(L, 'kolme', { a3: '2,5' }, /etumerkki/)
  wrong(L, 'kolme', { s: '190' }, /suurinta nopeutta/)
  wrong(L, 'kolme', { s: '100' }, /keskimmäinen osa/)
})

test('pushing: the heavier one pushes harder, both masses together, a moving body needs a force, wrong pairs', () => {
  const L = 'fy4-tyonto'
  wrong(L, 'voimat', { who: 'a' }, /katso antureita/)
  wrong(L, 'voimat', { who: 'b' }, /raskaampi/)
  wrong(L, 'voimat', { da: 0 }, /Vaunu A/)
  assert.equal(at(L, 'voimat', { guess: 'b' }).ok, true)
  wrong(L, 'kiihtyvyydet', { aa: '2', ab: '2' }, /yhteisellä massalla/)
  wrong(L, 'massat', { ran: [{ a: 3, b: 1 }] }, /Kumpi vaunu on silloin kevyempi/)
  wrong(L, 'massat', { forces: 'light' }, /Katso antureita/)
  assert.equal(at(L, 'massat', { ran: [{ a: 2, b: 6 }] }).ok, true)
  wrong(L, 'irti', { net: 'on' }, /vauhti kasvaisi/)
  wrong(L, 'irti', { net: 'back' }, /vauhti pienenisi/)
  wrong(L, 'parit', { g: 'trackUp' }, /samaan/)
  wrong(L, 'parit', { p: 'on' }, /liike, ei voima/)
  wrong(L, 'uusi', { back: '0' }, /aikuinenkin/)
  wrong(L, 'uusi', { back: '150' }, /Massa ei vaikuta/)
  wrong(L, 'uusi', { ab: '0,67' }, /aikuisen kiihtyvyys/)
})

test('sled: a force of motion, sine for cosine, radians, the whole pull, N = mg', () => {
  const L = 'fy4-kelkka'
  const done = lessons[L].steps.voimat.solve({})
  wrong(L, 'voimat', { way: { ...done.way, liike: 'eteen' } }, /Liike itse ei ole voima/)
  wrong(L, 'voimat', { way: { ...done.way, veto: 'eteen' } }, /Naru on vinossa/)
  wrong(L, 'voimat', { way: { ...done.way, kitka: 'eteen' } }, /vastustaa liukumista/)
  wrong(L, 'jako', { fx: '40' }, /sinin ja kosinin/)
  wrong(L, 'jako', { fx: '80' }, /koko voima/)
  wrong(L, 'jako', { fx: '12,3' }, /radiaaneilla/)
  wrong(L, 'vaaka', { sum: '99,3' }, /eri suuntiin/)
  wrong(L, 'vaaka', { sum: '50' }, /koko vetovoimaa/)
  wrong(L, 'vaaka', { a: '3,46' }, /Unohdit kitkan/)
  wrong(L, 'pysty', { N: '196' }, /kannattelee/)
  wrong(L, 'pysty', { N: '236' }, /enemmän vai vähemmän/)
  wrong(L, 'pysty', { G: '20' }, /massa kilogrammoina/)
  wrong(L, 'pysty', { guess: 'same' }, /Korjaa vielä/)
  wrong(L, 'vaakasuora', { deg: 5 }, /aivan vaakasuoraan/)
  wrong(L, 'vaakasuora', { N: '156' }, /vinossa/)
  wrong(L, 'vaakasuora', { a: '4' }, /Unohdit kitkan/)
})

test('friction: always the largest, still the peak when sliding, mass for the normal force, more pull for even speed', () => {
  const L = 'fy4-kitka'
  wrong(L, 'lepo', { f: '53' }, /suurin mahdollinen/)
  wrong(L, 'lepo', { f: '20' }, /samanpituisena/)
  wrong(L, 'lepo', { f: '0' }, /paikallaan/)
  wrong(L, 'huippu', { low: '53' }, /liukuu jo/)
  wrong(L, 'huippu', { peak: '40' }, /liukumisen aikana/)
  wrong(L, 'kertoimet', { N: '12' }, /massa kilogrammoina/)
  wrong(L, 'kertoimet', { mu0s: '2,2' }, /väärin päin/)
  wrong(L, 'kertoimet', { mus: '0,45' }, /toista kitkaa/)
  wrong(L, 'liuku', { ran: [55] }, /Vauhti kasvoi/)
  wrong(L, 'liuku', { ran: [53] }, /liikkeelle lähtöön/)
  wrong(L, 'liuku', { a: '5,3' }, /Unohdit kitkan/)
  wrong(L, 'pinta', { k: '0,45' }, /puulattian/)
  wrong(L, 'pinta', { twice: 'same' }, /tukivoimalle/)
})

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

test('Ohm: slope for resistance, all in one corner, a lamp that "obeys", the other component', () => {
  const L = 'fy6-ohmin-laki'
  const points = (R, ...U) => U.map((u) => ({ U: u, I: u / R }))
  wrong(L, 'mittaa', { list: points(15, 5, 5.5, 6, 6.5) }, /lähellä toisiaan/)
  wrong(L, 'mittaa', { i: '400' }, /milliampeereina/)
  wrong(L, 'mittaa', { twice: 'four' }, /4 V/)
  wrong(L, 'suora', { r: '0,067' }, /kulmakerroin/)
  wrong(L, 'suora', { k: 0.09 }, /liian jyrkkä/)
  wrong(L, 'suora', { r: '5,4' }, /Kerroit/)
  wrong(L, 'ennuste', { i: '180' }, /Kerroit/)
  wrong(L, 'ennuste', { i: '1,25' }, /väärin päin/)
  wrong(L, 'ennuste', { u: '30' }, /Jaoit/)
  wrong(L, 'ennuste', { U: 6 }, /Testaa vielä/)
  wrong(L, 'lamppu', { shape: 'line' }, /viivain/)
  wrong(L, 'lamppu', { law: 'yes' }, /ei riitä/)
  wrong(L, 'kuuma', { r2: '6,7' }, /Pisteessä 2/)
  wrong(L, 'kuuma', { why: 'used' }, /ei kulu/)
  wrong(L, 'kumpi', { law: 'B' }, /neliöitä/)
  wrong(L, 'kumpi', { change: 'grow' }, /lampulla/)
})

test('dividing: the whole voltage for each, adding resistances side by side, even shares, a brighter neighbour', () => {
  const L = 'fy6-virran-jako'
  wrong(L, 'sarja', { i: '3' }, /koko jännitteellä/)
  wrong(L, 'sarja', { i: '4,5' }, /vain yksi virta/)
  assert.equal(at(L, 'sarja', { guess: 'half' }).ok, true)
  const one = [['P.a', 'R1.a'], ['R1.b', 'A.a'], ['A.b', 'P.b']]
  wrong(L, 'rinnan', { wires: one }, /kaksi johtoa/)
  wrong(L, 'rinnan', { wires: [['P.a', 'R1.a'], ['R1.b', 'R2.a'], ['R2.b', 'A.a'], ['A.b', 'P.b']] }, /sarjassa/)
  // beside it, but past the meter
  wrong(L, 'rinnan', { wires: [...one, ['R2.a', 'P.a'], ['R2.b', 'P.b']] }, /mittarin ohi/)
  wrong(L, 'rinnan', { wires: [...one, ['P.a', 'P.b']] }, /Oikosulku/)
  wrong(L, 'rinnan', { r: '12' }, /yhteen/)
  wrong(L, 'solmu', { i: '3' }, /keskiarvo/)
  wrong(L, 'solmu', { i: '2' }, /erotuksen/)
  wrong(L, 'suunta', { dir: 'out' }, /yhtä suuret/)
  wrong(L, 'suunta', { i: '6,5' }, /kaikki virrat yhteen/)
  wrong(L, 'katkos', { i: '4' }, /ennen/)
  wrong(L, 'katkos', { open: false }, /Avaa nyt kytkin/)
  assert.equal(at(L, 'katkos', { lamp: 'more', main: 'same' }).ok, true)
  wrong(L, 'lamput', { u: '12' }, /koko haaran/)
  wrong(L, 'lamput', { u: '4' }, /kolmella/)
})

test('heat: U / I, minutes, twice the current twice the power, power of the wrong part, wrong time', () => {
  const L = 'fy6-lampo'
  wrong(L, 'teho', { p: '5' }, /resistanssin/)
  wrong(L, 'teho', { what: 'total' }, /kaksi kertaa kauemmin/)
  wrong(L, 'energia', { e: '50' }, /minuuteilla/)
  wrong(L, 'energia', { e: '3' }, /kilojouleina/)
  wrong(L, 'energia', { ta: 60, tb: 60, ran: [{ a: 60, b: 60 }] }, /600 J/)
  wrong(L, 'energia', { ran: [{ a: 100, b: 30 }] }, /Aja koe uudelleen/)
  wrong(L, 'nelio', { p: '90' }, /Kaksinkertaistuiko/)
  wrong(L, 'nelio', { p: '30' }, /Pisteet eivät/)
  wrong(L, 'nelio', { square: false }, /vaaka-akseli/)
  wrong(L, 'kuvaaja', { r: '10' }, /Jaoit tehon virralla/)
  wrong(L, 'kuvaaja', { r: '5' }, /kertaa virta/)
  wrong(L, 'johto', { where: 'heater' }, /sarjassa/)
  wrong(L, 'johto', { p: '250' }, /vastuksen teho/)
  wrong(L, 'johto', { p: '0,5' }, /jännitteen/)
  wrong(L, 'johto', { more: 'hundred' }, /25 W/)
  wrong(L, 'aika', { t: '60', ran: [] }, /neliöstä/)
  wrong(L, 'aika', { t: '60', ran: [60] }, /J ja vastus B/)
  wrong(L, 'aika', { t: '480', ran: [] }, /enemmän vai vähemmän/)
})

test('sizes and units: steps instead of powers, wrong prefix, times 3.6, lengths for areas, water with the stone', () => {
  const L = 'fy1-mittakaava'
  wrong(L, 'koot', { ratio: '5' }, /kymmenkertainen/)
  wrong(L, 'koot', { atom: '-15' }, /ydin/)
  assert.equal(at(L, 'koot', { ratio: '100000' }).ok, true)
  wrong(L, 'pilkku', { k: -7 }, /ei ole etuliitettä/)
  wrong(L, 'pilkku', { k: 0 }, /alle yhden/)
  wrong(L, 'pilkku', { nano: '0,12' }, /mikrometreinä/)
  wrong(L, 'pilkku', { giga: '1600' }, /megawatteina/)
  wrong(L, 'nopeus', { sm: '324' }, /Kerroit luvulla 3,6/)
  wrong(L, 'nopeus', { kaava: 'jako' }, /m\/s²/)
  wrong(L, 'neliot', { cube: '100' }, /yksi kerros/)
  wrong(L, 'neliot', { area: '3,5' }, /pituuden kerroin/)
  assert.equal(at(L, 'neliot', { guess: '10' }).ok, true)
  wrong(L, 'tiheys', { vol: '74' }, /yhteensä/)
  wrong(L, 'tiheys', { rho: '0,37' }, /väärin päin/)
  wrong(L, 'tiheys', { what: 'rauta' }, /2,7/)
  wrong(L, 'kuu', { d: '300' }, /senttimetreinä/)
  wrong(L, 'kuu', { x: 0.5 }, /Siirrä Kuu/)
})

test('measuring: zero not in place, sum for a mean, too many figures, an error the mean keeps, two things at once', () => {
  const L = 'fy1-mittaus'
  wrong(L, 'viivain', { off: 6 }, /nolla ei ole/)
  wrong(L, 'viivain', { len: '3,28' }, /senttimetreinä/)
  wrong(L, 'viivain', { len: '38,8' }, /ennen kuin siirsit/)
  assert.equal(at(L, 'viivain', { len: '33' }).ok, true)
  wrong(L, 'toisto', { mean: '3,17' }, /summa/)
  wrong(L, 'toisto', { half: '0,04' }, /kahdella/)
  assert.equal(at(L, 'toisto', { mean: '0,63', half: '0,02' }).ok, true)
  wrong(L, 'numerot', { v: '0,41667' }, /kaksi merkitsevää numeroa/)
  wrong(L, 'numerot', { v: '0,4' }, /liikaa/)
  wrong(L, 'numerot', { v: '2,4' }, /ajan matkalla/)
  assert.equal(at(L, 'numerot', { same: 'yes' }).ok, true)
  wrong(L, 'vaaka', { diff: '204,9' }, /Tämä on keskiarvo/)
  wrong(L, 'vaaka', { more: 'yes' }, /liian pieni/)
  wrong(L, 'vaaka', { zero: false, on: false }, /Tyhjä vaaka/)
  wrong(L, 'kymmenen', { T: '20,05' }, /kymmenen heilahduksen/)
  const row = (m, l, deg = 10) => ({ m, l, deg, t: 15 })
  wrong(L, 'koe', { rows: [row(100, 0.4), row(200, 0.6), row(300, 0.8)] }, /jotakin muutakin/)
  wrong(L, 'koe', { rows: [row(100, 0.6), row(200, 0.6)] }, /muilla massoilla/)
  // the angle counts, too
  wrong(L, 'koe', { rows: [row(100, 0.6, 10), row(200, 0.6, 20), row(300, 0.6, 30)] }, /jotakin muutakin/)
  wrong(L, 'koe', { mass: 'yes' }, /0,1 s/)
})

test('graphs: axes the wrong way round, dots joined, one point for a slope, start forgotten, half of the acceleration', () => {
  const L = 'fy1-malli'
  wrong(L, 'pisteet', { x: 'm' }, /itse massaa/)
  wrong(L, 'pisteet', { join: 'zigzag' }, /mutkat/)
  wrong(L, 'suora', { k: 2 }, /loiva/)
  wrong(L, 'suora', { slope: '54' }, /yhden pisteen/)
  wrong(L, 'suora', { slope: '0,37' }, /tilavuuden massalla/)
  wrong(L, 'uusi', { al: 'C' }, /76 g/)
  wrong(L, 'uusi', { seen: ['A', 'B'] }, /vielä pala C/)
  wrong(L, 'vakio', { full: '11,7' }, /jo alussa/)
  wrong(L, 'vakio', { b: 40 }, /liian korkealla/)
  wrong(L, 'vakio', { prop: 'yes' }, /kaksi kertaa/)
  wrong(L, 'ennuste', { now: '6,25' }, /lyhenee/)
  wrong(L, 'ennuste', { t: 4 }, /eteenpäin/)
  wrong(L, 'kayra', { sq: false }, /kaartuvat/)
  wrong(L, 'kayra', { acc: '0,15' }, /½a/)
  wrong(L, 'kayra', { list: [1, 1.5, 2, 2.5, 0.5].map((T) => ({ T, s: 0.3 })) }, /lyhyitä/)
})

test('energy: kinds mixed up, g forgotten, half and square forgotten, height of the wrong hill, same metres for same share', () => {
  const L = 'fy2-energia'
  wrong(L, 'ketju', { open: false }, /Luukku on kiinni/)
  wrong(L, 'ketju', { up: 'k' }, /melkein paikallaan/)
  wrong(L, 'ketju', { lamp: 'light' }, /tuntuu kädessä/)
  wrong(L, 'korkeus', { e: '105' }, /Mikä puuttuu/)
  wrong(L, 'korkeus', { e: '343' }, /paino newtoneina/)
  wrong(L, 'korkeus', { e: '588,6' }, /20 kilogramman/)
  assert.equal(at(L, 'korkeus', { guess: 'four' }).ok, true)
  wrong(L, 'nopeus', { e: '875' }, /puolikas/)
  wrong(L, 'nopeus', { e: '17,5' }, /toisessa potenssissa/)
  wrong(L, 'nopeus', { e: '437500' }, /jouleina/)
  wrong(L, 'rata', { v: '235' }, /neliöjuuri/)
  wrong(L, 'rata', { v: '10,8' }, /puolikas/)
  wrong(L, 'rata', { v: '9,9' }, /pisteessä C/)
  wrong(L, 'rata', { heavy: 'more' }, /enemmän massaa/)
  wrong(L, 'rata', { tried: [500] }, /toisella massalla/)
  wrong(L, 'pallo', { up: '1,6' }, /pudotettiin/)
  wrong(L, 'pallo', { share: '25' }, /menetettiin/)
  wrong(L, 'pallo', { where: 'gone' }, /ei voi kadota/)
  wrong(L, 'pallo', { next: '0,8' }, /osuus/)
  wrong(L, 'voimala', { e: '9810' }, /jouleina/)
  wrong(L, 'voimala', { seen: 1 }, /generaattori/)
  wrong(L, 'voimala', { lamp: '2,7' }, /valon energia/)
  wrong(L, 'voimala', { all: '2,0' }, /Lampun lämpö puuttuu/)
  wrong(L, 'voimala', { less: 'yes' }, /yhteen/)
})

test('power and efficiency: energy for power, minutes for hours, upside down, a mean for a product, U²/R, 10 % of the wrong thing', () => {
  const L = 'fy2-hyotysuhde'
  wrong(L, 'teho', { p: '235' }, /kävelijän teho/)
  wrong(L, 'teho', { p: '21190' }, /yhdessä/)
  wrong(L, 'teho', { p: '3532' }, /Tämä on energia/)
  assert.equal(at(L, 'teho', { guess: 'run' }).ok, true)
  wrong(L, 'kwh', { e: '13,2' }, /tunteina, ei minuutteina/)
  wrong(L, 'kwh', { e: '220' }, /wattitunteina/)
  wrong(L, 'kwh', { e: '792' }, /kilojouleina/)
  wrong(L, 'kwh', { h: '0,022' }, /kilowateiksi/)
  wrong(L, 'kwh', { h: '220' }, /kuinka kauan keitin/)
  wrong(L, 'kwh', { t: 5 }, /Säädä vielä/)
  wrong(L, 'nosturi', { eta: '140' }, /väärin päin/)
  wrong(L, 'nosturi', { eta: '29' }, /meni hukkaan/)
  wrong(L, 'nosturi', { eta: '0,71' }, /prosenteiksi/)
  wrong(L, 'nosturi', { rest: 'gone' }, /ei voi kadota/)
  wrong(L, 'ketju', { eta: '55' }, /keskiarvon/)
  wrong(L, 'ketju', { eta: '165' }, /yhteen/)
  wrong(L, 'ketju', { best: 'a' }, /14,3 J/)
  wrong(L, 'linja', { loss: '2420000' }, /päiden välillä/)
  wrong(L, 'linja', { loss: '0,545' }, /toiseen potenssiin/)
  wrong(L, 'linja', { loss: '59504' }, /watteina/)
  wrong(L, 'linja', { seen: [10] }, /20 kV/)
  wrong(L, 'kaupunki', { day: '18' }, /tehot yhteen/)
  wrong(L, 'kaupunki', { need: '118,8' }, /voimalan/)
  wrong(L, 'kaupunki', { need: '97,2' }, /enemmän kuin kaupunki/)
  wrong(L, 'kaupunki', { plant: 4.5 }, /liian vähän/)
  wrong(L, 'kaupunki', { when: 'never' }, /kello 20/)
})

test('producing electricity: 3 or 9 for 27, efficiency forgotten, rated powers compared, nuclear as renewable, sun blamed for the warming', () => {
  const L = 'fy2-tuotanto'
  wrong(L, 'tuuli', { times: '3' }, /samalla tavalla/)
  wrong(L, 'tuuli', { times: '9' }, /toisen potenssin/)
  wrong(L, 'vesi', { mass: '80' }, /tilavuus/)
  wrong(L, 'vesi', { P: '19,6' }, /Hyötysuhde puuttuu/)
  wrong(L, 'vesi', { P: '17658' }, /kilowatteina/)
  wrong(L, 'vesi', { q2: 80 }, /Säädä nyt virtaamaa/)
  wrong(L, 'maara', { count: '167' }, /nimellistehoja/)
  wrong(L, 'maara', { count: '439' }, /Ydinvoimalakaan/)
  wrong(L, 'maara', { enough: 'yes' }, /tyynellä/)
  const mix = { hiili: 0, kaasu: 5, ydin: 35, vesi: 25, tuuli: 30, aurinko: 5 }
  wrong(L, 'seos', { mix: { ...mix, tuuli: 40 } }, /110/)
  wrong(L, 'seos', { mix: { ...mix, ydin: 0, hiili: 35 } }, /suurimman osan/)
  wrong(L, 'seos', { mix: { ...mix, ydin: 5, tuuli: 60 } }, /Tyynenä yönä/)
  wrong(L, 'seos', { share: '95' }, /Uraania/)
  wrong(L, 'seos', { bad: 'none' }, /jokin haitta/)
  wrong(L, 'seos', { mix: { ...mix, ydin: 40, kaasu: 0 }, bad: 'gas' }, /ei ole seoksessasi/)
  assert.equal(at(L, 'seos', { bad: 'dams' }).ok, true)
  wrong(L, 'kasvihuone', { cold: '18' }, /etumerkkiä/)
  wrong(L, 'kasvihuone', { cold: '15,5' }, /nykyisen/)
  wrong(L, 'kasvihuone', { why: 'sun' }, /Muuttuiko/)
  wrong(L, 'kasvihuone', { why: 'hole' }, /otsoni/)
  wrong(L, 'auto', { e: '1360' }, /grammoina/)
  wrong(L, 'auto', { km: 10 }, /Aja pidemmälle/)
  wrong(L, 'auto', { claim: 'worse' }, /yli 29/)
})

test('work: mass for weight, the whole pull, sine, radians, one shape only, the whole force all the way, km/h', () => {
  const L = 'fy3-tyo'
  wrong(L, 'jousi', { w: '7,5' }, /massa kilogrammoina/)
  wrong(L, 'jousi', { w: '12,15' }, /Kuussa/)
  wrong(L, 'jousi', { what: 'm' }, /Katoaako/)
  wrong(L, 'suunta', { seen: ['most', 'minus'] }, /ei auta eikä jarruta/)
  wrong(L, 'suunta', { bag: 'plus' }, /ylöspäin/)
  wrong(L, 'suunta', { brake: 'zero' }, /90 astetta/)
  wrong(L, 'koysi', { part: '25,4' }, /pystysuoran/)
  wrong(L, 'koysi', { part: '59,5' }, /radiaaneilla/)
  wrong(L, 'koysi', { part: '60' }, /Köysi on vinossa/)
  wrong(L, 'koysi', { W: '1200' }, /koko voiman/)
  wrong(L, 'koysi', { W: '1,088' }, /kilojouleina/)
  wrong(L, 'koysi', { flat: 'same' }, /cos 0/)
  wrong(L, 'ala', { one: '40' }, /Tämä on voima/)
  wrong(L, 'ala', { all: '280' }, /koko ajan yhtä suuri/)
  wrong(L, 'ala', { all: '80' }, /vain kolmio/)
  wrong(L, 'ala', { all: '140' }, /koko alueen kolmiona/)
  wrong(L, 'luiska', { free: '72' }, /9,81/)
  wrong(L, 'luiska', { free: '2354' }, /Paino vaikuttaa alaspäin/)
  wrong(L, 'luiska', { rough: '706' }, /ilman kitkaa/)
  wrong(L, 'luiska', { rough: '756' }, /voiman työhön/)
  wrong(L, 'luiska', { rough: '506' }, /Auttaako kitka/)
  assert.equal(at(L, 'luiska', { guess: 'same' }).ok, true)
  wrong(L, 'pyora', { P: '515' }, /km\/h/)
  wrong(L, 'pyora', { P: '2,54' }, /kertaa/)
})

test('pressure: closed for open, minus forgotten, 373 for a change, cm² for m², one side of the lid, the air forgotten', () => {
  const L = 'fy3-paine'
  wrong(L, 'systeemi', { pot: 'closed' }, /massa pieneni/)
  wrong(L, 'systeemi', { flask: 'closed' }, /termospulloa ja purkkia/)
  wrong(L, 'lampotila', { ice: '351' }, /miinusmerkin/)
  wrong(L, 'lampotila', { ice: '-351' }, /negatiivisia/)
  wrong(L, 'lampotila', { rise: '373' }, /muutosta/)
  wrong(L, 'lampotila', { twice: '54' }, /Kokeile/)
  wrong(L, 'paine', { p: '1,75' }, /massaa/)
  wrong(L, 'paine', { p: '1,72' }, /10 000 cm²|massaa/)
  wrong(L, 'paine', { p: '17168' }, /pascaleina/)
  wrong(L, 'paine', { need: '137' }, /1 kPa = 1000 Pa/)
  wrong(L, 'paine', { need: '1373' }, /neliösenttimetreinä/)
  wrong(L, 'paine', { A: 0.3 }, /turhan suuret/)
  wrong(L, 'purkki', { F: '384' }, /ulkoilman voima/)
  wrong(L, 'purkki', { F: '294' }, /purkin kaasun voima/)
  wrong(L, 'purkki', { F: '678' }, /yhteen/)
  wrong(L, 'purkki', { why: 'fewer' }, /Kansi on kiinni/)
  wrong(L, 'astiat', { why: 'amount' }, /paljon vähemmän vettä/)
  wrong(L, 'astiat', { p: '638' }, /metreiksi/)
  wrong(L, 'astiat', { p: '107,4' }, /ilmanpaineen/)
  assert.equal(at(L, 'astiat', { guess: 'A' }).ok, true)
  wrong(L, 'syvyys', { k: '101' }, /kymmenen metrin/)
  wrong(L, 'syvyys', { rhoIs: '1,03' }, /pascaleiksi/)
  wrong(L, 'syvyys', { p: '455' }, /vain veden paine/)
  wrong(L, 'syvyys', { what: 'water' }, /yläpuolella vettä/)
})

test('internal energy: energy that stays or vanishes, signs, shapes of heat, the wrong film, degrees for kelvins, a pump that makes energy', () => {
  const L = 'fy3-sisaenergia'
  wrong(L, 'pumppu', { where: 'stays' }, /mitä lämpötilalle/)
  wrong(L, 'pumppu', { why: 'heat' }, /palkki Q/)
  wrong(L, 'pumppu', { seen: ['quick'] }, /hidas puristus ja nopea laajeneminen/)
  wrong(L, 'saldo', { sign: 'plus' }, /Kuka tässä tekee työtä/)
  wrong(L, 'saldo', { a: '890' }, /lisäksi/)
  wrong(L, 'saldo', { b: '480' }, /plussaksi/)
  wrong(L, 'saldo', { b: '-120' }, /etumerkki/)
  wrong(L, 'saldo', { W: 400 }, /sisäenergia ei muutu/)
  wrong(L, 'kuppi', { warm: false }, /paksuin/)
  wrong(L, 'kuppi', { empty: 'conduct' }, /hiukkasia/)
  wrong(L, 'suunta', { real: 'one' }, /itsestään/)
  wrong(L, 'suunta', { why: 'first' }, /energia säilyy/)
  wrong(L, 'kone', { W: '1470' }, /suurempi/)
  wrong(L, 'kone', { eta: '0,37' }, /prosentteina/)
  wrong(L, 'kone', { eta: '63,3' }, /kylmään säiliöön/)
  wrong(L, 'kone', { top: '95,4' }, /celsiusasteita/)
  wrong(L, 'kone', { top: '36,7' }, /ykkösestä/)
  wrong(L, 'kone', { why: 'rub' }, /kitkattomalla/)
  wrong(L, 'talo', { warm: '0,52' }, /Jaoit/)
  wrong(L, 'talo', { air: '6,5' }, /jo mukana/)
  wrong(L, 'talo', { why: 'make' }, /ei voi luoda/)
})

test('melting: end temperatures for changes, power for energy, a time that starts too early, the wrong latent heat, only the melting', () => {
  const L = 'fy3-olomuoto'
  wrong(L, 'hiekka', { c: '600' }, /muutos/)
  wrong(L, 'hiekka', { c: '400' }, /massan/)
  wrong(L, 'hiekka', { c: '2,67' }, /tehoa/)
  wrong(L, 'hiekka', { c: '4190' }, /veden arvo/)
  wrong(L, 'hiekka', { lake: 'heavy' }, /massat olivat/)
  assert.equal(at(L, 'hiekka', { guess: 'water' }).ok, true)
  wrong(L, 'sulaminen', { time: '375' }, /Milloin sulaminen alkoi/)
  wrong(L, 'sulaminen', { time: '42' }, /alkaa/)
  wrong(L, 'sulaminen', { s: '333000' }, /kilojouleiksi/)
  wrong(L, 'sulaminen', { s: '133' }, /yksi kilogramma/)
  wrong(L, 'sulaminen', { where: 'fast' }, /lämpötila nousisi/)
  wrong(L, 'hoyry', { melt: '1665' }, /Jaoit/)
  wrong(L, 'hoyry', { melt: '452' }, /höyrystymisen/)
  wrong(L, 'hoyry', { boil: '83,8' }, /lämpötila ei muutu/)
  wrong(L, 'hoyry', { boil: '536' }, /lämmittäminen/)
  wrong(L, 'hoyry', { burn: 'hot' }, /100 °C/)
  wrong(L, 'metalli', { Q: '26,1' }, /loppulämpötilaa/)
  wrong(L, 'metalli', { c: '2790' }, /Kuinka paljon \*\*metalli\*\* jäähtyi/)
  wrong(L, 'metalli', { which: 'Cu' }, /390/)
  wrong(L, 'kiehuminen', { peak: '100' }, /101 kPa/)
  wrong(L, 'kiehuminen', { cook: 'cold' }, /80-asteinen/)
  wrong(L, 'juoma', { Q: '36,9' }, /alkulämpötilaa/)
  wrong(L, 'juoma', { need: '80,5' }, /vain sulamisen/)
  wrong(L, 'juoma', { need: '0,075' }, /grammoiksi/)
  wrong(L, 'juoma', { ice: 40 }, /Lisää nyt/)
  wrong(L, 'juoma', { much: 'below' }, /alle nollan/)
})

test('growing: degrees for a change, metres for millimetres, a gap for the whole year, a hole that shrinks, the new volume', () => {
  const L = 'fy3-laajeneminen'
  wrong(L, 'tanko', { k: '0,0109' }, /loppulämpötilalla/)
  wrong(L, 'tanko', { k: '1,09' }, /80 asteen/)
  wrong(L, 'tanko', { a: '17000' }, /millimetreiksi/)
  wrong(L, 'tanko', { which: 'al' }, /23/)
  wrong(L, 'tanko', { long: 'same' }, /pidempää/)
  wrong(L, 'silta', { need: '0,024' }, /millimetreiksi/)
  wrong(L, 'silta', { need: '33,6' }, /muutos/)
  wrong(L, 'silta', { need: '67,2' }, /talven ja kesän/)
  wrong(L, 'silta', { gap: 10 }, /Mitä sillalle/)
  wrong(L, 'silta', { gap: 60 }, /turhan leveä/)
  wrong(L, 'silta', { winter: 'narrow' }, /pakkasessa/)
  wrong(L, 'liuska', { outer: 'steel' }, /pidempi/)
  wrong(L, 'liuska', { cold: 'down' }, /lyhenee enemmän/)
  wrong(L, 'liuska', { gap: 2 }, /käynnistyy jo/)
  wrong(L, 'liuska', { gap: 9 }, /vasta/)
  wrong(L, 'reika', { t: '104' }, /muutos/)
  wrong(L, 'reika', { inside: false }, /työnnä akseli/)
  wrong(L, 'reika', { tight: 'grow' }, /reiän koolle/)
  assert.equal(at(L, 'reika', { guess: 'small' }).ok, true)
  wrong(L, 'bensa', { over: '1,82' }, /muutos/)
  wrong(L, 'bensa', { over: '61,4' }, /uusi tilavuus/)
  wrong(L, 'bensa', { fill: 60 }, /Tankkaa nyt vähemmän/)
  wrong(L, 'bensa', { fill: 54 }, /mahtuisi enemmän/)
  wrong(L, 'bensa', { dense: 'same' }, /enemmän tilaa/)
  wrong(L, 'jarvi', { peak: '12' }, /12 asteessa/)
  wrong(L, 'jarvi', { why: 'sink' }, /vajoaa/)
})

test('gases: pressure the wrong way round, degrees for kelvins, the final volume, the pressure of the gauge', () => {
  const L = 'fy3-kaasu'
  wrong(L, 'ruisku', { p: '25,3' }, /pienenee/)
  wrong(L, 'ruisku', { p: '146' }, /Laske pV/)
  wrong(L, 'ruisku', { keep: 'sum' }, /p \+ V/)
  assert.equal(at(L, 'ruisku', { guess: 'half' }).ok, true)
  wrong(L, 'pullo', { zero: '273' }, /kummalla puolella/)
  wrong(L, 'pullo', { p: '1010' }, /celsiusasteita/)
  wrong(L, 'pullo', { p: '62,6' }, /pienempi kuin 101/)
  wrong(L, 'pullo', { p: '281' }, /suhdetta/)
  // the number that the own line gives, or the one from a table
  assert.equal(at(L, 'pullo', { zero: '-273' }).ok, true)
  assert.equal(at(L, 'pullo', { zero: '−273 °C' }).ok, true)
  wrong(L, 'pallo', { V: '2,89' }, /kylmään/)
  wrong(L, 'pallo', { V: '0,41' }, /muutos/)
  wrong(L, 'pallo', { share: 'p100' }, /mitään/)
  wrong(L, 'pallo', { why: 'shrink' }, /koko ei muutu/)
  wrong(L, 'kuvaaja', { ter: 'a' }, /lämpötila/)
  wrong(L, 'kuvaaja', { koo: 'c' }, /tilavuus/)
  wrong(L, 'kuvaaja', { W: '400' }, /lopputilavuutta/)
  wrong(L, 'kuvaaja', { W: '0,2' }, /kilojouleina/)
  wrong(L, 'rengas', { p: '240' }, /ylipaine/)
  wrong(L, 'rengas', { p: '139' }, /Vähensit/)
  wrong(L, 'rengas', { n: '4,0' }, /ylipainetta/)
  wrong(L, 'rengas', { n: '109' }, /celsiusasteita/)
  wrong(L, 'rengas', { after: '382' }, /koko paine/)
  wrong(L, 'rengas', { after: '269' }, /ylipainetta/)
  wrong(L, 'rengas', { after: '800' }, /celsiusasteita/)
  wrong(L, 'saapallo', { V: '15,7' }, /vain paineen/)
  wrong(L, 'saapallo', { V: '0,43' }, /paineiden suhde/)
  wrong(L, 'saapallo', { V: '20,9' }, /väärin päin/)
  wrong(L, 'saapallo', { top: '12' }, /pienin askelin/)
})
