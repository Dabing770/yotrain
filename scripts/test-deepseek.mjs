// Run with Node 24: node --test scripts/test-deepseek.mjs
// Requests to the AI: a busy server is tried again, other errors and cancelling are not.
import assert from 'node:assert/strict'
import test from 'node:test'

const { streamChat, testConnection } = await import('../src/lib/deepseek.ts')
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
