import { Link } from 'react-router'
import { loadSample } from '../lib/store.ts'
import { Btn, Card, Screen } from '../ui.tsx'

// Every screen by address, for checking against Figma and for recording.
const ALL: [string, string][] = [['Welcome', '/'], ['Connect', '/start/connect'], ['Hood', '/start/hood'], ['Taste', '/start/taste'], ['Tags', '/start/tags'], ['Past visits', '/start/visits'], ['Nudges', '/start/nudges'], ['Finding', '/start/finding'], ['Meet 3 locals', '/start/meet'],
  ['Map', '/map'], ['Visit logged', '/map?visited=retro-polish'], ['Exploring', '/map/explore'], ['Find', '/find'], ['Place', '/place/retro-polish'], ['Booking', '/place/retro-polish?book'], ['Classes', '/classes'],
  ['Locals', '/locals'], ['Profile', '/locals/mina'], ['Masters', '/locals/masters'], ['Quiet', '/locals/mina/quiet'], ['Rules', '/rules'], ['No locals', '/locals/empty?hood=Astoria'], ['Find a table', '/tables'], ['Watches', '/tables/watching'], ['Hellos', '/hellos'], ['Chat', '/hellos/mina'], ['Meet up', '/hellos/mina/meet'],
  ['My spots', '/spots'], ['Regular moment', '/spots/le-gamin/regular'], ['How was it', '/spots/le-gamin/feedback'], ['Regular spot', '/spots/le-gamin'], ['Invite', '/invite'], ['Pay', '/pay/le-gamin'], ['Visits', '/spots/visits'], ['Closed', '/spots/eavesdrop/closed'],
  ['Me', '/me'], ['Month card', '/me/month'], ['Year card', '/me/year'], ['My data', '/me/data'], ['Settings', '/me/settings'], ['Notifications', '/me/notifications'], ['New lease', '/me/lease?preview=Astoria'],
  ['Lamplighter join', '/lamp/join'], ['Requests', '/lamp/requests'], ['Your light', '/lamp'], ['Hood swap', '/lamp/swap'], ['Break', '/lamp/break']]
export default function Screens() {
  return <Screen title="All screens"><Btn kind="second" style={{ marginBottom: 16 }} onClick={loadSample}>Load sample history</Btn><Card style={{ padding: '10px 20px', columns: 2 }}>{ALL.map(([t, to]) => <Link key={to} to={to} style={{ display: 'block', padding: '9px 0' }}>{t}</Link>)}</Card></Screen>
}
