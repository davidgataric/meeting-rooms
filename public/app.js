import { time, toIso, toLocalValue } from './zurich-time.js'

const roomsEl = document.getElementById('rooms')
const bookingsEl = document.getElementById('bookings')
const periodEl = document.getElementById('period')
const fromEl = document.getElementById('from')
const toEl = document.getElementById('to')
const titleEl = document.getElementById('title')
const freeEl = document.getElementById('free')
const messageEl = document.getElementById('message')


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

function renderRooms(list = rooms) {
  roomsEl.replaceChildren(...list.map((r) => el('li', {}, el('b', {}, r.name), el('span', {}, `${r.seats} Plätze · Stock ${r.floor}`))))
}

function renderBookings(bookings) {
  const name = Object.fromEntries(rooms.map((r) => [r.id, r.name]))
  bookingsEl.replaceChildren(
    ...bookings.map((b) =>
      el('li', {}, el('span', { className: 't' }, `${time(b.start)}–${time(b.end)}`), el('b', {}, b.title), el('span', {}, name[b.roomId] ?? b.roomId), cancelButton(b)),
    ),
  )
}

function cancelButton(b) {
  const btn = el('button', { type: 'button', className: 'cancel' }, 'Stornieren')
  btn.addEventListener('click', async () => {
    await fetch(`/api/bookings/${encodeURIComponent(b.id)}`, { method: 'DELETE' })
    await loadBookings()
  })
  return btn
}

async function loadBookings() {
  renderBookings(await api('/api/bookings'))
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

const minEl = document.getElementById('minSeats')
minEl.addEventListener('input', async () => {
  const min = minEl.value.trim()
  if (min === '') return renderRooms(await api('/api/rooms'))
  if (!/^[1-9]\d*$/.test(min)) return
  renderRooms(await api(`/api/rooms?minSeats=${min}`))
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
