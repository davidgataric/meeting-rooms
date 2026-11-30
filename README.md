# Raumbuchung

Meeting rooms of the office and today's bookings. No dependencies: Node 20+ only.

```bash
npm start      # http://localhost:3000
npm test       # node --test
```

## API

| Method | Path | Returns |
|---|---|---|
| GET | `/api/rooms` | All rooms (`id`, `name`, `seats`, `floor`); `?minSeats=<n>` keeps rooms with at least `n` seats, `400` unless `n` is a positive whole number |
| GET | `/api/rooms/free?from=<iso>&to=<iso>` | Free rooms: every room with no booking between `from` (inclusive) and `to` (exclusive). `400` when a time is missing or invalid, `422` when `from >= to` |
| GET | `/api/bookings` | Today's bookings, sorted by start; `?room=<id>` filters by room |
| POST | `/api/bookings` | Books a room. JSON body `{ roomId, title, start, end }`; `201` with the booking, `400` for invalid input, `422` when `start >= end`, `409` (with `conflict`) when it overlaps a booking in the same room |

Times are ISO strings in UTC. A booking covers `[start, end)`: it ends at `end`, exclusive, so back-to-back bookings (one ends when the next starts) do not overlap.
Errors are JSON: `{ "error": "<message>" }`.
