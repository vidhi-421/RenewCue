import assert from 'node:assert/strict'
import {createHmac} from 'node:crypto'
let handler,patches=0
const env={WHATSAPP_PROVIDER:'kapso',KAPSO_WEBHOOK_SECRET:'fixture-secret',KAPSO_PRODUCTION_WABA_ID:'123',KAPSO_PRODUCTION_PHONE_NUMBER_ID:'456',SUPABASE_URL:'https://fixture.invalid',SUPABASE_SERVICE_ROLE_KEY:'fixture'}
globalThis.Deno={env:{get:k=>env[k]},serve:f=>handler=f}
globalThis.fetch=async(url,options)=>{
 const payload=JSON.parse(options.body)
 if(url.endsWith('/whatsapp_status')){
   assert.equal(payload.mid,'test-id')
   assert.equal(payload.status_value,'delivered')
 }else{
   assert.ok(url.endsWith('/wa_receive'))
   assert.equal(payload.sender,'+919999999999')
   if(!patches)assert.equal(payload.challenge,null)
   else assert.match(payload.challenge,/^[0-9a-f]{64}$/)
 }
 patches++
 return url.endsWith('/wa_receive')?Response.json(payload.challenge?'connected':'stopped'):new Response(null,{status:204})
}
await import('../functions/whatsapp-webhook/index.js')
const body=JSON.stringify({object:'whatsapp_business_account',entry:[{id:'123',changes:[{value:{metadata:{phone_number_id:'456'},messages:[{type:'text',from:'919999999999',text:{body:'STOP'}}]}}]}]})
const request=signature=>new Request('https://fixture.invalid',{method:'POST',headers:{'x-webhook-signature':signature},body})
assert.equal((await handler(request('0'.repeat(64)))).status,403)
assert.equal(patches,0)
const signature=createHmac('sha256',env.KAPSO_WEBHOOK_SECRET).update(body).digest('hex')
assert.equal((await handler(request(signature))).status,200)
assert.equal(patches,1)
const payload=JSON.parse(body)
const value=payload.entry[0].changes[0].value
value.messages[0].text.body="Connect my WhatsApp to RenewCue: "+'a'.repeat(32)
value.statuses=[{id:'test-id',timestamp:'1700000000',status:'delivered'}]
async function signed(){
 const bytes=JSON.stringify(payload)
 const sig=createHmac('sha256',env.KAPSO_WEBHOOK_SECRET).update(bytes).digest('hex')
 return handler(new Request('https://fixture.invalid',{method:'POST',headers:{'x-webhook-signature':sig},body:bytes}))
}
assert.equal((await signed()).status,200)
assert.equal(patches,3)
value.metadata.phone_number_id='wrong'
await signed()
assert.equal(patches,3)
console.log('PASS signed STOP, connection and delivery fixtures, invalid signature and sender rejected')
