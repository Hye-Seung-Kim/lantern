import '@fontsource-variable/geist'
import '@fontsource/momo-trust-display'
import './style.css'
import { Suspense, lazy, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import { useStore } from './lib/store.ts'
import * as S from './screens/start.tsx'
import * as M from './screens/map.tsx'
import * as L from './screens/locals.tsx'
import * as H from './screens/hellos.tsx'
import * as P from './screens/spots.tsx'
import * as U from './screens/me.tsx'
import * as T from './screens/tables.tsx'

const Screens = lazy(() => import('./screens/index.tsx'))

function Clock() {
  const now = () => new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/ [AP]M/, '')
  const [t, set] = useState(now)
  useEffect(() => { const i = setInterval(() => set(now()), 5000); return () => clearInterval(i) }, [])
  return <div className="statusbar" aria-hidden>{t}<span><svg width="18" height="12" viewBox="0 0 18 12"><path d="M1 8h2v4H1zM6 5.5h2V12H6zM11 3h2v9h-2zM16 0h2v12h-2z" fill="currentColor" /></svg><img src="/assets/wifi.svg" width={17} height={12} alt="" /><i className="bat" /></span></div>
}
/** Everything past the welcome needs matches, so send new people to the start. */
function Guard() {
  const s = useStore(), { pathname } = useLocation()
  if (!s.onboarded && !/^\/($|start|screens|locals\/empty)/.test(pathname)) return <Navigate to="/" replace />
  return <Routes>
    <Route path="/" element={<S.Welcome />} />
    <Route path="/start/connect" element={<S.Connect />} /><Route path="/start/hood" element={<S.Hood />} /><Route path="/start/taste" element={<S.Taste />} /><Route path="/start/tags" element={<S.Tags />} /><Route path="/start/visits" element={<S.PastVisits />} /><Route path="/start/nudges" element={<S.Nudges />} /><Route path="/start/finding" element={<S.Finding />} /><Route path="/start/meet" element={<S.Meet />} />
    <Route path="/map" element={<M.Home />} /><Route path="/map/explore" element={<M.Explore />} /><Route path="/find" element={<M.Find />} /><Route path="/tables" element={<T.FindTable />} /><Route path="/tables/watching" element={<T.Watching />} /><Route path="/place/:id" element={<M.PlacePage />} /><Route path="/booked/:id" element={<M.Booked />} /><Route path="/classes" element={<M.Classes />} />
    <Route path="/locals" element={<L.Locals />} /><Route path="/locals/masters" element={<L.Masters />} /><Route path="/locals/empty" element={<L.Empty />} /><Route path="/locals/:id" element={<L.Profile />} /><Route path="/locals/:id/rules" element={<L.Rules />} /><Route path="/locals/:id/quiet" element={<L.Quiet />} /><Route path="/rules" element={<L.Rules />} />
    <Route path="/hellos" element={<H.Hellos />} /><Route path="/hellos/:id" element={<H.Chat />} /><Route path="/hellos/:id/meet" element={<H.MeetUp />} />
    <Route path="/spots" element={<P.Spots />} /><Route path="/spots/visits" element={<P.Visits />} /><Route path="/spots/:id" element={<P.Spot />} /><Route path="/spots/:id/regular" element={<P.Regular />} /><Route path="/spots/:id/feedback" element={<P.Feedback />} /><Route path="/spots/:id/closed" element={<P.Closed />} /><Route path="/pay/:id" element={<P.Pay />} /><Route path="/pay/:id/return" element={<P.PayReturn />} /><Route path="/invite" element={<P.Invite />} />
    <Route path="/me" element={<U.Me />} /><Route path="/me/month" element={<U.Poster />} /><Route path="/me/year" element={<U.Poster year />} /><Route path="/me/data" element={<U.MyData />} /><Route path="/me/settings" element={<U.Settings />} /><Route path="/me/notifications" element={<U.Notifications />} /><Route path="/me/lease" element={<U.NewLease />} />
    <Route path="/lamp" element={<U.Light />} /><Route path="/lamp/join" element={<U.Join />} /><Route path="/lamp/requests" element={<U.Requests />} /><Route path="/lamp/swap" element={<U.Swap />} /><Route path="/lamp/break" element={<U.Break />} />
    <Route path="/screens" element={<Suspense><Screens /></Suspense>} /><Route path="*" element={<M.NotFound />} />
  </Routes>
}
createRoot(document.getElementById('root')!).render(<BrowserRouter><div className="phone"><Clock /><Guard /><T.Watcher /><i className="homebar" /></div></BrowserRouter>)
