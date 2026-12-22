import test from 'node:test'
import assert from 'node:assert/strict'
import { orbit, position } from './orbit.js'

test('matches an SGP4 reference position to within 30 km', () => {
  const station = orbit([1797894407796, 15.49944934, 0.00068542, 51.6326, 90.7088, 153.8566, 206.277])
  const [x, y, z] = position(station, Date.parse('2026-12-22T06:30:00Z')).map((v) => v * 6378.137)
  assert.ok(Math.hypot(x - 4189.892, -z - 966.022, y + 5270.808) < 30)
})
