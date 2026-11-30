const roomsEl = document.getElementById('rooms')
const bookingsEl = document.getElementById('bookings')
const periodEl = document.getElementById('period')
const fromEl = document.getElementById('from')
const toEl = document.getElementById('to')
const titleEl = document.getElementById('title')
const freeEl = document.getElementById('free')
const messageEl = document.getElementById('message')

const ZONE = 'Europe/Zurich'

const time = (iso) => new Date(iso).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit', timeZone: ZONE })

let rooms = []

async function api(path, options) {
  const res = await fetch(path, options)
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(body.error ?? `${res.status} ${res.statusText}`)
  return body
}

/** Builds an element with text children, so booking titles are never parsed as HTML. */
function el(tag, attrs = {}, ...children) {
  const node = Object.assign(document.createElement(tag), attrs)
  node.append(...children)
  return node
}

function say(text, kind = '') {
  messageEl.textContent = text
  messageEl.className = `message ${kind}`
}

function renderRooms() {
  roomsEl.replaceChildren(...rooms.map((r) => el('li', {}, el('b', {}, r.name), el('span', {}, `${r.seats} Plätze · Stock ${r.floor}`))))
}

function renderBookings(bookings) {
  const name = Object.fromEntries(rooms.map((r) => [r.id, r.name]))
  bookingsEl.replaceChildren(
    ...bookings.map((b) =>
      el('li', {}, el('span', { className: 't' }, `${time(b.start)}–${time(b.end)}`), el('b', {}, b.title), el('span', {}, name[b.roomId] ?? b.roomId)),
    ),
  )
}

async function loadBookings() {
  renderBookings(await api('/api/bookings'))
}

const zoneParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** Swiss wall-clock time of an instant, as a datetime-local value (YYYY-MM-DDTHH:mm). */
function toLocalValue(date) {
  const p = Object.fromEntries(zoneParts.formatToParts(date).map((x) => [x.type, x.value]))
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`
}

/** Offset of Swiss time from UTC at a (minute-aligned) instant, in ms. */
const zoneOffset = (ms) => Date.parse(`${toLocalValue(new Date(ms))}:00Z`) - ms

/**
 * datetime-local value (no zone) read as Swiss time and converted to a UTC ISO string for the API.
 * The second pass picks the right offset when the guess lands on the other side of a DST switch.
 */
function toIso(local) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) return local
  const wall = Date.parse(`${local}:00Z`)
  if (Number.isNaN(wall)) return local
  let utc = wall - zoneOffset(wall)
  utc = wall - zoneOffset(utc)
  return new Date(utc).toISOString()
}

function currentPeriod() {
  return { from: toIso(fromEl.value), to: toIso(toEl.value) }
}

function renderFree(free, period) {
  if (!free.length) {
    freeEl.replaceChildren()
    return say('Kein Raum ist in diesem Zeitraum frei.')
  }
  say(`${free.length} ${free.length === 1 ? 'Raum ist' : 'Räume sind'} frei von ${time(period.from)} bis ${time(period.to)}.`)
  freeEl.replaceChildren(
    ...free.map((r) => {
      const button = el('button', { type: 'button', textContent: 'Buchen' })
      button.addEventListener('click', () => book(r, period, button))
      return el('li', {}, el('b', {}, r.name), el('span', {}, `${r.seats} Plätze · Stock ${r.floor}`), button)
    }),
  )
}

async function findFree() {
  const period = currentPeriod()
  const query = new URLSearchParams(period)
  try {
    renderFree(await api(`/api/rooms/free?${query}`), period)
  } catch (err) {
    freeEl.replaceChildren()
    say(err.message, 'error')
  }
}

async function book(room, period, button) {
  button.disabled = true
  const title = titleEl.value.trim() || 'Sitzung'
  try {
    await api('/api/bookings', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ roomId: room.id, title, start: period.from, end: period.to }),
    })
    await loadBookings()
    await findFree()
    say(`${room.name} ist gebucht: ${title}, ${time(period.from)}–${time(period.to)}.`, 'ok')
  } catch (err) {
    button.disabled = false
    say(err.message, 'error')
  }
}

function defaultPeriod(now = new Date()) {
  const start = new Date(now)
  start.setUTCMinutes(0, 0, 0)
  start.setUTCHours(start.getUTCHours() + 1)
  fromEl.value = toLocalValue(start)
  toEl.value = toLocalValue(new Date(start.getTime() + 60 * 60 * 1000))
}

periodEl.addEventListener('submit', (event) => {
  event.preventDefault()
  void findFree()
})

async function init() {
  defaultPeriod()
  rooms = await api('/api/rooms')
  renderRooms()
  await loadBookings()
}

init().catch((err) => {
  bookingsEl.textContent = `Laden fehlgeschlagen: ${err.message}`
})
