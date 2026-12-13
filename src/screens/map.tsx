import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { PLACES, VIBES, local, place, type Place } from '../../shared/data.ts'
import MapView, { type Pin } from '../Map.tsx'
import { HOME, api, ApiError, dayOffset, hhmm, hoursLine, longDay, metres, seenAt, shortDay, useApi, usePlaceInfo, walk, type BiltPlace, type BiltTable, type PlaceInfo, type Slot, type Status, type Summary } from '../lib/api.ts'
import { NEED, count, explored, isRegular, mapPlaces, matchesOf, nextUp, set, uid, useStore, via, type Booking } from '../lib/store.ts'
import { Avatar, Back, Btn, Card, Chevron, Chip, Ring, Row, Screen, Sheet, Small, TabBar, Title, Toggle, Usual } from '../ui.tsx'

/** Where walks start: you, if you share location and are in the hood, else the middle of Greenpoint. */
export function useHere() {
  const { location: on } = useStore(), [me, setMe] = useState<{ lat: number; lng: number } | null>(null)
  useEffect(() => {
    if (!on || !navigator.geolocation) return setMe(null)
    navigator.geolocation.getCurrentPosition((p) => { const c = { lat: p.coords.latitude, lng: p.coords.longitude }; setMe(metres(c, HOME) < 4000 ? c : null) }, () => setMe(null), { timeout: 8000, maximumAge: 60_000 })
  }, [on])
  return { from: me ?? HOME, me }
}

type Klass = { id: string; title: string; studio: string; start: string; spots: number | null; points: number | null }
const classTime = (x: string) => /T\d\d:\d\d/.test(x) ? new Date(x.slice(0, 19)).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : ''
/** What Bilt says right now: points, the next open table at a pick, and the next class. */
function useBiltLive(pickId?: string, wantClass?: boolean) {
  const st = useApi<Status>('/bilt/status'), on = !!st.data?.signedIn
  const me = useApi<Summary>(on ? '/bilt/summary' : null)
  const [today, tomorrow] = [dayOffset(0), dayOffset(1)]
  const ask = (d: string) => `/bilt/availability/${pickId}?date=${d}&party=1`
  const a = useApi<{ slots: Slot[] }>(on && pickId ? ask(today) : null)
  const b = useApi<{ slots: Slot[] }>(on && pickId && (a.error || a.data && !a.data.slots.length) ? ask(tomorrow) : null)
  const k = useApi<{ classes: Klass[] }>(on && wantClass ? `/bilt/classes?date=${tomorrow}` : null)
  const r = useApi<{ tables: BiltTable[] }>(on ? '/bilt/reservations' : null)
  const t = a.data?.slots[0] ?? b.data?.slots[0]
  return { status: st.data, me, booked: r.data?.tables.find((x) => x.placeId), tablesKnown: !!st.data && (!on || !!r.data || !!r.error), klass: k.data?.classes.find((c) => c.spots !== 0), table: t && `${t.date === today ? 'Table tonight' : 'Table tomorrow'}`.replace('tonight', Number(t.raw.slice(0, 2)) < 17 ? 'today' : 'tonight') + ` ${t.time}` }
}

export function Home() {
  const nav = useNavigate(), s = useStore(), [q] = useSearchParams(), { from, me } = useHere()
  const [tapped, setBubble] = useState<boolean | null>(null), [low, setLow] = useState(innerHeight < 740), [toast] = useState(q.get('visited'))
  const places = mapPlaces(s), dark = !places.length
  const fogStreet = matchesOf(s).map((m) => m.l).find((l) => l.street && l.hood === 'Greenpoint' && !s.chats[l.id]?.length)
  const foggy = fogStreet && PLACES.filter((p) => p.street === fogStreet.street)
  const pins: Pin[] = useMemo(() => {
    const picks = places.filter((p) => !count(s, p.id))
    const lngs = places.map((p) => p.lng), west = Math.min(...lngs), wide = Math.max(...lngs) - west
    const a: Pin[] = places.map((p) => {
      const n = count(s, p.id), who = via(s, p.id)
      return { id: p.id, lat: p.lat, lng: p.lng, kind: n >= NEED ? 'lit' : n ? 'visit' : 'pick', label: !n && picks.length === 1 ? `${who.name}’s pick` : p.short, n: n && n < NEED ? `${n}/${NEED}` : undefined, left: wide > 0 && (p.lng - west) / wide > 0.7 }
    })
    if (me) a.push({ id: 'you', ...me, kind: 'you' })
    return a
  }, [s, me])
  const pick = places.find((p) => !count(s, p.id)) ?? matchesOf(s).flatMap((m) => m.l.picks.map(place)).find((p) => p && !count(s, p.id))
  const info = usePlaceInfo(pick?.id), up = nextUp(s), m0 = matchesOf(s)[0]?.l
  const live = useBiltLive(dark ? undefined : pick?.biltId && pick.id, dark || s.cats.includes('Fitness'))
  const next = [...s.bookings].filter((b) => b.date >= dayOffset(0)).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).find((b) => !s.visits.some((v) => v.placeId === b.placeId && new Date(v.at).toDateString() === new Date(`${b.date}T12:00`).toDateString()))
  const t = place(toast ?? undefined), pct = explored(s)
  // Nothing booked: Usual points at the foggy street on its own, so there's always a next step.
  const bubble = tapped ?? (!dark && !!fogStreet && live.tablesKnown && !live.booked && !next)
  useEffect(() => { if (toast) history.replaceState(history.state, '', '/map') }, [])
  return <Screen glow="none">
    <MapPortal><MapView pins={pins} onPin={(id) => nav(`/place/${id}`)} zoom={14.4} pad={{ top: innerHeight < 740 ? 215 : 270, bottom: low ? 150 : 385, left: 60, right: 60 }} attr={low ? 120 : 345} />
      {!dark && bubble && foggy && <div className="fogcloud" />}
      <div className="float">
        {t && <button className="toast" onClick={() => nav(`/spots/${t.id}/feedback`)}><Usual mood="happy" size={54} /><span style={{ flex: 1 }}>Visit logged at {t.short}<small><em>{Math.min(count(s, t.id), NEED)} of {NEED} visits</em> · tell {via(s, t.id).name} how it was</small></span></button>}
        <div className="cover"><Ring pct={pct} /><span><span className="num">{pct}%</span><small>of Greenpoint explored</small></span></div>
        {!dark && fogStreet && !bubble && !t && <div className="hi"><Avatar l={fogStreet} size={40} /><span>{fogStreet.name} knows {fogStreet.street}<small>You haven’t said hi yet</small></span><Small onClick={() => nav(`/locals/${fogStreet.id}`)}>Hi</Small></div>}
        {!t && <div className="side" style={bubble ? { top: 88 } : undefined}><button aria-label="Usual" onClick={() => fogStreet ? setBubble(!bubble) : nav('/locals')}><Usual mood={bubble ? 'curious' : 'happy'} size={60} /></button>
          <button className="round" aria-label="Find a place" onClick={() => nav('/find')}><svg viewBox="0 0 18 18" aria-hidden><circle cx="7.5" cy="7.5" r="5.5" fill="none" stroke="currentColor" strokeWidth="2" /><path d="m12 12 4.5 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg></button></div>}
        {bubble && fogStreet && !t && <button className="bubble" onClick={() => nav(`/locals/${fogStreet.id}`)}><b>{fogStreet.street} is still foggy</b><span>{fogStreet.name} knows it. <em>Say hi →</em></span></button>}
      </div>
      {dark && <div className="dark-msg"><Usual mood="happy" size={110} /><b>Your map is still dark</b><span>Every regular spot lights it up</span></div>}
      <section className="week">
        <button className="grab-area" aria-label={low ? 'Show this week' : 'Hide this week'} aria-expanded={!low} onClick={() => setLow(!low)}><i className="grab" /></button>
        {!low && <><div className="week-head"><h2>{dark ? 'Start here' : 'This week'}</h2>{live.status?.available && <button className={`live ${live.me.data ? 'on' : ''}`} onClick={() => nav(live.status!.signedIn ? '/me' : '/start/connect')}>{!live.status.signedIn ? 'Connect Bilt' : live.me.data ? `Bilt · ${live.me.data.tier ?? 'Member'} · ${(live.me.data.points ?? 0).toLocaleString('en-US')} points` : live.me.error ? 'Bilt didn’t answer' : 'Asking Bilt'}</button>}</div>
          {dark ? <>
            {m0 && <button className="todo-row" onClick={() => nav(`/locals/${m0.id}`)}><i>Matched</i><b>{m0.name} · {m0.since}</b></button>}
            <button className="todo-row" onClick={() => nav(m0 ? `/locals/${m0.id}` : '/start/taste')}><i className="blue">First step</i><b>{m0 ? 'Say hi and get your first pick' : 'Tell Usual what you’re into'}</b></button>
            {live.klass && <button className="todo-row" onClick={() => nav('/classes')}><i>Live on Bilt</i><b className="one">{live.klass.title} · tomorrow {classTime(live.klass.start)}</b></button>}
          </> : <>
            {live.booked ? <button className="todo-row" onClick={() => nav(`/place/${live.booked!.placeId}`)}><i>{live.booked.date === dayOffset(0) ? 'Today' : shortDay(live.booked.date)} · {hhmm(live.booked.time)}</i><b>{place(live.booked.placeId!)?.short} · your table on Bilt</b></button>
              : next && <button className="todo-row" onClick={() => nav(`/place/${next.placeId}`)}><i>{next.date === dayOffset(0) ? 'Today' : shortDay(next.date)} · {next.time}</i><b>{place(next.placeId)?.name} · booked</b></button>}
            {pick && <button className="todo-row" onClick={() => nav(`/place/${pick.id}`)}><i>{live.table ? `${live.table} · Bilt` : info?.open ? 'Open now' : info?.open === false ? 'For later' : 'Next up'}</i><b>{via(s, pick.id).name}’s pick · {walk(pick, from)} min walk</b></button>}
            {up && !(next && pick) && <button className="todo-row" onClick={() => nav(`/place/${up.id}`)}><i className="blue">{NEED - count(s, up.id) === 1 ? 'One more visit' : 'Two more visits'}</i><b>{up.short} · then you’re a regular</b></button>}
            <button className="todo-row" onClick={() => nav('/tables')}><i className="blue">String · Resy</i><b>Find a table tonight · 8 places at once</b></button>
          </>}</>}
      </section></MapPortal>
    <footer className="foot" style={{ position: 'absolute', inset: 'auto 0 0' }}><TabBar /></footer>
  </Screen>
}
const MapPortal = ({ children }: { children: React.ReactNode }) => <div style={{ position: 'absolute', inset: 0, zIndex: 1 }}>{children}</div>

export function Explore() {
  const nav = useNavigate(), jun = local('jun')!
  return <Screen glow="none">
    <MapPortal><MapView blue pins={[]} center={{ lat: 40.7165, lng: -73.9578 }} zoom={14.2} pad={{ top: 60, bottom: 260, left: 0, right: 0 }} attr={320} />
      <div className="float" style={{ justifyItems: 'center' }}><div className="seg"><button onClick={() => nav('/map')}>My hood</button><button className="on" aria-current="page">Exploring</button></div><span className="note" style={{ margin: 0 }}>Williamsburg · you’re new here</span></div></MapPortal>
    <footer className="foot" style={{ position: 'absolute', inset: 'auto 0 0' }}>
      <Card className="pad"><b style={{ fontSize: 17 }}>Here you’re the newcomer</b><p className="note" style={{ marginTop: 4 }}>Here, a local lights the way for you.</p>
        <div className="hi" style={{ background: '#EEF4FE', boxShadow: 'none', borderRadius: 20, margin: '14px 0 12px', maxWidth: 'none' }}><Avatar l={jun} size={40} /><span><b>Jun knows Bedford Ave</b><small style={{ color: 'var(--mid)' }}>Swap picks with Jun</small></span><Small onClick={() => nav('/locals/jun/rules')}>Hi</Small></div>
        <button onClick={() => nav('/lamp/swap')} style={{ color: 'var(--blue)', fontSize: 13, fontWeight: 600, minHeight: 32 }}>Hood swap · trade picks with a local</button></Card>
      <TabBar /></footer>
  </Screen>
}

const cheap = (i?: PlaceInfo | null) => { const n = i?.price?.match(/\d+/); return n ? Number(n[0]) <= 20 : false }
export function Find() {
  const nav = useNavigate(), s = useStore(), { from } = useHere()
  const [text, setText] = useState(''), [near, setNear] = useState<string[]>([]), [vibes, setVibes] = useState<string[]>([])
  const [lit, setLit] = useState(false), [mine, setMine] = useState(false), [bilt, setBilt] = useState(false), [list, setList] = useState(false)
  const needs = near.includes('Open now') || near.includes('Under $$')
  const infos = useInfos(needs)
  const flip = (a: string[], x: string) => a.includes(x) ? a.filter((y) => y !== x) : [...a, x]
  const picks = new Set(matchesOf(s).flatMap((m) => m.l.picks))
  const hits = PLACES.filter((p) => {
    const i = infos?.[p.id], words = `${p.name} ${p.kind} ${p.tags.join(' ')} ${p.address}`.toLowerCase()
    return text.toLowerCase().split(/\s+/).every((w) => words.includes(w)) && (!near.includes('Open now') || i?.open === true) && (!near.includes('10 min walk') || walk(p, from) <= 10) && (!near.includes('Under $$') || cheap(i))
      && vibes.every((v) => p.tags.includes(v)) && (!lit || isRegular(s, p.id)) && (!mine || picks.has(p.id)) && (!bilt || !!p.biltId)
  }).sort((a, b) => walk(a, from) - walk(b, from))
  return <Screen tabs foot={<Btn disabled={!hits.length} onClick={() => setList(true)}>{needs && !infos ? 'Checking hours' : hits.length ? `Show ${hits.length} ${hits.length === 1 ? 'place' : 'places'}` : 'No places match'}</Btn>}>
    <input className="input" type="search" style={{ minHeight: 52, borderRadius: 26 }} placeholder="Search places or vibes" aria-label="Search places or vibes" value={text} onChange={(e) => setText(e.target.value)} />
    <h3>Right now</h3><div className="chips">{['Open now', '10 min walk', 'Under $$'].map((x) => <Chip key={x} on={near.includes(x)} onClick={() => setNear(flip(near, x))}>{x}</Chip>)}</div>
    <h3>Your vibe</h3><div className="chips">{[...VIBES.slice(0, 5), 'Jazz'].map((x) => <Chip key={x} on={vibes.includes(x)} onClick={() => setVibes(flip(vibes, x))}>{x}</Chip>)}</div>
    <h3>Show</h3><Card><Row title="Lit up spots only" right={<Toggle label="Lit up spots only" on={lit} set={setLit} />} /><Row title="Picks from my locals" right={<Toggle label="Picks from my locals" on={mine} set={setMine} />} /><Row title="On Bilt Dining" right={<Toggle label="On Bilt Dining" on={bilt} set={setBilt} />} /></Card>
    <Card className="flat" style={{ marginTop: 16 }}><Row className="strong" title="Classes nearby" sub="Live from Bilt Fitness" right={<Chevron />} onClick={() => nav('/classes')} /></Card>
    {needs && <p className="note">Hours and prices via String. Places we can’t check right now are left out.</p>}
    {list && <Sheet label="Places" close={() => setList(false)}><h2>{hits.length} {hits.length === 1 ? 'place' : 'places'}</h2><Card style={{ marginTop: 16 }}>{hits.map((p) => <Row key={p.id} title={p.name} sub={`${p.kind} · ${walk(p, from)} min walk`} onClick={() => nav(`/place/${p.id}`)} />)}</Card></Sheet>}
  </Screen>
}
function useInfos(on: boolean) {
  const [v, set] = useState<Record<string, PlaceInfo> | null>(null)
  useEffect(() => { if (on && !v) Promise.all(PLACES.map((p) => api<PlaceInfo>(`/place/${p.id}`).then((i) => [p.id, i] as const, () => [p.id, { found: false, checkedAt: 0 }] as const))).then((a) => set(Object.fromEntries(a))) }, [on])
  return v
}

const sky = () => { const h = new Date().getHours(); return h < 5 || h >= 20 ? 'Late now' : h < 11 ? 'Morning now' : h < 16 ? 'Afternoon now' : 'Sunset now' }
export function PlacePage() {
  const { id } = useParams(), [q] = useSearchParams(), nav = useNavigate(), s = useStore(), p = place(id), info = usePlaceInfo(id), { from } = useHere()
  const [book, setBook] = useState(q.has('book'))
  if (!p) return <NotFound />
  const n = count(s, p.id), who = via(s, p.id), left = NEED - n, shut = /permanently closed/i.test(info?.hours ?? '')
  return <Screen foot={<>{shut ? <Btn onClick={() => nav(`/spots/${p.id}/closed`)}>See similar spots</Btn> : p.biltId ? <Btn onClick={() => setBook(true)}>Book with Bilt</Btn> : <Btn onClick={() => nav(`/pay/${p.id}`)}>Pay here with Bilt</Btn>}
    <Btn kind="second" onClick={() => open(`https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=${encodeURIComponent(`${p.name}, ${p.address}, Brooklyn, NY`)}`, '_blank', 'noopener')}>Directions</Btn></>}>
    <div className="sunset" style={{ marginTop: -18 }}><span>{sky()}</span><Back /><h1>{p.name}</h1><p>Recommended by {who.name}</p></div>
    {n >= NEED ? <Card className="flat"><Row className="strong" title="You’re a regular here" sub={`${n} visits`} right={<Small onClick={() => nav(`/spots/${p.id}`)}>Open</Small>} /></Card>
      : <Card className="pad prog"><Usual mood="curious" size={66} /><h2>Becoming a regular</h2><p className="note" style={{ marginTop: 2 }}>{n} of {NEED} visits</p><ol>{[1, 2, 3].map((i) => <li key={i} className={i <= n ? 'on' : ''}>{i === 3 ? 'Regular' : `Visit ${i}`}</li>)}</ol></Card>}
    {n < NEED && <p style={{ color: 'var(--mid)', margin: '12px 0 14px', fontSize: 14 }}>{left === 1 ? 'One more visit and you’re a regular here.' : `${left} visits and you’re a regular here.`}</p>}
    <Card className="pad"><b>{hoursLine(info)}{info?.price ? ` · ${info.price}` : ''}</b><p style={{ color: 'var(--mute)', marginTop: 6 }}>{p.kind} · {walk(p, from)} min walk</p>
      {info?.found && (info.busyNow || info.rating) && <p style={{ color: 'var(--mute)' }}>{[info.busyNow, info.rating && `${info.rating} from ${info.reviews?.toLocaleString('en-US')} reviews`].filter(Boolean).join(' · ')}</p>}
      <p className="note" style={{ fontSize: 12, fontWeight: 600, marginTop: 10 }}>{info?.found ? seenAt(info) : info ? 'String didn’t find the hours' : 'Asking String'}</p></Card>
    {p.biltId && <BiltCard p={p} />}
    {!shut && p.biltId && <Card className="flat"><Row className="strong" title="Here now?" sub="Pay with Bilt to log the visit" right={<Small onClick={() => nav(`/pay/${p.id}`)}>Pay</Small>} /></Card>}
    {book && <BookSheet p={p} close={() => setBook(false)} />}
  </Screen>
}

/** The place as Bilt lists it, and your table here if Bilt has one. */
function BiltCard({ p }: { p: Place }) {
  const b = useApi<BiltPlace>(`/bilt/place/${p.id}`), st = useApi<Status>('/bilt/status')
  const r = useApi<{ tables: BiltTable[] }>(st.data?.signedIn ? '/bilt/reservations' : null), mine = r.data?.tables.filter((x) => x.placeId === p.id) ?? []
  const d = b.data
  return <>
    {mine.map((x) => <Card key={x.reservationId} className="flat"><Row className="strong" title={`Your table · ${x.date === dayOffset(0) ? 'today' : shortDay(x.date)} ${hhmm(x.time)}`} sub={`${x.party ?? ''}${x.party ? (x.party === 1 ? ' person' : ' people') + ' · ' : ''}booked on Bilt${x.platform === 'open_table' ? ' via OpenTable' : ''}`} /></Card>)}
    {d && <Card className="pad bilt-card">
      <div className="table-head"><b>On Bilt</b>{d.partner && <span className="open">Bilt Dining</span>}</div>
      <p style={{ color: 'var(--mute)', marginTop: 4 }}>{[d.cuisine, d.rating && `★ ${d.rating.toFixed(1)}`, d.priceRange].filter(Boolean).join(' · ')}</p>
      {d.perks.map((x) => <p key={x} className="perk">{x}</p>)}
      {d.about && <p className="note" style={{ margin: '8px 0 0' }}>{d.about}</p>}
      <p className="note" style={{ fontSize: 12, fontWeight: 600, margin: '10px 0 0' }}>{d.live ? 'Live from Bilt' : `From Bilt, ${new Date(d.checkedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`}{d.url && <> · <a href={d.url} target="_blank" rel="noopener">Open on Bilt</a></>}</p>
    </Card>}
  </>
}

function BookSheet({ p, close }: { p: Place; close: () => void }) {
  const nav = useNavigate(), [day, setDay] = useState(0), [party, setParty] = useState(1), [slot, setSlot] = useState<Slot | null>(null)
  const [step, setStep] = useState<'pick' | 'confirm' | 'opened'>('pick'), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const date = dayOffset(day), st = useApi<Status>('/bilt/status'), on = !!st.data?.signedIn
  const a = useApi<{ slots: Slot[]; inApp: boolean; bookingUrl: string | null }>(on ? `/bilt/availability/${p.id}?date=${date}&party=${party}` : null)
  useEffect(() => { setSlot(null); setErr('') }, [date, party])
  const done = (b: Omit<Booking, 'id' | 'placeId' | 'date' | 'party' | 'tell'>) => { const id = uid(); set((s) => ({ bookings: [...s.bookings, { id, placeId: p.id, date, party, tell: true, ...b }], saved: [...new Set([...s.saved, p.id])] })); nav(`/booked/${id}`) }
  const reserve = async () => {
    setBusy(true); setErr('')
    try { const r = await api('/bilt/reserve', { placeId: p.id, date, time: slot!.raw, party, confirmed: true }); done({ time: slot!.time, status: 'confirmed', confirmation: r.confirmation, reservationId: r.reservationId }) }
    catch (e) { const x = e as ApiError; setErr(x.message); setBusy(false); setStep('pick'); if (x.code === 'gone') { setSlot(null); a.retry() } }
  }
  const link = slot?.url ?? a.data?.bookingUrl
  return <Sheet label={`Book ${p.name}`} close={close}>
    {step === 'confirm' && slot ? <>
      <h2>Reserve a real table?</h2><p className="sub">This books at {p.name} on your Bilt account.</p>
      <Card style={{ marginTop: 18 }}><Row title={longDay(date)} sub={slot.time} /><Row title={party === 1 ? 'Table for one' : `Table for ${party}`} sub={p.address} /></Card>
      <Btn disabled={busy} onClick={reserve}>{busy ? 'Booking' : `Yes, reserve ${slot.time}`}</Btn><Btn kind="second" disabled={busy} onClick={() => setStep('pick')}>Go back</Btn></>
    : step === 'opened' && slot ? <>
      <h2>Did you book {slot.time}?</h2><p className="sub">{p.name} takes bookings on its own page.</p>
      <Btn onClick={() => done({ time: slot.time, status: 'self' })}>Yes, I booked it</Btn><Btn kind="second" onClick={() => setStep('pick')}>Not yet</Btn></>
    : <>
      <h2>Book {p.name}</h2><p className="sub">Live tables from Bilt Dining</p>
      {!st.loading && !on ? <>
        <Card className="pad" style={{ marginTop: 18 }}><b>{st.data?.available === false ? 'Live tables run on the local build' : 'Sign in to see live tables'}</b><p className="note" style={{ marginTop: 4 }}>Times come from your own Bilt account.</p></Card>
        {st.data?.available !== false && <Btn onClick={() => nav('/start/connect')}>Connect Bilt</Btn>}
        {p.resy && <Btn kind={st.data?.available === false ? 'primary' : 'second'} onClick={() => nav(`/tables?only=${p.id}`)}>See open tables on Resy</Btn>}</>
      : <>
        <h3>{longDay(date)}</h3>
        <div className="chips scroll" style={{ paddingBottom: 8 }}>{[0, 1, 2, 3, 4, 5, 6].map((d) => <Chip key={d} on={d === day} onClick={() => setDay(d)}>{d === 0 ? 'Today' : shortDay(dayOffset(d)).split(',')[0]}</Chip>)}</div>
        <div className="chips scroll" aria-busy={a.loading || st.loading}>{a.loading || st.loading ? [1, 2, 3, 4].map((i) => <span key={i} className="skel" />) : a.data?.slots.map((x) => <Chip key={x.raw} on={slot?.raw === x.raw} onClick={() => setSlot(x)}>{x.time.replace(/ [AP]M/, '')}</Chip>)}</div>
        {a.data && !a.data.slots.length && <p className="note" style={{ margin: 0 }}>No online tables that day. Try another day, or walk in.</p>}
        {a.error && <p className="err" role="alert" style={{ margin: 0 }}>{a.error.message}</p>}
        <h3 style={{ marginTop: 16 }}>Party</h3><div className="chips">{[1, 2, 3, 4].map((n) => <Chip key={n} on={n === party} onClick={() => setParty(n)}>{n === 1 ? 'Just me' : n}</Chip>)}</div>
        <Card className="flat" style={{ marginTop: 20 }}><Row className="strong" title="Pay with Bilt on this visit" sub="It logs the visit for you" /></Card>
        {err && <p className="err" role="alert">{err}</p>}
        {slot && !slot.inApp && link ? <Btn onClick={() => { open(link, '_blank', 'noopener'); setStep('opened') }}>Open booking page</Btn> : <Btn disabled={!slot} onClick={() => setStep('confirm')}>{slot ? `Reserve ${slot.time}` : 'Pick a time'}</Btn>}
        <p className="fine">{slot && !slot.inApp ? 'This place finishes bookings on its own page.' : 'Nothing is booked until you confirm.'}</p></>}
    </>}
  </Sheet>
}

export function Booked() {
  const { id } = useParams(), nav = useNavigate(), s = useStore(), b = s.bookings.find((x) => x.id === id), p = place(b?.placeId)
  const [busy, setBusy] = useState(false), [ask, setAsk] = useState(false), [err, setErr] = useState('')
  if (!b || !p) return <NotFound />
  const who = via(s, p.id), drop = () => { set({ bookings: s.bookings.filter((x) => x.id !== b.id) }); nav('/map') }
  const cal = () => {
    const [h, m, ap] = b.time.match(/(\d+):(\d+) ([AP]M)/)!.slice(1), hh = String((Number(h) % 12) + (ap === 'PM' ? 12 : 0)).padStart(2, '0'), d = b.date.replaceAll('-', '')
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Lantern//EN', 'BEGIN:VEVENT', `UID:${b.id}@lantern`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART;TZID=America/New_York:${d}T${hh}${m}00`, 'DURATION:PT90M', `SUMMARY:${p.name}`, `LOCATION:${p.address}\\, Brooklyn\\, NY`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = `${p.id}.ics`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  }
  const cancel = async () => { setBusy(true); try { await api('/bilt/cancel', { reservationId: b.reservationId }); drop() } catch (e) { setErr((e as Error).message); setBusy(false); setAsk(false) } }
  return <Screen foot={<><Btn onClick={() => nav('/map')}>Done</Btn><Btn kind="second" onClick={cal}>Add to calendar</Btn></>}>
    <div className="hero"><Usual mood="happy" size={130} /></div><Title center sub={`${p.name} · ${shortDay(b.date)} · ${b.time}`}>You’re booked</Title>
    <Card><Row title={b.party === 1 ? 'Table for one' : `Table for ${b.party}`} sub={p.address} />
      <Row title={b.status === 'confirmed' ? 'Bilt Dining' : 'Booked on their page'} sub={b.confirmation ? `Confirmation ${b.confirmation}` : b.status === 'confirmed' ? 'It’s in your Bilt reservations' : 'Your confirmation is in your email'} />
      <Row title={`Tell ${who.name}?`} sub={`${who.name} will know you went`} right={<Toggle label={`Tell ${who.name}`} on={b.tell} set={(tell) => set({ bookings: s.bookings.map((x) => x.id === b.id ? { ...x, tell } : x) })} />} /></Card>
    {err && <p className="err" role="alert">{err}</p>}
    <Btn kind="text" style={{ marginTop: 10 }} onClick={() => setAsk(true)}>{b.status === 'confirmed' ? 'Cancel booking' : 'Remove from Lantern'}</Btn>
    {ask && <Sheet label="Cancel booking" close={() => setAsk(false)}><h2>{b.reservationId ? 'Cancel this table?' : 'Remove it here?'}</h2><p className="sub">{b.reservationId ? `${p.name} will get it back.` : 'This doesn’t cancel the table. Do that where you booked it.'}</p><Btn kind="danger" disabled={busy} onClick={b.reservationId ? cancel : drop}>{busy ? 'Cancelling' : b.reservationId ? 'Cancel table' : 'Remove'}</Btn><Btn kind="second" onClick={() => setAsk(false)}>Keep it</Btn></Sheet>}
  </Screen>
}

export function Classes() {
  const nav = useNavigate(), [day, setDay] = useState(1), [k, setK] = useState<Klass | null>(null), [busy, setBusy] = useState(false), [msg, setMsg] = useState('')
  const st = useApi<Status>('/bilt/status'), on = !!st.data?.signedIn
  const c = useApi<{ classes: Klass[] }>(on ? `/bilt/classes?date=${dayOffset(day)}` : null), me = useApi<Summary>(on ? '/bilt/summary' : null)
  const short = !!k?.points && me.data?.points != null && me.data.points < k.points
  const book = async () => { setBusy(true); try { await api('/bilt/book-class', { id: k!.id, points: k!.points, confirmed: true }); setMsg(`Booked ${k!.title}.`); c.retry() } catch (e) { setMsg((e as Error).message) } setBusy(false); setK(null) }
  return <Screen back title="Classes nearby">
    <div className="chips scroll">{[0, 1, 2, 3, 4].map((d) => <Chip key={d} on={d === day} onClick={() => setDay(d)}>{d === 0 ? 'Today' : shortDay(dayOffset(d)).split(',')[0]}</Chip>)}</div>
    {msg && <p className="note" role="status" style={{ margin: '0 0 12px' }}>{msg}</p>}
    {!st.loading && !on ? <Card className="pad"><b>Sign in to see live classes</b><p className="note" style={{ marginTop: 4 }}>They come from Bilt Fitness.</p><Btn style={{ marginTop: 16 }} disabled={st.data?.available === false} onClick={() => nav('/start/connect')}>Connect Bilt</Btn></Card>
      : c.data?.classes.length ? <Card>{c.data.classes.map((x, i) => <Row key={x.id} title={`${x.title} · ${classTime(x.start)}`} sub={[x.studio, x.spots != null && `${x.spots} ${x.spots === 1 ? 'spot' : 'spots'} left`, x.points && `${x.points.toLocaleString('en-US')} points`].filter(Boolean).join(' · ')} right={<Small tone={i ? 'soft' : 'ink'} disabled={x.spots === 0} onClick={() => { setMsg(''); setK(x) }}>Book</Small>} />)}</Card>
        : <Card className="pad">{c.error ? c.error.message : c.data ? 'No classes that day.' : 'Asking Bilt Fitness'}</Card>}
    <Card className="flat" style={{ marginTop: 16 }}><Row className="strong" left={<Avatar l={local('ana')!} size={40} />} title="Ana likes classes too" sub="Live classes from Bilt Fitness" onClick={() => nav('/locals/ana')} /></Card>
    {k && <Sheet label="Book class" close={() => setK(null)}><h2>{k.title}</h2><p className="sub">{k.studio} · {longDay(k.start.slice(0, 10))} · {classTime(k.start)}</p>
      <Card style={{ marginTop: 18 }}><Row title="Pay with points" sub={me.data?.points != null ? `You have ${me.data.points.toLocaleString('en-US')}` : 'Checking your points'} right={<b>{k.points?.toLocaleString('en-US') ?? 'Ask studio'}</b>} /></Card>
      <Btn disabled={busy || short || !k.points || me.data?.points == null} onClick={book}>{busy ? 'Booking' : short ? 'Not enough points' : `Use ${k.points?.toLocaleString('en-US') ?? ''} points`}</Btn><p className="fine">This books a real class and spends real points.</p></Sheet>}
  </Screen>
}

export function NotFound() { const nav = useNavigate(); return <Screen back="/map" foot={<Btn onClick={() => nav('/map')}>Back to the map</Btn>}><div className="hero" style={{ marginTop: 40 }}><Usual mood="shy" size={130} /></div><Title center sub="That page isn’t here.">Lost the light</Title></Screen> }
