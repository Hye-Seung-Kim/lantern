import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { PLACES, place } from '../../shared/data.ts'
import { send } from '../lib/chat.ts'
import { api, clockAt, dayOffset, hoursLine, money, seenAt, useApi, usePlaceInfo, walk, when, type BiltPlace, type MenuPrice, type Status } from '../lib/api.ts'
import { NEED, addVisit, count, explored, get, isRegular, litPlaces, mapPlaces, sameDay, set, uid, useStore, via, visitedPlaces } from '../lib/store.ts'
import { Badge, Btn, Card, Chevron, Row, Screen, Sheet, Small, Title, Usual } from '../ui.tsx'
import { NotFound, useHere } from './map.tsx'

export const since = (t: number) => { const d = Math.floor((Date.now() - t) / 86_400_000); return d < 1 ? 'since today' : d < 7 ? `for ${d} ${d === 1 ? 'day' : 'days'}` : d < 30 ? `for ${Math.floor(d / 7)} ${d < 14 ? 'week' : 'weeks'}` : `for ${Math.floor(d / 30)} ${d < 60 ? 'month' : 'months'}` }
const WIN = ['', '', 'l', '', 'l', 'w', '', '', 'w', 'l', '', 'w']

export function Spots() {
  const nav = useNavigate(), s = useStore(), lit = litPlaces(s), part = visitedPlaces(s).filter((p) => !isRegular(s, p.id))
  const now = new Date(), month = s.visits.filter((v) => { const d = new Date(v.at); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear() }).length, hoods = 1 + (s.chats.jun?.length ? 1 : 0)
  return <Screen tabs><Title sub={`Greenpoint · ${s.lamp.on ? 'Lamplighter' : `Newcomer ${since(s.joinedAt)}`}${s.sample ? ' · sample' : ''}`}>My spots</Title>
    <div className="tiles">
      <button className="t hood" onClick={() => nav('/map')}><div className="art">{WIN.map((w, i) => <i key={i} className={w} />)}</div><span>Greenpoint</span><img className="ti" src="/assets/t-pin.svg" alt="" /><p><b>{explored(s)}</b>%</p></button>
      <button className="t lit" onClick={() => document.getElementById('lit')?.scrollIntoView({ behavior: 'smooth' })}><img className="art" src="/assets/heart-0.svg" style={{ left: -13.5, top: -1.9 }} alt="" /><img className="art" src="/assets/heart-1.svg" style={{ left: 11.5, top: 21.1 }} alt="" /><img className="art" src="/assets/heart-2.svg" style={{ left: 36.5, top: 44.1 }} alt="" /><span>Lit up</span><img className="ti" src="/assets/t-flame.svg" alt="" /><p><b>{lit.length}</b>{lit.length === 1 ? 'spot' : 'spots'}</p></button>
      <button className="t month" onClick={() => nav('/spots/visits')}><div className="art">{Array.from({ length: 15 }, (_, i) => <i key={i} className={i < month ? 'l' : ''} />)}</div><span>This month</span><img className="ti" src="/assets/t-cal.svg" alt="" /><p><b>{month}</b>{month === 1 ? 'visit' : 'visits'}</p></button>
      <button className="t explore" onClick={() => nav('/map/explore')}><img className="art" src="/assets/ex-0.svg" style={{ left: 60, top: 95 }} alt="" /><img className="art" src="/assets/ex-1.svg" style={{ left: -40, top: 60 }} alt="" /><img className="art" src="/assets/ex-2.svg" style={{ left: 70, top: -30 }} alt="" /><span>Exploring</span><img className="ti" src="/assets/t-compass.svg" alt="" /><p><b>{hoods}</b>{hoods === 1 ? 'hood' : 'hoods'}</p></button>
    </div>
    <h2 id="lit">{lit.length || !part.length ? 'Lit up' : 'Almost lit'}</h2>
    {[...lit, ...part].map((p) => <Card key={p.id} className="flat"><Row className="strong" left={<img src="/assets/lit.svg" width={30} height={30} alt="" style={{ opacity: isRegular(s, p.id) ? 1 : 0.45 }} />} title={p.name} sub={isRegular(s, p.id) ? `Regular · thanks to ${via(s, p.id).name}${p.usual ? ` · your usual: ${p.usual.item.toLowerCase()}` : ''}` : `${count(s, p.id)} of ${NEED} visits`} onClick={() => nav(isRegular(s, p.id) ? `/spots/${p.id}` : `/place/${p.id}`)} /></Card>)}
    {!lit.length && !part.length && <Card className="pad"><b>Nothing lit yet</b><p className="note" style={{ marginTop: 4 }}>Visit a spot 3 times and it lights up here.</p></Card>}
    <Card className="flat"><Row title="All visits" onClick={() => nav('/spots/visits')} right={<Chevron />} /></Card></Screen>
}

/** Log a visit, tell the local if the booking said to, and say where to go next. */
function visit(id: string, via_: 'bilt' | 'manual', key = uid()) {
  addVisit({ id: key, placeId: id, via: via_ })
  const s = get(), who = via(s, id), today = dayOffset(0)
  if (s.bookings.some((b) => b.placeId === id && b.date === today && b.tell) && s.chats[who.id]?.length) send(who.id, `I went to ${place(id)!.name}!`)
  return count(s, id) === NEED ? `/spots/${id}/regular` : `/map?visited=${id}`
}
export function Visits() {
  const nav = useNavigate(), s = useStore(), [pick, setPick] = useState(false), [msg, setMsg] = useState('')
  const rows = [...s.visits].sort((a, b) => b.at - a.at), nth = (v: typeof rows[0]) => s.visits.filter((x) => x.placeId === v.placeId && x.at <= v.at).length
  const went = (id: string) => { setPick(false); if (s.visits.some((v) => v.placeId === id && sameDay(v.at))) return setMsg('You already logged that spot today.'); nav(visit(id, 'manual')) }
  const mine = mapPlaces(s), list = [...mine, ...PLACES.filter((p) => !mine.includes(p))]
  return <Screen back tabs title="Visits">
    {rows.length ? <Card>{rows.map((v) => <Row key={v.id} title={place(v.placeId)!.name} sub={`${when(v.at)} · ${v.via === 'bilt' ? s.sample ? 'card' : 'checkout' : 'checked in'} · visit ${nth(v)}`} right={<Badge tone={v.via === 'bilt' ? 'glow' : 'peach'}>{v.via === 'bilt' ? 'Bilt' : 'Manual'}</Badge>} />)}</Card> : <Card className="pad"><b>No visits yet</b><p className="note" style={{ marginTop: 4 }}>Pay with Bilt at a spot, or check in here.</p></Card>}
    <Card style={{ marginTop: 20 }}><Row className="strong" left={<Usual mood="curious" size={52} />} title="No Bilt card here?" sub={msg || 'Tap when you’re there.'} right={<Small onClick={() => setPick(true)}>I went</Small>} /></Card>
    {s.sample && <p className="sample-note">Sample history for the demo</p>}
    {pick && <Sheet label="Where did you go?" close={() => setPick(false)}><h2>Where did you go?</h2><p className="sub">One visit a day counts per spot.</p><Card style={{ marginTop: 16 }}>{list.map((p) => <Row key={p.id} title={p.name} sub={count(s, p.id) ? `${count(s, p.id)} ${count(s, p.id) === 1 ? 'visit' : 'visits'}` : p.kind} onClick={() => went(p.id)} />)}</Card></Sheet>}
  </Screen>
}

export function Regular() {
  const { id = '' } = useParams(), nav = useNavigate(), s = useStore(), p = place(id)
  const bp = useApi<BiltPlace>(p?.biltId ? `/bilt/place/${id}` : null), bonus = bp.data?.perks.find((x) => /points/i.test(x))
  if (!p || !isRegular(s, id)) return <NotFound />
  const who = via(s, id), tell = () => { if (s.agreed || s.chats[who.id]?.length) { send(who.id, `I’m a regular at ${p.name} now!`); nav(`/hellos/${who.id}`) } else nav(`/locals/${who.id}`) }
  return <Screen className="moment" foot={<><Btn onClick={tell}>Tell {who.name}</Btn><Btn kind="text" onClick={() => nav(`/spots/${id}`)}>See my spot</Btn></>}>
    <div className="rings">{[190, 260, 330, 400].map((d, i) => <i key={d} style={{ width: d, height: d, animationDelay: `${i * 90}ms`, opacity: 1 - i * 0.2 }} />)}<Usual mood="happy" size={190} /></div>
    <div className="center"><h1 className="now">You’re a regular here now.</h1><p style={{ color: 'var(--mute)', marginTop: 8, fontWeight: 500 }}>{p.name} · a regular spot, thanks to {who.name}</p></div>
    {p.usual && <button className="card perk" style={{ width: '100%', marginTop: 20 }} onClick={() => nav(`/pay/${id}`)}><span className="ten">10<small>%</small></span><span><b style={{ fontSize: 17 }}>Your usual, 10% off</b><p className="note" style={{ margin: '4px 0 8px' }}>{p.usual.item} · paid with Bilt</p><Badge>{bonus ? bonus.replace(' when you eat here', ' here') : 'Demo perk'}</Badge></span></button>}
  </Screen>
}

const FEEL = [['Loved it', 'I’ll be back'], ['Good, not my thing', 'Still glad I went'], ['Not for me', 'Help them pick better']]
export function Feedback() {
  const { id = '' } = useParams(), nav = useNavigate(), s = useStore(), p = place(id), [f, setF] = useState(s.feedback[id] ?? FEEL[0][0]), [note, setNote] = useState('')
  if (!p) return <NotFound />
  const who = via(s, id), go = () => { set({ feedback: { ...s.feedback, [id]: f } }); if (s.chats[who.id]?.length) { send(who.id, `${p.name}: ${f.toLowerCase()}.${note.trim() ? ` ${note.trim()}` : ''}`); nav(`/hellos/${who.id}`) } else nav(`/locals/${who.id}`) }
  const last = s.visits.filter((v) => v.placeId === id).at(-1)
  return <Screen back foot={<Btn onClick={go}>Send to {who.name}</Btn>}><div className="hero"><Usual mood="curious" size={120} /></div><Title center sub={`${last?.via === 'bilt' ? 'Logged from Bilt.' : 'Logged from your check-in.'} ${who.name} will hear.`}>How was {p.short}?</Title>
    {FEEL.map(([a, b]) => <button key={a} aria-pressed={f === a} className={`choice ${f === a ? 'on' : ''}`} onClick={() => setF(a)}><b>{a}</b><small>{b.replace('them', who.name)}</small></button>)}
    <input className="input" style={{ marginTop: 16, minHeight: 52 }} placeholder={`Add a note for ${who.name} (optional)`} aria-label="Note" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} /></Screen>
}

export function Spot() {
  const { id = '' } = useParams(), nav = useNavigate(), s = useStore(), p = place(id), info = usePlaceInfo(id)
  if (!p) return <NotFound />
  const vs = s.visits.filter((v) => v.placeId === id).sort((a, b) => a.at - b.at), third = vs[NEED - 1], joined = s.joined.includes(id)
  if (!third) return <NotFound />
  return <Screen back="/spots" tabs><div className="band"><Badge tone="glow">Lit up</Badge><h1>{p.name}</h1><p>Your regular spot · thanks to {via(s, id).name}</p></div>
    <div className="stats"><div className="stat"><b className="num">{vs.length}</b><small>visits</small></div><div className="stat"><b>{p.usual?.item ?? 'Not set'}</b><small>your usual</small></div><div className="stat"><b>{new Date(third.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</b><small>regular since</small></div></div>
    <h3>This week</h3>
    <Card className="flat"><Row className="strong" title="Regulars’ table · Sun 10 am" sub="4 regulars going · sample event" right={<Small tone={joined ? 'soft' : 'ink'} onClick={() => set({ joined: joined ? s.joined.filter((x) => x !== id) : [...s.joined, id] })}>{joined ? 'Going' : 'Join'}</Small>} /></Card>
    <Card className="flat"><Row className="strong" title={hoursLine(info)} sub={info?.found ? seenAt(info) : 'Hours via String'} onClick={() => nav(`/place/${id}`)} /></Card>
    {p.usual && <Card className="flat"><Row className="strong" title="Regulars perk" sub="10% off your usual · demo perk" right={<Badge>Bilt</Badge>} onClick={() => nav(`/pay/${id}`)} /></Card>}
    <Card className="flat"><Row className="strong" title="Invite a friend" sub="Share your hood card" right={<Chevron />} onClick={() => nav('/invite')} /></Card></Screen>
}

export function Closed() {
  const { id = '' } = useParams(), nav = useNavigate(), s = useStore(), p = place(id), info = usePlaceInfo(id), { from } = useHere()
  if (!p) return <NotFound />
  const shut = /permanently closed/i.test(info?.hours ?? ''), who = via(s, id)
  const near = PLACES.filter((x) => x.id !== id).map((x) => ({ x, n: x.tags.filter((t) => p.tags.includes(t)).length })).sort((a, b) => b.n - a.n || walk(a.x, from) - walk(b.x, from)).slice(0, 2)
  return <Screen back foot={<Btn onClick={() => nav(s.chats[who.id]?.length ? `/hellos/${who.id}` : `/locals/${who.id}`)}>Ask {who.name} for more</Btn>}><div className="hero"><Usual mood="sleepy" size={112} /></div>
    <Title center sub={shut ? 'String noticed the shop shut its doors.' : info ? `${hoursLine(info)}. This screen shows up if it ever closes.` : 'Checking with String'}>{shut ? `${p.short} closed` : `${p.short} is still here`}</Title>
    <h3>Similar spots nearby</h3><Card>{near.map(({ x }, i) => { const on = s.saved.includes(x.id); return <Row key={x.id} title={x.name} sub={`${x.kind} · ${walk(x, from)} min walk`} right={<Small tone={i || on ? 'soft' : 'ink'} onClick={() => set({ saved: on ? s.saved.filter((y) => y !== x.id) : [...s.saved, x.id] })}>{on ? 'Saved' : 'Save'}</Small>} /> })}</Card>
    <p className="note">Your visits there stay in your history.</p></Screen>
}

export function Pay() {
  const { id = '' } = useParams(), nav = useNavigate(), s = useStore(), p = place(id), [busy, setBusy] = useState(false), [err, setErr] = useState(''), st = useApi<Status>('/bilt/status')
  const mp = useApi<MenuPrice>(p?.usual?.from ? `/price/${id}` : null), read = mp.data?.live ? mp.data : null
  if (!p?.usual) return <NotFound />
  const base = read?.cents ?? p.usual.cents, perk = isRegular(s, id), cents = perk ? Math.round(base * 0.9) : base, today = s.visits.some((v) => v.placeId === id && sameDay(v.at))
  const go = async () => { setBusy(true); setErr(''); try { const r = await api<{ url: string }>('/checkout', { placeId: id, perk, price: read ?? undefined }); location.href = r.url } catch (e) { setErr((e as Error).message); setBusy(false) } }
  return <Screen back title={`Pay at ${p.short}`} foot={<><Btn disabled={busy || st.data?.checkout === false} onClick={go}>{busy ? 'Opening Bilt Checkout' : `Pay ${money(cents)}`}</Btn>{!today && <Btn kind="text" onClick={() => nav(visit(id, 'manual'))}>I paid another way</Btn>}</>}>
    <div className="pay"><Badge tone="white">{p.usual.from ? 'Menu price' : 'Demo price'}</Badge><span>{perk ? 'Your usual' : 'At the counter'}</span><h2>{p.usual.item}</h2><b className="num">{money(cents)}</b><small>{perk ? `${money(base)} · 10% regulars perk` : 'Pay here and the visit logs itself'}</small></div>
    {p.usual.from && <p className="note" style={{ marginTop: 0, marginBottom: 12 }} aria-live="polite">{mp.loading ? 'String is reading the menu now' : read ? `Checked on ${p.short}’s menu at ${clockAt(read.checkedAt)} via String` : `From ${p.short}’s menu (${p.usual.from})`}</p>}
    <Card><Row title="Bilt Checkout" sub="You’ll enter a card on Bilt’s page" /><Row title={today ? 'Already visited today' : 'Counts as a visit'} sub={today ? 'One visit a day counts' : `Visit ${count(s, id) + 1} at ${p.short}`} /></Card>
    <p className="note">This is Bilt’s test checkout. No real money moves and no points are added.</p>
    {st.data?.checkout === false && <p className="err">Checkout isn’t set up on this server.</p>}{err && <p className="err" role="alert">{err}</p>}</Screen>
}

/** Back from Bilt. The address bar proves nothing, so ask the server what Bilt says. */
export function PayReturn() {
  const { id = '' } = useParams(), [q] = useSearchParams(), nav = useNavigate(), s = useStore(), p = place(id), sid = q.get('sessionId'), ok = q.get('outcome') === 'success' && !!sid
  const [st, setSt] = useState<'check' | 'waiting' | 'no' | 'unlogged' | 'again'>(ok ? 'check' : 'no'), tries = useRef(0)
  const check = async () => {
    setSt('check')
    for (let i = 0; i < 6; i++) {
      const r = await api<{ paid: boolean; placeId: string | null; status: string }>(`/checkout/${sid}`).catch(() => null)
      if (r?.paid && r.placeId === id) {
        if (s.visits.some((v) => v.id === sid)) return nav('/map', { replace: true })
        if (s.visits.some((v) => v.placeId === id && sameDay(v.at))) return setSt('again')
        if (!s.data.card) return setSt('unlogged')
        return log('bilt')
      }
      if (r && /CANCEL|EXPIRED|FAILED/.test(r.status)) return setSt('no')
      await new Promise((x) => setTimeout(x, 1500))
    }
    setSt('waiting')
  }
  const log = (how: 'bilt' | 'manual') => nav(visit(id, how, sid!), { replace: true })
  useEffect(() => { if (ok && !tries.current++) check() }, [])
  if (!p) return <NotFound />
  const T = { check: ['Checking with Bilt', 'One second.'], waiting: ['Bilt is still working', 'The payment isn’t confirmed yet.'], no: ['Not paid', 'Nothing was charged and no visit was logged.'], unlogged: ['Paid', 'Card visits are off, so this one isn’t logged.'], again: ['Paid', 'Today’s visit here was already logged.'] }[st]
  return <Screen foot={st === 'check' ? undefined : st === 'waiting' ? <Btn onClick={check}>Check again</Btn> : st === 'no' ? <><Btn onClick={() => nav(`/pay/${id}`, { replace: true })}>Try again</Btn><Btn kind="second" onClick={() => nav(`/place/${id}`, { replace: true })}>Back to {p.short}</Btn></> : <>{st === 'unlogged' && <Btn onClick={() => log('manual')}>Log this visit</Btn>}<Btn kind={st === 'again' ? 'primary' : 'second'} onClick={() => nav('/map', { replace: true })}>Done</Btn></>}>
    <div className="hero" style={{ marginTop: 100 }}><Usual mood={st === 'no' ? 'shy' : st === 'check' || st === 'waiting' ? 'curious' : 'happy'} size={150} /></div><div aria-live="polite"><Title center sub={T[1]}>{T[0]}</Title></div></Screen>
}

export function Invite() {
  const s = useStore(), [msg, setMsg] = useState(''), n = litPlaces(s).length
  const text = 'Come find your usual in Greenpoint.', url = location.origin, isLocal = location.hostname === 'localhost'
  const copy = async () => { try { await navigator.clipboard.writeText(url); setMsg(isLocal ? 'Copied. It only opens on this computer until Lantern is online.' : 'Link copied.') } catch { setMsg(url) } }
  const share = async () => { if (!navigator.share) return copy(); try { await navigator.share({ title: 'lantern', text, url }) } catch { /* closed */ } }
  return <Screen back foot={<><Btn onClick={share}>Share card</Btn><Btn kind="second" onClick={copy}>Copy link</Btn></>}>
    <div className="poster warm"><Usual mood="happy" size={130} /><h2 style={{ margin: '14px 0 14px' }}>Come find your usual<br />in Greenpoint</h2><p className="note" style={{ margin: 0 }}>From {s.name || 'a neighbor'}{n ? ` · regular at ${n} ${n === 1 ? 'spot' : 'spots'}` : ''}</p><div style={{ marginTop: 'auto' }}><Badge tone="glow">Ask me for my picks</Badge></div></div>
    <p className="note center" role="status" style={{ marginTop: 24 }}>{msg || 'Send it to a friend who just moved here.'}</p></Screen>
}
