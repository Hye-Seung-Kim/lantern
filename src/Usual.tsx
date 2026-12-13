import { useEffect, useId, useMemo, useRef } from 'react'

export type Mood = 'neutral' | 'sleepy' | 'curious' | 'shy' | 'surprised' | 'happy' | 'glad' | 'proud' | 'newcomer' | 'lamplighter'

// The Figma exports, inlined so the eyes can move. In every mood the last two drop-shadowed groups are the eyes.
const RAW = import.meta.glob('./assets/usual/usual-*.svg', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const EYE = /<g filter="url\(#filter\d+_d_77_1109\)">[\s\S]*?<\/g>/g
const ART = Object.fromEntries(Object.entries(RAW).map(([path, svg]) => {
  const mood = path.match(/usual-(\w+)\.svg$/)![1]
  const viewBox = svg.match(/viewBox="([^"]+)"/)![1]
  const eyes = svg.match(EYE) ?? []
  let inner = svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')
  eyes.forEach((e, i) => { inner = inner.replace(e, i === 0 ? `<g class="eyes"><g class="eye">${e}</g>` : `<g class="eye">${e}</g></g>`) })
  return [mood, { viewBox, inner }]
})) as Record<Mood, { viewBox: string; inner: string }>

/** Round open eyes blink. Arcs (happy, glad, proud, shy) only glance. Sleepy keeps still. */
const BLINKS = new Set<Mood>(['neutral', 'curious', 'surprised', 'newcomer', 'lamplighter'])
const STILL = new Set<Mood>(['sleepy'])

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const fine = () => matchMedia('(hover: hover) and (pointer: fine)').matches
const REACH = 5 // how far the eyes travel, in the drawing's units (it is 200 wide)

/**
 * Usual's eyes. When nothing happens they wander and come back. When you tap, point or type,
 * they look your way for a moment. One transform on one element, so a new target always
 * picks up from wherever the eyes are now.
 */
function useEyes(svg: React.RefObject<SVGSVGElement | null>, mood: Mood) {
  useEffect(() => {
    const el = svg.current?.querySelector<SVGGElement>('.eyes')
    if (!el || STILL.has(mood) || calm()) return
    let idle = 0, frame = 0, busyUntil = 0

    const move = (x: number, y: number, how: 'wander' | 'look') => {
      el.style.transition = how === 'look' ? 'transform 260ms var(--out)' : 'transform 420ms var(--in-out)'
      el.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`
    }
    const wander = () => {
      idle = window.setTimeout(() => {
        if (Date.now() > busyUntil && !document.hidden) {
          const r = Math.random()
          if (r < 0.45) move(0, 0, 'wander')
          else move((r < 0.72 ? -1 : 1) * REACH * (0.6 + Math.random() * 0.4), (Math.random() - 0.6) * 2, 'wander')
        }
        wander()
      }, 1600 + Math.random() * 2600)
    }
    const lookAt = (px: number, py: number) => {
      const b = svg.current!.getBoundingClientRect(), dx = px - (b.left + b.width / 2), dy = py - (b.top + b.height / 2)
      const d = Math.hypot(dx, dy)
      if (d < 1 || b.width === 0) return
      const pull = Math.min(1, d / 160)
      move((dx / d) * REACH * pull, (dy / d) * REACH * 0.6 * pull, 'look')
      busyUntil = Date.now() + 1400
    }
    const onPointer = (e: PointerEvent) => {
      if (e.type === 'pointermove' && !fine()) return
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => lookAt(e.clientX, e.clientY))
    }
    const onFocus = (e: FocusEvent) => {
      const t = e.target as HTMLElement
      if (!t.matches?.('input, textarea')) return
      const b = t.getBoundingClientRect()
      lookAt(b.left + Math.min(b.width / 2, 120), b.top + b.height / 2)
    }
    const onType = (e: Event) => { if ((e.target as HTMLElement).matches?.('input, textarea')) onFocus(e as FocusEvent) }

    wander()
    window.addEventListener('pointermove', onPointer, { passive: true })
    window.addEventListener('pointerdown', onPointer, { passive: true })
    window.addEventListener('focusin', onFocus)
    window.addEventListener('input', onType)
    return () => {
      clearTimeout(idle); cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onPointer)
      window.removeEventListener('pointerdown', onPointer)
      window.removeEventListener('focusin', onFocus)
      window.removeEventListener('input', onType)
    }
  }, [svg, mood])
}

export function Usual({ mood = 'neutral', size = 100, className = '' }: { mood?: Mood; size?: number; className?: string }) {
  const ref = useRef<SVGSVGElement>(null)
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const art = ART[mood] ?? ART.neutral
  // Each copy gets its own filter and gradient ids, so two on one screen never share them.
  const html = useMemo(() => art.inner.replaceAll('_77_1109', `_${uid}`), [art, uid])
  // Not every copy blinks at the same moment.
  const delay = useMemo(() => `${-(Math.random() * 4).toFixed(2)}s`, [])
  useEyes(ref, mood)
  return <svg ref={ref} className={`usual ${BLINKS.has(mood) ? 'blinks' : ''} ${className}`} style={{ '--blink-delay': delay } as React.CSSProperties}
    width={size} height={size} viewBox={art.viewBox} fill="none" aria-hidden dangerouslySetInnerHTML={{ __html: html }} />
}
