# lantern

Find your usual in a new city. Lantern matches someone who just moved to Greenpoint with locals who share their taste. The local picks the place. After 3 visits you're a regular and the spot lights up on your map.

Built at EEG/HACK AT BILT, December 2026. Entered for the Bilt and String tracks and Vert's best UI/UX prize.

## What it's built on

| Tech | What Lantern does with it |
|---|---|
| **Bilt** | Sign-in, points, tier and lease (MCP). Real tables and classes, booked in the app where the place allows it. Pay at a place with Bilt Checkout, and the paid session counts as a visit. |
| **String** | An agent with many browsers at once. **Find a table** opens all 8 places' Resy pages in parallel through String's browser (about 8 to 12 s for all of them) and shows the open times in your window. Places with nothing open can be **watched**: while Lantern is open it checks again every 3 minutes and pings you when a table opens. Bilt sees these times but can't book Resy in an app, and the hosted site can't sign in to Bilt at all, so this is how Lantern reaches those tables. **The pay screen re-reads the shop's own menu** (sites, Toast, PDFs) to confirm today's price before you pay. Plus live hours, open now, price, rating and how busy it is. The "Open now" and "Under $$" filters, the "Until 11 pm" on a plan, and the screen that notices when a shop has closed for good all come from String. |
| **Claude** | Turns what a newcomer writes into taste tags and picks the 3 locals closest to them, with a short reason. It picks people, never places. |
| **OpenStreetMap** | Your neighborhood from your location (Nominatim) and the map tiles (OpenFreeMap, drawn with MapLibre). |

Live: https://lantern-greenpoint.netlify.app

## Design

The idea in one picture: a new neighborhood starts in fog, and each place you become a regular at lights up.

- **Fog to light.** Places glow on the map after 3 visits. Streets you haven't explored stay foggy, and the app nudges you toward one with a local who knows it.
- **A mascot with moods.** Usual, the lantern, is curious, happy, sleepy, shy or surprised depending on the screen, so empty and error states still feel friendly. Its eyes wander, blink, and look toward where you tap or type, and stay still for people who ask for less motion.
- **Phone first.** Full height on phones (`100dvh`), safe areas for the notch and home bar, no tap flash, and a framed phone on desktop. The Netlify badge was turned off because it covered the bottom buttons.
- **Honest data.** Every hour shown says when String checked it. A visit only counts after the payment is read back as paid. Sample people are labeled as sample.
- **Accessible.** Visible focus rings, labeled icon buttons and tabs, sheets that close with Escape, and less motion for people who ask for it (`prefers-reduced-motion`).
- **Designed in Figma first,** then built screen by screen. `/screens` lists them all.

## The String agent

Two things in Lantern are an agent using the web for you, through String.

**Find a table** (`/tables`, or "Find a table tonight" on the map)

1. You pick a day, a time window and how many people.
2. The page asks our server for each of the 8 places on Resy at once.
3. For each one, the server asks String to open the place's Resy page in a real browser and wait for it to draw (`server/web.ts`). Resy builds the page in the browser, so a plain fetch sees nothing.
4. `server/tables.ts` reads every time and seating line ("7:30 PM", "Dining Room") from the page String returns.
5. The page shows the times in your window. Tapping one opens that day on Resy. You finish booking there.

All 8 come back in about 10 s. Bilt can show these times but can't book Resy inside an app, and the hosted site can't sign in to Bilt at all, so this is how Lantern reaches those tables.

**Watch**

A place with nothing in your window has a Watch button. While Lantern is open, `Watcher` (`src/screens/tables.tsx`) asks again every 3 minutes. When a time in your window shows up, a banner says it just opened and, if you allowed it, the browser sends a notification. `/tables/watching` lists each watch, how many times it was checked and when.

**The menu price, checked before you pay**

1. The pay screen asks `/api/price/:id`.
2. The server has String fetch the shop's own menu (its site, Toast or a PDF; with the browser when the page needs it).
3. It cuts out the text around the item and asks Claude for that item's price.
4. A new price is used only if it is between half and double the one we checked by hand. The server signs it with the time.
5. Checkout charges a menu price only if the signature is good and under 2 hours old. Otherwise it charges our list price. The page can't change what Bilt charges.

## Run it

```
npm install
cp .env.example .env      # fill in the keys below
npm run dev               # http://localhost:45454
```

Use `localhost:45454` exactly. Bilt only accepts that address after sign-in. `npm start` builds and serves the finished app on the same port.

`/screens` lists every screen. "See it three weeks in" on the first screen loads sample history.

### Keys

All keys stay on the server. None of them is in the page, the repo or the Netlify bundle.

| Name | Needed for | Without it |
|---|---|---|
| `BILT_CLIENT_ID`, `BILT_CLIENT_SECRET` | Bilt Checkout, staging. From the Bilt track guide. | Pay buttons are off |
| `STRING_API_KEY` | Live hours, Find a table, Watch, menu price check | Works keyless, but the keyless allowance runs out within a day |
| `ANTHROPIC_API_KEY` | Claude reads the free text, writes match reasons, and reads the price off a menu | A tag score picks the locals, and the pay screen uses our list price |
| `PRICE_KEY` (optional) | Signs menu prices for checkout | The Bilt secret signs them |

Bilt sign-in needs no key. It runs OAuth in the browser and keeps the token in `.data/`.

## Local and live

| | `localhost:45454` | Netlify |
|---|---|---|
| Bilt sign-in, points, tier, lease, card | Yes | No. Bilt's MCP sign-in only returns to localhost. |
| Tables, booking, classes | Yes | No, same reason |
| Pay with Bilt Checkout (staging) | Yes | Yes |
| Bilt listing on each place page | Yes, live | Yes, from the saved copy |
| Your Bilt tables, Rent Day | Yes | No |
| Hours from String | Yes | Yes |
| Find a table and Watch (String + Resy) | Yes | Yes. About 7 to 8 s per Resy page, all 8 at once. |
| Menu price check before paying (String + Claude) | Yes | Yes |
| Claude matching | Yes | Yes |
| Your neighborhood from location | Yes | Yes |

The Checkout page on staging is behind a password. Ask the Bilt team for it. Never write it down in the repo. Test card: 4111 1111 1111 1111, 03/30, 737.

## What is real and what is sample

| Part | Source |
|---|---|
| The 13 Greenpoint places | Real shops, addresses and map points, in `shared/data.ts`. Bilt merchant ids come from Bilt search. |
| Sign-in, points, tier, lease, card | Bilt MCP, your own account |
| Tables and booking | Bilt MCP. Of the 12 places on Bilt, only Retro Polish books inside the app. The others open their own booking page. WORD isn't on Bilt. |
| Classes | Bilt MCP (YO BK) |
| Each place's Bilt listing: cuisine, rating, price, Bilt Dining partner and its points rate | Bilt MCP `get_restaurant_by_name`, matched on the merchant id. Live when signed in; the hosted site shows the copy in `shared/bilt-seen.json` with the date it was read. |
| Your upcoming tables | Bilt MCP `get_latest_reservations`, shown in This week, on the place page and on Me, including ones booked in the Bilt app |
| This Rent Day's experiences | Bilt MCP `get_rent_day_offers_info`, on Me |
| Pay and log a visit | Bilt Checkout, staging. A visit counts only after the server reads the session as paid. The place rides in the order id, since Bilt doesn't return metadata. |
| Hours, price, rating, how busy | String search, matched on street address |
| Open tables on Resy (8 places) | String's browser renders each Resy page; `server/tables.ts` reads the time and seating lines |
| Today's menu price | String fetches the shop's menu page; Claude reads the price next to the item. A new price is used only within half to double the one we checked by hand, and the server signs it so the page can't change what Bilt charges. |
| Your neighborhood | OpenStreetMap (Nominatim), from your location rounded to about 100 m. Asked by our server, one call a second, cached. |
| Map | MapLibre and OpenFreeMap |
| Taste tags and matching | Claude (`claude-opus-5-5`) or simple rules. It picks people, never places. |
| What you pay for | Real menu items and prices for 11 places, read with String from each shop's own menu or ordering page (December 2026). The source is kept in `shared/data.ts` and the pay screen says "Menu price". Arthur posts no prices online and WORD is a bookstore, so those two say "Demo price". |
| Locals, their chat, requests, regulars' table, 10% perk | Sample, in `shared/data.ts`. Not real Bilt members. |

Outside Greenpoint there are no places or locals yet. A user there sees "No locals here yet".

## Where data lives

| Data | Where | Shared between users |
|---|---|---|
| Your visits, chats, settings, taste | The browser, `localStorage` key `lantern:v1` | No. Each browser has its own. |
| Bilt tokens | `.data/bilt-tokens.json` on the local server, mode 0600 | No |
| String answers | Kept 1 hour in memory and in `.data/string.json` (local only) | — |
| Saved hours, used when String doesn't answer | `shared/string-seen.json`, shown with the time they were checked | — |
| Claude answers | Memory on the server. Same question, same answer. At most 120 calls an hour per server. | — |
| Your table watches | The browser, inside `lantern:v1` (`watches`). Checked only while Lantern is open. | No |
| Resy tables | Memory on the server for 3 minutes per place, date and party | — |
| Menu prices | Memory on the server for 6 hours (10 minutes after a failed read). Signed with `PRICE_KEY`, or the Bilt secret if that isn't set. | — |
| String calls | At most 300 an hour per server (`server/web.ts`), since every call spends String credit | — |

`.env` and `.data/` are in `.gitignore`. There is no database. Real people talking to each other would need one, plus sign-in and reporting. That is the next step, not this build.

### Before a demo

Refresh the saved hours the morning of, so they match the day:

```
npm run snapshot
```

Then, signed in to Bilt locally, save each place's Bilt listing for the hosted site:

```
npm run bilt-snapshot
```

Then commit and deploy.

## Code

| Path | What |
|---|---|
| `src/screens/` | Screens: start (onboarding), map, spots, locals, hellos (chat), me |
| `src/lib/` | API calls, local state, chat |
| `server/app.ts` | All routes, shared by the local server and Netlify |
| `server/bilt.ts` | Bilt MCP sign-in and tools |
| `server/checkout.ts` | Bilt Checkout sessions |
| `server/string.ts` | String search and parsing |
| `server/where.ts` | Neighborhood from a point |
| `server/web.ts` | String fetch and browser, capped per hour |
| `server/tables.ts` | Resy tables through String |
| `server/bilt-places.ts` | Bilt listings, your tables, Rent Day |
| `server/menu.ts` | Menu price through String, signed for checkout |
| `src/screens/tables.tsx` | Find a table, watches, and the watcher that runs on every screen |
| `server/match.ts` | Claude tags and matching |
| `shared/data.ts` | Places and sample locals |
| `scripts/snapshot.ts` | Refresh saved hours |

## Feedback for sponsors

### Bilt

1. **Points for real visits.** MCP can read points but an app can't award them.
2. **Member-to-member rewards.** A local who brings someone in should earn something.
3. **Visit count per shop.** We found no tool that says how often a member went to one place, so Lantern counts its own.
4. **An event when a member pays at a partner.** Today the app has to ask.
5. **A merchant id that works in both MCP and Checkout.** Checkout is fixed to one merchant.
6. **More places that book in the app.** Of the 12 we checked, one did.
7. **MCP sign-in for hosted apps.** It only returns to localhost.
8. **Offer text arrives with template bits left in** ("earn 3 bilt_pointsBilt Points"). We rewrite it to "3x Bilt points when you eat here". A plain points-rate field would help.

### String

1. **Search can return a different shop with a similar name.** We keep a result only when its street address matches ours.
2. **The keyless allowance ran out within a day of building.** A key fixed it. A note on the limit up front would save a surprise during a demo.
3. **A rendered page takes 6 to 8 s.** That fits, just barely, inside a hosted function's time limit. A faster render mode, or a way to wait for one element instead of the whole network, would help.
4. **Markdown with actions comes back as a JSON envelope, without actions as plain text.** One shape would be simpler.

## Netlify

`netlify.toml` and `netlify/functions/api.ts` serve the same app without Bilt sign-in. Set `BILT_CLIENT_ID`, `BILT_CLIENT_SECRET`, `STRING_API_KEY` and `ANTHROPIC_API_KEY` in the site's environment variables.

Deploy with `netlify build && netlify deploy --prod --no-build`. The "Powered by Netlify" badge is turned off in the site settings, because it covered the bottom buttons on phones.

## Check

`npm test`
