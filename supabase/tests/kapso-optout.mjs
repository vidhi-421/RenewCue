import assert from 'node:assert/strict'
import {createHmac} from 'node:crypto'
let handler,patches=0
const env={WHATSAPP_PROVIDER:'kapso',KAPSO_WEBHOOK_SECRET:'fixture-secret',KAPSO_PRODUCTION_WABA_ID:'123',KAPSO_PRODUCTION_PHONE_NUMBER_ID:'456',SUPABASE_URL:'https://fixture.invalid',SUPABASE_SERVICE_ROLE_KEY:'fixture'}
globalThis.Deno={env:{get:k=>env[k]},serve:f=>handler=f}
globalThis.fetch=async(url,options)=>{assert.match(url,/phone_e164=eq.%2B919999999999/);assert.deepEqual(JSON.parse(options.body),{consented_at:null});patches++;return new Response(null,{status:204})}
await import('../functions/whatsapp-webhook/index.js')
const body=JSON.stringify({object:'whatsapp_business_account',entry:[{id:'123',changes:[{value:{metadata:{phone_number_id:'456'},messages:[{type:'text',from:'919999999999',text:{body:'STOP'}}]}}]}]})
const request=signature=>new Request('https://fixture.invalid',{method:'POST',headers:{'x-webhook-signature':signature},body})
assert.equal((await handler(request('0'.repeat(64)))).status,403)
assert.equal(patches,0)
const signature=createHmac('sha256',env.KAPSO_WEBHOOK_SECRET).update(body).digest('hex')
assert.equal((await handler(request(signature))).status,200)
assert.equal(patches,1)
console.log('PASS local signed Kapso STOP clears consent; forged signature cannot mutate consent')
