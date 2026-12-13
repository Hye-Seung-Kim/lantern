// Refresh shared/string-seen.json, the hours the app shows when String can't answer.
// Run it the morning of a demo, so the saved hours match the day: npm run snapshot
import { writeFileSync } from 'node:fs'
import { PLACES } from '../shared/data.ts'
import { parsePlace, search } from '../server/string.ts'
import seen from '../shared/string-seen.json' with { type: 'json' }

const places: Record<string, unknown> = { ...seen.places }
let fresh = 0
for (const p of PLACES) {
  try {
    let v = parsePlace(await search(`${p.name} ${p.address} Brooklyn`), p.address)
    if (!v.found) v = parsePlace(await search(`${p.name} Greenpoint Brooklyn`), p.address)
    if (!v.found) { console.log(`${p.id}: not found, kept the old one`); continue }
    places[p.id] = { hours: v.hours, price: v.price, rating: v.rating, reviews: v.reviews }
    fresh++; console.log(`${p.id}: ${v.hours}`)
  } catch (e) { console.log(`${p.id}: ${(e as Error).message}, kept the old one`) }
}
const checkedAt = new Date().toISOString()
writeFileSync('shared/string-seen.json', JSON.stringify({ checkedAt, places }, null, 2) + '\n')
console.log(`${fresh}/${PLACES.length} fresh. Saved at ${checkedAt}.`)
