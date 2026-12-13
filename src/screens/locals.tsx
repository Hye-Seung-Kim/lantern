import { useNavigate, useParams, useSearchParams } from 'react-router'
import { local, type Local } from '../../shared/data.ts'
import { overlap } from '../../shared/match.ts'
import { matchesOf, set, useStore } from '../lib/store.ts'
import { sayHi } from '../lib/chat.ts'
import { Avatar, Badge, Btn, Card, PersonRow, Row, SampleNote, Screen, Small, Title, Usual, masters } from '../ui.tsx'
import { NotFound } from './map.tsx'

/** First hello goes through the house rules once. */
export function useHello() {
  const nav = useNavigate(), s = useStore()
  return (id: string) => { if (s.chats[id]?.length) nav(`/hellos/${id}`); else if (!s.agreed) nav(`/locals/${id}/rules`); else { sayHi(id); nav(`/hellos/${id}`) } }
}

export function Locals() {
  const nav = useNavigate(), s = useStore(), hello = useHello(), m = matchesOf(s)
  return <Screen tabs><Title sub="Greenpoint · matched by what you love">Locals near you</Title>
    {m.map(({ l, reason }) => <Card key={l.id}><Row className="strong" left={<button aria-label={`Open ${l.name}`} onClick={() => nav(`/locals/${l.id}`)}><Avatar l={l} /></button>} title={<button style={{ fontWeight: 600 }} onClick={() => nav(`/locals/${l.id}`)}>{l.name}</button>} sub={`Regular at ${l.spots.length} spots`} right={<Small onClick={() => hello(l.id)}>{s.chats[l.id]?.length ? 'Chat' : 'Say hi'}</Small>} />
      <p className="why">{s.data.taste ? reason : l.line}</p></Card>)}
    {!m.length && <Card className="pad"><b>No matches yet</b><p className="note" style={{ marginTop: 4 }}>Pick what you’re into and Usual finds your locals.</p><Btn style={{ marginTop: 16 }} onClick={() => nav('/start/taste')}>Pick my taste</Btn></Card>}
    <Card className="flat"><Row className="strong" title="Not sure what you like?" sub="Ask a Master. They know lots of spots." onClick={() => nav('/locals/masters')} right={<Badge tone="glow">Master</Badge>} /></Card>
    <SampleNote /></Screen>
}

export function Profile() {
  const { id } = useParams(), hello = useHello(), s = useStore(), l = local(id)
  if (!l) return <NotFound />
  return <Screen back tabs foot={<Btn onClick={() => hello(l.id)}>{s.chats[l.id]?.length ? `Open chat with ${l.name}` : `Say hi to ${l.name}`}</Btn>}>
    <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginBottom: 18 }}><Avatar l={l} size={72} /><div className="title" style={{ margin: 0 }}><h1>{l.name}</h1><p style={{ fontSize: 13 }}>{l.hood} · {l.since.replace('Greenpoint local', 'local').replace('Williamsburg local', 'local')}</p></div></div>
    <div className="who-meta">{l.master && <Badge tone="glow">Master</Badge>}<span>Sample local · Replies in 1h</span></div>
    <div className="stats"><div className="stat"><b className="num">{l.spots.length}</b><small>lit spots</small></div><div className="stat"><b className="num">{l.brought}</b><small>people brought</small></div><div className="stat"><b className="num">{l.rating}</b><small>rating</small></div></div>
    <Taste l={l} mine={s.tags} />
  </Screen>
}

// Their taste set against yours, from what you told Usual when you started.
const pair = (t: string[]) => t.includes('Quiet') && t.includes('Cafés') ? ['Quiet cafés', ...t.filter((x) => x !== 'Quiet' && x !== 'Cafés')] : t
function Taste({ l, mine }: { l: Local; mine: string[] }) {
  const both = overlap(mine, l), rest = l.tags.filter((t) => !both.includes(t))
  const [His, he] = l.they === 'she' ? ['Her', 'She'] : l.they === 'he' ? ['His', 'He'] : ['Their', 'They']
  return <><h3 className="taste-h">{His} taste</h3>
    <Card className="pad taste"><p className="quote">“{l.quote}”</p>
      {both.length > 0 && <><small>You both like</small><div className="chips">{pair(both).map((t) => <Badge key={t} tone="glow">{t}</Badge>)}</div></>}
      {rest.length > 0 && <><small>{both.length ? `${he} also ${l.they === 'they' ? 'love' : 'loves'}` : `${he} ${l.they === 'they' ? 'love' : 'loves'}`}</small><p>{pair(rest).join(' · ')}</p></>}
    </Card></>
}

const People = ({ list, hello }: { list: Local[]; hello: (id: string) => void }) => <>{list.map((l) => <PersonRow key={l.id} l={l} onClick={() => hello(l.id)} right={<Badge tone="glow">Master</Badge>} />)}</>
export function Masters() {
  const s = useStore(), hello = useHello(), matched = matchesOf(s).map((m) => m.id), all = masters(s.blocked)
  const list = [...all.filter((l) => !matched.includes(l.id)), ...all.filter((l) => matched.includes(l.id))].slice(0, 2)
  return <Screen back tabs foot={<Btn disabled={!list[0]} onClick={() => hello(list[0].id)}>Ask {list[0]?.name ?? 'a Master'}</Btn>}><div className="hero"><Usual mood="curious" size={112} /></div><Title center sub="They know lots of spots. Start here.">Not sure what you like?</Title><People list={list} hello={hello} /><SampleNote /></Screen>
}
export function Quiet() {
  const { id } = useParams(), s = useStore(), hello = useHello(), l = local(id), list = masters(s.blocked).filter((x) => x.id !== id).slice(0, 2)
  if (!l) return <NotFound />
  return <Screen back tabs foot={<Btn disabled={!list[0]} onClick={() => hello(list[0].id)}>Say hi to {list[0]?.name ?? 'someone new'}</Btn>}><div className="hero"><Usual mood="curious" size={112} /></div><Title center sub="No reply in 2 days. Try these locals.">{l.name}’s been quiet</Title><People list={list} hello={hello} /><SampleNote /></Screen>
}
export function Rules() {
  const { id } = useParams(), nav = useNavigate(), l = local(id)
  const go = () => { set({ agreed: true }); if (l) { sayHi(l.id); nav(`/hellos/${l.id}`, { replace: true }) } else nav('/me/settings') }
  return <Screen back foot={<Btn onClick={go}>{l ? 'I agree' : 'Got it'}</Btn>}><Title sub="A few things every local agreed to.">{l ? 'Before you say hi' : 'Community rules'}</Title>
    <Card>{[['Real places, real people', 'Bilt members only, once Lantern opens'], ['Meet only in public', 'At the spot, never at home'], ['Picks are honest', 'Paid picks are always marked'], ['Be kind, or be blocked', 'Report anytime from the chat']].map(([a, b]) => <Row key={a} left={<i className="bullet" />} title={a} sub={b} />)}</Card></Screen>
}
export function Empty() {
  const [q] = useSearchParams(), nav = useNavigate(), s = useStore(), rafa = local('rafa')!, hood = q.get('hood')?.slice(0, 30) || 'Astoria'
  const go = () => { if (s.onboarded) nav('/locals/rafa'); else { set({ hoodFrom: 'picked' }); nav('/start/taste') } }
  return <Screen back foot={<Btn onClick={go}>{s.onboarded ? 'Ask Rafa' : 'Start in Greenpoint instead'}</Btn>}><div className="hero"><Usual mood="sleepy" size={112} /></div><Title center sub={`${hood} is still in the fog. These neighbors can help.`}>No locals here yet</Title>
    <PersonRow l={rafa} right={<Badge tone="glow">Master</Badge>} /><Card className="flat"><Row left={<Avatar l={{ name: 'Dani', tone: 'blue' }} />} title="Dani" sub="Bushwick · 7 spots" right={<Badge tone="blue">Next door</Badge>} /></Card><SampleNote /></Screen>
}
