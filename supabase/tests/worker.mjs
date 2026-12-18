import assert from 'node:assert/strict'
let handler, calls=0, mode
const config={WORKER_TOKEN:'x'.repeat(40)}
globalThis.Deno={env:{get:k=>config[k]},serve:f=>handler=f}
globalThis.fetch=async()=>{ calls++; throw Error('Unexpected request') }
await import('../functions/autopay/index.js')
const run=async token=>(await handler(new Request('https://example.invalid',{method:'POST',headers:{'x-worker-token':token}}))).status
assert.equal(await run('bad'),403)
assert.equal(await run(config.WORKER_TOKEN),204)
assert.equal(calls,0)
config.WHATSAPP_ENABLED='true'
assert.equal(await run(config.WORKER_TOKEN),503)
Object.assign(config,{WHATSAPP_PROVIDER:'kapso',KAPSO_API_KEY:'fixture',KAPSO_PRODUCTION_WABA_ID:'12345',KAPSO_PRODUCTION_PHONE_NUMBER_ID:'12345678',KAPSO_WEBHOOK_SECRET:'fixture',KAPSO_PRODUCTION_APPROVED:'false',KAPSO_CONTROLLED_TEST:'true',KAPSO_TEST_RECIPIENT:'+12025550100',SUPABASE_URL:'https://fixture.invalid'})
assert.equal(await run(config.WORKER_TOKEN),503)
config.KAPSO_BILLING_VERIFIED='true'
let deliveries=0
globalThis.fetch=async(url,options)=>{
 if(url.includes('message_templates'))return Response.json({data:['renewal','cutoff','trial'].map(k=>({name:k+'_reminder',category:'UTILITY',status:'APPROVED',language:'en',components:[{type:'BODY',text:'{{1}} on {{2}}'}]}))})
 const body=JSON.parse(options.body)
 if(url.endsWith('claim_kapso')){
   assert.equal(body.recipient,config.KAPSO_TEST_RECIPIENT)
   return Response.json({lease:'fixture',phone:body.recipient,reason:'renewal',name:'Fixture',lang:'english',day:'2030-01-01',tz:'UTC'})
 }
 if(url.endsWith('/messages')){
   deliveries++
   if(mode===0)throw Error()
   if(mode===429)return Response.json({error:{code:130429}},{status:429})
   assert.equal(body.template.name,'renewal_reminder')
   assert.equal(body.to,'12025550100')
   return Response.json({messages:[{id:'queued'}]})
 }
 assert.equal(body.retryable,mode===429)
 assert.equal(body.message_id,mode===200?'queued':null)
 return new Response()
}
for(mode of [0,429,200])assert.equal(await run(config.WORKER_TOKEN),204)
assert.equal(deliveries,3)
console.log('PASS mock Kapso worker gating, recipient and renewal template')
