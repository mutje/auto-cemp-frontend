import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Loaded from .env.local (gitignored). No VITE_ prefix → never bundled into the client.
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [react()],
    server: {
      // Local stand-in for the Cloudflare Pages Function in functions/api/airtable
      proxy: {
        '/api/airtable': {
          target: 'https://api.airtable.com',
          changeOrigin: true,
          rewrite: path => path.replace(/^\/api\/airtable/, `/v0/${env.AIRTABLE_BASE_ID}`),
          headers: { Authorization: `Bearer ${env.AIRTABLE_TOKEN}` },
        },
      },
    },
  }
})
