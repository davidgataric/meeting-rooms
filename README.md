# Raumbuchung

Meeting rooms of the office and today's bookings. No dependencies: Node 20+ only.

```bash
npm start      # http://localhost:3000
npm test       # node --test
```

## API

| Method | Path | Returns |
|---|---|---|
| GET | `/api/rooms` | All rooms (`id`, `name`, `seats`, `floor`) |
| GET | `/api/bookings` | Today's bookings, sorted by start; `?room=<id>` filters by room |

Times are ISO strings in UTC. A booking covers `[start, end)`: it ends at `end`, exclusive.
