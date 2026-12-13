// Open a page through String's browser and get it back as Markdown.
// `render` waits for the page's own scripts, for sites like Resy that draw everything in the browser.
// The site is public, so calls are capped per server per hour: each one spends String credit.

const CAP = 300
let used = 0, hour = 0

export async function page(url: string, o: { render?: boolean; timeout?: number } = {}): Promise<{ text: string; finalUrl: string }> {
  const h = Math.floor(Date.now() / 3_600_000)
  if (h !== hour) { hour = h; used = 0 }
  if (++used > CAP) throw new Error('string cap')
  const key = process.env.STRING_API_KEY
  const body: Record<string, unknown> = { url, format: 'markdown', mainContentOnly: true }
  if (o.render) body.actions = [{ type: 'waitForNetworkIdle', timeout: 6000, onTimeout: 'continue' }]
  const r = await fetch('https://request.usestring.ai/v1/fetch', {
    method: 'POST', headers: { 'content-type': 'application/json', ...(key ? { authorization: `Bearer ${key}` } : {}) },
    body: JSON.stringify(body), signal: AbortSignal.timeout(o.timeout ?? 9_000),
  })
  const raw = await r.text()
  if (!r.ok) throw new Error(`string ${r.status}`)
  // With actions String answers in a JSON envelope; without, in plain Markdown.
  if (raw.startsWith('{"statusCode"')) {
    const j = JSON.parse(raw)
    if (j.statusCode >= 400) throw new Error(`site ${j.statusCode}`)
    return { text: typeof j.data === 'string' ? j.data : '', finalUrl: j.finalUrl ?? url }
  }
  return { text: raw, finalUrl: url }
}
