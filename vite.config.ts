import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The page and the API share one origin, because Bilt only accepts
// http://localhost:45454/callback as a redirect address.
const api = 'http://127.0.0.1:45455'
export default defineConfig({
  plugins: [react()],
  server: { host: 'localhost', proxy: { '/api': api, '/callback': api } },
  build: { chunkSizeWarningLimit: 1600 },
})
