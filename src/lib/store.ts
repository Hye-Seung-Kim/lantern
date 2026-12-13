import { useSyncExternalStore } from 'react'
import { LOCALS, PLACES, local, type Place } from '../../shared/data.ts'

export type Visit = { id: string; placeId: string; at: number; via: 'bilt' | 'manual' }
export type Booking = { id: string; placeId: string; date: string; time: string; party: number; status: 'confirmed' | 'self'; confirmation?: string | null; reservationId?: string | null; tell: boolean }
/** A table we keep checking on Resy through String until one opens. */
export type Watch = { id: string; placeId: string; date: string; party: number; win: Win; status: 'watching' | 'found' | 'ended'; checks: number; last?: number; found?: string; url: string; at: number }
export type Win = 'any' | 'early' | 'dinner' | 'late'
export type Msg = { id: string; me?: boolean; text?: string; placeId?: string; at: number }
export type State = {
  v: 1; onboarded: boolean; sample: boolean; name: string; joinedAt: number
  hoodFrom: 'lease' | 'location' | 'picked' | null; location: boolean; cats: string[]; vibes: string[]; note: string; tags: string[]
  matches: { id: string; reason: string }[]; agreed: boolean; chats: Record<string, Msg[]>; unread: string[]; muted: string[]; blocked: string[]
  saved: string[]; visits: Visit[]; bookings: Booking[]; feedback: Record<string, string>; nudges: 'once' | 'twice' | 'off'
  data: { lease: boolean; card: boolean; taste: boolean }; publicOnly: boolean
  lamp: { on: boolean; shares: string[]; taste: string; pace: number; breakOn: boolean; accepted: string[]; passed: string[]; swap: boolean }
  joined: string[]; watches: Watch[]
}
const KEY = 'lantern:v1'
const fresh = (): State => ({
  v: 1, onboarded: false, sample: false, name: '', joinedAt: Date.now(), hoodFrom: null, location: false, cats: [], vibes: [], note: '', tags: [],
  matches: [], agreed: false, chats: {}, unread: [], muted: [], blocked: [], saved: [], visits: [], bookings: [], feedback: {}, nudges: 'off',
  data: { lease: true, card: true, taste: true }, publicOnly: true,
  lamp: { on: false, shares: [], taste: '', pace: 3, breakOn: false, accepted: [], passed: [], swap: false }, joined: [], watches: [],
})
let state: State = (() => {
  try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return s?.v === 1 ? { ...fresh(), ...s } : fresh() } catch { return fresh() }
})()
const subs = new Set<() => void>()
export const get = () => state
export function set(patch: Partial<State> | ((s: State) => Partial<State>)) {
  state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) }
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* private mode */ }
  subs.forEach((f) => f())
}
addEventListener('storage', (e) => { if (e.key === KEY && e.newValue) { state = JSON.parse(e.newValue); subs.forEach((f) => f()) } })
export const useStore = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, get)
export const reset = () => set(fresh())
export const uid = () => Math.random().toString(36).slice(2, 10)

// ---- What the state means ----
export const NEED = 3
export const count = (s: State, id: string) => s.visits.filter((v) => v.placeId === id).length
export const isRegular = (s: State, id: string) => count(s, id) >= NEED
export const litPlaces = (s: State) => PLACES.filter((p) => isRegular(s, p.id))
export const visitedPlaces = (s: State) => PLACES.filter((p) => count(s, p.id) > 0)
/** Each place is worth up to 3 visits. Explored is the share of those visits done across the hood. */
export const explored = (s: State) => Math.round(PLACES.reduce((n, p) => n + Math.min(count(s, p.id), NEED), 0) / (PLACES.length * NEED) * 100)
export const nextUp = (s: State) => visitedPlaces(s).filter((p) => !isRegular(s, p.id)).sort((a, b) => count(s, b.id) - count(s, a.id))[0]
export const matchesOf = (s: State) => s.matches.filter((m) => !s.blocked.includes(m.id)).map((m) => ({ ...m, l: local(m.id)! })).filter((m) => m.l)
export const greeted = (s: State) => Object.keys(s.chats).filter((id) => s.chats[id].length && !s.blocked.includes(id))
/** Who pointed you here: someone who sent this place, else a match who picks it. */
export function via(s: State, placeId: string) {
  const sent = greeted(s).find((id) => s.chats[id].some((m) => m.placeId === placeId))
  return local(sent) ?? matchesOf(s).find((m) => m.l.picks.includes(placeId))?.l ?? LOCALS.find((l) => l.picks.includes(placeId) && !s.blocked.includes(l.id)) ?? LOCALS.find((l) => l.spots.includes(placeId))!
}
export function mapPlaces(s: State): Place[] {
  const ids = new Set([...s.visits.map((v) => v.placeId), ...s.saved, ...Object.entries(s.chats).filter(([k]) => !s.blocked.includes(k)).flatMap(([, c]) => c.flatMap((m) => m.placeId ?? []))])
  return PLACES.filter((p) => ids.has(p.id))
}
export function addVisit(v: Omit<Visit, 'at'> & { at?: number }) {
  if (state.visits.some((x) => x.id === v.id)) return false
  set((s) => ({ visits: [...s.visits, { at: Date.now(), ...v }], saved: s.saved.filter((x) => x !== v.placeId) }))
  return true
}
export const sameDay = (a: number, b = Date.now()) => new Date(a).toDateString() === new Date(b).toDateString()
export function say(who: string, m: Omit<Msg, 'id' | 'at'>) {
  set((s) => ({ chats: { ...s.chats, [who]: [...(s.chats[who] ?? []), { id: uid(), at: Date.now(), ...m }] }, unread: m.me || location.pathname === `/hellos/${who}` ? s.unread : [...new Set([...s.unread, who])] }))
}

/** A three-week history so the later screens can be shown. Always labelled as sample in the UI. */
export function loadSample() {
  const day = 86_400_000, now = Date.now(), mk = (placeId: string, d: number, via: 'bilt' | 'manual' = 'bilt'): Visit => ({ id: uid(), placeId, at: now - d * day, via })
  const msg = (text: string, d: number, me?: boolean, placeId?: string): Msg => ({ id: uid(), at: now - d * day, text, me, placeId })
  set({
    ...fresh(), onboarded: true, sample: true, name: 'Hyejin', joinedAt: now - 21 * day, hoodFrom: 'picked', agreed: true, nudges: 'twice',
    cats: ['Cafés', 'Bars', 'Books'], vibes: ['Quiet', 'Cozy', 'Solo friendly'], tags: ['Quiet cafés', 'Bars', 'Books', 'Cozy', 'Solo friendly', 'Jazz'],
    matches: [{ id: 'mina', reason: 'You both love quiet cafés' }, { id: 'ana', reason: 'Books and solo tables' }, { id: 'theo', reason: 'Jazz nights near Franklin St' }],
    visits: [mk('le-gamin', 20), mk('word', 18), mk('le-gamin', 15), mk('chez-ma-tante', 13), mk('word', 11, 'manual'), mk('retro-polish', 10), mk('le-gamin', 8), mk('chez-ma-tante', 7), mk('eavesdrop', 5, 'manual'), mk('word', 4), mk('chez-ma-tante', 3), mk('retro-polish', 2)],
    chats: {
      mina: [msg(local('mina')!.hello, 11), { id: uid(), at: now - 11 * day, placeId: 'retro-polish' }, msg('Went alone and stayed two hours. Thank you!', 10, true), msg('Knew it. One more visit and you’re a regular there.', 2)],
ana: [msg('Hi Ana! I’m new here.', 19, true), msg(local('ana')!.hello, 18), { id: uid(), at: now - 18 * day, placeId: 'word' }, msg('Found my new bookstore. Any other quiet corners?', 3, true)],
    },
  })
}

/** Turns on right away. Only a browser "no" turns it back off. */
export function shareLocation(on: boolean, tell: (msg: string) => void) {
  tell('')
  set({ location: on })
  if (!on) return
  const off = () => { set({ location: false }); tell('Your browser is blocking location. Allow it in the address bar, then try again.') }
  if (!navigator.geolocation) return off()
  navigator.geolocation.getCurrentPosition(() => tell(''), (e) => {
    if (!state.location) return
    if (e.code === e.PERMISSION_DENIED) off()
    else tell('We can’t find you right now. Walks start from the middle of Greenpoint.')
  }, { timeout: 8000, maximumAge: 60_000 })
}
