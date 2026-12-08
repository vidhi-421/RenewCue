import { getSupabase } from './supabase'
export async function requestPhoneOtp(phone: string) {
  const {error}=await getSupabase().auth.updateUser({phone})
  if(error) throw error
}
export async function verifyPhoneOtp(phone: string, token: string) {
  const client=getSupabase()
  const before=await client.auth.getUser()
  if(!before.data.user) throw Error('Please sign in again.')
  const {data,error}=await client.auth.verifyOtp({phone,token,type:'phone_change'})
  if(error) throw error
  if(data.user?.id!==before.data.user.id) throw Error('Account verification mismatch.')
}
export async function phoneConsent(agree: boolean) {
  const client=getSupabase()
  // RPC is introduced by the pending WhatsApp migration.
  const {error}=await (client.rpc as Function)('whatsapp_consent',{agree})
  if(error) throw error
}
