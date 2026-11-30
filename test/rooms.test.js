import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import {
  bookingsOf,
  createBooking,
  freeRooms,
  listBookings,
  listRooms,
  overlaps,
  parsePeriod,
  resetBookings,
  roomsWithAtLeastSeats,
  seedBookings,
  todayAt,
} from '../src/rooms.js'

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

const T = (hhmm) => `2026-12-03T${hhmm}:00.000Z`
const fixture = [
  { id: 'x1', roomId: 'aare', title: 'Daily', start: T('09:00'), end: T('10:00') },
  { id: 'x2', roomId: 'limmat', title: 'Review', start: T('09:30'), end: T('11:00') },
]

test('overlaps: periods that share time overlap', () => {
  assert.equal(overlaps(T('09:00'), T('10:00'), T('09:30'), T('10:30')), true)
  assert.equal(overlaps(T('09:00'), T('12:00'), T('10:00'), T('11:00')), true)
  assert.equal(overlaps(T('10:00'), T('11:00'), T('09:00'), T('12:00')), true)
  assert.equal(overlaps(T('09:00'), T('10:00'), T('09:00'), T('10:00')), true)
})

test('overlaps: back-to-back periods do not overlap', () => {
  assert.equal(overlaps(T('09:00'), T('10:00'), T('10:00'), T('11:00')), false)
  assert.equal(overlaps(T('10:00'), T('11:00'), T('09:00'), T('10:00')), false)
})

test('overlaps: separate periods do not overlap', () => {
  assert.equal(overlaps(T('09:00'), T('10:00'), T('11:00'), T('12:00')), false)
})

test('freeRooms leaves out rooms with an overlapping booking', () => {
  resetBookings(fixture)
  assert.deepEqual(freeRooms(T('09:45'), T('10:15')).map((r) => r.id), ['rhein', 'reuss'])
})

test('freeRooms: a booking that ends exactly at the start does not block the room', () => {
  resetBookings(fixture)
  assert.deepEqual(freeRooms(T('10:00'), T('10:30')).map((r) => r.id), ['aare', 'rhein', 'reuss'])
})

test('freeRooms: a booking that starts exactly at the end does not block the room', () => {
  resetBookings(fixture)
  assert.deepEqual(freeRooms(T('08:00'), T('09:00')).map((r) => r.id), ['aare', 'limmat', 'rhein', 'reuss'])
})

test('parsePeriod normalizes valid times to UTC', () => {
  assert.deepEqual(parsePeriod('2026-12-03T10:00+01:00', '2026-12-03T10:00Z'), { start: T('09:00'), end: T('10:00') })
})

test('parsePeriod rejects missing and invalid times with 400', () => {
  assert.equal(parsePeriod(null, T('10:00')).status, 400)
  assert.match(parsePeriod(null, T('10:00')).error, /from fehlt/)
  assert.match(parsePeriod(T('09:00'), '').error, /to fehlt/)
  assert.equal(parsePeriod('morgen', T('10:00')).status, 400)
  assert.equal(parsePeriod('2026-12-03T09:00', T('10:00')).status, 400)
  assert.equal(parsePeriod('2026-13-03T09:00Z', T('10:00')).status, 400)
})

test('edge: parsePeriod rejects calendar dates that do not exist with 400', () => {
  assert.equal(parsePeriod('2026-02-30T09:00Z', '2026-03-03T10:00Z').status, 400)
  assert.equal(parsePeriod('2026-12-03T09:00Z', '2026-04-31T10:00Z').status, 400)
})

test('parsePeriod rejects from >= to with 422', () => {
  assert.equal(parsePeriod(T('10:00'), T('10:00')).status, 422)
  assert.equal(parsePeriod(T('11:00'), T('10:00')).status, 422)
  assert.match(parsePeriod(T('11:00'), T('10:00')).error, /from muss vor to liegen/)
})

test('createBooking adds a booking', () => {
  resetBookings(fixture)
  const { booking } = createBooking({ roomId: 'reuss', title: ' Call ', start: T('09:00'), end: T('09:30') })
  assert.deepEqual({ ...booking, id: undefined }, { id: undefined, roomId: 'reuss', title: 'Call', start: T('09:00'), end: T('09:30') })
  assert.deepEqual(bookingsOf('reuss'), [booking])
})

test('createBooking refuses an overlap in the same room with 409', () => {
  resetBookings(fixture)
  const result = createBooking({ roomId: 'aare', title: 'Clash', start: T('09:30'), end: T('10:30') })
  assert.equal(result.status, 409)
  assert.equal(result.conflict.id, 'x1')
  assert.equal(bookingsOf('aare').length, 1)
})

test('createBooking allows back-to-back bookings in the same room', () => {
  resetBookings(fixture)
  assert.ok(createBooking({ roomId: 'aare', title: 'After', start: T('10:00'), end: T('10:30') }).booking)
  assert.ok(createBooking({ roomId: 'aare', title: 'Before', start: T('08:30'), end: T('09:00') }).booking)
})

test('createBooking validates room, title and times', () => {
  resetBookings(fixture)
  const ok = { roomId: 'aare', title: 'X', start: T('12:00'), end: T('13:00') }
  assert.equal(createBooking({ ...ok, roomId: 'nope' }).status, 400)
  assert.equal(createBooking({ ...ok, title: '  ' }).status, 400)
  assert.equal(createBooking({ ...ok, title: 'x'.repeat(101) }).status, 400)
  assert.equal(createBooking({ ...ok, start: 'bald' }).status, 400)
  assert.equal(createBooking({ ...ok, end: T('11:00') }).status, 422)
})

test('roomsWithAtLeastSeats keeps rooms with enough seats', () => {
  assert.deepEqual(roomsWithAtLeastSeats(8).map((r) => r.id), ['limmat', 'rhein'])
})
