import { place } from '../shared/data.ts'
import { page } from './web.ts'

// Open tables on Resy, read by String's browser. Bilt shows Resy times but can't book them in an app,
// and on the hosted site Bilt sign-in doesn't work at all, so this is how Lantern sees those tables.
export type Table = { time: string; at: string; seating: string | null }
export type Tables = { placeId: string; date: string; party: number; tables: Table[]; url: string; checkedAt: number; error?: string }

const TIME = /^(\d{1,2}):(\d\d) ([AP]M)$/
const at = (t: string) => { const [, h, m, ap] = TIME.exec(t)!; return `${String((Number(h) % 12) + (ap === 'PM' ? 12 : 0)).padStart(2, '0')}:${m}` }

/** Each bookable time on Resy is a line with the time, then a line with the seating ("Dining Room"). */
export function parseResy(md: string): Table[] {
  const lines = md.split('\n').map((l) => l.trim()).filter(Boolean)
  const out: Table[] = [], seen = new Set<string>()
  for (let i = 0; i < lines.length; i++) {
    if (!TIME.test(lines[i])) continue
    const next = lines[i + 1] ?? ''
    const seating = next && !TIME.test(next) && next.length < 40 && !/^notify$/i.test(next) && !next.startsWith('#') ? next : null
    const key = lines[i] + '|' + (seating ?? '')
    if (!seen.has(key)) { seen.add(key); out.push({ time: lines[i], at: at(lines[i]), seating }) }
  }
  return out.sort((a, b) => a.at.localeCompare(b.at))
}

export const resyUrl = (slug: string, date: string, party: number) => `https://resy.com/cities/new-york-ny/venues/${slug}?date=${date}&seats=${party}`

const cache = new Map<string, Tables>()
const TTL = 3 * 60_000

export async function tables(placeId: string, date: string, party: number): Promise<Tables> {
  const p = place(placeId)
  if (!p?.resy) throw new Error('not on resy')
  const key = `${placeId}|${date}|${party}`, hit = cache.get(key)
  if (hit && Date.now() - hit.checkedAt < TTL) return hit
  const url = resyUrl(p.resy, date, party)
  try {
    const { text } = await page(url, { render: true })
    if (!/Guests|Reserve|Resy/i.test(text)) throw new Error('page did not load')
    const v: Tables = { placeId, date, party, tables: parseResy(text), url, checkedAt: Date.now() }
    cache.set(key, v)
    if (cache.size > 300) cache.delete(cache.keys().next().value!)
    return v
  } catch (e) {
    return { placeId, date, party, tables: [], url, checkedAt: Date.now(), error: (e as Error).message }
  }
}
