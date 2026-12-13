import { useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { PLACES, local, place } from '../../shared/data.ts'
import { api, dayOffset, hhmm, shortDay, useApi, usePlaceInfo, walk, when, type BiltTable, type RentDay, type Status, type Summary } from '../lib/api.ts'
import { NEED, count, greeted, isRegular, litPlaces, matchesOf, reset, set, shareLocation, useStore, via } from '../lib/store.ts'
import { Avatar, Badge, Btn, Card, Chevron, Chip, MiniMap, Row, Screen, Sheet, Small, Title, Toggle, Usual, type Mood } from '../ui.tsx'
import { since } from './spots.tsx'

const DAY = 86_400_000
export function Me() {
  const nav = useNavigate(), s = useStore(), st = useApi<Status>('/bilt/status'), b = useApi<Summary>(st.data?.signedIn ? '/bilt/summary' : null), lit = litPlaces(s).length, days = Math.floor((Date.now() - s.joinedAt) / DAY), left = 30 - days
  const lease = b.data?.lease, moved = lease && lease.neighborhood && !/greenpoint|brooklyn/i.test(lease.neighborhood) ? lease.neighborhood : null
  return <Screen tabs><div className="title" style={{ marginBottom: 12 }}><input className="name-in" aria-label="Your name" placeholder="Your name" value={s.name} maxLength={24} onChange={(e) => set({ name: e.target.value })} /><p>Greenpoint · here {since(s.joinedAt)}{s.sample ? ' · sample history' : ''}</p></div>
    <div className="chips"><Badge tone="glow">{s.lamp.on ? 'Lamplighter' : 'Newcomer'}</Badge><button onClick={() => nav('/map/explore')}><Badge tone="blue">Exploring Williamsburg</Badge></button></div>
    <div className="points"><span>Bilt points</span><div><b className="num">{b.data?.points != null ? b.data.points.toLocaleString('en-US') : '–'}</b>{b.data ? `${b.data.tier ?? 'Bilt'} tier · live from your account` : st.data?.signedIn ? b.error ? 'Bilt didn’t answer' : 'Reading your account' : <button onClick={() => nav('/start/connect')} style={{ textDecoration: 'underline', textUnderlineOffset: 3, minHeight: 32 }}>Connect Bilt to see them</button>}</div></div>
    {moved && <Card className="flat"><Row className="strong" title="New lease, new hood" sub={`Bilt spotted your move to ${moved}`} right={<Chevron />} onClick={() => nav('/me/lease')} /></Card>}
    {st.data?.signedIn && <BiltThings />}
    <Card className="flat"><Row className="strong" title={days >= 365 ? 'One year in Greenpoint' : 'One month in Greenpoint'} sub={left > 0 ? `In ${left} ${left === 1 ? 'day' : 'days'} · see it so far` : 'Your card is ready'} right={<Chevron />} onClick={() => nav(days >= 365 ? '/me/year' : '/me/month')} /></Card>
    <Card className="flat"><Row className="strong" title="Lamplighter mode" sub={s.lamp.on ? 'You’re lighting the way' : `Opens at 3 lit spots · you have ${lit}`} right={<Small tone="glow" onClick={() => nav(s.lamp.on ? '/lamp' : '/lamp/join')}>Open</Small>} /></Card>
    <Card style={{ marginTop: 16 }}><Row title="My data" right={<Chevron />} onClick={() => nav('/me/data')} /><Row title="Notifications" right={<Chevron />} onClick={() => nav('/me/notifications')} /><Row title="Settings" right={<Chevron />} onClick={() => nav('/me/settings')} /></Card></Screen>
}

/** Your tables and this Rent Day's experiences, straight from Bilt. */
function BiltThings() {
  const nav = useNavigate(), r = useApi<{ tables: BiltTable[] }>('/bilt/reservations'), o = useApi<{ offers: RentDay[] }>('/bilt/rent-day')
  const tables = r.data?.tables ?? [], offers = o.data?.offers ?? []
  return <>
    {tables.length > 0 && <><h3 className="sec">Your tables on Bilt</h3><Card>{tables.map((x) => <Row key={x.reservationId} title={x.placeId ? place(x.placeId)!.name : x.name} sub={`${x.date === dayOffset(0) ? 'Today' : shortDay(x.date)} · ${hhmm(x.time)}${x.party ? ` · ${x.party} ${x.party === 1 ? 'person' : 'people'}` : ''}`} right={x.placeId ? <Chevron /> : undefined} onClick={x.placeId ? () => nav(`/place/${x.placeId}`) : undefined} />)}</Card></>}
    {offers.length > 0 && <><h3 className="sec">This Rent Day on Bilt</h3><Card>{offers.slice(0, 3).map((x) => <Row key={x.title} title={x.title} sub={[x.cost, x.about].filter(Boolean).join(' · ')} right={<Chevron />} onClick={x.url ? () => open(x.url!, '_blank', 'noopener') : undefined} />)}</Card></>}
  </>
}

/** One poster for both the month and the year, always with the real time so far. */
export function Poster({ year }: { year?: boolean }) {
  const s = useStore(), ref = useRef<HTMLDivElement>(null), [msg, setMsg] = useState(''), days = Math.max(1, Math.floor((Date.now() - s.joinedAt) / DAY))
  const big = days >= 365 ? `${Math.floor(days / 365)} ${days < 730 ? 'year' : 'years'}` : days >= 30 ? `${Math.floor(days / 30)} ${days < 60 ? 'month' : 'months'}` : days >= 7 ? `${Math.floor(days / 7)} ${days < 14 ? 'week' : 'weeks'}` : `${days} ${days === 1 ? 'day' : 'days'}`
  const blob = async () => { const { toBlob } = await import('html-to-image'); await document.fonts.ready; return toBlob(ref.current!, { pixelRatio: 3, style: { margin: '0' } }) }
  const save = async () => { try { const b = await blob(); if (!b) throw 0; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'lantern-card.png'; a.click(); setMsg('Image saved.') } catch { setMsg('That didn’t save. Try again.') } }
  const share = async () => { try { const b = await blob(), f = new File([b!], 'lantern-card.png', { type: 'image/png' }); if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] }); else await save() } catch (e) { if ((e as Error).name !== 'AbortError') setMsg('That didn’t share. Try Save image.') } }
  const lit = litPlaces(s).length, n = s.visits.length, third = year ? 1 + (s.chats.jun?.length ? 1 : 0) : greeted(s).length
  const hearts = [[-64, -43.2], [-14, 2.8], [36, 48.8], [81, 90.2]]
  return <Screen back foot={<><Btn onClick={share}>Share</Btn><Btn kind="second" onClick={save}>Save image</Btn></>}>
    <div ref={ref} className={`poster ${year ? 'lilac' : 'pink'}`}>{year ? <div className="dots">{Array.from({ length: 12 }, (_, i) => <i key={i} className={[0, 3, 6, 9].includes(i) ? 'w' : ''} />)}</div> : hearts.map(([left, top], i) => <img key={i} className="art" src={`/assets/month-${i}.svg`} style={{ left, top }} alt="" />)}
      <span className="logo">lantern</span><span className="date">{new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}</span><b className="big">{big}</b><span className="in">in Greenpoint</span>
      <dl>{[[lit, lit === 1 ? 'lit spot' : 'lit spots'], [n, n === 1 ? 'visit' : 'visits'], [third, year ? (third === 1 ? 'hood' : 'hoods') : third === 1 ? 'local' : 'locals']].map(([a, b]) => <div key={b}><dt>{b}</dt><dd>{a}</dd></div>)}</dl></div>
    <p className="note center" role="status" style={{ marginTop: 28 }}>{msg || (s.sample ? 'Made from the sample history.' : '')}</p></Screen>
}

export function MyData() {
  const nav = useNavigate(), s = useStore(), [ask, setAsk] = useState(false), [err, setErr] = useState('')
  const d = (k: 'lease' | 'card' | 'taste') => (v: boolean) => set({ data: { ...s.data, [k]: v } })
  return <Screen back title="My data" foot={<Btn kind="second" onClick={() => setAsk(true)}>Delete my history</Btn>}><p style={{ color: 'var(--mute)', margin: '4px 0 20px' }}>What we use, and why. Turn anything off. Locals only see the spots you share.</p>
    <Card><Row title="Lease (Bilt)" sub="Find your neighborhood" right={<Toggle label="Lease" on={s.data.lease} set={d('lease')} />} /><Row title="Card visits (Bilt)" sub="Log visits to lit spots" right={<Toggle label="Card visits" on={s.data.card} set={d('card')} />} /><Row title="Location" sub="Walking times and your dot" right={<Toggle label="Location" on={s.location} set={(v) => shareLocation(v, setErr)} />} /><Row title="Taste tags" sub="Match you with locals" right={<Toggle label="Taste tags" on={s.data.taste} set={d('taste')} />} /></Card>
    {err && <p className="note" role="status">{err}</p>}<p className="note">Your history stays in this browser. Lantern keeps no copy.</p>
    {ask && <Sheet label="Delete my history" close={() => setAsk(false)}><h2>Delete everything?</h2><p className="sub">Visits, chats and tags are gone for good. Real bookings stay in Bilt.</p><Btn kind="danger" onClick={() => { reset(); nav('/', { replace: true }) }}>Delete my history</Btn><Btn kind="second" onClick={() => setAsk(false)}>Keep it</Btn></Sheet>}</Screen>
}

export function Settings() {
  const nav = useNavigate(), s = useStore(), st = useApi<Status>('/bilt/status'), [open, setOpen] = useState<'blocked' | 'bilt' | null>(null), [busy, setBusy] = useState(false)
  const out = async () => { setBusy(true); try { await api('/bilt/logout', {}); st.retry(); setOpen(null) } finally { setBusy(false) } }
  return <Screen back title="Settings"><h3 style={{ marginTop: 4 }}>Nudges</h3><div className="chips">{([['once', 'Once a week'], ['twice', 'Twice a week'], ['off', 'Off']] as const).map(([k, t]) => <Chip key={k} on={s.nudges === k} onClick={() => set({ nudges: k })}>{t}</Chip>)}</div>
    <h3>Safety</h3><Card><Row title="Meet in public places only" sub="Shown before every meetup" right={<Toggle label="Meet in public places only" on={s.publicOnly} set={(publicOnly) => set({ publicOnly })} />} /><Row title="Blocked people" sub={s.blocked.length ? s.blocked.map((x) => local(x)?.name).join(', ') : 'None'} right={<Chevron />} onClick={() => setOpen('blocked')} /></Card>
    <h3>Account</h3><Card><Row title="Bilt connection" sub={st.data ? st.data.signedIn ? 'Connected' : st.data.available ? 'Not connected' : 'Runs on the local build' : 'Checking'} right={<Chevron />} onClick={() => st.data?.signedIn ? setOpen('bilt') : nav('/start/connect')} /><Row title="Community rules" right={<Chevron />} onClick={() => nav('/rules')} /></Card>
    {open === 'blocked' && <Sheet label="Blocked people" close={() => setOpen(null)}><h2>Blocked people</h2><Card style={{ marginTop: 16 }}>{s.blocked.length ? s.blocked.map((id) => <Row key={id} left={<Avatar l={local(id)!} size={40} />} title={local(id)!.name} right={<Small tone="soft" onClick={() => set({ blocked: s.blocked.filter((x) => x !== id) })}>Unblock</Small>} />) : <Row title="Nobody" sub="You can block anyone from the chat" />}</Card></Sheet>}
    {open === 'bilt' && <Sheet label="Bilt connection" close={() => setOpen(null)}><h2>Disconnect Bilt?</h2><p className="sub">Lantern forgets your sign-in. Your spots stay.</p><Btn kind="danger" disabled={busy} onClick={out}>Disconnect</Btn><Btn kind="second" onClick={() => setOpen(null)}>Stay connected</Btn></Sheet>}</Screen>
}

export function Notifications() {
  const nav = useNavigate(), s = useStore(), pick = matchesOf(s).map((m) => place(m.l.picks[0])!).find((p) => p && !isRegular(s, p.id)), info = usePlaceInfo(pick?.id)
  type N = { t: string; sub: string; at: number; to: string; tone?: string }
  const list: N[] = []
  PLACES.forEach((p) => { const v = s.visits.filter((x) => x.placeId === p.id).sort((a, b) => a.at - b.at)
    if (v[NEED - 1]) list.push({ t: `You’re a regular at ${p.short}`, sub: `${via(s, p.id).name}’s pick lit up`, at: v[NEED - 1].at, to: `/spots/${p.id}`, tone: 'hot' })
    else if (v.length === NEED - 1) list.push({ t: 'One more visit', sub: `${p.short}, then you’re a regular`, at: v.at(-1)!.at, to: `/place/${p.id}` }) })
  if (pick && info?.open) list.push({ t: `${via(s, pick.id).name}’s pick is open now`, sub: `${walk(pick)} min walk`, at: Date.now(), to: `/place/${pick.id}` })
  s.unread.forEach((id) => list.push({ t: `${local(id)!.name} said hi`, sub: local(id)!.line, at: s.chats[id]?.at(-1)?.at ?? Date.now(), to: `/hellos/${id}` }))
  if (!s.chats.jun?.length) list.push({ t: 'Exploring Williamsburg?', sub: 'Jun can show you around', at: s.joinedAt, to: '/map/explore', tone: 'blue' })
  return <Screen back title="Notifications">{list.sort((a, b) => b.at - a.at).map((n, i) => <Card key={i} className="flat"><Row className="strong" left={<i className={`tile ${n.tone ?? ''}`} />} title={n.t} sub={n.sub} right={<time>{when(n.at)}</time>} onClick={() => nav(n.to)} /></Card>)}</Screen>
}

export function NewLease() {
  const nav = useNavigate(), [q] = useSearchParams(), s = useStore(), st = useApi<Status>('/bilt/status'), b = useApi<Summary>(st.data?.signedIn ? '/bilt/summary' : null)
  const l = b.data?.lease, real = l && l.neighborhood && !/greenpoint/i.test(l.neighborhood) ? l.neighborhood : null, to = real ?? (q.get('preview')?.slice(0, 24) || null), lit = litPlaces(s).length
  if (!to) return <Screen back foot={<Btn onClick={() => nav('/me')}>Back</Btn>}><div className="hero"><Usual mood="neutral" size={130} /></div><Title center sub="We’ll tell you here when Bilt shows a new lease.">No move yet</Title></Screen>
  return <Screen foot={<><Btn onClick={() => nav(`/locals/empty?hood=${encodeURIComponent(to)}`)}>Start in {to}</Btn><Btn kind="second" onClick={() => nav('/me')}>Not now</Btn></>}><div className="hero"><Usual mood="surprised" size={130} /></div><Title center sub={real ? `Bilt spotted your move to ${to}.` : `Preview: a move to ${to}.`}>New lease, new hood</Title>
    <Card><Row className="strong" title="Greenpoint stays yours" sub={`${lit} lit ${lit === 1 ? 'spot' : 'spots'}${s.lamp.on ? ' · you’re still its Lamplighter' : ''}`} /><Row className="strong" title={<span style={{ color: 'var(--blue)' }}>{to} starts in the fog</span>} sub="We’ll find you locals there" /></Card></Screen>
}

// ---- Lamplighter ----
const lamp = (p: Partial<ReturnType<typeof useStore>['lamp']>) => set((s) => ({ lamp: { ...s.lamp, ...p } }))
const ASK = [{ id: 'sora', name: 'Sora', tone: 'green' as const, d: 11, line: 'both love bookstores' }, { id: 'leo', name: 'Leo', tone: 'pink' as const, d: 22, line: 'late night spots' }]
const ago = (d: number) => new Date(Date.now() - d * DAY).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
export function Join() {
  const nav = useNavigate(), s = useStore(), lit = litPlaces(s), [off, setOff] = useState<string[]>([]), ready = lit.length >= 3, share = lit.filter((p) => !off.includes(p.id)), one = nextBest(s)
  if (!ready) return <Screen back foot={<Btn onClick={() => nav(one ? `/place/${one.id}` : '/map')}>{one ? `Go to ${one.short}` : 'Back to the map'}</Btn>}><div className="hero"><Usual mood="neutral" size={130} /></div><Title center sub={`You have ${lit.length}. ${3 - lit.length} more and you can light the way for someone new.`}>Opens at 3 lit spots</Title></Screen>
  return <Screen back foot={<Btn disabled={!share.length} onClick={() => { lamp({ on: true, shares: share.map((p) => p.id) }); nav('/lamp/requests', { replace: true }) }}>Become a Lamplighter</Btn>}><div className="hero"><Usual mood="lamplighter" size={130} /></div><Title center sub={`You’re a regular at ${lit.length} spots. Pass it on.`}>Light the way in Greenpoint</Title>
    <h3>Spots you’ll share</h3><Card>{lit.map((p) => <Row key={p.id} title={p.name} sub={`${count(s, p.id)} visits`} right={<Toggle label={`Share ${p.name}`} on={!off.includes(p.id)} set={(v) => setOff(v ? off.filter((x) => x !== p.id) : [...off, p.id])} />} />)}</Card>
    <input className="input" style={{ marginTop: 16, minHeight: 52 }} placeholder="Your taste in one line" aria-label="Your taste in one line" maxLength={60} value={s.lamp.taste} onChange={(e) => lamp({ taste: e.target.value })} /></Screen>
}
const nextBest = (s: ReturnType<typeof useStore>) => PLACES.filter((p) => count(s, p.id) && !isRegular(s, p.id)).sort((a, b) => count(s, b.id) - count(s, a.id))[0]
export function Requests() {
  const nav = useNavigate(), s = useStore(), open = ASK.filter((a) => !s.lamp.accepted.includes(a.id) && !s.lamp.passed.includes(a.id))
  const full = s.lamp.accepted.length >= s.lamp.pace
  return <Screen back="/me" title="Requests">
    {s.lamp.breakOn ? <Card className="pad">New requests go to other Lamplighters while you’re on a break.</Card> : open.map((a) => <Card key={a.id}><Row className="strong" left={<Avatar l={a} />} title={a.name} sub={`New since ${ago(a.d)} · ${a.line}`} /><div className="two-btn"><Small disabled={full} onClick={() => lamp({ accepted: [...s.lamp.accepted, a.id] })}>Accept</Small><Small tone="soft" onClick={() => lamp({ passed: [...s.lamp.passed, a.id] })}>Pass</Small></div></Card>)}
    {!s.lamp.breakOn && !open.length && <Card className="pad"><b>All caught up</b><p className="note" style={{ marginTop: 4 }}>{s.lamp.accepted.length ? `You’re helping ${ASK.filter((a) => s.lamp.accepted.includes(a.id)).map((a) => a.name).join(' and ')}.` : 'New requests show up here.'}</p></Card>}
    <h3>Your pace</h3><Card style={{ padding: '16px 18px 4px' }}><b style={{ fontWeight: 500 }}>Newcomers a week</b><div className="pace">{[1, 2, 3, 4, 5].map((n) => <button key={n} aria-pressed={s.lamp.pace === n} className={s.lamp.pace === n ? 'on' : ''} onClick={() => lamp({ pace: n })}>{n}</button>)}</div><div style={{ borderTop: '1px solid var(--line)' }}><Row title="Taking a break" right={<Toggle label="Taking a break" on={s.lamp.breakOn} set={(breakOn) => { lamp({ breakOn }); if (breakOn) nav('/lamp/break') }} />} /></div></Card>
    <p className="note">Busy? We pass new requests to another Lamplighter.</p><Card className="flat"><Row className="strong" title="Your light" sub="See who you helped" right={<Chevron />} onClick={() => nav('/lamp')} /></Card><p className="sample-note">Sample requests for this demo</p></Screen>
}
export function Light() {
  const nav = useNavigate(), s = useStore(), shares = s.lamp.shares.map((x) => place(x)!).filter(Boolean), n = s.lamp.accepted.length
  if (!s.lamp.on) return <Join />
  return <Screen back="/me"><Title>Your light</Title><div className="points" style={{ borderRadius: 28, marginTop: -8 }}><b className="num" style={{ fontSize: 56, letterSpacing: '-.04em' }}>{n}</b><p style={{ marginTop: 12, fontWeight: 500 }}>{n === 1 ? 'newcomer' : 'newcomers'} finding spots through you</p></div>
    <div className="stats" style={{ gridTemplateColumns: '1fr 1fr' }}><div className="stat"><b className="num">{shares.length}</b><small>spots you share</small></div><div className="stat"><b className="num">{s.lamp.pace}</b><small>newcomers a week</small></div></div>
    <h3>My picks map</h3>{shares.length ? <MiniMap dots={shares} tag="Public · newcomers can browse" /> : <Card className="pad">You aren’t sharing any spots.</Card>}
    <p className="note">Bilt points for real visits are our plan. Bilt has no way to send them from an app yet. Paid picks are marked.</p>
    <Card style={{ marginTop: 16 }}><Row title="Requests" right={<Chevron />} onClick={() => nav('/lamp/requests')} /><Row title="Hood swap" right={<Chevron />} onClick={() => nav('/lamp/swap')} /></Card></Screen>
}
export function Swap() {
  const nav = useNavigate(), s = useStore(), lit = litPlaces(s), jun = local('jun')!, [off, setOff] = useState<string[]>([])
  return <Screen back foot={<Btn disabled={!lit.length || lit.every((p) => off.includes(p.id))} onClick={() => { lamp({ swap: true }); nav(s.agreed ? '/hellos/jun' : '/locals/jun/rules') }}>{s.lamp.swap ? 'Open chat with Jun' : 'Start swap with Jun'}</Btn>}><Title sub="Trade picks with Jun from Williamsburg.">Hood swap</Title>
    <Card className="pad"><div className="swap"><div><Avatar l={{ name: s.name || 'Y', tone: 'orange' }} size={56} /><b>Greenpoint</b><small>{lit.length} lit {lit.length === 1 ? 'spot' : 'spots'}</small></div><svg width="24" height="20" viewBox="0 0 24 20" aria-hidden><path d="M2 6h18m-4-4 4 4-4 4M22 14H4m4-4-4 4 4 4" fill="none" stroke="#9c9ca3" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg><div><Avatar l={jun} size={56} /><b>Williamsburg</b><small>Bedford Ave</small></div></div></Card>
    <h3>You’ll share</h3><Card>{lit.length ? lit.map((p) => <Row key={p.id} title={p.name} right={<Toggle label={`Share ${p.name}`} on={!off.includes(p.id)} set={(v) => setOff(v ? off.filter((x) => x !== p.id) : [...off, p.id])} />} />) : <Row title="No lit spots yet" sub="Become a regular somewhere first" />}</Card></Screen>
}
export function Break() {
  const nav = useNavigate(), s = useStore(), back = new Date(Date.now() + (((8 - new Date().getDay()) % 7) || 7) * DAY)
  const mood: Mood = 'sleepy'
  return <Screen back="/lamp/requests" foot={<Btn onClick={() => { lamp({ breakOn: false }); nav('/lamp/requests') }}>End break</Btn>}><div className="hero"><Usual mood={mood} size={130} /></div><Title center sub="New requests go to other Lamplighters.">You’re on a break</Title>
    <Card className="flat"><Row title="Back on" right={<b>{back.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</b>} /></Card><Card className="flat"><Row title="Your spots stay public" sub={`Newcomers can still browse your ${s.lamp.shares.length} picks`} /></Card></Screen>
}
