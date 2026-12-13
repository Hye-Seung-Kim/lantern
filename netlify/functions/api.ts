import type { Config } from '@netlify/functions'
import { createApp } from '../../server/app.ts'

// Bilt's hackathon OAuth client only redirects to localhost, so account sign-in
// is off here. Checkout, String and matching run the same code as local.
const app = createApp({ biltLogin: false })
export default (req: Request) => app.fetch(req)
export const config: Config = { path: '/api/*' }
