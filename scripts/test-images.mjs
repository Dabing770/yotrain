// Run with Node 24: node --test scripts/test-images.mjs
// What counts as a picture in an answer, and what as an equation.
import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'

const server = await createServer({ configFile: false, logLevel: 'silent', server: { middlewareMode: true, ws: false, watch: null }, optimizeDeps: { noDiscovery: true } })
const { isFormulaImage } = await server.ssrLoadModule('/src/lib/images.ts')
await server.close()
const img = (attributes) => ({ getAttribute: (k) => attributes[k] ?? null })

test('an equation is no photo, not even before anything is written into it', () => {
  // as the editor puts it in when Ctrl+E is pressed
  assert.ok(isFormulaImage(img({ src: '' })))
  assert.ok(isFormulaImage(img({ src: '', alt: '' })))
  // emptied again
  assert.ok(isFormulaImage(img({ src: 'data:image/svg+xml;charset=utf-8,%3Csvg', alt: '' })))
  assert.ok(isFormulaImage(img({ src: 'data:image/svg+xml;charset=utf-8,%3Csvg', alt: 'x^2' })))
})

test('photos and screenshots are pictures, whatever their description says', () => {
  for (const type of ['png', 'jpeg', 'gif', 'webp']) for (const alt of [undefined, 'x^2']) assert.ok(!isFormulaImage(img({ src: `data:image/${type};base64,AAAA`, alt })))
  assert.ok(!isFormulaImage(img({ src: 'https://example.test/a.png' })))
})
