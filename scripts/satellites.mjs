// Refreshes src/satellites.json from CelesTrak's public catalogue. Names are deliberately not stored.
import { readFile, writeFile } from 'node:fs/promises'

const seen = new Map()
const local = process.argv[2] // optional folder of already downloaded group files
for (const group of ['resource', 'weather', 'science', 'stations']) {
  let list
  if (local) list = JSON.parse(await readFile(`${local}/${group}.json`, 'utf8'))
  else {
    const res = await fetch(`https://celestrak.org/NORAD/elements/gp.php?GROUP=${group}&FORMAT=json`)
    if (!res.ok) throw new Error(`CelesTrak refused "${group}" (${res.status}). It limits repeat downloads: try again in two hours.`)
    list = await res.json()
  }
  for (const s of list) seen.set(s.NORAD_CAT_ID, s)
}
const low = [...seen.values()].filter((s) => s.MEAN_MOTION > 11 && s.ECCENTRICITY < 0.05)
if (low.length < 100) throw new Error(`Only ${low.length} satellites received, keeping the old file.`)
const rows = low.map((s) => [Date.parse(s.EPOCH + 'Z'), s.MEAN_MOTION, s.ECCENTRICITY, s.INCLINATION, s.RA_OF_ASC_NODE, s.ARG_OF_PERICENTER, s.MEAN_ANOMALY])
await writeFile(new URL('../src/satellites.json', import.meta.url), JSON.stringify(rows).replaceAll('],[', '],\n['))
console.log(`${rows.length} satellites saved`)
