import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { createApp } from './app.ts'

const port = Number(process.env.PORT ?? 45455)
const app = createApp({ biltLogin: true })
app.use('*', serveStatic({ root: './dist' }))
app.get('*', serveStatic({ path: './dist/index.html' }))
// Loopback only: this process can act on a real Bilt account.
serve({ fetch: app.fetch, port, hostname: '127.0.0.1' }, () => console.log(`lantern server on http://localhost:${port}`))
