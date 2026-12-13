import { PLACES, place } from '../shared/data.ts'
import seen from '../shared/bilt-seen.json' with { type: 'json' }
import * as bilt from './bilt.ts'

// What Bilt itself says about each place: its listing, rating and offers. This is the merchant's
// public listing, not anyone's account, so a copy is kept for the hosted site, which can't sign in.
export type BiltPlace = { placeId: string; cuisine: string | null; rating: number | null; priceRange: string | null; about: string | null; partner: boolean; perks: string[]; url: string | null; checkedAt: string; live: boolean }

const clean = (s: unknown) => typeof s === 'string' && s.trim() ? s.replace(/\s+/g, ' ').trim() : null
// Bilt's offer text arrives with template bits left in ("3 bilt_pointsBilt Points"). Say it plainly.
const perk = (t: string) => {
  const x = t.match(/earn (\d+)\s*(?:x|bilt_points)/i) ?? t.match(/earn (\d+)x points/i)
  if (x) return `${x[1]}x Bilt points when you eat here`
  if (/mobile checkout/i.test(t)) return 'Pay with Bilt points at the table'
  return /bilt_points/.test(t) ? null : t
}
const httpsBilt = (s: unknown) => { const m = typeof s === 'string' ? s.match(/\((https:\/\/www\.bilt\.com\/[^)\s]+)\)/) : null; return m ? m[1] : null }

export async function readListing(id: string): Promise<BiltPlace | null> {
  const p = place(id)
  if (!p?.biltId) return null
  const r = await bilt.tool<any>('get_restaurant_by_name', { name: p.name.replace('’', "'"), location_name: 'Greenpoint, Brooklyn' }, { ttl: 6 * 60 * 60_000 })
  const m = ((r.data?.merchants ?? []) as any[]).find((x) => x.merchant_catalog_id === p.biltId)
  if (!m) return null
  const perks = [...new Set(((m.offers ?? []) as any[]).filter((o) => o.value_type !== 'BENEFIT_ACCESS').map((o) => perk(clean(o.benefit_description) ?? clean(o.text) ?? '')).filter(Boolean))] as string[]
  return { placeId: id, cuisine: clean(m.cuisine), rating: typeof m.rating === 'number' ? m.rating : null, priceRange: clean(m.price_range), about: clean(m.description)?.slice(0, 400) ?? null, partner: m.is_dining_partner === true, perks, url: httpsBilt(m.markdown_link), checkedAt: new Date().toISOString(), live: true }
}

/** Live when signed in to Bilt here, else the saved copy. */
export async function listing(id: string, live: boolean): Promise<BiltPlace | null> {
  if (live) { try { const v = await readListing(id); if (v) return v } catch { /* fall back */ } }
  const s = (seen.places as Record<string, Omit<BiltPlace, 'placeId' | 'checkedAt' | 'live'>>)[id]
  return s ? { placeId: id, ...s, checkedAt: seen.checkedAt, live: false } : null
}

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ’']/g, '').toLowerCase()
/** Your tables, as Bilt has them. Only upcoming confirmed ones, matched to our places by name. */
export async function myTables() {
  const r = await bilt.tool<any>('get_latest_reservations', {}, { ttl: 30_000 })
  const now = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York', dateStyle: 'short', timeStyle: 'short' }).format(new Date()).replace(' ', 'T')
  return ((r.data?.reservations ?? []) as any[])
    .filter((x) => x.status === 'CONFIRMED' && `${x.reservation_date}T${x.reservation_time}` >= now)
    .map((x) => ({
      reservationId: String(x.reservation_id), name: String(x.restaurant_name ?? ''), date: String(x.reservation_date), time: String(x.reservation_time).slice(0, 5), party: Number(x.party_size) || null,
      platform: x.platform ?? null, cancelBy: x.cancellation_cut_off_time ?? null, placeId: PLACES.find((p) => norm(x.restaurant_name ?? '').startsWith(norm(p.name)))?.id ?? null,
    }))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
}

/** This Rent Day's member experiences from Bilt. */
export async function rentDay() {
  const r = await bilt.tool<any>('get_rent_day_offers_info', {}, { ttl: 30 * 60_000 })
  return ((r.data?.offers ?? []) as any[]).filter((o) => o.web_link && o.benefit_title).slice(0, 4).map((o) => ({
    title: clean(o.benefit_title), where: clean(o.merchant_name), about: clean(o.description), cost: clean(o.featured_inline_description), ends: o.view_end_time ?? null, url: String(o.web_link).startsWith('https://www.bilt.com/') ? o.web_link : null,
  }))
}
