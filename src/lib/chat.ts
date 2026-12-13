import { local, place } from '../../shared/data.ts'
import { get, isRegular, say, set } from './store.ts'

// Locals here are sample people with written lines. No model writes their messages.
const typing = new Set<string>()
const subs = new Set<() => void>()
export const isTyping = (id: string) => typing.has(id)
export const onTyping = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }

function later(id: string, lines: { text?: string; placeId?: string }[]) {
  typing.add(id); subs.forEach((f) => f())
  lines.forEach((m, i) => setTimeout(() => {
    if (i === lines.length - 1) { typing.delete(id); subs.forEach((f) => f()) }
    if (get().blocked.includes(id)) return
    say(id, m)
    if (document.hidden && get().nudges !== 'off' && !get().muted.includes(id) && 'Notification' in window && Notification.permission === 'granted')
      try { new Notification(`${local(id)!.name} said hi`, { body: m.text ?? place(m.placeId)?.name, icon: '/assets/appicon.png' }) } catch { /* phones need a service worker */ }
  }, 900 + i * 900))
}

const sent = (id: string) => (get().chats[id] ?? []).flatMap((m) => m.placeId ?? [])
function nextPick(id: string) {
  const l = local(id)!, had = sent(id)
  return [...l.picks, ...l.spots].find((p) => !had.includes(p) && !isRegular(get(), p))
}

export function sayHi(id: string) {
  const l = local(id)
  if (!l || get().chats[id]?.length) return
  say(id, { me: true, text: `Hi ${l.name}! I’m new here.` })
  const first = nextPick(id)
  later(id, [{ text: l.hello }, ...(first ? [{ placeId: first }] : [])])
}

export const QUICK = ['Going this week. Thank you!', 'What else nearby?', 'Can we meet there?']

export function send(id: string, text: string) {
  const l = local(id)!
  say(id, { me: true, text })
  const t = text.toLowerCase(), lastPlace = place(sent(id).at(-1))
  if (/what else|another|more|other|nearby|recommend/.test(t)) {
    const p = nextPick(id)
    return later(id, p ? [{ text: l.pickLine[p] ?? 'This one is close. I go a lot.' }, { placeId: p }] : [{ text: 'That’s my whole list. Go light some up!' }])
  }
  if (/meet|together|join/.test(t)) return later(id, [{ text: lastPlace ? `Sure. Pick a time at ${lastPlace.short} and send me the plan.` : 'Sure. Pick a spot first, somewhere public.' }])
  if (/regular/.test(t)) return later(id, [{ text: 'I knew it. That’s your spot now.' }])
  if (/loved|great|good|amazing/.test(t)) return later(id, [{ text: 'So happy to hear that. Go again soon.' }])
  if (/not for me|didn.t|bad/.test(t)) return later(id, [{ text: 'Good to know. I’ll pick better next time.' }])
  if (/thank|going|went|saved|booked/.test(t)) return later(id, [{ text: 'Tell me how it was.' }])
  return later(id, [{ text: 'Ask me for another spot, or tell me how it went.' }])
}
export const read = (id: string) => { if (get().unread.includes(id)) set((s) => ({ unread: s.unread.filter((x) => x !== id) })) }
