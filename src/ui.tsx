import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation, useNavigate } from 'react-router'
import { LOCALS, type Local, type Tone } from '../shared/data.ts'
import { useStore } from './lib/store.ts'

export type Mood = 'neutral' | 'sleepy' | 'curious' | 'shy' | 'surprised' | 'happy' | 'glad' | 'proud' | 'newcomer' | 'lamplighter'
export const Usual = ({ mood = 'neutral', size = 100, className = '' }: { mood?: Mood; size?: number; className?: string }) =>
  <img className={`usual ${className}`} src={`/assets/usual-${mood}.svg`} width={size} height={size} alt="" draggable={false} />

/** Figma icon drawn as a mask, so one file works in white, ink and grey. */
export const Icon = ({ n, w, h }: { n: string; w: number; h: number }) => <i className="ico" style={{ width: w, height: h, maskImage: `url(/assets/${n}.svg)`, WebkitMaskImage: `url(/assets/${n}.svg)` }} />

export const Btn = ({ children, kind = 'primary', ...p }: { kind?: 'primary' | 'second' | 'text' | 'danger' } & React.ButtonHTMLAttributes<HTMLButtonElement>) => <button type="button" {...p} className={`btn ${kind} ${p.className ?? ''}`}>{children}</button>
export const Small = ({ tone = 'ink', ...p }: { tone?: 'ink' | 'soft' | 'glow' } & React.ButtonHTMLAttributes<HTMLButtonElement>) => <button type="button" {...p} className={`small ${tone}`} />
export const Chip = ({ on, children, ...p }: { on?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) => <button type="button" aria-pressed={on} {...p} className={`chip ${on ? 'on' : ''}`}>{children}</button>
export const Badge = ({ tone = 'peach', children }: { tone?: 'peach' | 'glow' | 'white' | 'blue'; children: ReactNode }) => <span className={`badge ${tone}`}>{children}</span>
export const Toggle = ({ on, set, label }: { on: boolean; set: (v: boolean) => void; label: string }) => <button type="button" role="switch" aria-checked={on} aria-label={label} className={`toggle ${on ? 'on' : ''}`} onClick={() => set(!on)}><i /></button>
export const Avatar = ({ l, size = 44 }: { l: { name: string; tone: Tone }; size?: number }) => <span className={`avatar ${l.tone}`} style={{ width: size, height: size, fontSize: size * 0.38 }} aria-hidden>{l.name[0] ?? '?'}</span>

export function Back({ to }: { to?: string }) {
  const nav = useNavigate()
  return <button type="button" className="back" aria-label="Back" onClick={() => to ? nav(to) : history.state?.idx > 0 ? nav(-1) : nav('/map')}><img src="/assets/back.svg" width={20} height={20} alt="" /></button>
}

export function TabBar() {
  const { pathname } = useLocation()
  const s = useStore()
  const tabs = [['/map', 'Map', 'tab-map', 26, 26], ['/locals', 'Locals', 'tab-locals', 28, 28], ['/hellos', 'Hellos', 'tab-hellos', 26, 26], ['/spots', 'My spots', 'tab-spots', 20, 26], ['/me', 'Me', 'tab-me', 26, 26]] as const
  return <nav className="tabs" aria-label="Main">{tabs.map(([to, label, icon, w, h]) => {
    const on = pathname === to || pathname.startsWith(to + '/')
    return <Link key={to} to={to} aria-label={label} aria-current={on ? 'page' : undefined} className={on ? 'on' : ''}><Icon n={icon} w={w} h={h} />{to === '/hellos' && s.unread.length > 0 && <b className="dot" />}</Link>
  })}</nav>
}

/** back: round button row. title: centered in that row. foot: pinned buttons. tabs: tab bar. */
export function Screen({ back, title, step, foot, tabs, glow = 'a', className = '', children }: { back?: boolean | string; title?: string; step?: number; foot?: ReactNode; tabs?: boolean; glow?: 'a' | 'b' | 'none'; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()
  useEffect(() => { ref.current?.scrollTo(0, 0) }, [pathname])
  const bar = back || title || step
  return <main className={`screen glow-${glow} ${className}`}>
    {bar && <header className="bar">{back ? <Back to={typeof back === 'string' ? back : undefined} /> : <span />}{step ? <div className="steps" role="img" aria-label={`Step ${step} of 5`}>{[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= step ? 'on' : ''} />)}</div> : title ? <h1 className="bar-title">{title}</h1> : null}</header>}
    <div ref={ref} className={`body ${bar ? '' : 'nobar'} ${tabs ? 'has-tabs' : ''}`}>{children}</div>
    {(foot || tabs) && <footer className={`foot ${tabs ? 'with-tabs' : ''}`}>{foot}{tabs && <TabBar />}</footer>}
  </main>
}
export const Title = ({ children, sub, center }: { children: ReactNode; sub?: ReactNode; center?: boolean }) => <div className={`title ${center ? 'center' : ''}`}><h1>{children}</h1>{sub && <p>{sub}</p>}</div>
export const Card = ({ children, className = '', ...p }: React.HTMLAttributes<HTMLDivElement>) => <div {...p} className={`card ${className}`}>{children}</div>
export const Row = ({ title, sub, left, right, onClick, className = '' }: { title: ReactNode; sub?: ReactNode; left?: ReactNode; right?: ReactNode; onClick?: () => void; className?: string }) => {
  const inner = <>{left}<span className="row-text"><b>{title}</b>{sub && <small>{sub}</small>}</span>{right}</>
  return onClick ? <button type="button" className={`row ${className}`} onClick={onClick}>{inner}</button> : <div className={`row ${className}`}>{inner}</div>
}
export const Chevron = () => <svg className="chev" width="9" height="14" viewBox="0 0 9 14" aria-hidden><path d="M1.5 1.5 7 7l-5.5 5.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
export const PersonRow = ({ l, right, onClick }: { l: Local; right?: ReactNode; onClick?: () => void }) => <Card className="flat"><Row onClick={onClick} left={<Avatar l={l} />} title={l.name} sub={l.spots.length ? `Regular at ${l.spots.length} spots · ${l.rating}` : l.line} right={right} /></Card>
export const masters = (blocked: string[]) => LOCALS.filter((l) => l.master && !blocked.includes(l.id))
export const SampleNote = ({ children = 'Sample locals for this demo' }: { children?: ReactNode }) => <p className="sample-note">{children}</p>

export function Sheet({ close, children, label }: { close: () => void; children: ReactNode; label: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const drag = useRef<number | null>(null)
  const [dy, setDy] = useState(0)
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    ref.current?.focus({ preventScroll: true })
    const k = (e: KeyboardEvent) => e.key === 'Escape' && close()
    addEventListener('keydown', k)
    return () => { removeEventListener('keydown', k); prev?.focus?.() }
  }, [])
  return createPortal(<div className="sheet-wrap"><button className="scrim" aria-label="Close" onClick={close} tabIndex={-1} />
    <div ref={ref} className="sheet" role="dialog" aria-modal aria-label={label} tabIndex={-1} style={dy ? { transform: `translateY(${dy}px)`, transition: 'none' } : undefined}>
      <div className="grab-area" onPointerDown={(e) => { drag.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId) }} onPointerMove={(e) => drag.current !== null && setDy(Math.max(0, e.clientY - drag.current))} onPointerUp={() => { drag.current = null; if (dy > 90) close(); else setDy(0) }}><i className="grab" /></div>
      {children}</div></div>, document.querySelector('.phone') ?? document.body)
}
export const Ring = ({ pct, size = 40, w = 5 }: { pct: number; size?: number; w?: number }) => { const r = (size - w) / 2, c = 2 * Math.PI * r; return <svg width={size} height={size} className="ring" aria-hidden><circle cx={size / 2} cy={size / 2} r={r} stroke="#EDE3D4" strokeWidth={w} fill="none" /><circle cx={size / 2} cy={size / 2} r={r} stroke="#FFB347" strokeWidth={w} fill="none" strokeDasharray={`${c * Math.min(pct, 100) / 100} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} /></svg> }
export function MiniMap({ dots, tag }: { dots: { lat: number; lng: number }[]; tag?: string }) {
  const la = dots.map((d) => d.lat), lo = dots.map((d) => d.lng), f = (v: number, a: number[]) => { const mn = Math.min(...a), mx = Math.max(...a); return mx === mn ? 0.5 : (v - mn) / (mx - mn) }
  return <div className="minimap" role="img" aria-label={`Map of ${dots.length} spots`}>{dots.map((d, i) => <i key={i} style={{ left: `${14 + f(d.lng, lo) * 72}%`, top: `${80 - f(d.lat, la) * 60}%` }} />)}{tag && <Badge>{tag}</Badge>}</div>
}
