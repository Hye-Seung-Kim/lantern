import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { PLACES, place } from '../../shared/data.ts'
import { api, clockAt, dayOffset, shortDay, type Table, type Tables } from '../lib/api.ts'
import { get, set, uid, useStore, type Watch, type Win } from '../lib/store.ts'
import { Btn, Card, Chevron, Chip, Row, Screen, Small, Title, Usual } from '../ui.tsx'

// Tables on Resy, read by String's browser. Bilt shows these times but can't book them in an app,
// and the hosted site can't sign in to Bilt at all. String opens every Resy page at once.

const WINS: [Win, string][] = [['any', 'Any time'], ['early', 'Before 7'], ['dinner', '7–9 PM'], ['late', 'After 9']]
const inWin = (t: Table, w: Win) => w === 'any' || (w === 'early' ? t.at < '19:00' : w === 'dinner' ? t.at >= '19:00' && t.at < '21:00' : t.at >= '21:00')
const winLabel = (w: Win) => WINS.find(([k]) => k === w)![1].toLowerCase()
const RESY = PLACES.filter((p) => p.resy)
const times = (ts: Table[]) => [...new Set(ts.map((t) => t.time))]
const dayName = (d: string) => d === dayOffset(0) ? 'Tonight' : d === dayOffset(1) ? 'Tomorrow' : shortDay(d).split(',')[0]

type Row = { state: 'checking' } | { state: 'done'; r: Tables }

export function FindTable() {
  const [q] = useSearchParams(), only = q.get('only'), list = only ? RESY.filter((p) => p.id === only) : RESY
  const nav = useNavigate(), s = useStore()
  const [day, setDay] = useState(0), [party, setParty] = useState(2), [win, setWin] = useState<Win>('dinner')
  const [rows, setRows] = useState<Record<string, Row>>({}), [took, setTook] = useState<number | null>(null), run = useRef(0)
  const date = dayOffset(day)
  const check = () => {
    const me = ++run.current, t0 = performance.now()
    setTook(null); setRows(Object.fromEntries(list.map((p) => [p.id, { state: 'checking' }])))
    Promise.all(list.map((p) => api<Tables>(`/tables/${p.id}?date=${date}&party=${party}`)
      .catch((e) => ({ placeId: p.id, date, party, tables: [], url: '', checkedAt: Date.now(), error: (e as Error).message }) as Tables)
      .then((r) => { if (run.current === me) setRows((x) => ({ ...x, [p.id]: { state: 'done', r } })) })))
      .then(() => { if (run.current === me) setTook((performance.now() - t0) / 1000) })
  }
  useEffect(check, [date, party, only]) // eslint-disable-line react-hooks/exhaustive-deps

  const watching = (id: string) => s.watches.find((w) => w.placeId === id && w.date === date && w.party === party && w.win === win && w.status === 'watching')
  const watch = (r: Tables) => {
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {})
    set((st) => ({ watches: [...st.watches.filter((w) => w.status === 'watching'), { id: uid(), placeId: r.placeId, date, party, win, status: 'watching', checks: 1, last: r.checkedAt, url: r.url, at: Date.now() }] }))
  }
  const done = Object.values(rows).filter((x) => x.state === 'done').length
  const lit = list.filter((p) => { const x = rows[p.id]; return x?.state === 'done' && x.r.tables.some((t) => inWin(t, win)) }).length

  return <Screen back title={only ? `Tables at ${place(only)?.short}` : 'Find a table'}>
    <Title sub={took != null ? `String opened ${list.length} Resy ${list.length === 1 ? 'page' : 'pages'} at once in ${took.toFixed(1)} s` : `String is opening ${list.length} Resy ${list.length === 1 ? 'page' : 'pages'} at once · ${done} of ${list.length}`}>
      {took == null ? 'Checking Resy' : lit ? `${lit} ${lit === 1 ? 'place has' : 'places have'} a table` : 'Nothing open yet'}</Title>
    <div className="chips scroll" style={{ paddingBottom: 8 }}>{[0, 1, 2, 3, 4, 5, 6].map((d) => <Chip key={d} on={d === day} onClick={() => setDay(d)}>{dayName(dayOffset(d))}</Chip>)}</div>
    <div className="chips scroll" style={{ paddingBottom: 8 }}>{WINS.map(([k, l]) => <Chip key={k} on={k === win} onClick={() => setWin(k)}>{l}</Chip>)}</div>
    <div className="chips scroll">{[1, 2, 3, 4].map((n) => <Chip key={n} on={n === party} onClick={() => setParty(n)}>{n === 1 ? 'Just me' : `${n} people`}</Chip>)}</div>
    <div className="tables" aria-busy={took == null}>{list.map((p) => {
      const x = rows[p.id], r = x?.state === 'done' ? x.r : null, hits = r ? times(r.tables.filter((t) => inWin(t, win))) : [], w = watching(p.id)
      return <Card key={p.id} className="pad table-row">
        <div className="table-head"><b>{p.name}</b>{!r ? <span className="skel" style={{ width: 70, height: 20 }} /> : r.error ? <Small onClick={check}>Retry</Small> : hits.length ? <span className="open">{hits.length} open</span> : null}</div>
        {!r ? <p className="note" style={{ margin: 0 }}>String is reading Resy</p>
          : r.error ? <p className="note" style={{ margin: 0 }}>Resy didn’t load this time</p>
          : hits.length ? <div className="chips scroll">{hits.slice(0, 8).map((t) => <Chip key={t} onClick={() => open(r.url, '_blank', 'noopener')}>{t.replace(/ [AP]M/, '')}</Chip>)}</div>
          : <div className="table-none"><p className="note" style={{ margin: 0 }}>{r.tables.length ? `Nothing ${winLabel(win)}. ${times(r.tables).length} other times that day.` : 'No tables that day.'}</p>
            {w ? <span className="watching">Watching</span> : <Small onClick={() => watch(r)}>Watch</Small>}</div>}
      </Card>
    })}</div>
    {s.watches.some((w) => w.status === 'watching') && <Card className="flat"><Row className="strong" title="Your watches" sub={`${s.watches.filter((w) => w.status === 'watching').length} watching · String checks every 3 min while Lantern is open`} right={<Chevron />} onClick={() => nav('/tables/watching')} /></Card>}
    <p className="note">Times come straight from each place’s Resy page. You finish booking on Resy.</p>
  </Screen>
}

export function Watching() {
  const s = useStore(), nav = useNavigate(), ws = [...s.watches].sort((a, b) => b.at - a.at)
  const stop = (id: string) => set((st) => ({ watches: st.watches.filter((w) => w.id !== id) }))
  return <Screen back title="Your watches">
    {!ws.length ? <><div className="hero"><Usual mood="sleepy" size={110} /></div><Title center sub="Pick a place with no table and tap Watch.">Nothing to watch</Title><Btn onClick={() => nav('/tables')}>Find a table</Btn></>
      : ws.map((w) => <Card key={w.id} className="pad table-row">
        <div className="table-head"><b>{place(w.placeId)?.name}</b>{w.status === 'found' ? <span className="open">Open</span> : <Small onClick={() => stop(w.id)}>Stop</Small>}</div>
        <p className="note" style={{ margin: 0 }}>{dayName(w.date)} · {w.party === 1 ? 'just you' : `${w.party} people`} · {winLabel(w.win)}</p>
        <p className="note" style={{ margin: '4px 0 0' }}>{w.status === 'found' ? `${w.found} opened up` : w.status === 'ended' ? 'That day has passed' : `Checked ${w.checks} ${w.checks === 1 ? 'time' : 'times'} · last at ${clockAt(w.last ?? w.at)} via String`}</p>
        {w.status === 'found' && <Btn onClick={() => open(w.url, '_blank', 'noopener')}>Book on Resy</Btn>}
      </Card>)}
  </Screen>
}

const EVERY = 3 * 60_000

/** Runs on every screen. While Lantern is open, it checks each watch every 3 minutes. */
export function Watcher() {
  const s = useStore(), nav = useNavigate(), [ping, setPing] = useState<Watch | null>(null), busy = useRef(false)
  const live = s.watches.some((w) => w.status === 'watching')
  useEffect(() => {
    if (!live) return
    const tick = async () => {
      if (busy.current || document.hidden) return
      busy.current = true
      try {
        for (const w of get().watches.filter((x) => x.status === 'watching' && Date.now() - (x.last ?? 0) >= EVERY - 5000)) {
          if (w.date < dayOffset(0)) { set((st) => ({ watches: st.watches.map((x) => x.id === w.id ? { ...x, status: 'ended' } : x) })); continue }
          const r = await api<Tables>(`/tables/${w.placeId}?date=${w.date}&party=${w.party}`).catch(() => null)
          if (!r || r.error) continue
          const hit = r.tables.find((t) => inWin(t, w.win))
          const next: Watch = { ...w, checks: w.checks + 1, last: r.checkedAt, ...(hit ? { status: 'found', found: hit.time, url: r.url } : {}) }
          set((st) => ({ watches: st.watches.map((x) => x.id === w.id ? next : x) }))
          if (hit) {
            setPing(next)
            const name = place(w.placeId)?.name
            if ('Notification' in window && Notification.permission === 'granted') new Notification(`A table opened at ${name}`, { body: `${hit.time}, ${dayName(w.date).toLowerCase()}. Book it on Resy.` })
          }
        }
      } finally { busy.current = false }
    }
    tick()
    const i = setInterval(tick, 30_000)
    return () => clearInterval(i)
  }, [live])
  if (!ping) return null
  return <div className="ping" role="status"><Usual mood="surprised" size={48} />
    <button className="ping-body" onClick={() => { open(ping.url, '_blank', 'noopener'); setPing(null) }}><b>{place(ping.placeId)?.short} · {ping.found} just opened</b><small>{dayName(ping.date)} · tap to book on Resy</small></button>
    <button className="ping-x" aria-label="Dismiss" onClick={() => { setPing(null); nav('/tables/watching') }}>×</button></div>
}
