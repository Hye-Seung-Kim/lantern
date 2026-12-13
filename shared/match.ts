import { LOCALS, type Local } from './data.ts'

export type Taste = { cats: string[]; vibes: string[]; note: string }

const WORDS: [RegExp, string][] = [
  [/\bjazz\b|\bvinyl\b|\brecords?\b/i, 'Jazz'], [/\b(live )?(music|bands?|gigs?)\b/i, 'Live music'], [/\bcaf[eé]s?\b|\bcoffee\b|\blatte\b/i, 'Cafés'],
  [/\bbook(s|ish|stores?)?\b|\bread(ing)?\b/i, 'Books'], [/\balone\b|\bsolo\b|\bby myself\b/i, 'Solo friendly'], [/\bquiet\b|\bcalm\b/i, 'Quiet'],
  [/\bcozy\b|\bwarm\b/i, 'Cozy'], [/\bbars?\b|\bcocktails?\b|\bwine\b/i, 'Bars'], [/\beat\b|\bfood\b|\brestaurants?\b|\bdinner\b/i, 'Food'],
  [/\bart\b|\bgaller(y|ies)\b/i, 'Art'], [/\byoga\b|\bgym\b|\brun(ning)?\b|\bpilates\b/i, 'Fitness'], [/\bparks?\b|\boutdoors?\b|\bwalks?\b/i, 'Outdoors'],
  [/\bcheap\b|\bbudget\b/i, 'Budget'], [/\blate\b|\bnight\b/i, 'Late night'],
]

export function tagsFrom({ cats, vibes, note }: Taste): string[] {
  const t = new Set([...cats, ...vibes])
  for (const [re, tag] of WORDS) if (re.test(note)) t.add(tag)
  // "Quiet" and "Cafés" read better as one tag.
  if (t.has('Quiet') && t.has('Cafés')) { t.delete('Quiet'); t.delete('Cafés'); return ['Quiet cafés', ...t].slice(0, 9) }
  return [...t].slice(0, 9)
}

// "Quiet cafés" counts as both Quiet and Cafés. Free-text tags match on shared words.
export function overlap(tags: string[], l: Local): string[] {
  const mine = tags.map((t) => t.toLowerCase())
  return l.tags.filter((t) => { const s = t.toLowerCase(); return mine.some((m) => m === s || m.split(/\s+/).includes(s) || (s.includes(' ') && m.includes(s))) })
}

export function reason(l: Local, shared: string[]): string {
  if (shared.includes('Quiet') && shared.includes('Cafés')) return 'You both love quiet cafés'
  if (shared.length >= 2) return `${shared[0]} and ${shared[1].toLowerCase()}, both of you`
  if (shared.length === 1) return `You’re both into ${shared[0].toLowerCase()}`
  return l.line
}

export function matchLocals(tags: string[], hood = 'Greenpoint', n = 3) {
  return LOCALS.filter((l) => l.hood === hood)
    .map((l) => { const s = overlap(tags, l); return { id: l.id, score: s.length / Math.sqrt(l.tags.length), reason: reason(l, s) } })
    .sort((a, b) => b.score - a.score).slice(0, n).map(({ id, reason }) => ({ id, reason }))
}
