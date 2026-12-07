import { getSupabase } from '../supabase'

// RLS scopes all three reads to the signed-in account.
export async function loadAccount() {
  const client = getSupabase()
  const { data, error } = await client.auth.getUser()
  if (error) throw error
  const owner = data.user.id
  const [profile, preferences, subscriptions] = await Promise.all([
    client.from('profiles').select().eq('user_id', owner).maybeSingle().throwOnError(),
    client.from('user_preferences').select().eq('user_id', owner).maybeSingle().throwOnError(),
    client.from('subscriptions').select().eq('user_id', owner).order('created_at').throwOnError(),
  ])
  return { profile: profile.data, preferences: preferences.data, subscriptions: subscriptions.data }
}
