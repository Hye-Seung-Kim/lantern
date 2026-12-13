import { useEffect, useRef, useState } from 'react'
import { LngLatBounds, Map as GL, Marker, setWorkerUrl, type StyleSpecification } from 'maplibre-gl'
import worker from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { HOME } from './lib/api.ts'

setWorkerUrl(worker)

export type Pin = { id: string; lat: number; lng: number; label?: string; n?: string; kind: 'lit' | 'visit' | 'pick' | 'fog' | 'you'; left?: boolean }
type Props = { pins: Pin[]; onPin?: (id: string) => void; pad?: { top: number; bottom: number; left: number; right: number }; center?: { lat: number; lng: number }; zoom?: number; blue?: boolean; still?: boolean; attr?: number }

const STYLE = 'https://tiles.openfreemap.org/styles/positron'
const styles = new Map<boolean, Promise<StyleSpecification>>()
/** OpenFreeMap's light style in Lantern's cream, or blue while exploring. */
function style(blue: boolean) {
  if (!styles.has(blue)) {
    const p = fetch(STYLE).then((r) => r.json()).then((s: any) => {
      const c = blue ? { land: '#F3F7FE', water: '#BCD6F5', park: '#E6EEFA', road: '#F3E7D2', build: '#EAF0FA', text: '#7C8DB5' } : { land: '#F6F0E6', water: '#CFE1EE', park: '#EEF0DC', road: '#FFFFFF', build: '#F0E7D9', text: '#A08F78' }
      s.layers = s.layers.filter((l: any) => l.type !== 'symbol' || /road|highway|street/i.test(l.id)).map((l: any) => {
        const sl = l['source-layer'] ?? '', paint = { ...l.paint }
        if (l.type === 'background') paint['background-color'] = c.land
        if (l.type === 'fill') paint['fill-color'] = /water/.test(sl) ? c.water : /park|landcover/.test(sl) ? c.park : /building/.test(sl) ? c.build : c.land
        if (l.type === 'line') paint['line-color'] = /water/.test(sl) ? c.water : /casing/.test(l.id) ? (blue ? '#E4ECFA' : '#EADFCF') : /boundary/.test(sl) ? 'rgba(0,0,0,0)' : c.road
        if (l.type === 'symbol') { paint['text-color'] = c.text; paint['text-halo-color'] = c.land }
        return { ...l, paint }
      })
      return s as StyleSpecification
    })
    p.catch(() => styles.delete(blue)); styles.set(blue, p)
  }
  return styles.get(blue)!
}

export default function MapView({ pins, onPin, pad = { top: 60, bottom: 60, left: 60, right: 60 }, center = HOME, zoom = 14.2, blue = false, still, attr = 0 }: Props) {
  const el = useRef<HTMLDivElement>(null), map = useRef<GL | null>(null), marks = useRef<Marker[]>([]), click = useRef(onPin)
  const [ready, setReady] = useState(false)
  click.current = onPin
  useEffect(() => {
    let dead = false
    style(blue).then((s) => {
      if (dead || !el.current) return
      try {
        const m = new GL({ container: el.current, style: structuredClone(s), center: [center.lng, center.lat], zoom, attributionControl: { compact: true }, interactive: !still, dragRotate: false, pitchWithRotate: false })
        m.touchZoomRotate.disableRotation(); map.current = m
        m.once('load', () => { if (!dead) setReady(true); el.current?.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show') })
      } catch { /* no WebGL: the still map stays */ }
    }, () => { /* offline: the still map stays */ })
    return () => { dead = true; map.current?.remove(); map.current = null; setReady(false) }
  }, [blue, still])
  const key = JSON.stringify(pins)
  useEffect(() => {
    const m = map.current
    if (!ready || !m) return
    marks.current.forEach((x) => x.remove())
    marks.current = pins.map((p) => {
      let e: HTMLElement
      if (p.kind === 'fog' || p.kind === 'you') { e = document.createElement('div'); e.innerHTML = `<div class="${p.kind}"></div>` } else {
        e = document.createElement('button'); e.className = `pin ${p.kind} ${p.left ? 'left' : ''}`
        const img = document.createElement('img'); img.src = `/assets/pin-${p.kind}.svg`; img.alt = ''; e.append(img)
        if (p.label) { const t = document.createElement('span'); t.textContent = p.label; if (p.n) { const n = document.createElement('em'); n.textContent = p.n; t.append(n) } e.append(t) }
        e.onclick = (ev) => { ev.stopPropagation(); click.current?.(p.id) }
      }
      const plain = p.kind === 'fog' || p.kind === 'you'
      return new Marker({ element: e, anchor: plain ? 'center' : p.left ? 'right' : 'left', offset: plain ? [0, 0] : [p.left ? 14 : -14, 0] }).setLngLat([p.lng, p.lat]).addTo(m)
    })
    const pts = pins.filter((p) => p.kind !== 'fog').map((p) => [p.lng, p.lat] as [number, number])
    if (pts.length > 1) { const b = new LngLatBounds(); pts.forEach((x) => b.extend(x)); m.fitBounds(b, { padding: pad, maxZoom: 15.6, duration: 0 }) }
    else m.jumpTo({ center: pts[0] ?? [center.lng, center.lat], zoom, padding: pad })
  }, [ready, key, center.lat, center.lng])
  return <div className={`map ${ready ? 'ready' : ''}`} style={{ '--attr': `${attr}px` } as React.CSSProperties}><div ref={el} style={{ position: 'absolute', inset: 0 }} /></div>
}
