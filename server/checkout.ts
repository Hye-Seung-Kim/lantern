import { randomUUID } from 'node:crypto'

const ID = 'https://staging.biltrewards.com'
const API = 'https://staging.partnerapi.biltrewards.com/partner/checkout/v1/checkout-sessions'
let tok: { v: string; until: number } | null = null

export const configured = () => !!process.env.BILT_CLIENT_ID && !!process.env.BILT_CLIENT_SECRET

async function bearer() {
  if (tok && tok.until > Date.now()) return tok.v
  const r = await fetch(`${ID}/realms/enterprise-partner/protocol/openid-connect/token`, {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, signal: AbortSignal.timeout(15_000),
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: process.env.BILT_CLIENT_ID!, client_secret: process.env.BILT_CLIENT_SECRET! }),
  })
  if (!r.ok) throw new Error(`checkout token ${r.status}`)
  const j = await r.json() as { access_token: string; expires_in: number }
  tok = { v: j.access_token, until: Date.now() + (j.expires_in - 60) * 1000 }
  return tok.v
}

// Reading a session back returns our orderId but not our metadata, so the place travels in the orderId.
export const orderFor = (placeId: string) => `lantern.${placeId}.${randomUUID().slice(0, 12)}`
export const placeOf = (orderId: unknown) => /^lantern\.([a-z0-9-]+)\./.exec(String(orderId ?? ''))?.[1] ?? null

export async function createSession(i: { placeId: string; placeName: string; item: string; cents: number; origin: string }) {
  const back = (outcome: string) => `${i.origin}/pay/${i.placeId}/return?outcome=${outcome}`
  const r = await fetch(API, {
    method: 'POST', signal: AbortSignal.timeout(20_000),
    headers: { authorization: `Bearer ${await bearer()}`, 'content-type': 'application/json', 'idempotency-key': randomUUID() },
    body: JSON.stringify({
      integratorCustomerId: `lantern-guest-${randomUUID().slice(0, 8)}`, orderId: orderFor(i.placeId),
      lineItems: [{ integratorSkuId: `${i.placeId}-usual`, title: `${i.item} at ${i.placeName}`, lineItemType: 'PRODUCT', quantity: 1, unitPriceCents: i.cents, amountCents: i.cents, currency: 'USD' }],
      redirectOverrides: { paymentSuccess: back('success'), sessionCancel: back('cancel'), sessionExpired: back('expired') },
      metadata: { placeId: i.placeId },
    }),
  })
  if (!r.ok) { console.error('checkout create', r.status); throw new Error('checkout create') }
  const j = await r.json() as any
  const d = j.data ?? j
  const sessionId = d.sessionId ?? d.id ?? d.checkoutSessionId
  if (!sessionId || !d.launchCode) throw new Error('checkout shape')
  return { sessionId: String(sessionId), url: `${ID}/checkout/${sessionId}#launchCode=${d.launchCode}` }
}

// The redirect is not proof of payment. Only this read is.
export async function readSession(id: string) {
  const r = await fetch(`${API}/${encodeURIComponent(id)}`, { headers: { authorization: `Bearer ${await bearer()}` }, signal: AbortSignal.timeout(15_000) })
  if (!r.ok) throw new Error(`checkout read ${r.status}`)
  const j = await r.json() as any
  return j.data ?? j
}
