import { test } from 'node:test'
import assert from 'node:assert/strict'
import { time, toIso, toLocalValue } from '../public/zurich-time.js'

test('toIso reads the input as Swiss time (winter and summer)', () => {
  assert.equal(toIso('2026-12-03T09:00'), '2026-12-03T08:00:00.000Z')
  assert.equal(toIso('2026-07-01T09:00'), '2026-07-01T07:00:00.000Z')
})

test('toIso picks the right offset around the DST switches', () => {
  assert.equal(toIso('2026-03-29T01:30'), '2026-03-29T00:30:00.000Z')
  assert.equal(toIso('2026-03-29T03:30'), '2026-03-29T01:30:00.000Z')
  assert.equal(toIso('2026-10-25T01:30'), '2026-10-24T23:30:00.000Z')
  assert.equal(toIso('2026-10-25T04:00'), '2026-10-25T03:00:00.000Z')
})

test('edge: toIso passes empty or invalid input through unchanged, so the API rejects it with 400', () => {
  for (const input of ['', 'morgen', '2026-12-03', '2026-12-03T9:00', '2026-13-01T09:00', '2026-02-30T09:00', '2026-12-03T24:00']) {
    assert.equal(toIso(input), input)
  }
})

test('toLocalValue and time show an instant in Swiss time', () => {
  assert.equal(toLocalValue(new Date('2026-12-03T08:00:00Z')), '2026-12-03T09:00')
  assert.equal(toLocalValue(new Date(toIso('2026-07-01T09:00'))), '2026-07-01T09:00')
  assert.equal(time('2026-07-01T07:00:00Z'), '09:00')
})
