export type Place = {
  id: string; name: string; short: string; address: string; lat: number; lng: number; hood: 'Greenpoint' | 'Williamsburg'
  kind: string; tags: string[]; street: 'Franklin St' | 'Manhattan Ave' | 'Greenpoint Ave' | 'Banker St' | 'Other'
  biltId?: string                       // Bilt merchant, when the place is on Bilt Dining
  resy?: string                         // Resy venue slug, from the booking link Bilt gives
  menu?: string                         // the shop's own menu page, where String reads the price
  usual?: { item: string; cents: number; from?: string } // what you pay for on staging Checkout. `from` is where the menu price was read; without it the price is ours
}

// Real Greenpoint places. Bilt ids come from Bilt search, so tables and links are live.
export const PLACES: Place[] = [
  { id: 'retro-polish', name: 'Retro Polish', short: 'Retro Polish', address: '853 Manhattan Ave', lat: 40.7291, lng: -73.95402, hood: 'Greenpoint', street: 'Manhattan Ave', kind: 'Polish kitchen and wine bar', tags: ['Quiet', 'Cozy', 'Solo friendly', 'Food'], biltId: 'eac2c788-e52c-40da-a465-dc4f4b9700e9', menu: 'https://retropolishrestaurant.com', usual: { item: 'Pierogi', cents: 1500, from: 'Toast online menu' } },
  { id: 'le-gamin', name: 'Le Gamin', short: 'Le Gamin', address: '108 Franklin St', lat: 40.72829, lng: -73.95714, hood: 'Greenpoint', street: 'Franklin St', kind: 'French café', tags: ['Quiet', 'Cozy', 'Cafés', 'Solo friendly'], biltId: 'f864ed92-6a1e-48a4-9129-f3dcd58e49b9', resy: 'le-gamin', menu: 'https://www.legamin.com/s/2026-Fall-Menu-GREENPOINT.pdf', usual: { item: 'Croque monsieur', cents: 2000, from: 'legamin.com fall menu' } },
  { id: 'word', name: 'WORD Bookstore', short: 'WORD', address: '126 Franklin St', lat: 40.72907, lng: -73.95732, hood: 'Greenpoint', street: 'Franklin St', kind: 'Bookstore', tags: ['Books', 'Quiet', 'Solo friendly'], usual: { item: 'Paperback', cents: 1800 } },
  { id: 'soft-bar', name: 'Soft Bar + Cafe', short: 'Soft Bar', address: '200 Banker St', lat: 40.72505, lng: -73.95572, hood: 'Greenpoint', street: 'Banker St', kind: 'Alcohol-free bar and café', tags: ['Cafés', 'Solo friendly', 'Cozy'], biltId: 'b3b4e323-91ef-4eb3-8167-132809c72891', menu: 'https://www.toasttab.com/local/order/soft-bar', usual: { item: 'Latte', cents: 650, from: 'Toast online menu' } },
  { id: 'le-fanfare', name: 'Le Fanfare', short: 'Le Fanfare', address: '1103 Manhattan Ave', lat: 40.73623, lng: -73.9555, hood: 'Greenpoint', street: 'Manhattan Ave', kind: 'Italian, with live jazz', tags: ['Jazz', 'Live music', 'Food', 'Lively'], biltId: '68053f00-937d-4171-be5f-1bc9d5624780', menu: 'http://www.lefanfare.com/menu', usual: { item: 'Smokey Negroni', cents: 1700, from: 'lefanfare.com' } },
  { id: 'eavesdrop', name: 'Eavesdrop', short: 'Eavesdrop', address: '674 Manhattan Ave', lat: 40.72489, lng: -73.95118, hood: 'Greenpoint', street: 'Manhattan Ave', kind: 'Listening bar', tags: ['Jazz', 'Bars', 'Live music', 'Late night'], biltId: '6d45bc16-dbb6-490c-b8cc-7ae48a928b85', resy: 'eavesdrop', menu: 'https://www.eavesdrop.nyc/drinks', usual: { item: 'Eavesdrop Negroni', cents: 1900, from: 'eavesdrop.nyc' } },
  { id: 'radio-star', name: 'Radio Star', short: 'Radio Star', address: '13 Greenpoint Ave', lat: 40.72987, lng: -73.96025, hood: 'Greenpoint', street: 'Greenpoint Ave', kind: 'Café and bar with DJs', tags: ['Cafés', 'Bars', 'Lively', 'Late night'], biltId: '0d360b27-7c68-4ca9-b3e7-8707b5a553d5', resy: 'radiostar-brooklyn', menu: 'https://www.theradiostar.com/menus', usual: { item: 'RS Martini', cents: 1500, from: 'theradiostar.com' } },
  { id: 'chez-ma-tante', name: 'Chez Ma Tante', short: 'Chez Ma Tante', address: '90 Calyer St', lat: 40.72688, lng: -73.95759, hood: 'Greenpoint', street: 'Other', kind: 'Neighborhood bistro', tags: ['Food', 'Cozy'], biltId: '4e39b822-505c-4be9-aa59-8229ec6a56fa', resy: 'chez-ma-tante', menu: 'https://files.cargocollective.com/c1840156/Brunch-11.27.26.pdf', usual: { item: 'Drip coffee', cents: 500, from: 'chezmatantebk.com brunch menu' } },
  { id: 'madelines', name: 'Madeline’s', short: 'Madeline’s', address: '113 Franklin St', lat: 40.73024, lng: -73.9578, hood: 'Greenpoint', street: 'Franklin St', kind: 'Bar', tags: ['Bars', 'Cozy', 'Late night'], biltId: '4843c29e-e89e-46ac-8fcd-38b1ec82228c', resy: 'madelines', menu: 'https://madelinesnyc.com/menu', usual: { item: 'House Martini', cents: 1800, from: 'madelinesnyc.com' } },
  { id: 'arthur', name: 'Arthur', short: 'Arthur', address: '132 Franklin St', lat: 40.72943, lng: -73.95732, hood: 'Greenpoint', street: 'Franklin St', kind: 'Restaurant', tags: ['Food', 'Cozy'], biltId: '8eda8bf4-4911-4f91-b2bb-177051537b91', resy: 'arthur-ny', usual: { item: 'House wine', cents: 1400 } },
  { id: 'chinta', name: 'Chinta', short: 'Chinta', address: '157 Franklin St', lat: 40.7318, lng: -73.95813, hood: 'Greenpoint', street: 'Franklin St', kind: 'Restaurant', tags: ['Food', 'Lively'], biltId: '1eccba18-d7ce-4b1f-a43d-1aef7badb15e', menu: 'https://order.online/store/chinta-thai-29565186', usual: { item: 'Pad Thai', cents: 2000, from: 'Chinta online ordering' } },
  { id: 'oxomoco', name: 'Oxomoco', short: 'Oxomoco', address: '128 Greenpoint Ave', lat: 40.72977, lng: -73.95546, hood: 'Greenpoint', street: 'Greenpoint Ave', kind: 'Mexican, wood fire', tags: ['Food', 'Lively'], biltId: '4d2a7278-f87c-468b-99f3-863048e87cfc', resy: 'oxomoco', menu: 'https://media-cdn.getbento.com/accounts/b1e144cb3a171e600846a08692ffc709/media/sZy9JCvIRC6XHW2mHS9P_Dinner%20Menu.pdf', usual: { item: 'Lamb barbacoa tacos', cents: 2800, from: 'oxomoconyc.com' } },
  { id: 'rule-of-thirds', name: 'Rule of Thirds', short: 'Rule of Thirds', address: '171 Banker St', lat: 40.72474, lng: -73.95521, hood: 'Greenpoint', street: 'Banker St', kind: 'Japanese izakaya', tags: ['Food', 'Lively'], biltId: '2af0cadf-48e6-4e34-8efa-7583fd8cee09', resy: 'rule-of-thirds', menu: 'https://www.thirdsbk.com/menus/', usual: { item: 'Suntory Highball', cents: 1600, from: 'thirdsbk.com' } },
]
export const STUDIOS = [{ name: 'YO BK', biltId: '79ffde57-1665-4173-9d43-b456dd05fbef' }]
export const place = (id?: string) => PLACES.find((p) => p.id === id)

export type Tone = 'orange' | 'pink' | 'blue' | 'green' | 'purple'
export type Local = {
  id: string; name: string; tone: Tone; hood: string; since: string; master: boolean; rating: number; brought: number
  tags: string[]; quote: string; line: string; spots: string[]; picks: string[]; street?: string
  they: 'she' | 'he' | 'they'; hello: string; pickLine: Record<string, string>
}
// Sample people for the demo, from the Figma file. Not real Bilt members.
export const LOCALS: Local[] = [
  { id: 'mina', name: 'Mina', tone: 'orange', hood: 'Greenpoint', since: 'Lamplighter since March', master: true, rating: 4.9, brought: 12, they: 'she',
    tags: ['Quiet', 'Cafés', 'Cozy', 'Solo friendly', 'Books'], quote: 'Quiet cafés, used books, real jazz.', line: 'Quiet corners, good for one',
    spots: ['retro-polish', 'le-gamin', 'word', 'chez-ma-tante', 'soft-bar', 'arthur'], picks: ['retro-polish', 'le-gamin', 'word'],
    hello: 'Welcome to Greenpoint! You like it quiet, so this is where I read on Sundays.',
    pickLine: { 'le-gamin': 'For a slow morning, try this one. Sit by the window.', word: 'And this one for books. Walk over after lunch.' } },
  { id: 'theo', name: 'Theo', tone: 'pink', hood: 'Greenpoint', since: 'Greenpoint local for 6 years', master: false, rating: 4.8, brought: 7, they: 'he', street: 'Franklin St',
    tags: ['Jazz', 'Live music', 'Bars', 'Late night'], quote: 'If there’s a horn section, I’m there.', line: 'Jazz nights near Franklin St',
    spots: ['le-fanfare', 'eavesdrop', 'radio-star', 'madelines'], picks: ['le-fanfare', 'eavesdrop', 'madelines'],
    hello: 'Hey, welcome! Start here for live jazz. Get a seat near the band.',
    pickLine: { eavesdrop: 'This one is all about the records. Go early.', madelines: 'Madeline’s on Franklin St, for after.' } },
  { id: 'ana', name: 'Ana', tone: 'blue', hood: 'Greenpoint', since: 'Greenpoint local for 4 years', master: true, rating: 4.9, brought: 15, they: 'she',
    tags: ['Books', 'Solo friendly', 'Quiet', 'Art', 'Fitness'], quote: 'A table for one is a good table.', line: 'Bookish and solo friendly',
    spots: ['word', 'soft-bar', 'le-gamin', 'retro-polish', 'arthur', 'chinta', 'oxomoco', 'madelines', 'radio-star'], picks: ['word', 'soft-bar', 'le-gamin'],
    hello: 'Hi! I go everywhere alone, so trust me on this one. Nobody rushes you.',
    pickLine: { 'soft-bar': 'No alcohol here, and easy to sit solo.', 'le-gamin': 'Good for a long coffee and a book.' } },
  { id: 'rafa', name: 'Rafa', tone: 'green', hood: 'Greenpoint', since: 'Greenpoint local for 9 years', master: true, rating: 4.8, brought: 21, they: 'he',
    tags: ['Food', 'Lively', 'Bars', 'Budget', 'Outdoors'], quote: 'Ask me where to eat. I have a list.', line: 'Knows where to eat',
    spots: ['oxomoco', 'rule-of-thirds', 'chinta', 'arthur', 'chez-ma-tante', 'le-fanfare', 'retro-polish', 'radio-star', 'madelines', 'eavesdrop', 'le-gamin'], picks: ['oxomoco', 'rule-of-thirds', 'chinta'],
    hello: 'You came to the right person. Start with this one.',
    pickLine: { 'rule-of-thirds': 'Bring a friend to this one and share everything.', chinta: 'Small plates on Franklin St. Order too many.' } },
  { id: 'jun', name: 'Jun', tone: 'purple', hood: 'Williamsburg', since: 'Williamsburg local for 3 years', master: false, rating: 4.7, brought: 5, they: 'he', street: 'Bedford Ave',
    tags: ['Late night', 'Lively', 'Food'], quote: 'Bedford Ave, but the good part.', line: 'Knows Bedford Ave', spots: [], picks: [],
    hello: 'Hood swap? I’ll show you Bedford Ave, you show me Greenpoint.', pickLine: {} },
]
export const local = (id?: string) => LOCALS.find((l) => l.id === id)
export const pickedBy = (placeId: string) => LOCALS.find((l) => l.picks[0] === placeId) ?? LOCALS.find((l) => l.picks.includes(placeId)) ?? LOCALS.find((l) => l.spots.includes(placeId))

export const CATS = ['Cafés', 'Bars', 'Books', 'Food', 'Live music', 'Art', 'Fitness', 'Outdoors']
export const VIBES = ['Quiet', 'Cozy', 'Solo friendly', 'Lively', 'Late night', 'Budget']
