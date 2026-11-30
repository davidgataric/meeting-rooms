/** Swiss time (Europe/Zurich) on the page, UTC in the API. No dependencies: runs in the browser and in Node. */

export const ZONE = 'Europe/Zurich'

/** hh:mm in Swiss time of an ISO instant. */
export const time = (iso) => new Date(iso).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit', timeZone: ZONE })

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
export function toLocalValue(date) {
  const p = Object.fromEntries(zoneParts.formatToParts(date).map((x) => [x.type, x.value]))
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`
}

/** Offset of Swiss time from UTC at a (minute-aligned) instant, in ms. */
const zoneOffset = (ms) => Date.parse(`${toLocalValue(new Date(ms))}:00Z`) - ms

/**
 * datetime-local value (no zone) read as Swiss time and converted to a UTC ISO string for the API.
 * Empty or malformed input is returned unchanged, so the API answers with its 400 message.
 * The second pass picks the right offset when the guess lands on the other side of a DST switch.
 */
export function toIso(local) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) return local
  const wall = Date.parse(`${local}:00Z`)
  if (Number.isNaN(wall) || new Date(wall).toISOString().slice(0, 16) !== local) return local
  let utc = wall - zoneOffset(wall)
  utc = wall - zoneOffset(utc)
  return new Date(utc).toISOString()
}
