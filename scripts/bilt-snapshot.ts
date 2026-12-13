// Save each place's public Bilt listing to shared/bilt-seen.json, so the hosted site can show it.
// Needs a Bilt sign-in on this machine (npm run dev, Connect Bilt). Run: npm run bilt-snapshot
import { writeFileSync } from 'node:fs'
import { PLACES } from '../shared/data.ts'
import { readListing } from '../server/bilt-places.ts'

const places: Record<string, unknown> = {}
for (const p of PLACES.filter((x) => x.biltId)) {
  const v = await readListing(p.id).catch((e) => { console.log(p.id, (e as Error).message); return null })
  if (!v) { console.log(`${p.id}: no listing`); continue }
  const { placeId, checkedAt, live, ...keep } = v
  places[p.id] = keep; console.log(`${p.id}: ${v.cuisine} ${v.rating} ${v.priceRange} partner=${v.partner} perks=${v.perks.length}`)
}
const checkedAt = new Date().toISOString()
writeFileSync('shared/bilt-seen.json', JSON.stringify({ checkedAt, places }, null, 2) + '\n')
console.log(`${Object.keys(places).length} saved at ${checkedAt}`)
process.exit(0)
