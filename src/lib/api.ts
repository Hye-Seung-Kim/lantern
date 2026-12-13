import { useEffect, useState } from 'react'

export class ApiError extends Error { code?: string; data: any; constructor(m: string, d: any) { super(m); this.code = d?.code; this.data = d } }
export async function api<T = any>(path: string, body?: unknown): Promise<T> {
  let r: Response
  try { r = await fetch(`/api${path}`, body === undefined ? undefined : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) }
  catch { throw new ApiError('You’re offline. Try again.', { code: 'offline' }) }
  const j = await r.json().catch(() => null)
  if (!r.ok || !j) throw new ApiError(j?.error ?? 'That didn’t work. Try again.', j)
  return j
}
/** undefined while loading, then data or error. */
export function useApi<T = any>(path: string | null) {
  const [st, setSt] = useState<{ path: string | null; data?: T; error?: ApiError }>({ path: null })
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!path) return
    let on = true
    api<T>(path).then((data) => on && setSt({ path, data }), (error) => on && setSt({ path, error }))
    return () => { on = false }
  }, [path, n])
  const cur = st.path === path ? st : { data: undefined, error: undefined }
  return { data: cur.data, error: cur.error, loading: !!path && !cur.data && !cur.error, retry: () => { setSt({ path: null }); setN((x) => x + 1) } }
}

export type PlaceInfo = { found: boolean; open?: boolean; hours?: string; price?: string; rating?: number; reviews?: number; busyNow?: string; quietHours?: string; stale?: boolean; checkedAt: number }
export type Status = { available: boolean; signedIn: boolean; checkout: boolean }
export type Summary = { tier: string | null; points: number | null; biltCash: number | null; lease: { neighborhood: string | null; city: string | null } | false | null; hasCard: boolean | null }
export type BiltPlace = { placeId: string; cuisine: string | null; rating: number | null; priceRange: string | null; about: string | null; partner: boolean; perks: string[]; url: string | null; checkedAt: string; live: boolean }
export type BiltTable = { reservationId: string; name: string; date: string; time: string; party: number | null; platform: string | null; cancelBy: string | null; placeId: string | null }
export type RentDay = { title: string; where: string | null; about: string | null; cost: string | null; ends: string | null; url: string | null }
export const hhmm = (t: string) => new Date(`2000-01-01T${t.slice(0, 5)}:00`).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
export type MenuPrice = { placeId: string; item: string; cents: number; checkedAt: number; live: boolean; source: string | null; sig: string; note?: string }
export type Table = { time: string; at: string; seating: string | null }
export type Tables = { placeId: string; date: string; party: number; tables: Table[]; url: string; checkedAt: number; error?: string }
export const clockAt = (t: number) => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
export type Slot = { time: string; raw: string; date: string; inApp: boolean; url: string | null }

// Hours are shared by many screens, so ask once per page load.
const infos = new Map<string, Promise<PlaceInfo>>()
export function usePlaceInfo(id?: string) {
  const [v, setV] = useState<{ id?: string; info: PlaceInfo | null }>({ info: null })
  useEffect(() => {
    if (!id) return
    let on = true
    if (!infos.has(id)) { const p = api<PlaceInfo>(`/place/${id}`); infos.set(id, p); p.catch(() => infos.delete(id)) }
    infos.get(id)!.then((info) => on && setV({ id, info }), () => on && setV({ id, info: { found: false, checkedAt: 0 } }))
    return () => { on = false }
  }, [id])
  return v.id === id ? v.info : null
}
export const closes = (i: PlaceInfo) => i.hours?.match(/closes ([\d:]+ [AP]M)/i)?.[1].toLowerCase()
export function hoursLine(i: PlaceInfo | null) {
  if (!i) return 'Checking hours'
  if (!i.found || !i.hours) return 'Hours not found'
  const c = closes(i)
  if (i.open === false) return i.hours.replace(/^(\w)/, (x) => x.toUpperCase())
  return i.open ? (c ? `Open until ${c}` : 'Open now') : c ? `Closes ${c}` : i.hours
}
export const seenAt = (i: PlaceInfo) => `Checked ${new Date(i.checkedAt).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' })} via String`

const tz = 'America/New_York'
export const ymd = (d: Date) => new Intl.DateTimeFormat('sv-SE', { timeZone: tz, dateStyle: 'short' }).format(d)
export const dayOffset = (n: number) => ymd(new Date(Date.now() + n * 86_400_000))
export const longDay = (s: string) => new Date(`${s}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
export const shortDay = (s: string) => new Date(`${s}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
export const when = (t: number) => { const d = Math.round((new Date(ymd(new Date()) + 'T12:00').getTime() - new Date(ymd(new Date(t)) + 'T12:00').getTime()) / 86_400_000); return d <= 0 ? 'Today' : d === 1 ? 'Yesterday' : d < 7 ? new Date(t).toLocaleDateString('en-US', { weekday: 'short' }) : new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) }

export const HOME = { lat: 40.7313, lng: -73.9544 } // Greenpoint Ave station, the middle of the hood
export const metres = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => { const k = Math.PI / 180, x = (b.lng - a.lng) * k * Math.cos((a.lat + b.lat) / 2 * k), y = (b.lat - a.lat) * k; return Math.hypot(x, y) * 6_371_000 }
/** Street walking runs about 1.3 times the straight line, at 80 m a minute. */
export const walk = (p: { lat: number; lng: number }, from = HOME) => Math.max(1, Math.round(metres(from, p) * 1.3 / 80))
export const money = (c: number) => `$${(c / 100).toFixed(2)}`
