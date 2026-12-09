import { getSupabase } from '../supabase'

// RLS scopes all three reads to the signed-in account.
export async function loadAccount() {
  const client = getSupabase()
  const { data, error } = await client.auth.getUser()
  if (error) throw error
  if (!data.user.email_confirmed_at) throw new Error('Confirm your email first.')
  const owner = data.user.id
  const [profile, preferences] = await Promise.all([
    client.from('profiles').select().eq('user_id', owner).maybeSingle().throwOnError(),
    client.from('user_preferences').select().eq('user_id', owner).maybeSingle().throwOnError(),
  ])
  return { profile: profile.data, preferences: preferences.data, user: data.user }
}

export async function completeProfile(user_id: string, full_name: string, timezone: string) {
  const client = getSupabase()
  // A merge upsert would require UPDATE on the immutable owner column.
  await client.from('profiles').upsert({ user_id, full_name, timezone }, {
    onConflict: 'user_id', ignoreDuplicates: true,
  }).throwOnError()
  await client.from('user_preferences').upsert({
    user_id, language: 'english', lead_days: 1, email_enabled: false, in_app_enabled: false,
  }, { ignoreDuplicates: true }).throwOnError()
  await client.from('profiles').update({ full_name, timezone, onboarding_completed: true })
    .eq('user_id', user_id).select('user_id').single().throwOnError()
}
