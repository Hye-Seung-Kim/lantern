// Which neighborhood a point is in, from OpenStreetMap. The point is rounded to about 100 m before it leaves
// the server, answers are kept, and only one request goes out at a time (Nominatim allows 1 a second).
export type Where = { hood: string | null; area: string | null }
const kept = new Map<string, Where>()
let queue: Promise<unknown> = Promise.resolve()

export function where(lat: number, lng: number): Promise<Where> {
  const key = `${lat.toFixed(3)},${lng.toFixed(3)}`
  const hit = kept.get(key)
  if (hit) return Promise.resolve(hit)
  const run = async (): Promise<Where> => {
    if (kept.has(key)) return kept.get(key)!
    const [la, lo] = key.split(',')
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${la}&lon=${lo}&zoom=16&addressdetails=1&accept-language=en`, {
      headers: { 'user-agent': 'lantern-hackathon-demo (https://lantern-greenpoint.netlify.app)' }, signal: AbortSignal.timeout(8000),
    })
    if (!r.ok) throw new Error(`where ${r.status}`)
    const a = ((await r.json()) as any)?.address ?? {}
    const w = { hood: a.neighbourhood ?? a.quarter ?? a.residential ?? null, area: a.suburb ?? a.borough ?? a.city_district ?? a.city ?? a.town ?? a.village ?? null }
    kept.set(key, w)
    await new Promise((x) => setTimeout(x, 1000))
    return w
  }
  const p = queue.then(run, run)
  queue = p.catch(() => {})
  return p
}
