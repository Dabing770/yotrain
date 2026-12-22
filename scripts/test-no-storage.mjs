// Run with Node 24: node --test scripts/test-no-storage.mjs
// A browser that keeps no site data: the site gets a store that lasts as long as the page.
import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false,
  logLevel: 'silent',
  server: { middlewareMode: true, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
})
test.after(() => server.close())

const real = { getItem: () => 'kept' }
globalThis.window = { sessionStorage: real }
Object.defineProperty(window, 'localStorage', {
  configurable: true,
  get() {
    throw new DOMException('blocked', 'SecurityError')
  },
})
await server.ssrLoadModule('/src/lib/noStorage.ts')

test('blocked storage works like the real one', () => {
  const s = window.localStorage
  assert.equal(s.getItem('a'), null)
  s.setItem('a', 1)
  s.setItem('b', '')
  assert.deepEqual([s.getItem('a'), s.getItem('b'), s.length, s.key(0), s.key(9)], ['1', '', 2, 'a', null])
  s.removeItem('a')
  assert.deepEqual([s.getItem('a'), s.length], [null, 1])
  s.clear()
  assert.equal(s.length, 0)
})

test('storage that works is left alone', () => assert.equal(window.sessionStorage, real))
