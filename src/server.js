import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { bookingsOf, listBookings, listRooms, roomsWithSeats } from './rooms.js'

const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url))
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' }

function json(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json' })
  res.end(JSON.stringify(body))
}

/** The API: returns true when it answered the request. */
export function handleApi(req, res, url) {
  if (req.method === 'GET' && url.pathname === '/api/rooms') {
    const min = url.searchParams.get('minSeats')
    json(res, 200, min ? roomsWithSeats(Number(min)) : listRooms())
    return true
  }
  if (req.method === 'GET' && url.pathname === '/api/bookings') {
    const room = url.searchParams.get('room')
    json(res, 200, room ? bookingsOf(room) : listBookings())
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
