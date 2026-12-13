import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { PLACES, STUDIOS } from '../shared/data.ts'
import * as bilt from './bilt.ts'
import { listing, myTables, rentDay } from './bilt-places.ts'
import * as checkout from './checkout.ts'
import { match, readTags } from './match.ts'
import { menuPrice, verified } from './menu.ts'
import { placeInfo } from './string.ts'
import { tables } from './tables.ts'
import { where } from './where.ts'

const DATE = /^\d{4}-\d{2}-\d{2}$/
const TIME = /^\d{2}:\d{2}(:\d{2})?$/
const strings = (v: unknown, n = 12) => Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').map((x) => x.slice(0, 60)).slice(0, n) : []
const nyNow = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York', dateStyle: 'short', timeStyle: 'medium' }).format(new Date()).replace(' ', 'T')

export function createApp({ biltLogin }: { biltLogin: boolean }) {
  const app = new Hono()

  // Only this page may call the API: it can book on a real account.
  app.use('/api/*', async (c, next) => {
    const host = c.req.header('host') ?? ''
    if (biltLogin && !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) return c.json({ error: 'Not allowed.' }, 403)
    if (c.req.method !== 'GET') {
      const o = c.req.header('origin'), site = c.req.header('sec-fetch-site')
      const ok = o ? (biltLogin ? /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o) : new URL(o).host === host) : false
      if (!ok || (site && site !== 'same-origin')) return c.json({ error: 'Not allowed.' }, 403)
    }
    c.header('cache-control', 'no-store')
    await next()
  })
  app.use('/api/*', bodyLimit({ maxSize: 20_000 }))
  app.onError((e, c) => {
    if (e instanceof bilt.BiltError) return c.json({ error: e.message, code: e.code }, e.code === 'signed_out' ? 401 : e.code === 'busy' ? 429 : 502)
    console.error(e.message)
    return c.json({ error: 'That didn’t work. Try again.', code: 'failed' }, 502)
  })

  // ---- Bilt account (MCP) ----
  app.get('/api/bilt/status', (c) => c.json({ available: biltLogin, signedIn: biltLogin && bilt.signedIn(), checkout: checkout.configured() }))
  app.use('/api/bilt/*', async (c, next) => biltLogin || c.req.path.startsWith('/api/bilt/place/') ? next() : c.json({ error: 'Bilt sign-in runs on the local build.', code: 'unavailable' }, 503))
  app.get('/api/bilt/login', (c) => c.redirect(bilt.loginUrl()))
  app.post('/api/bilt/logout', async (c) => { await bilt.signOut(); return c.json({ ok: true }) })
  if (biltLogin) app.get('/callback', async (c) => {
    const { code, state, error } = c.req.query()
    const home = 'http://localhost:45454/start/connect'
    if (error || !code || !state) return c.redirect(`${home}?bilt=cancelled`)
    try { await bilt.finishLogin(code, state); return c.redirect(`${home}?bilt=connected`) } catch { return c.redirect(`${home}?bilt=failed`) }
  })

  // Public listing, works on the hosted site from the saved copy.
  app.get('/api/bilt/place/:id', async (c) => {
    const v = await listing(c.req.param('id'), biltLogin && bilt.signedIn())
    return v ? c.json(v) : c.json({ error: 'Not on Bilt.' }, 404)
  })
  app.get('/api/bilt/reservations', async (c) => c.json({ tables: await myTables() }))
  app.get('/api/bilt/rent-day', async (c) => c.json({ offers: await rentDay() }))
  app.get('/api/bilt/summary', async (c) => {
    const ttl = 60_000
    const safe = (p: Promise<bilt.ToolResult<any>>) => p.catch((e) => { if (e.code === 'signed_out') throw e; return { success: false } as bilt.ToolResult<any> })
    const [u, l, k] = await Promise.all([
      safe(bilt.tool('get_loyalty_user', {}, { ttl })), safe(bilt.tool('list_my_leases', {}, { ttl })), safe(bilt.tool('get_bilt_cards', {}, { ttl }))])
    const leases = (l.data?.leases ?? []) as any[]
    const lease = leases[0]
    const addr = lease?.address ?? lease?.property?.address ?? lease?.unit?.address
    const cards = (k.data?.content ?? []) as any[]
    return c.json({
      tier: u.data?.currentTierName?.replace(/ tier$/i, '') ?? null, points: u.data?.availablePoints ?? null, biltCash: u.data?.biltCashCents ?? null,
      // null means Bilt did not answer, which is not the same as having none.
      lease: l.success ? (lease ? { neighborhood: addr?.neighborhood ?? addr?.city ?? null, city: addr?.city ?? null } : false) : null,
      hasCard: k.success ? cards.length > 0 : null,
    })
  })

  app.get('/api/bilt/visits', async (c) => {
    const r = await bilt.tool('get_bilt_card_transactions', {}, { ttl: 60_000 })
    const rows = (r.data?.transactions ?? r.data?.content ?? []) as any[]
    const n = new Map<string, number>()
    for (const t of rows) {
      const k = String(t.merchantCategory ?? t.category ?? '').trim()
      if (k) n.set(k, (n.get(k) ?? 0) + 1)
    }
    return c.json({ categories: [...n].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, visits]) => ({ name, visits })) }) // categories only, never amounts
  })

  app.get('/api/bilt/availability/:id', async (c) => {
    const p = PLACES.find((x) => x.id === c.req.param('id'))
    const date = c.req.query('date') ?? '', party = Number(c.req.query('party') ?? 1)
    if (!p?.biltId || !DATE.test(date) || !(party >= 1 && party <= 8)) return c.json({ error: 'Pick a place, date and party.' }, 400)
    const now = nyNow()
    if (date < now.slice(0, 10)) return c.json({ error: 'Pick a later date.' }, 400)
    // Bilt reads at most 12 hours at once and nothing in the past.
    let start = `${date}T10:30:00`
    if (date === now.slice(0, 10)) { const soon = nyAdd(10); if (soon > start) start = soon }
    const end = `${date}T22:30:00`
    if (start >= end) return c.json({ slots: [], inApp: false })
    const r = await bilt.tool<any>('get_reservation_availability', { merchant_catalog_id: p.biltId, start_time: start, end_time: end, party_size: party }, { ttl: 45_000 })
    if (!r.success) return c.json({ slots: [], inApp: false, bookingUrl: null })
    const info = r.data?.platform_info ?? {}
    const seen = new Set<string>()
    const slots = ((r.data?.available_reservations ?? []) as any[]).filter((s) => !seen.has(s.raw_time) && seen.add(s.raw_time)).map((s) => {
      const inApp = info[s.platform]?.booking_method === 'api' && s.platform !== 'resy' && !s.requires_credit_card
      return { time: s.time, raw: s.raw_time, date: s.raw_date, inApp, url: inApp ? null : httpsOnly(s.booking_url ?? r.data.booking_url) }
    })
    return c.json({ slots, inApp: slots.some((s) => s.inApp), bookingUrl: httpsOnly(r.data?.booking_url) })
  })

  let booking = false
  app.post('/api/bilt/reserve', async (c) => {
    const b = await c.req.json().catch(() => ({})) as any
    const p = PLACES.find((x) => x.id === b.placeId)
    if (!p?.biltId || !DATE.test(b.date) || !TIME.test(b.time) || !Number.isInteger(b.party) || b.party < 1 || b.party > 8 || b.confirmed !== true) return c.json({ error: 'Check the booking details.' }, 400)
    if (booking) return c.json({ error: 'One booking at a time.' }, 409)
    booking = true
    try {
      // Read the slot again so a stale page can't book the wrong thing.
      const a = await bilt.tool<any>('get_reservation_availability', { merchant_catalog_id: p.biltId, start_time: `${b.date}T${b.time.slice(0, 5)}:00`, end_time: `${b.date}T22:30:00`, party_size: b.party })
      const s = ((a.data?.available_reservations ?? []) as any[]).find((x) => x.raw_time?.slice(0, 5) === b.time.slice(0, 5) && x.raw_date === b.date)
      if (!s) return c.json({ error: 'That time just went. Pick another.', code: 'gone' }, 409)
      if (a.data?.platform_info?.[s.platform]?.booking_method !== 'api' || s.platform === 'resy') return c.json({ error: 'This place takes bookings on its own page.', code: 'redirect' }, 409)
      const r = await bilt.tool<any>('make_reservation', {
        platform: s.platform, merchant_catalog_id: p.biltId, party_size: b.party, reservation_date: s.raw_date, reservation_time: s.raw_time,
        type_id: s.type_id ?? null, reservation_attribute: s.reservation_attributes?.[0] ?? null,
      })
      if (!r.success) return c.json({ error: 'Bilt couldn’t book that table.', code: 'declined', bookingUrl: httpsOnly(a.data?.booking_url) }, 409)
      const d = r.data?.reservation ?? r.data ?? {}
      return c.json({ ok: true, confirmation: d.confirmation_number ?? d.confirmationNumber ?? d.confirmation_id ?? null, reservationId: d.reservation_id ?? d.reservationId ?? d.id ?? null })
    } catch (e: any) {
      // A timeout may still have booked. Say so instead of inviting a second try.
      if (e instanceof bilt.BiltError && e.code === 'failed') return c.json({ error: 'Bilt didn’t confirm. Check your reservations in the Bilt app before trying again.', code: 'unknown' }, 502)
      throw e
    } finally { booking = false }
  })
  app.post('/api/bilt/cancel', async (c) => {
    const b = await c.req.json().catch(() => ({})) as any
    if (typeof b.reservationId !== 'string' || !b.reservationId) return c.json({ error: 'No reservation to cancel.' }, 400)
    const r = await bilt.tool('cancel_dining_reservation', { reservation_id: b.reservationId })
    return r.success ? c.json({ ok: true }) : c.json({ error: 'Bilt couldn’t cancel it. Try the Bilt app.' }, 409)
  })

  app.get('/api/bilt/classes', async (c) => {
    const date = c.req.query('date') ?? ''
    if (!DATE.test(date)) return c.json({ error: 'Pick a date.' }, 400)
    const now = nyNow()
    const start = date === now.slice(0, 10) ? nyAdd(5) : `${date}T06:00:00`
    const end = `${date}T22:00:00`
    if (start >= end) return c.json({ classes: [] })
    const all = await Promise.all(STUDIOS.map(async (s) => {
      const r = await bilt.tool<any>('get_classes_at_location', { merchant_catalog_id: s.biltId, start_date_time: start, end_date_time: end, classes_limit: 12 }, { ttl: 60_000 })
      return ((r.data?.classes ?? []) as any[]).map((k) => {
        const d = k.summaryDetails ?? {}
        return { id: k.biltClassId, title: d.title, studio: s.name, start: d.startDateTime, spots: d.availableSpots ?? null, points: d.price?.points ?? null }
      })
    }))
    return c.json({ classes: all.flat().filter((k) => k.id && k.start).sort((a, b) => String(a.start).localeCompare(String(b.start))) })
  })
  app.post('/api/bilt/book-class', async (c) => {
    const b = await c.req.json().catch(() => ({})) as any
    if (typeof b.id !== 'string' || b.confirmed !== true) return c.json({ error: 'Check the class details.' }, 400)
    const u = await bilt.tool<any>('get_loyalty_user')
    if (typeof b.points === 'number' && typeof u.data?.availablePoints === 'number' && u.data.availablePoints < b.points)
      return c.json({ error: `This class is ${b.points.toLocaleString('en-US')} points. You have ${u.data.availablePoints.toLocaleString('en-US')}.`, code: 'points' }, 409)
    const r = await bilt.tool<any>('book_fitness_class', { bilt_class_id: b.id, payment_method: 'PAY_WITH_POINTS' })
    return r.success ? c.json({ ok: true }) : c.json({ error: 'Bilt couldn’t book that class.', code: 'declined' }, 409)
  })

  // ---- Bilt Checkout (staging) ----
  app.post('/api/checkout', async (c) => {
    if (!checkout.configured()) return c.json({ error: 'Checkout isn’t set up here.', code: 'unavailable' }, 503)
    const b = await c.req.json().catch(() => ({})) as any
    const p = PLACES.find((x) => x.id === b.placeId)
    if (!p?.usual) return c.json({ error: 'Nothing to pay for here.' }, 400)
    // The price comes from our list, or from a menu read our server signed. Never from the page itself.
    const base = verified(p.id, b.price) ? b.price.cents as number : p.usual.cents
    const cents = b.perk === true ? Math.round(base * 0.9) : base
    const origin = biltLogin ? `http://localhost:${process.env.PUBLIC_PORT ?? 45454}` : new URL(c.req.url).origin
    const s = await checkout.createSession({ placeId: p.id, placeName: p.name, item: p.usual.item, cents, origin })
    return c.json({ ...s, cents })
  })
  app.get('/api/checkout/:id', async (c) => {
    const id = c.req.param('id')
    if (!/^[\w-]{8,80}$/.test(id)) return c.json({ error: 'Unknown payment.' }, 400)
    const d = await checkout.readSession(id)
    return c.json({ status: d.status, paid: d.status === 'COMPLETED', placeId: checkout.placeOf(d.orderId) })
  })

  // ---- String ----
  app.get('/api/price/:id', async (c) => {
    const p = PLACES.find((x) => x.id === c.req.param('id'))
    if (!p?.usual) return c.json({ error: 'Nothing to pay for here.' }, 404)
    return c.json(await menuPrice(p.id))
  })
  app.get('/api/tables/:id', async (c) => {
    const p = PLACES.find((x) => x.id === c.req.param('id'))
    const date = c.req.query('date') ?? '', party = Number(c.req.query('party') ?? 2)
    if (!p?.resy) return c.json({ error: 'This place isn’t on Resy.' }, 404)
    if (!DATE.test(date) || !(party >= 1 && party <= 8)) return c.json({ error: 'Pick a date and party.' }, 400)
    const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York' }).format(new Date())
    if (date < today || Date.parse(date) - Date.parse(today) > 30 * 86_400_000) return c.json({ error: 'Pick a date in the next month.' }, 400)
    return c.json(await tables(p.id, date, party))
  })
  app.get('/api/place/:id', async (c) => {
    const p = PLACES.find((x) => x.id === c.req.param('id'))
    if (!p) return c.json({ error: 'Unknown place.' }, 404)
    return c.json(await placeInfo(p.id, p.name, p.address))
  })

  // ---- Where you are ----
  app.get('/api/where', async (c) => {
    const lat = Number(c.req.query('lat')), lng = Number(c.req.query('lng'))
    if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) return c.json({ error: 'Unknown place.' }, 400)
    return c.json(await where(lat, lng))
  })

  // ---- Matching ----
  app.post('/api/tags', async (c) => {
    const b = await c.req.json().catch(() => ({})) as any
    return c.json(await readTags({ cats: strings(b.cats), vibes: strings(b.vibes), note: String(b.note ?? '').slice(0, 300) }))
  })
  app.post('/api/match', async (c) => c.json(await match(strings((await c.req.json().catch(() => ({})) as any).tags))))

  app.all('/api/*', (c) => c.json({ error: 'Not found.' }, 404))
  return app
}

function httpsOnly(u: unknown) { try { return new URL(String(u)).protocol === 'https:' ? String(u) : null } catch { return null } }
function nyAdd(min: number) { return new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York', dateStyle: 'short', timeStyle: 'medium' }).format(new Date(Date.now() + min * 60_000)).replace(' ', 'T') }
