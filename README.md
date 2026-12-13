# lantern

Find your usual in a new city. Lantern matches someone who just moved to Greenpoint with locals who share their taste. The local picks the place. After 3 visits you're a regular and the spot lights up on your map.

Built for the Bilt track at EEG/HACK AT BILT.

## Run it

```
npm install
cp .env.example .env      # add the Bilt Checkout staging secret
npm run dev               # http://localhost:45454
```

Use `localhost:45454` exactly. Bilt only accepts that address after sign-in. `npm start` builds and serves the finished app on the same port.

`/screens` lists every screen. "See it three weeks in" on the first screen loads sample history.

## What is live and what is sample

| Part | Source |
|---|---|
| Sign-in, points, tier, lease, card | Bilt MCP, your own account |
| Tables and booking | Bilt MCP. Retro Polish books inside the app. The other places open their own booking page. |
| Classes | Bilt MCP |
| Pay and log a visit | Bilt Checkout, staging. A visit counts only after the server reads the session as paid. |
| Hours, price, rating, how busy | String search, matched on street address. If String doesn't answer, the last result shows with its time. |
| Map | MapLibre and OpenFreeMap |
| Taste tags and matching | Claude if `ANTHROPIC_API_KEY` is set, otherwise simple rules. It picks people, never places. |
| Locals, their chat, requests, regulars' table, prices, 10% perk | Sample |

Visits, chats and settings stay in the browser. Bilt tokens stay on the server in `.data/`, readable only by you, and are never committed.

## What we need from Bilt

1. **Points for real visits.** MCP can read points but an app can't award them.
2. **Member-to-member rewards.** A local who brings someone in should earn something.
3. **Visit count per shop.** We found no tool that says how often a member went to one place, so Lantern counts its own.
4. **An event when a member pays at a partner.** Today the app has to ask.
5. **A merchant id that works in both MCP and Checkout.** Checkout is fixed to one merchant.
6. **More places that book in the app.** Of the 8 we checked, one did.
7. **MCP sign-in for hosted apps.** It only returns to localhost.

## Netlify

Live: https://lantern-greenpoint.netlify.app

Deploy with `netlify build && netlify deploy --prod --no-build`. The "Powered by Netlify" badge is turned off in the site settings, because it covered the bottom buttons on phones.

`netlify.toml` and `netlify/functions/api.ts` serve the same app without Bilt sign-in. Set `BILT_CLIENT_ID` and `BILT_CLIENT_SECRET` there for Checkout.

## Check

`npm test`
