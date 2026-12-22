// Where a satellite is, from its published orbital elements.
// shortcut: Kepler + J2, no drag. Refresh the snapshot with `npm run satellites`; use SGP4 if exact positions ever matter.
const MU = 398600.4418, R = 6378.137, J2 = 1.08262668e-3, TAU = Math.PI * 2

// [epoch ms, mean motion rev/day, eccentricity, then degrees: inclination, node, perigee, mean anomaly]
export function orbit([epoch, revs, e, i, node, peri, anomaly]) {
  const d = Math.PI / 180, n = (revs * TAU) / 86400, a = Math.cbrt(MU / (n * n)), inc = i * d
  const k = 1.5 * J2 * (R / (a * (1 - e * e))) ** 2 * n
  return { epoch, n, a, e, inc, node: node * d, peri: peri * d, m: anomaly * d, dNode: -k * Math.cos(inc), dPeri: k * (2 - 2.5 * Math.sin(inc) ** 2) }
}

export const meanAnomaly = (o, ms) => o.m + (o.n * (ms - o.epoch)) / 1000

// Inertial position in Earth radii, written as three.js x, y (north), z.
export function position(o, ms, out = [], at = 0, m = meanAnomaly(o, ms)) {
  const t = (ms - o.epoch) / 1000
  let E = m
  for (let k = 0; k < 5; k++) E -= (E - o.e * Math.sin(E) - m) / (1 - o.e * Math.cos(E))
  const px = (o.a / R) * (Math.cos(E) - o.e), py = (o.a / R) * Math.sqrt(1 - o.e * o.e) * Math.sin(E)
  const w = o.peri + o.dPeri * t, O = o.node + o.dNode * t
  const u = px * Math.cos(w) - py * Math.sin(w), v = px * Math.sin(w) + py * Math.cos(w)
  out[at] = u * Math.cos(O) - v * Math.cos(o.inc) * Math.sin(O)
  out[at + 1] = v * Math.sin(o.inc)
  out[at + 2] = -(u * Math.sin(O) + v * Math.cos(o.inc) * Math.cos(O))
  return out
}

// Earth's rotation angle (Greenwich sidereal time), radians.
export const sidereal = (ms) => ((280.46061837 + 360.98564736629 * (ms / 86400000 - 10957.5)) % 360) * (Math.PI / 180)
