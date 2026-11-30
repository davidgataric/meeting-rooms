const roomsEl = document.getElementById('rooms')
const bookingsEl = document.getElementById('bookings')

const time = (iso) => new Date(iso).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })

async function api(path) {
  const res = await fetch(path)
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`)
  return res.json()
}

function renderRooms(rooms) {
  roomsEl.innerHTML = ''
  for (const r of rooms) {
    const li = document.createElement('li')
    li.innerHTML = `<b>${r.name}</b><span>${r.seats} Plätze · Stock ${r.floor}</span>`
    roomsEl.append(li)
  }
}

function renderBookings(bookings, rooms) {
  const name = Object.fromEntries(rooms.map((r) => [r.id, r.name]))
  bookingsEl.innerHTML = ''
  for (const b of bookings) {
    const li = document.createElement('li')
    li.innerHTML = `<span class="t">${time(b.start)}–${time(b.end)}</span><b>${b.title}</b><span>${name[b.roomId] ?? b.roomId}</span>`
    bookingsEl.append(li)
  }
}

const minEl = document.getElementById('minSeats')
minEl.addEventListener('change', async () => renderRooms(await api(`/api/rooms?minSeats=${minEl.value}`)))

async function init() {
  const [rooms, bookings] = await Promise.all([api('/api/rooms'), api('/api/bookings')])
  renderRooms(rooms)
  renderBookings(bookings, rooms)
}

init().catch((err) => {
  bookingsEl.textContent = `Laden fehlgeschlagen: ${err.message}`
})
