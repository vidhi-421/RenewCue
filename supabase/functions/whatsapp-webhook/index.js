import {verifyMetaSignature} from '../_shared/meta-signature.mjs'
import {challengeDigest} from '../_shared/kapso.mjs'
const env=k=>Deno.env.get(k)
Deno.serve(async request=>{
 const url=new URL(request.url)
 const kapso=env('WHATSAPP_PROVIDER')==='kapso'
 if(request.method==='GET'){
  const token=env(kapso?'KAPSO_VERIFY_TOKEN':'META_VERIFY_TOKEN')
  return token && url.searchParams.get('hub.mode')==='subscribe' && url.searchParams.get('hub.verify_token')===token
   ? new Response(url.searchParams.get('hub.challenge')) : new Response(null,{status:403})
 }
 if(request.method!=='POST') return new Response(null,{status:405})
 try{
  const bytes=await request.arrayBuffer()
  if(bytes.byteLength>1048576) return new Response(null,{status:413})
  const signature=kapso?request.headers.get('x-webhook-signature'):request.headers.get('x-hub-signature-256')
  if(kapso && !/^[a-f0-9]{64}$/.test(signature??''))return new Response(null,{status:403})
  if(!await verifyMetaSignature(env(kapso?'KAPSO_WEBHOOK_SECRET':'META_APP_SECRET'),kapso?'sha256='+signature:signature,bytes))
   return new Response(null,{status:403})
  const payload=JSON.parse(new TextDecoder().decode(bytes))
  if(payload.object!=='whatsapp_business_account') return new Response(null,{status:400})
  for(const entry of payload.entry??[]) for(const change of entry.changes??[]){
   const value=change.value
   if(entry.id!==env(kapso?'KAPSO_PRODUCTION_WABA_ID':'META_WABA_ID') || value?.metadata?.phone_number_id!==env(kapso?'KAPSO_PRODUCTION_PHONE_NUMBER_ID':'META_PHONE_NUMBER_ID')) continue
   for(const message of value.messages??[]){
    if(message.type!=='text'||!/^[1-9]\d{7,14}$/.test(message.from??''))continue
    const text=message.text?.body?.trim()??''
    const match=/^Connect my WhatsApp to RenewCue: ([0-9a-f]{32})$/.exec(text)
    if(!match&&!/^(stop|unsubscribe|बंद)$/i.test(text))continue
    const key=env('SUPABASE_SERVICE_ROLE_KEY')
    const response=await fetch(env('SUPABASE_URL')+'/rest/v1/rpc/wa_receive',{
      method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},
      body:JSON.stringify({sender:'+'+message.from,challenge:match?await challengeDigest(match[1]):null}),
      redirect:'error',signal:AbortSignal.timeout(4000)})
    if(!response.ok)return new Response(null,{status:503})
    const outcome=await response.json()
    if(!['connected','stopped','sender_mismatch','expired','already_linked','invalid','unknown_or_replayed'].includes(outcome))
      return new Response(null,{status:503})
    console.info('WhatsApp ownership outcome',outcome)
   }
   for(const s of value.statuses??[]){

    if(!['sent','delivered','read','failed'].includes(s.status)) continue
    if(typeof s.id!=='string'||!/^\d+$/.test(s.timestamp)) return new Response(null,{status:400})
    const key=env('SUPABASE_SERVICE_ROLE_KEY')
    const response=await fetch(env('SUPABASE_URL')+'/rest/v1/rpc/whatsapp_status',{
     method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},
     body:JSON.stringify({mid:s.id,status_value:s.status,event_time:new Date(Number(s.timestamp)*1000).toISOString()}),
     signal:AbortSignal.timeout(4000)})
    if(!response.ok) return new Response(null,{status:503})
   }
  }
  return new Response(null,{status:200})
 }catch{return new Response(null,{status:400})}
})
