import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { CATS, LOCALS, VIBES, local } from '../../shared/data.ts'
import { matchLocals, tagsFrom } from '../../shared/match.ts'
import MapView from '../Map.tsx'
import { HOME, api, metres, useApi, type Status, type Summary } from '../lib/api.ts'
import { loadSample, matchesOf, set, shareLocation, useStore } from '../lib/store.ts'
import { Avatar, Badge, Btn, Card, Chip, Icon, Row, SampleNote, Screen, Sheet, Title, Toggle, Usual } from '../ui.tsx'

export function Welcome() {
  const nav = useNavigate(), s = useStore()
  useEffect(() => { if (s.onboarded) nav('/map', { replace: true }) }, [])
  return <Screen foot={<>
    <Btn onClick={() => nav('/start/connect')}>Get started</Btn>
    <Btn kind="text" onClick={() => { loadSample(); nav('/map') }}>See it three weeks in</Btn>
  </>}><div className="welcome">
    <Usual mood="happy" size={190} />
    <img className="word" src="/assets/wordmark.svg" width={168} height={36} alt="lantern" />
    <h1>Find your usual in a new city.</h1>
    <p>Locals show you around.<br />Usual keeps the lights on.</p>
  </div></Screen>
}

export function Connect() {
  const nav = useNavigate(), [q] = useSearchParams(), s = useStore()
  const st = useApi<Status>('/bilt/status')
  const me = useApi<Summary>(st.data?.signedIn ? '/bilt/summary' : null)
  const d = me.data, back = q.get('bilt')
  const lease = d ? d.lease ? [d.lease.neighborhood, d.lease.city].filter(Boolean).join(', ') : d.lease === false ? 'No lease on Bilt yet' : 'Bilt didn’t answer' : 'Finds your hood'
  const card = d ? d.hasCard ? 'Connected' : d.hasCard === false ? 'No Bilt card yet' : 'Bilt didn’t answer' : 'Logs your visits'
  const on = !!st.data?.signedIn
  return <Screen back="/" step={1} foot={<>
    {on ? <Btn onClick={() => nav('/start/hood')} disabled={me.loading}>{me.loading ? 'Reading your account' : 'Continue'}</Btn>
      : <Btn disabled={st.loading || st.data?.available === false} onClick={() => { location.href = '/api/bilt/login' }}>Continue with Bilt</Btn>}
    {on ? <p className="fine" style={{ margin: 0, minHeight: 36 }}>Signed in to Bilt</p> : <Btn kind="text" onClick={() => nav('/start/hood')}>Continue without Bilt</Btn>}
  </>}>
    <Title sub="Your lease finds your hood. Your card logs visits.">Connect Bilt</Title>
    <Card>
      <Row left={<span className="disc"><img src="/assets/lease.svg" width={20} height={20} alt="" /></span>} title="Lease" sub={lease} className="strong" />
      <Row left={<span className="disc"><img src="/assets/card.svg" width={20} height={20} alt="" /></span>} title="Card visits" sub={card} className="strong" />
      <Row left={<span className="disc"><img src="/assets/private.svg" width={20} height={20} alt="" /></span>} title="Private" sub="Never shared with locals" className="strong" />
    </Card>
    {back === 'failed' && !on && <p className="err" role="alert">Bilt sign-in didn’t finish. Try again.</p>}
    {back === 'cancelled' && !on && <p className="note">You left Bilt sign-in. You can try again.</p>}
    {st.error && <p className="err" role="alert">{st.error.message}</p>}
    {st.data?.available === false && <p className="note">Bilt sign-in runs on the local build. You can still look around here.</p>}
    {s.sample && <p className="note">This replaces the sample history.</p>}
  </Screen>
}

const HOODS = ['Greenpoint', 'Williamsburg', 'Bushwick', 'Astoria']
export function Hood() {
  const nav = useNavigate(), s = useStore(), [pick, setPick] = useState(false), [err, setErr] = useState('')
  const st = useApi<Status>('/bilt/status')
  const me = useApi<Summary>(st.data?.signedIn && s.data.lease ? '/bilt/summary' : null)
  const l = me.data?.lease, fromLease = !!l && /greenpoint/i.test(`${l.neighborhood}`)
  // With location on, the map shows where you really are and names that neighborhood.
  const [here, setHere] = useState<{ lat: number; lng: number } | null>(null), [at, setAt] = useState<{ hood: string | null; area: string | null } | null>(null)
  useEffect(() => {
    setHere(null); setAt(null)
    if (!s.location || !navigator.geolocation) return
    let on = true
    navigator.geolocation.getCurrentPosition((p) => {
      if (!on) return
      const c = { lat: p.coords.latitude, lng: p.coords.longitude }
      setHere(c)
      api<{ hood: string | null; area: string | null }>(`/where?lat=${c.lat.toFixed(3)}&lng=${c.lng.toFixed(3)}`).then((w) => on && setAt(w), () => on && setAt({ hood: null, area: null }))
    }, () => {}, { timeout: 10_000, maximumAge: 60_000 })
    return () => { on = false }
  }, [s.location])
  const named = at?.hood ?? at?.area ?? null
  const inHood = !here ? true : at?.hood ? /greenpoint/i.test(at.hood) : metres(here, HOME) < 1600
  const away = !!here && !!at && !inHood && !fromLease
  const label = !here ? 'Greenpoint, Brooklyn' : !at ? 'Finding you' : named ? [at.hood, at.area].filter(Boolean).join(', ') : 'You are here'
  const go = () => {
    if (away) return nav(`/locals/empty?hood=${encodeURIComponent((named ?? 'your hood').slice(0, 30))}`)
    set({ hoodFrom: fromLease ? 'lease' : here && inHood ? 'location' : 'picked' }); nav('/start/taste')
  }
  return <Screen back="/start/connect" step={2} foot={<><Btn onClick={go}>Yes, that’s me</Btn><Btn kind="text" onClick={() => setPick(true)}>Change neighborhood</Btn></>}>
    <Title sub={fromLease ? 'From your lease. You can change it.' : away ? `You’re in ${named ?? 'another hood'}. Lantern is live in Greenpoint first.` : here && at ? 'From your location. You can change it.' : l === false ? 'No lease on Bilt yet, so pick your hood.' : 'You can change it.'}>Is this your hood?</Title>
    <div className="hoodmap"><MapView still pins={here ? [{ id: 'you', ...here, kind: 'you' }] : [{ id: 'h', ...HOME, kind: 'lit' }]} zoom={here ? 14.2 : 13.4} pad={{ top: 0, bottom: 0, left: 0, right: 0 }} /><span className="tag">{label}</span></div>
    <Card className="flat"><Row title="Share location while using Lantern" right={<Toggle label="Share location" on={s.location} set={(v) => shareLocation(v, setErr)} />} /></Card>
    {err && <p className="note" role="status">{err}</p>}
    {pick && <Sheet label="Change neighborhood" close={() => setPick(false)}><h2>Your neighborhood</h2><p className="sub">Lantern is live in Greenpoint first.</p>
      <Card className="stack" style={{ marginTop: 16 }}>{HOODS.map((h) => <Row key={h} title={h} right={h === 'Greenpoint' ? <Badge tone="glow">Live</Badge> : <Badge tone="blue">In the fog</Badge>} onClick={() => h === 'Greenpoint' ? setPick(false) : nav(`/locals/empty?hood=${h}`)} />)}</Card></Sheet>}
  </Screen>
}

const ICON: Record<string, string> = { Cafés: 'cafes', Bars: 'bars', Books: 'books', Food: 'food', 'Live music': 'music', Art: 'art', Fitness: 'fitness', Outdoors: 'outdoors' }
const flip = (a: string[], x: string) => a.includes(x) ? a.filter((y) => y !== x) : [...a, x]
export function Taste() {
  const nav = useNavigate(), s = useStore(), [busy, setBusy] = useState(false)
  const n = s.cats.length + s.vibes.length
  const go = async () => {
    setBusy(true)
    const t = { cats: s.cats, vibes: s.vibes, note: s.note }
    const tags = await api<{ tags: string[] }>('/tags', t).then((r) => r.tags, () => tagsFrom(t))
    set({ tags }); nav('/start/tags')
  }
  return <Screen back="/start/hood" step={3} foot={<Btn disabled={busy || (!n && !s.note.trim())} onClick={go}>{busy ? 'Reading your picks' : 'Find my locals'}</Btn>}>
    <Title sub="Pick a few.">What are you into?</Title>
    <div className="cats">{CATS.map((c) => <button type="button" key={c} aria-pressed={s.cats.includes(c)} className={`cat ${s.cats.includes(c) ? 'on' : ''}`} onClick={() => set({ cats: flip(s.cats, c) })}><span><Icon n={`cat-${ICON[c]}`} w={20} h={20} /></span>{c}</button>)}</div>
    <h3>The vibe</h3>
    <div className="chips">{VIBES.map((v) => <Chip key={v} on={s.vibes.includes(v)} onClick={() => set({ vibes: flip(s.vibes, v) })}>{v}</Chip>)}</div>
    <input className="input" style={{ marginTop: 20 }} aria-label="Anything else?" placeholder="Anything else? (optional)" maxLength={300} value={s.note} onChange={(e) => set({ note: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
  </Screen>
}

export function Tags() {
  const nav = useNavigate(), s = useStore(), [add, setAdd] = useState<string | null>(null)
  const st = useApi<Status>('/bilt/status')
  const v = useApi<{ categories: unknown[] }>(st.data?.signedIn && s.data.card ? '/bilt/visits' : null)
  const save = () => { const t = add?.trim().slice(0, 28); if (t && !s.tags.some((x) => x.toLowerCase() === t.toLowerCase())) set({ tags: [...s.tags, t] }); setAdd(null) }
  // Skip the past-visits step when the card has none to read.
  return <Screen back="/start/taste" step={4} foot={<Btn disabled={!s.tags.length} onClick={() => nav(v.data?.categories.length ? '/start/visits' : '/start/nudges')}>Looks right</Btn>}>
    <Title sub="I made tags from your picks. Edit them.">Here’s what I heard</Title>
    {s.note.trim() && <Card className="flat pad" style={{ marginBottom: 24 }}><small style={{ fontSize: 12, fontWeight: 600, color: 'var(--mid)' }}>You wrote</small><p style={{ color: 'var(--mute)', marginTop: 4, overflowWrap: 'anywhere' }}>“{s.note.trim()}”</p></Card>}
    <div className="chips">{s.tags.map((t) => <Chip key={t} on aria-label={`Remove ${t}`} onClick={() => set({ tags: s.tags.filter((x) => x !== t) })}>{t} &nbsp;×</Chip>)}
      {add === null ? <Chip onClick={() => setAdd('')}>+ Add tag</Chip> : <input autoFocus className="input" style={{ width: 150, minHeight: 38, padding: '0 16px' }} aria-label="New tag" value={add} maxLength={28} onChange={(e) => setAdd(e.target.value)} onBlur={save} onKeyDown={(e) => e.key === 'Enter' && save()} />}</div>
    <p className="note" style={{ marginTop: 24 }}>Tags match people, not places.</p>
  </Screen>
}

export function PastVisits() {
  const nav = useNavigate(), s = useStore()
  const v = useApi<{ categories: { name: string; visits: number }[] }>('/bilt/visits')
  const use = () => { const t = tagsFrom({ cats: [], vibes: [], note: v.data!.categories.map((c) => c.name).join(' ') }); set({ tags: [...new Set([...s.tags, ...t])] }); nav('/start/nudges') }
  return <Screen back="/start/tags" step={4} foot={<><Btn disabled={!v.data?.categories.length} onClick={use}>Use my visits</Btn><Btn kind="text" onClick={() => nav('/start/nudges')}>I’ll pick myself</Btn></>}>
    <Title sub="We’ll guess your taste from Bilt visits.">Use past visits?</Title>
    {v.data?.categories.length ? <Card>{v.data.categories.map((c) => <Row key={c.name} title={c.name} right={<span className="note" style={{ margin: 0 }}>{c.visits} {c.visits === 1 ? 'visit' : 'visits'}</span>} />)}</Card>
      : <Card className="pad">{v.loading ? 'Reading your Bilt visits' : v.error ? v.error.message : 'No card visits on Bilt yet. Your picks are enough.'}</Card>}
    <p className="note">Categories only. Never amounts.</p>
  </Screen>
}

export function Nudges() {
  const nav = useNavigate(), s = useStore()
  const first = matchLocals(s.tags).map((m) => local(m.id)!)
  const go = async (on: boolean) => {
    if (on && 'Notification' in window && Notification.permission === 'default') await Notification.requestPermission().catch(() => {})
    set({ nudges: on ? 'twice' : 'off' }); nav('/start/finding')
  }
  return <Screen back="/start/tags" step={5} foot={<><Btn onClick={() => go(true)}>Turn on notifications</Btn><Btn kind="text" onClick={() => go(false)}>Not now</Btn></>}>
    <Title sub="Only when it helps. Never spam.">Little nudges</Title>
    <Card className="flat"><Row className="strong" left={<i className="tile" />} title={`${first[0]?.name ?? 'Mina'}’s pick is open now`} sub="A short walk from you" right={<time>now</time>} /></Card>
    <Card className="flat"><Row className="strong" left={<i className="tile" />} title="One more visit" sub="Then you’re a regular" right={<time>now</time>} /></Card>
    <Card className="flat"><Row className="strong" left={<i className="tile" />} title={`${first[1]?.name ?? 'Theo'} said hi`} sub="A local who shares your taste" right={<time>now</time>} /></Card>
  </Screen>
}

const Tick = () => <span className="check"><svg width="12" height="10" viewBox="0 0 12 10" aria-hidden><path d="M1.5 5 4.5 8l6-6.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
export function Finding() {
  const nav = useNavigate(), [pct, setPct] = useState(0)
  const s = useStore()
  useEffect(() => {
    let on = true, done = false
    const t0 = Date.now()
    // The bar waits at 92% until the match is really back.
    const t = setInterval(() => setPct((p) => Math.min(done ? 100 : 92, Math.max(p, (Date.now() - t0) / 30))), 60)
    const tags = s.data.taste ? s.tags : []
    Promise.all([api<{ matches: { id: string; reason: string }[] }>('/match', { tags }).catch(() => ({ matches: matchLocals(tags) })), new Promise((r) => setTimeout(r, 2800))]).then(([r]) => {
      if (!on) return
      done = true; set({ matches: r.matches }); setPct(100)
      setTimeout(() => on && nav('/start/meet', { replace: true }), 500)
    })
    return () => { on = false; clearInterval(t) }
  }, [])
  const step = pct < 34 ? 0 : pct < 67 ? 1 : pct < 100 ? 2 : 3
  return <Screen foot={<div style={{ justifySelf: 'center' }}><Badge>AI finds the person. The person finds the place.</Badge></div>}>
    <div className="orbit">{[120, 170, 220].map((d, i) => <i key={d} className="r" style={{ width: d, height: d, opacity: 1 - i * 0.28 }} />)}
      <div className="spin"><span style={{ position: 'absolute', left: 36, top: 60 }}><Avatar l={LOCALS[0]} size={40} /></span><span style={{ position: 'absolute', right: 36, top: 100 }}><Avatar l={LOCALS[1]} size={40} /></span><span style={{ position: 'absolute', left: 86, bottom: 30 }}><Avatar l={LOCALS[2]} size={40} /></span></div>
      <Usual mood="curious" size={100} /></div>
    <Title center sub="Matching what you’re into with regulars nearby.">Finding your locals</Title>
    <Card aria-live="polite">{['Reading your tags', 'Finding regulars nearby', 'Picking 3 locals for you'].map((x, i) => <div className="row" style={{ minHeight: 56, border: 0 }} key={x}>{i < step ? <Tick /> : <span className={`check ${i === step ? 'now' : 'todo'}`} />}<span className="row-text"><b>{x}</b></span>{i === step && <span className="pct">{Math.round(pct)}%</span>}</div>)}</Card>
  </Screen>
}

export function Meet() {
  const nav = useNavigate(), s = useStore(), m = matchesOf(s)
  const go = () => { set({ onboarded: true, sample: false, joinedAt: s.onboarded ? s.joinedAt : Date.now() }); nav('/locals') }
  return <Screen foot={<Btn onClick={go}>Meet your locals</Btn>}>
    <div className="hero" style={{ marginTop: 10 }}><Usual mood="glad" size={150} /></div>
    <Title center sub="Matched by what you’re into.">Meet {m.length} locals like you</Title>
    {m.map(({ l, reason }) => <Card key={l.id} className="flat"><Row className="strong" left={<Avatar l={l} size={40} />} title={l.name} sub={reason} /></Card>)}
    {!m.length && <p className="center note">No matches yet. <Link to="/start/taste"><b>Pick what you’re into</b></Link></p>}
    <SampleNote />
  </Screen>
}
