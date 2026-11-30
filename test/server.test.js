import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../src/server.js'

let server
let base

before(async () => {
  server = createApp()
  await new Promise((r) => server.listen(0, r))
  base = `http://localhost:${server.address().port}`
})

after(() => server.close())

test('GET /api/rooms returns the rooms', async () => {
  const res = await fetch(`${base}/api/rooms`)
  assert.equal(res.status, 200)
  assert.equal((await res.json()).length, 4)
})

test('GET /api/bookings?room= filters by room', async () => {
  const res = await fetch(`${base}/api/bookings?room=limmat`)
  assert.deepEqual((await res.json()).map((b) => b.title), ['Sprint planning'])
})

test('unknown API path is 404', async () => {
  const res = await fetch(`${base}/api/nope`)
  assert.equal(res.status, 404)
})
