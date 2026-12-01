import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../src/server.js'
import { resetBookings } from '../src/rooms.js'

let server
let base

before(async () => {
  server = createApp()
  await new Promise((r) => server.listen(0, r))
  base = `http://localhost:${server.address().port}`
})

after(() => server.close())

const T = (hhmm) => `2026-12-03T${hhmm}:00.000Z`
beforeEach(() =>
  resetBookings([{ id: 'x1', roomId: 'aare', title: 'Daily', start: T('09:00'), end: T('10:00') }]),
)

test('GET /api/rooms returns the rooms', async () => {
  const res = await fetch(`${base}/api/rooms`)
  assert.equal(res.status, 200)
  assert.equal((await res.json()).length, 4)
})

test('GET /api/rooms?minSeats= keeps rooms with at least that many seats', async () => {
  const res = await fetch(`${base}/api/rooms?minSeats=8`)
  assert.equal(res.status, 200)
  assert.deepEqual((await res.json()).map((r) => r.id), ['limmat', 'rhein'])
})

test('GET /api/rooms?minSeats= rejects values that are not a positive whole number', async () => {
  for (const bad of ['0', '-2', 'abc', '1.5', '']) {
    const res = await fetch(`${base}/api/rooms?minSeats=${encodeURIComponent(bad)}`)
    assert.equal(res.status, 400, `minSeats=${bad}`)
    assert.match((await res.json()).error, /minSeats/)
  }
})

test('GET /api/bookings?room= filters by room', async () => {
  const res = await fetch(`${base}/api/bookings?room=aare`)
  assert.deepEqual((await res.json()).map((b) => b.title), ['Daily'])
})

test('unknown API path is 404', async () => {
  const res = await fetch(`${base}/api/nope`)
  assert.equal(res.status, 404)
})

const free = (from, to) => fetch(`${base}/api/rooms/free?${new URLSearchParams({ from, to })}`)
const post = (body) =>
  fetch(`${base}/api/bookings`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: typeof body === 'string' ? body : JSON.stringify(body) })

test('GET /api/rooms/free returns the rooms without an overlapping booking', async () => {
  const res = await free(T('09:30'), T('10:30'))
  assert.equal(res.status, 200)
  assert.deepEqual((await res.json()).map((r) => r.id), ['limmat', 'rhein', 'reuss'])
})

test('GET /api/rooms/free: a booking ending exactly at from does not block the room', async () => {
  const res = await free(T('10:00'), T('11:00'))
  assert.deepEqual((await res.json()).map((r) => r.id), ['aare', 'limmat', 'rhein', 'reuss'])
})

test('GET /api/rooms/free rejects missing or invalid times with 400', async () => {
  const missing = await fetch(`${base}/api/rooms/free?to=${T('10:00')}`)
  assert.equal(missing.status, 400)
  assert.match((await missing.json()).error, /from fehlt/)
  const invalid = await free('gestern', T('10:00'))
  assert.equal(invalid.status, 400)
  assert.match((await invalid.json()).error, /keine gültige Zeit/)
})

test('GET /api/rooms/free rejects from >= to with 422', async () => {
  for (const [from, to] of [[T('10:00'), T('10:00')], [T('11:00'), T('10:00')]]) {
    const res = await free(from, to)
    assert.equal(res.status, 422)
    assert.match((await res.json()).error, /from muss vor to liegen/)
  }
})

test('POST /api/bookings creates a booking that GET /api/bookings lists', async () => {
  const res = await post({ roomId: 'aare', title: 'Kunde', start: T('10:00'), end: T('11:00') })
  assert.equal(res.status, 201)
  const booking = await res.json()
  assert.equal(booking.title, 'Kunde')
  const list = await (await fetch(`${base}/api/bookings?room=aare`)).json()
  assert.deepEqual(list.map((b) => b.title), ['Daily', 'Kunde'])
})

test('POST /api/bookings answers 409 when the room is booked in that period', async () => {
  const res = await post({ roomId: 'aare', title: 'Clash', start: T('09:59'), end: T('10:30') })
  assert.equal(res.status, 409)
  assert.equal((await res.json()).conflict.id, 'x1')
})

test('POST /api/bookings rejects invalid input', async () => {
  assert.equal((await post('{nope')).status, 400)
  assert.equal((await post({ roomId: 'aare', title: 'X' })).status, 400)
  assert.equal((await post({ roomId: 'aare', title: 'X', start: T('11:00'), end: T('10:00') })).status, 422)
})

test('DELETE /api/bookings/:id cancels a booking', async () => {
  const before = await (await fetch(`${base}/api/bookings`)).json()
  const res = await fetch(`${base}/api/bookings/${before[0].id}`, { method: 'DELETE' })
  assert.equal(res.status, 204)
  const after = await (await fetch(`${base}/api/bookings`)).json()
  assert.equal(after.length, before.length - 1)
})
