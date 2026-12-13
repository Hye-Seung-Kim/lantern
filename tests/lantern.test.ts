import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LOCALS, PLACES } from '../shared/data.ts'
import { matchLocals, tagsFrom } from '../shared/match.ts'
import { createApp } from '../server/app.ts'
import { orderFor, placeOf } from '../server/checkout.ts'
import { parsePlace } from '../server/string.ts'

test('a quiet café reader gets Mina first, and never a place', () => {
  const tags = tagsFrom({ cats: ['Cafés'], vibes: ['Quiet'], note: 'places to eat alone' })
  assert.ok(tags.includes('Quiet cafés') && tags.includes('Solo friendly'))
  const m = matchLocals(tags)
  assert.equal(m.length, 3)
  assert.equal(m[0].id, 'mina')
  assert.ok(m.every((x) => !PLACES.some((p) => x.reason.includes(p.name))))
  assert.equal(matchLocals(tagsFrom({ cats: [], vibes: ['Late night'], note: 'jazz' }))[0].id, 'theo')
})
test('every pick points at a real place', () => {
  const ids = new Set(PLACES.map((p) => p.id))
  for (const l of LOCALS) for (const x of [...l.picks, ...l.spots, ...Object.keys(l.pickLine)]) assert.ok(ids.has(x), `${l.id} ${x}`)
})
test('String result for another address is ignored', () => {
  const e = (a: string) => ({ entity: { title: 'X', attributes: [{ label: 'Address', value: a }, { label: 'Hours', value: 'Open · Closes 11 PM' }] } })
  assert.equal(parsePlace(e('1 Other St, Queens, NY'), '853 Manhattan Ave').found, false)
  assert.equal(parsePlace(e('853 Manhattan Ave, Brooklyn, NY 11222'), '853 Manhattan Ave').open, true)
})
const call = (app: ReturnType<typeof createApp>, path: string, body: unknown, h: Record<string, string>) =>
  app.request(path, { method: 'POST', body: JSON.stringify(body), headers: { host: 'localhost:45454', 'content-type': 'application/json', ...h } })
test('only this page can post, and booking needs a yes', async () => {
  const app = createApp({ biltLogin: true }), ok = { origin: 'http://localhost:45454' }
  const b = { placeId: 'retro-polish', date: '2030-01-01', time: '11:00', party: 1 }
  assert.equal((await call(app, '/api/bilt/reserve', { ...b, confirmed: true }, { origin: 'https://evil.example' })).status, 403)
  assert.equal((await call(app, '/api/bilt/reserve', { ...b, confirmed: true }, {})).status, 403)
  assert.equal((await call(app, '/api/bilt/reserve', b, ok)).status, 400)
  assert.equal((await app.request('/api/bilt/status', { headers: { host: 'evil.example' } })).status, 403)
})
test('the public build has no Bilt account access', async () => {
  const app = createApp({ biltLogin: false }), h = { host: 'lantern.example' }
  assert.equal((await app.request('/api/bilt/summary', { headers: h })).status, 503)
  assert.equal((await app.request('/callback?code=a&state=b', { headers: h })).status, 404)
})
test('a payment read back from Bilt names its place', async () => {
  for (const p of PLACES) assert.equal(placeOf(orderFor(p.id)), p.id)
  assert.equal(placeOf('someone-elses-order'), null)
  const real = globalThis.fetch, env = { ...process.env }
  Object.assign(process.env, { BILT_CLIENT_ID: 'x', BILT_CLIENT_SECRET: 'x' })
  // Same shape staging returns: no metadata.
  globalThis.fetch = (async (u: any) => Response.json(String(u).includes('/token') ? { access_token: 't', expires_in: 300 } : { data: { sessionId: 'session-123', status: 'COMPLETED', orderId: orderFor('retro-polish') } })) as typeof fetch
  try {
    const r = await createApp({ biltLogin: false }).request('/api/checkout/session-123')
    assert.deepEqual(await r.json(), { status: 'COMPLETED', paid: true, placeId: 'retro-polish' })
  } finally { globalThis.fetch = real; process.env = env }
})
