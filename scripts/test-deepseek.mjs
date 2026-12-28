// Run with Node 24: node --test scripts/test-deepseek.mjs
// Requests to the AI: a busy server is tried again, other errors and cancelling are not.
// Answers in JSON (grades and hints): also read when they are not quite JSON, and asked for again when they cannot be.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { createServer } from 'vite'

const saved = new Map()
Object.defineProperty(globalThis, 'localStorage', {
  value: { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, String(v)), removeItem: (k) => saved.delete(k) },
  configurable: true,
})
globalThis.window = { addEventListener() {}, setTimeout, clearTimeout }
globalThis.document = { visibilityState: 'visible', addEventListener() {} }
const server = await createServer({
  configFile: false,
  logLevel: 'silent',
  server: { middlewareMode: true, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
})
const { getHint, gradeAnswer, readGrade, streamChat, testConnection } = await server.ssrLoadModule('/src/lib/deepseek.ts')
const { similarSolved } = await server.ssrLoadModule('/src/lib/book.ts')
const { renderMd } = await server.ssrLoadModule('/src/lib/markdown.ts')
await server.close()
const settings = { apiKey: 'fake-key', baseUrl: 'https://api.example.test/', model: 'deepseek-chat' }
const ok = (text) => Response.json({ choices: [{ message: { content: text } }] })
const waits = []
const realTimeout = globalThis.setTimeout
// skip the pauses between tries, but note how long they would be
globalThis.setTimeout = (fn, ms) => (waits.push(ms), realTimeout(fn, 0))

function serve(...answers) {
  const calls = []
  globalThis.fetch = async (url, init) => {
    calls.push(url)
    init.signal?.throwIfAborted()
    const next = answers.shift()
    if (next instanceof Error) throw next
    return typeof next === 'function' ? next(init) : next
  }
  return calls
}

test('a busy server or a dropped connection is tried again, at most twice', async () => {
  waits.length = 0
  const calls = serve(new Response('', { status: 503 }), new TypeError('Failed to fetch'), ok('ok'))
  assert.equal(await testConnection(settings), 'ok')
  assert.equal(calls.length, 3)
  assert.equal(calls[0], 'https://api.example.test/chat/completions')
  assert.ok(waits[0] >= 1000 && waits[0] < 1500 && waits[1] >= 3000 && waits[1] < 3500)

  serve(...Array.from({ length: 3 }, () => new Response('{"error":{"message":"Server overloaded"}}', { status: 503 })))
  await assert.rejects(testConnection(settings), { message: 'HTTP 503: Server overloaded', status: 503 })
})

test('Retry-After is followed, up to 20 s', async () => {
  waits.length = 0
  serve(new Response('', { status: 429, headers: { 'Retry-After': '7' } }), new Response('', { status: 429, headers: { 'Retry-After': '120' } }), ok('ok'))
  assert.equal(await testConnection(settings), 'ok')
  assert.deepEqual(waits, [7000, 20000])
})

test('wrong key, no balance or a bad request fail at once, with the reason', async () => {
  const calls = serve(new Response('{"error":{"message":"Authentication Fails"}}', { status: 401 }))
  await assert.rejects(testConnection(settings), { message: 'HTTP 401: Authentication Fails', status: 401 })
  assert.equal(calls.length, 1)
  // a proxy's HTML page used to be lost: the body was read as JSON first, then could not be read again
  serve(new Response('<html>Payment Required</html>', { status: 402 }))
  await assert.rejects(testConnection(settings), { message: 'HTTP 402: <html>Payment Required</html>' })
})

test('cancelling stops the waiting between tries', async () => {
  const stop = new AbortController()
  const skip = globalThis.setTimeout
  // cancel while waiting for the second try: the real pause would last a second
  globalThis.setTimeout = (fn, ms) => (queueMicrotask(() => stop.abort()), realTimeout(fn, ms))
  try {
    const calls = serve(new Response('', { status: 503 }), ok('late'))
    const started = Date.now()
    await assert.rejects(streamChat(settings, [{ role: 'user', content: 'x' }], () => {}, stop.signal), { name: 'AbortError' })
    assert.equal(calls.length, 1)
    assert.ok(Date.now() - started < 500)
  } finally {
    globalThis.setTimeout = skip
  }
})

// ------------------------------------------------------------------ answers in JSON
const reader = { ...settings, lang: 'zh', feedbackLang: 'ui', visionModel: 'sees-pictures' }
const question = { subject: 'fy', questionTitle: '3. Putoava pallo', questionMd: 'Laske nopeus.', maxPoints: 6, answerText: '$v=3$' }
/** Serve these answers one after the other; gives the bodies of the requests. */
function answers(...texts) {
  const bodies = []
  globalThis.fetch = async (_, init) => {
    bodies.push(JSON.parse(init.body))
    const next = texts.shift()
    return typeof next === 'string' ? ok(next) : next
  }
  return bodies
}
// an answer with gaps is noted in the console, for whoever looks into it
const noted = []
console.warn = (...x) => noted.push(x)

const GRADE = {
  score: 4,
  max: 6,
  parts: [
    { label: '3.1', score: 3, max: 3, comment: '对，$E_{\\mathrm{k}}=\\frac{1}{2}mv^2$ 用得好。' },
    { label: '3.2', score: 1, max: 3, comment: '单位（yksikkö）写错了：$\\text{m/s}$，不是 $\\text{km/h}$。' },
  ],
  summary: '思路正确。\n第二小题没有写完，väli $[0, 1[$。',
  mistakes: ['把 $v^2$ 写成了 $v$，扣 1 分', '没有写单位，扣 1 分'],
  suggestions: ['先写公式，再代入数值'],
  solution: '**Energiaperiaate**\n\n$$\\begin{aligned} mgh &= \\tfrac12 mv^2 \\\\ v &= \\sqrt{2gh}\\approx 4{,}4\\ \\mathrm{m/s}\\end{aligned}$$',
  alternatives: [{ title: 'Kinematiikka', solution: '$v=gt$，$t=\\sqrt{2h/g}$' }],
}
const json = JSON.stringify(GRADE)
const pretty = JSON.stringify(GRADE, null, 2)
const cutAt = (key) => json.indexOf(`,"${key}"`)
const check = (grade, want = GRADE) => {
  const { model, at, hvp, images, ...rest } = grade
  assert.deepEqual(rest, want)
}

test('a grade is read whatever is wrong with the brackets, the text around it, or what is not escaped', async () => {
  const shapes = {
    'as it should be': json,
    'over several lines, in a code block': `Tässä arviointi:\n\`\`\`json\n${pretty}\n\`\`\``,
    'a bracket too many': `${json}}`,
    'closed after the summary, then goes on': `${json.slice(0, cutAt('mistakes'))}}${json.slice(cutAt('mistakes'))}`,
    'closed after the parts, then goes on': `${json.slice(0, cutAt('summary'))}} ${json.slice(cutAt('summary'))}`,
    'a list with one object': `[${json}]`,
    'two versions, the text between them blanked by the API': `${json.replace('"score":4', '"score":2')}      ${json}`,
    'two versions in a list': `[${json.replace('"score":4', '"score":2')},${json}]`,
    'brackets in the text before and after': `Koska $x^{2}=4$: ${json}\nHuom. $\\frac{1}{2}$ on {ok}.`,
    'inside another object': `{"grade": ${json}}`,
    'the list of parts not closed': json.replace('}],"summary"', '},"summary"'),
    'a part closed too early': json.replace('"max":3,"comment"', '"max":3},"comment"'),
    'line breaks in the texts': json.replaceAll('\\n', '\n'),
    'LaTeX with single backslashes': json.replaceAll('\\\\', '\\'),
    'a comma too many': json.replace(']}', '],}'),
    'points as text': json.replace('"score":4,"max":6', '"score":"4/6","max":"6 p."'),
  }
  for (const [name, text] of Object.entries(shapes)) {
    const bodies = answers(text)
    try {
      check(await gradeAnswer(reader, question))
    } catch (e) {
      throw new Error(`${name}: ${e.message}`, { cause: e })
    }
    assert.equal(bodies.length, 1, `${name}: asked again`)
    assert.deepEqual(bodies[0].response_format, { type: 'json_object' })
  }
  assert.deepEqual(noted, [])
})

test('one bracket lost or added anywhere, or the end missing: never other points, and gaps are noticed', () => {
  // also with the points of the sub-questions before those of the whole question
  const other = Object.fromEntries(Object.entries({ ...GRADE, mistakes: [{ text: 'x', score: 1 }] }).reverse())
  for (const text of [json, JSON.stringify(other)]) {
    const places = []
    for (let i = 0, inText = false; i < text.length; i++) {
      if (text[i] === '"' && text[i - 1] !== '\\') inText = !inText
      else if (!inText && '[]{},'.includes(text[i])) places.push(i)
    }
    /** Whether it was read as a whole; then nothing important may be missing. */
    const good = (t) => {
      const got = readGrade(t, 6)
      if (got) assert.equal(got.value.score, 4, t)
      if (got?.missing !== 0) return false
      assert.deepEqual([got.value.summary, got.value.solution], [GRADE.summary, GRADE.solution], t)
      assert.deepEqual(got.value.parts.map((p) => [p.label, p.score, p.max]), GRADE.parts.map((p) => [p.label, p.score, p.max]), t)
      return true
    }
    const damaged = places.flatMap((i) => [
      ...(i && text[i] !== ',' ? [text.slice(0, i) + text.slice(i + 1)] : []),
      ...[...'[]{}'].map((b) => text.slice(0, i) + b + text.slice(i)),
    ])
    const whole = damaged.filter(good).length
    assert.ok(whole > damaged.length / 2, `${whole} of ${damaged.length} read as a whole`)
    for (let n = 0; n < text.length; n++) good(text.slice(0, n))
  }
})

test('quotation marks that are not escaped stay in the text', async () => {
  const summary = '你把"速度"写成了"加速度"，väli "0–1 s" puuttuu.'
  answers(json.replace(JSON.stringify(GRADE.summary), `"${summary}"`))
  check(await gradeAnswer(reader, question), { ...GRADE, summary })
})

test('\\frac and \\times written with one backslash are formulas, though JSON reads an escape there', async () => {
  // this is valid JSON: a form feed and "rac", a tab and "imes"
  answers('{"score":5,"max":6,"summary":"$\\frac{1}{2}\\times\\beta\\rho$\\nHyvä","mistakes":[],"suggestions":[],"solution":"$\\text{ok}$"}')
  const { summary, solution } = await gradeAnswer(reader, question)
  assert.equal(summary, '$\\frac{1}{2}\\times\\beta\\rho$\nHyvä')
  assert.equal(solution, '$\\text{ok}$')
  assert.ok(renderMd(summary).includes('<mfrac>'))
})

test('an object for every sub-question: the points are added up', async () => {
  const one = { score: 3, max: 3, parts: [], summary: 'a', mistakes: [], suggestions: ['s'], solution: '$1$', alternatives: [] }
  const two = { score: 1, max: 3, parts: [], summary: 'b', mistakes: ['m'], suggestions: [], solution: '$2$', alternatives: [] }
  const both = JSON.stringify([one, two])
  let bodies = answers(both)
  check(await gradeAnswer(reader, question), {
    score: 4,
    max: 6,
    parts: [
      { label: '1', score: 3, max: 3, comment: undefined },
      { label: '2', score: 1, max: 3, comment: undefined },
    ],
    summary: 'a\n\nb',
    mistakes: ['m'],
    suggestions: ['s'],
    solution: '**1**\n\n$1$\n\n**2**\n\n$2$',
    alternatives: [],
  })
  assert.equal(bodies.length, 1)
  // with choice items scored by the official key their labels are needed
  bodies = answers(both, json)
  check(await gradeAnswer(reader, { ...question, keyed: [{ label: '3.1', score: 3, max: 3 }] }))
  assert.equal(bodies.length, 2)
  // points that do not add up to the question's: not guessed
  bodies = answers(JSON.stringify([{ ...one, max: 2 }, two]), json)
  check(await gradeAnswer(reader, question))
  assert.equal(bodies.length, 2)
})

test('an answer that cannot be read is asked for once more, without JSON mode', async () => {
  for (const bad of ['', '        ', 'En osaa sanoa.', '{"summary":"ok","solution":"$1$"}', '{"score":"hyvä","summary":"ok","solution":"$1$"}', '{"score":4}', json.slice(0, 40), new Response('{"id":"x","choi')]) {
    noted.length = 0
    const bodies = answers(bad, `\`\`\`json\n${json}\n\`\`\``)
    check(await gradeAnswer(reader, question))
    assert.equal(bodies.length, 2)
    const [first, second] = bodies
    assert.ok(first.response_format && !second.response_format)
    // the reminder is an instruction, it does not stand under the student's answer
    assert.ok(second.messages[0].content.startsWith(first.messages[0].content))
    assert.match(second.messages[0].content, /exactly ONE JSON object[^]*\("\\\\frac"\)/)
    assert.deepEqual(second.messages[1], first.messages[1])
    if (typeof bad === 'string') assert.deepEqual(noted.map((x) => x[1]), [bad])
  }
})

test('unreadable twice: a message in the language of the site, never 0 points', async () => {
  for (const [lang, message] of [['zh', /读不出来/], ['fi', /eikä sitä voitu lukea/], ['en', /could not be read/]]) {
    const bodies = answers('{"summary":"ok"', 'nothing')
    await assert.rejects(gradeAnswer({ ...reader, lang }, question), { message })
    assert.equal(bodies.length, 2)
  }
})

test('an answer with gaps: a second one fills them; if that fails, the first one counts', async () => {
  const short = json.slice(0, json.indexOf('第二小题'))
  const gaps = { ...GRADE, summary: '思路正确。 …', mistakes: [], suggestions: [], solution: '', alternatives: [] }
  answers(short, json)
  check(await gradeAnswer(reader, question))
  answers(short, 'nothing')
  check(await gradeAnswer(reader, question), gaps)
  answers(short, new Response('{"error":{"message":"No balance"}}', { status: 402 }))
  check(await gradeAnswer(reader, question), gaps)
  // of two with gaps, the more complete one
  answers(short, json.slice(0, -20))
  assert.equal((await gradeAnswer(reader, question)).solution, GRADE.solution)
})

test('without a solution: asked again only if the API blanked something', async () => {
  const { solution, ...rest } = GRADE
  const short = JSON.stringify(rest)
  let bodies = answers(short)
  check(await gradeAnswer(reader, question), { ...rest, solution: '' })
  assert.equal(bodies.length, 1)
  bodies = answers(`${short}          `, json)
  check(await gradeAnswer(reader, question))
  assert.equal(bodies.length, 2)
  // blanks after a whole answer: only a remark is lost
  bodies = answers(`${json}          `)
  check(await gradeAnswer(reader, question))
  assert.equal(bodies.length, 1)
})

test('a refused request is not asked again, and says why', async () => {
  const bodies = answers(new Response('{"error":{"message":"Insufficient Balance"}}', { status: 402 }))
  await assert.rejects(gradeAnswer(reader, question), { message: 'HTTP 402: Insufficient Balance' })
  assert.equal(bodies.length, 1)
})

test('with pictures the second question goes to the same model, with the pictures', async () => {
  const bodies = answers('   ', json)
  const pictures = { question: [], questionTotal: 0, answer: ['data:image/png;base64,AA=='], answerTotal: 1 }
  const grade = await gradeAnswer(reader, { ...question, pictures })
  check(grade)
  assert.deepEqual(grade.images, { sent: 1, total: 1 })
  assert.equal(grade.model, 'sees-pictures')
  assert.deepEqual(bodies.map((b) => [b.model, b.messages[1].content.length]), [['sees-pictures', 3], ['sees-pictures', 3]])
})

test('hints: the text alone, never its JSON', async () => {
  const ask = () => getHint(reader, { subject: 'fy', questionTitle: 'x', questionMd: 'x', answerText: '', previous: [] })
  for (const text of ['{"hint":"Mieti $v^2$."}', '{"hint":"Mieti $v^2$."}}', '```json\n{"hint": "Mieti $v^2$."}\n```', 'Mieti $v^2$.', '[{"hint":"Mieti $v^2$."}]']) {
    const bodies = answers(text)
    assert.equal(await ask(), 'Mieti $v^2$.', text)
    assert.equal(bodies.length, 1)
  }
  answers('{"hint": ""}', '{"hint":"Piirrä kuva."}')
  assert.equal(await ask(), 'Piirrä kuva.')
  answers('    ', '{"vihje":"x"}')
  await assert.rejects(ask(), { message: /读不出来/ })
})

// ------------------------------------------------------------------ Book of Proof
const section = (id) => JSON.parse(readFileSync(new URL(`../public/data/exams/${id}.json`, import.meta.url), 'utf8'))
const exercise = (exam, n) => exam.parts.flatMap((p) => p.questions).find((q) => q.number === n)
async function sent(exam, n) {
  const q = exercise(exam, n)
  const [bodies, similar] = [answers(json), similarSolved(exam, q)]
  const hvp = q.hvp ? { text: q.hvp.text, general: '', source: 'book', preliminary: false } : null
  const grade = await gradeAnswer(reader, { subject: 'bop', questionTitle: `Exercise ${n}`, questionMd: q.md, maxPoints: 6, answerText: 'x', hvp, similar })
  return { similar, grade, system: bodies[0].messages[0].content, user: JSON.stringify(bodies[0].messages[1].content) }
}

test('an exercise without a solution goes with solved ones of the same kind', async () => {
  const sets = section('bop-1-1')
  const even = await sent(sets, 2)
  assert.deepEqual(even.similar.map((x) => x.number), [1, 3])
  assert.match(even.similar[0].solution, /-11,-6,-1,4,9/)
  assert.match(even.user, /OTHER exercises/)
  assert.equal(even.grade.hvp, 'similar')
  // its own solution is better than any other
  const odd = await sent(sets, 1)
  assert.deepEqual(odd.similar, [])
  assert.match(odd.user, /SOLUTION FROM THE BACK OF THE BOOK/)
  assert.doesNotMatch(odd.user, /OTHER exercises/)
  assert.equal(odd.grade.hvp, 'book')
  // only under the same instruction: 18 is the second of part B, which starts at 17
  assert.deepEqual((await sent(sets, 18)).similar.map((x) => x.number), [17, 19])
  // a section the book does not solve at all
  const none = await sent(section('bop-13-8'), 2)
  assert.deepEqual([none.similar, none.grade.hvp], [[], 'none'])
})

test('the rules for the book: "…" in an infinite set is right, and no point is lost without a mistake', async () => {
  const { system } = await sent(section('bop-1-1'), 2)
  assert.match(system, /Never take points off for the "…"/)
  assert.match(system, /Before you take a point off, compare/)
  // and only for the book
  const bodies = answers(json)
  const grade = await gradeAnswer(reader, question)
  assert.doesNotMatch(bodies[0].messages[0].content, /Book of Proof|infinite set/)
  assert.equal(grade.hvp, 'none')
})
