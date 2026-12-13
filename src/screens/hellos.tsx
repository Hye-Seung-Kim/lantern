import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useNavigate, useParams } from 'react-router'
import { local, place, type Place } from '../../shared/data.ts'
import { QUICK, isTyping, onTyping, read, sayHi, send } from '../lib/chat.ts'
import { closes, dayOffset, shortDay, usePlaceInfo, walk, when } from '../lib/api.ts'
import { greeted, set, useStore } from '../lib/store.ts'
import { Avatar, Back, Badge, Btn, Card, Row, SampleNote, Screen, Sheet, Small, Title, Usual } from '../ui.tsx'
import { NotFound, useHere } from './map.tsx'

const clock = (t: number) => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
const QUIET = 2 * 86_400_000
export function Hellos() {
  const nav = useNavigate(), s = useStore()
  const list = greeted(s).map((id) => ({ l: local(id)!, m: s.chats[id].at(-1)! })).sort((a, b) => b.m.at - a.m.at)
  return <Screen tabs><Title sub="Real people, real places.">Hellos</Title>
    {list.map(({ l, m }) => <Card key={l.id} className="flat"><Row className="strong" left={<Avatar l={l} />} title={l.name} sub={<span className="one">{m.me && 'You: '}{m.text ?? place(m.placeId)?.name}</span>} right={<span className="meta" style={{ textAlign: 'right' }}>{when(m.at) === 'Today' ? clock(m.at) : when(m.at)}{s.unread.includes(l.id) && <b className="new" aria-label="New message" />}</span>} onClick={() => nav(m.me && Date.now() - m.at > QUIET ? `/locals/${l.id}/quiet` : `/hellos/${l.id}`)} /></Card>)}
    {!list.length && <div className="center" style={{ paddingTop: 40 }}><div className="hero"><Usual mood="curious" size={120} /></div><h2>No hellos yet</h2><p className="note" style={{ margin: '0 0 20px' }}>Say hi to a local and get your first pick.</p><Small onClick={() => nav('/locals')}>Meet your locals</Small></div>}
    {!!list.length && <SampleNote />}</Screen>
}

function PlaceCard({ p }: { p: Place }) {
  const nav = useNavigate(), s = useStore(), i = usePlaceInfo(p.id), { from } = useHere(), saved = s.saved.includes(p.id), c = i && closes(i)
  return <div className="pcard"><button className="sky" aria-label={`Open ${p.name}`} onClick={() => nav(`/place/${p.id}`)}><span className={i?.open ? '' : 'off'}>{i ? i.open ? 'Open now' : i.open === false ? 'Closed now' : 'Hours not live' : 'Checking'}</span></button>
    <div className="in"><b>{p.name}</b><p>{[c && `Until ${c}`, p.tags[0], i?.price, `${walk(p, from)} min walk`].filter(Boolean).join(' · ')}</p><p style={{ display: 'flex', justifyContent: 'space-between' }}><b style={{ fontSize: 13, color: 'var(--brown)' }}>{p.kind}</b>{i?.found && <span>via String</span>}</p>
      <div className="two"><Small tone="soft" onClick={() => set({ saved: saved ? s.saved.filter((x) => x !== p.id) : [...s.saved, p.id] })}>{saved ? 'Saved' : 'Save to map'}</Small><Small tone="glow" onClick={() => nav(`/place/${p.id}${p.biltId ? '?book' : ''}`)}>{p.biltId ? 'Book with Bilt' : 'See spot'}</Small></div></div></div>
}

export function Chat() {
  const { id = '' } = useParams(), nav = useNavigate(), s = useStore(), l = local(id), [text, setText] = useState(''), [menu, setMenu] = useState<'menu' | 'report' | 'block' | 'sent' | null>(null)
  const typing = useSyncExternalStore(onTyping, () => isTyping(id)), end = useRef<HTMLDivElement>(null), log = s.chats[id] ?? []
  useEffect(() => { if (l && !log.length && s.agreed) sayHi(id) }, [id])
  useEffect(() => { read(id); end.current?.scrollIntoView({ block: 'end' }) }, [log.length, typing, s.unread.length])
  if (!l || s.blocked.includes(id)) return <NotFound />
  const go = (t: string) => { if (!t.trim()) return; setText(''); if (t === QUICK[2]) return nav(`/hellos/${id}/meet`); send(id, t.trim()) }
  let day = ''
  return <main className="screen glow-a">
    <header className="chat-head"><Back to="/hellos" /><button className="who" onClick={() => setMenu('menu')} aria-label={`${l.name}, more options`}><Avatar l={l} size={40} /><span><b style={{ fontSize: 17 }}>{l.name}</b><small>Sample local · {s.muted.includes(id) ? 'muted' : 'replies fast'}</small></span></button>{l.master && <button onClick={() => setMenu('menu')} aria-label="More options"><Badge>Lamplighter</Badge></button>}</header>
    <div className="body log" style={{ paddingTop: 16 }} aria-live="polite">{log.map((m) => { const d = when(m.at), head = d !== day; day = d; const p = place(m.placeId); return [head && <span key={m.id + 'd'} className="day">{d}</span>, p ? <PlaceCard key={m.id} p={p} /> : <p key={m.id} className={`bub ${m.me ? 'me' : ''}`}>{m.text}</p>] })}
      {typing && <p className="bub typing" aria-label={`${l.name} is typing`}><i /><i /><i /></p>}<div ref={end} /></div>
    <footer className="foot" style={{ paddingTop: 8 }}><div className="quick">{QUICK.map((q) => <button key={q} onClick={() => go(q)}>{q}</button>)}</div>
      <form className="send" onSubmit={(e) => { e.preventDefault(); go(text) }}><input aria-label={`Message ${l.name}`} placeholder={`Message ${l.name}`} value={text} maxLength={400} onChange={(e) => setText(e.target.value)} /><button aria-label="Send" disabled={!text.trim()}><svg width="16" height="18" viewBox="0 0 16 18" aria-hidden><path d="M8 16V2M2 8l6-6 6 6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg></button></form></footer>
    {menu && <Sheet label={l.name} close={() => setMenu(null)}>
      {menu === 'menu' ? <><div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 16 }}><h2>{l.name}</h2>{l.master && <Badge>Lamplighter · Master</Badge>}</div>
        <Card><Row title={s.muted.includes(id) ? 'Unmute chat' : 'Mute chat'} onClick={() => { set({ muted: s.muted.includes(id) ? s.muted.filter((x) => x !== id) : [...s.muted, id] }); setMenu(null) }} /><Row title="Report" sub="Say what went wrong" onClick={() => setMenu('report')} /><Row title={<span style={{ color: '#D93A3A' }}>Block {l.name}</span>} sub={`${l.name} won’t be able to message you`} onClick={() => setMenu('block')} /></Card></>
      : menu === 'report' ? <><h2>What went wrong?</h2><p className="sub">Nobody reads this in the demo. A live app needs a review team.</p><Card style={{ marginTop: 16 }}>{['Rude or pushy', 'Not a real local', 'Asked to meet in private'].map((x) => <Row key={x} title={x} onClick={() => setMenu('sent')} />)}</Card></>
      : menu === 'sent' ? <><h2>Thanks for telling us</h2><p className="sub">You can also block {l.name}.</p><Btn onClick={() => setMenu(null)}>Done</Btn><Btn kind="second" onClick={() => setMenu('block')}>Block {l.name}</Btn></>
      : <><h2>Block {l.name}?</h2><p className="sub">You can undo this in Settings.</p><Btn kind="danger" onClick={() => { set({ blocked: [...s.blocked, id], unread: s.unread.filter((x) => x !== id) }); nav('/hellos') }}>Block {l.name}</Btn><Btn kind="second" onClick={() => setMenu('menu')}>Go back</Btn></>}
    </Sheet>}
  </main>
}

export function MeetUp() {
  const { id = '' } = useParams(), nav = useNavigate(), s = useStore(), l = local(id), [alt, setAlt] = useState(0), [note, setNote] = useState('')
  const p = place((s.chats[id] ?? []).flatMap((m) => m.placeId ?? []).at(-1) ?? l?.picks[0]), b = s.bookings.filter((x) => x.placeId === p?.id && x.date >= dayOffset(0)).at(-1)
  if (!l || !p) return <NotFound />
  const times = [...(b ? [{ d: b.date, t: b.time }] : []), { d: dayOffset(1), t: '11:00 AM' }, { d: dayOffset(1), t: '3:00 PM' }, { d: dayOffset(2), t: '6:00 PM' }], w = times[alt % times.length]
  const plan = `${p.name}, ${p.address}. ${shortDay(w.d)}, ${w.t}.`
  const share = async () => { try { if (navigator.share) await navigator.share({ text: `I’m meeting ${l.name} at ${plan}` }); else { await navigator.clipboard.writeText(`I’m meeting ${l.name} at ${plan}`); setNote('Plan copied. Paste it to a friend.') } } catch { /* closed */ } }
  return <Screen back title={`Meet ${l.name}`} foot={<><Btn onClick={() => { send(id, `Let’s meet. ${plan}`); nav(`/hellos/${id}`) }}>Send to {l.name}</Btn><Btn kind="second" onClick={() => setAlt(alt + 1)}>Suggest another time</Btn></>}>
    <Card className="meetcard"><i /><div><b style={{ fontSize: 17 }}>At {p.name}</b><p className="note" style={{ margin: '4px 0 10px' }} aria-live="polite">{shortDay(w.d)} · {w.t}{b && alt % times.length === 0 ? ' · your table' : ''}</p>{s.publicOnly && <Badge>Public place</Badge>}</div></Card>
    <h3>Stay safe</h3><Card><Row left={<i className="bullet" />} title="Meet only at the spot" sub="Public places, never at home" /><Row left={<i className="bullet" />} title="Share your plan" sub={note || 'Send time and place to a friend'} onClick={share} /><Row left={<i className="bullet" />} title="Report or block" sub="Anytime, from the chat menu" /></Card></Screen>
}
