import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { bookingsOf, listBookings, listRooms, resetBookings, roomsWithSeats, seedBookings, todayAt } from '../src/rooms.js'

beforeEach(() => resetBookings())

test('lists the four rooms', () => {
  assert.deepEqual(listRooms().map((r) => r.id), ['aare', 'limmat', 'rhein', 'reuss'])
})

test('todayAt builds an ISO time on the given day', () => {
  const now = new Date('2026-12-03T17:45:00Z')
  assert.equal(todayAt(9, 30, now), '2026-12-03T09:30:00.000Z')
})

test('bookings are sorted by start', () => {
  const starts = listBookings().map((b) => b.start)
  assert.deepEqual(starts, [...starts].sort())
})

test('bookingsOf filters by room', () => {
  assert.deepEqual(bookingsOf('aare').map((b) => b.title), ['Daily', '1:1'])
  assert.deepEqual(bookingsOf('reuss'), [])
})

test('seed books four meetings on the given day', () => {
  const seed = seedBookings(new Date('2026-12-03T06:00:00Z'))
  assert.equal(seed.length, 4)
  assert.ok(seed.every((b) => b.start.startsWith('2026-12-03') && b.start < b.end))
})

test('roomsWithSeats keeps rooms with enough seats', () => {
  assert.deepEqual(roomsWithSeats(8).map((r) => r.id), ['limmat', 'rhein'])
})
