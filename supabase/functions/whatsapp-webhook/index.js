import {verifyMetaSignature} from '../_shared/meta-signature.mjs'
const env=k=>Deno.env.get(k)
Deno.serve(async request=>{
 const url=new URL(request.url)
 if(request.method==='GET'){
  const token=env('META_VERIFY_TOKEN')
  return token && url.searchParams.get('hub.mode')==='subscribe' && url.searchParams.get('hub.verify_token')===token
   ? new Response(url.searchParams.get('hub.challenge')) : new Response(null,{status:403})
 }
 if(request.method!=='POST') return new Response(null,{status:405})
 try{
  const bytes=await request.arrayBuffer()
  if(bytes.byteLength>1048576) return new Response(null,{status:413})
  if(!await verifyMetaSignature(env('META_APP_SECRET'),request.headers.get('x-hub-signature-256'),bytes))
   return new Response(null,{status:403})
  const payload=JSON.parse(new TextDecoder().decode(bytes))
  if(payload.object!=='whatsapp_business_account') return new Response(null,{status:400})
  for(const entry of payload.entry??[]) for(const change of entry.changes??[]){
   const value=change.value
   if(entry.id!==env('META_WABA_ID') || value?.metadata?.phone_number_id!==env('META_PHONE_NUMBER_ID')) continue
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
