import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import seen from '../shared/string-seen.json' with { type: 'json' }

// Live hours, how busy a place is, and rating, from String web search.
export type PlaceInfo = {
  found: boolean; open?: boolean; hours?: string; price?: string; rating?: number; reviews?: number
  busyNow?: string; quietHours?: string; phone?: string; checkedAt: number; stale?: boolean
}
const cache = new Map<string, PlaceInfo>()
const norm = (s: string) => s.toLowerCase().replace(/\bavenue\b/g, 'ave').replace(/\bstreet\b/g, 'st').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()

export function parsePlace(body: any, address: string): PlaceInfo {
  const checkedAt = Date.now()
  const e = body?.entity
  const attr = (l: string) => e?.attributes?.find((a: any) => a.label === l)?.value as string | undefined
  const at = attr('Address')
  // A search can return another shop with a similar name. Keep it only if the street address is the same.
  if (!at || !norm(at).startsWith(norm(address))) return { found: false, checkedAt }
  const raw = attr('Hours')?.split('·').map((x) => x.trim()).filter((x) => !/more hours/i.test(x)) ?? []
  const price = attr('Price per person')?.match(/\$[\d,]+(?:–\$?[\d,]+|\+)?/)?.[0]
  const day = e.busyness?.days?.find((d: any) => d.day === e.busyness.currentDay)
  const calm = day?.hours?.filter((h: any) => h.usualPct > 0 && h.usualPct <= 25 && h.hour >= (e.busyness.currentHour ?? 0)).map((h: any) => h.hour) as number[] | undefined
  return {
    found: true, checkedAt, open: raw[0] ? /^(open|closes soon)/i.test(raw[0]) : undefined, hours: raw.join(' · ') || undefined,
    price, rating: e.rating, reviews: e.reviews, phone: attr('Phone'), busyNow: e.busyness?.live?.text,
    quietHours: calm?.length ? `${((calm[0] + 11) % 12) + 1} ${calm[0] < 12 ? 'am' : 'pm'}` : undefined,
  }
}

// One search at a time, kept for an hour and on disk, so a demo doesn't use up the daily allowance.
const TTL = 60 * 60_000
const FILE = '.data/string.json'
let disk = false
function loadDisk() {
  if (disk) return
  disk = true
  try { for (const [k, v] of Object.entries(JSON.parse(readFileSync(FILE, 'utf8')))) cache.set(k, v as PlaceInfo) } catch { /* first run, or a read-only host */ }
}
function saveDisk() { try { mkdirSync('.data', { recursive: true }); writeFileSync(FILE, JSON.stringify(Object.fromEntries(cache))) } catch { /* read-only host */ } }

// The last answer we did get. Never "open now", only what it said and when.
function lastSeen(id: string): PlaceInfo {
  const kept = cache.get(id)
  if (kept) return { ...kept, stale: true, open: undefined, busyNow: undefined }
  const s = (seen.places as Record<string, Partial<PlaceInfo>>)[id]
  return s ? { ...s, found: true, stale: true, open: undefined, busyNow: undefined, checkedAt: Date.parse(seen.checkedAt) } : { found: false, checkedAt: Date.now() }
}

let queue: Promise<unknown> = Promise.resolve()
let pausedUntil = 0
export async function search(query: string) {
  const key = process.env.STRING_API_KEY
  const r = await fetch('https://request.usestring.ai/v1/search', {
    method: 'POST', headers: { 'content-type': 'application/json', ...(key ? { authorization: `Bearer ${key}` } : {}) }, body: JSON.stringify({ query }), signal: AbortSignal.timeout(20_000),
  })
  const j = await r.json().catch(() => null) as any
  if (!r.ok || j?.error) { if (r.status === 429 || /limit/i.test(String(j?.error))) pausedUntil = Date.now() + 10 * 60_000; throw new Error(`string ${r.status}`) }
  return j
}

export function placeInfo(id: string, name: string, address: string): Promise<PlaceInfo> {
  loadDisk()
  const run = async () => {
    const hit = cache.get(id)
    if (hit && Date.now() - hit.checkedAt < TTL) return hit
    if (Date.now() < pausedUntil) return lastSeen(id)
    try {
      let v = parsePlace(await search(`${name} ${address} Brooklyn`), address)
      if (!v.found) v = parsePlace(await search(`${name} Greenpoint Brooklyn`), address)
      if (!v.found) return lastSeen(id)
      cache.set(id, v); saveDisk()
      return v
    } catch (e) { console.error((e as Error).message); return lastSeen(id) }
  }
  const p = queue.then(run, run)
  queue = p.catch(() => {})
  return p
}
