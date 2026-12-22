import { build, loadEnv } from 'vite'
import { rm } from 'node:fs/promises'

const env = loadEnv('production', process.cwd(), 'VITE_')
if (env.VITE_SUPABASE_URL !== 'https://gjwlfmgxxlqvhmxadspl.supabase.co' ||
    !/^sb_publishable_[\w-]+$/.test(env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '')) {
  throw new Error('Set the RenewCue Supabase URL and public publishable key before building.')
}

// Set only the browser feature switches. Server-side consent and budgets still apply.
process.env.VITE_WHATSAPP_READY = 'true'
process.env.VITE_GNANI_READY = 'false'
const outDir = 'deploy/renewcue_server/web'
await build({ base: '/', build: { outDir, emptyOutDir: true, sourcemap: false } })
await rm(outDir + '/.gitattributes', { force: true })
