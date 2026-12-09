import { getSupabase } from './supabase'
export async function phoneConsent(agree: boolean) {
  const client=getSupabase()
  // RPC is introduced by the pending WhatsApp migration.
  const {error}=await (client.rpc as Function)('whatsapp_consent',{agree})
  if(error) throw error
}
