/**
 * The office's meeting rooms and today's bookings. Kept in memory: the app restarts with the seed below.
 * Times are ISO strings in UTC; a booking covers [start, end).
 */

export const ROOMS = [
  { id: 'aare', name: 'Aare', seats: 4, floor: 1 },
  { id: 'limmat', name: 'Limmat', seats: 8, floor: 1 },
  { id: 'rhein', name: 'Rhein', seats: 12, floor: 2 },
  { id: 'reuss', name: 'Reuss', seats: 2, floor: 2 },
]

/** Today at hh:mm UTC, as ISO string. */
export function todayAt(hh, mm = 0, now = new Date()) {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), hh, mm))
  return d.toISOString()
}

/** Seed bookings for today, so the screen is not empty. */
export function seedBookings(now = new Date()) {
  return [
    { id: 'b1', roomId: 'aare', title: 'Daily', start: todayAt(8, 30, now), end: todayAt(8, 45, now) },
    { id: 'b2', roomId: 'limmat', title: 'Sprint planning', start: todayAt(9, 0, now), end: todayAt(11, 0, now) },
    { id: 'b3', roomId: 'rhein', title: 'Town hall prep', start: todayAt(13, 0, now), end: todayAt(14, 0, now) },
    { id: 'b4', roomId: 'aare', title: '1:1', start: todayAt(14, 0, now), end: todayAt(14, 30, now) },
  ]
}

let bookings = seedBookings()

export function listRooms() {
  return ROOMS
}

/** Rooms that have at least `min` seats. */
export function roomsWithAtLeastSeats(min) {
  return ROOMS.filter((r) => r.seats >= min)
}

export function listBookings() {
  return [...bookings].sort((a, b) => a.start.localeCompare(b.start))
}

export function bookingsOf(roomId) {
  return listBookings().filter((b) => b.roomId === roomId)
}

/**
 * True when the half-open periods [aStart, aEnd) and [bStart, bEnd) share at least one instant.
 * Back-to-back periods (aEnd === bStart) do not overlap.
 */
export function overlaps(aStart, aEnd, bStart, bEnd) {
  return Date.parse(aStart) < Date.parse(bEnd) && Date.parse(bStart) < Date.parse(aEnd)
}

const ISO_TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(?:Z|[+-](\d{2}):(\d{2}))$/

/** True for an ISO time whose fields exist on the calendar and clock (Date.parse rolls 30 Feb over to March). */
function isValidTime(value) {
  const m = typeof value === 'string' && ISO_TIME.exec(value)
  if (!m) return false
  const [year, month, day, hour, minute, second = 0, offH = 0, offM = 0] = m.slice(1).map((x) => (x === undefined ? undefined : Number(x)))
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth && hour <= 23 && minute <= 59 && second <= 59 && offH <= 23 && offM <= 59
}

/**
 * Checks a period given as two ISO times (with Z or an offset).
 * Returns { start, end } normalized to UTC ISO strings, or { error, status } with a message for the user:
 * 400 when a time is missing or invalid, 422 when start is not before end.
 */
export function parsePeriod(start, end, names = { start: 'from', end: 'to' }) {
  for (const [name, value] of [[names.start, start], [names.end, end]]) {
    if (value === undefined || value === null || value === '') return { status: 400, error: `${name} fehlt.` }
    if (!isValidTime(value)) {
      return { status: 400, error: `${name} ist keine gültige Zeit (ISO 8601, z. B. 2026-12-03T09:00:00Z).` }
    }
  }
  const s = new Date(start)
  const e = new Date(end)
  if (s >= e) return { status: 422, error: `${names.start} muss vor ${names.end} liegen.` }
  return { start: s.toISOString(), end: e.toISOString() }
}

/** Rooms without a booking that overlaps [from, to). Times must be valid ISO strings. */
export function freeRooms(from, to) {
  return ROOMS.filter((room) => !bookings.some((b) => b.roomId === room.id && overlaps(b.start, b.end, from, to)))
}

let nextId = 1

/**
 * Books a room. Returns { booking } on success, { error, status: 400 } for invalid input
 * ({ status: 422 } when start is not before end),
 * or { error, status: 409, conflict } when the room is already booked in that period.
 */
export function createBooking({ roomId, title, start, end } = {}) {
  if (!ROOMS.some((r) => r.id === roomId)) return { status: 400, error: 'Unbekannter Raum.' }
  if (typeof title !== 'string' || !title.trim()) return { status: 400, error: 'Titel fehlt.' }
  if (title.trim().length > 100) return { status: 400, error: 'Titel ist zu lang (max. 100 Zeichen).' }
  const period = parsePeriod(start, end, { start: 'start', end: 'end' })
  if (period.error) return period
  const conflict = bookings.find((b) => b.roomId === roomId && overlaps(b.start, b.end, period.start, period.end))
  if (conflict) return { status: 409, error: 'Der Raum ist in diesem Zeitraum schon gebucht.', conflict }
  const booking = { id: `n${nextId++}`, roomId, title: title.trim(), start: period.start, end: period.end }
  bookings.push(booking)
  return { booking }
}

/** Tests only: start again from `list`. */
/** Removes the booking with `id`. */
export function cancelBooking(id) {
  bookings = bookings.filter((b) => b.id !== id)
}

export function resetBookings(list = seedBookings()) {
  bookings = [...list]
}
