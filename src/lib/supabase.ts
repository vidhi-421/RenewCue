import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

let client: SupabaseClient<Database> | undefined

export function getSupabase() {
  if (client) return client
  const url = import.meta.env.VITE_SUPABASE_URL
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  if (url !== 'https://gjwlfmgxxlqvhmxadspl.supabase.co' || !/^sb_publishable_[\w-]+$/.test(key)) {
    throw new Error('Check the RenewCue project URL and publishable key.')
  }
  client = createClient<Database>(url, key)
  return client
}
