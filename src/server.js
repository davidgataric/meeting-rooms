import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { bookingsOf, cancelBooking, createBooking, freeRooms, listBookings, listRooms, parsePeriod, roomsWithAtLeastSeats } from './rooms.js'

const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url))
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' }

function json(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json' })
  res.end(JSON.stringify(body))
}

const MAX_BODY = 10_000

async function readJson(req) {
  let raw = ''
  for await (const chunk of req) {
    raw += chunk
    if (raw.length > MAX_BODY) throw new Error('Anfrage ist zu gross.')
  }
  try {
    const body = JSON.parse(raw)
    if (body && typeof body === 'object' && !Array.isArray(body)) return body
  } catch {}
  throw new Error('Anfrage ist kein gültiges JSON-Objekt.')
}

async function postBooking(req, res) {
  let body
  try {
    body = await readJson(req)
  } catch (err) {
    return json(res, 400, { error: err.message })
  }
  const result = createBooking(body)
  if (result.booking) return json(res, 201, result.booking)
  json(res, result.status, result.conflict ? { error: result.error, conflict: result.conflict } : { error: result.error })
}

/** The API: returns true when it answered the request. */
export function handleApi(req, res, url) {
  if (req.method === 'GET' && url.pathname === '/api/rooms') {
    const min = url.searchParams.get('minSeats')
    if (min === null) json(res, 200, listRooms())
    else if (!/^[1-9]\d*$/.test(min)) json(res, 400, { error: 'minSeats muss eine positive ganze Zahl sein (z. B. 4).' })
    else json(res, 200, roomsWithAtLeastSeats(Number(min)))
    return true
  }
  if (req.method === 'GET' && url.pathname === '/api/rooms/free') {
    const period = parsePeriod(url.searchParams.get('from'), url.searchParams.get('to'))
    if (period.error) json(res, period.status, { error: period.error })
    else json(res, 200, freeRooms(period.start, period.end))
    return true
  }
  if (req.method === 'POST' && url.pathname === '/api/bookings') {
    void postBooking(req, res)
    return true
  }
  if (req.method === 'GET' && url.pathname === '/api/bookings') {
    const room = url.searchParams.get('room')
    json(res, 200, room ? bookingsOf(room) : listBookings())
    return true
  }
  const del = req.method === 'DELETE' && url.pathname.match(/^\/api\/bookings\/([^/]+)$/)
  if (del) {
    cancelBooking(decodeURIComponent(del[1]))
    res.writeHead(204)
    res.end()
    return true
  }
  if (url.pathname.startsWith('/api/')) {
    json(res, 404, { error: 'Not found' })
    return true
  }
  return false
}

async function serveStatic(res, pathname) {
  const file = normalize(join(PUBLIC, pathname === '/' ? 'index.html' : pathname))
  if (!file.startsWith(PUBLIC)) return json(res, 403, { error: 'Forbidden' })
  try {
    const body = await readFile(file)
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
    res.end(body)
  } catch {
    json(res, 404, { error: 'Not found' })
  }
}

export function createApp() {
  return createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost')
    if (!handleApi(req, res, url)) void serveStatic(res, url.pathname)
  })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 3000)
  createApp().listen(port, () => console.log(`Room booking on http://localhost:${port}`))
}
