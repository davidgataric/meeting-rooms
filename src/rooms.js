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

/** Rooms with at least `min` seats. */
export function roomsWithSeats(min) {
  return ROOMS.filter((r) => r.seats >= min)
}

export function listBookings() {
  return [...bookings].sort((a, b) => a.start.localeCompare(b.start))
}

export function bookingsOf(roomId) {
  return listBookings().filter((b) => b.roomId === roomId)
}

/** Tests only: start again from `list`. */
export function resetBookings(list = seedBookings()) {
  bookings = [...list]
}
