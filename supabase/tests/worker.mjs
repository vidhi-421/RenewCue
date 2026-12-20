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
assert.equal(await run(config.WORKER_TOKEN),204)
Object.assign(config,{WHATSAPP_PROVIDER:'kapso',KAPSO_API_KEY:'fixture',KAPSO_PRODUCTION_WABA_ID:'12345',KAPSO_PRODUCTION_PHONE_NUMBER_ID:'12345678',KAPSO_WEBHOOK_SECRET:'fixture',KAPSO_PRODUCTION_APPROVED:'false',KAPSO_CONTROLLED_TEST:'true',KAPSO_TEST_RECIPIENT:'+12025550100',SUPABASE_URL:'https://fixture.invalid'})
assert.equal(await run(config.WORKER_TOKEN),204)
const uid='11111111-1111-4111-8111-111111111111',job='22222222-2222-4222-8222-222222222222'
config.APP_ORIGIN='https://example.invalid'
config.WHATSAPP_ENABLED='false'
const manual=async(action,auth='Bearer fixture')=>handler(new Request(config.APP_ORIGIN,{method:'POST',
  headers:{origin:config.APP_ORIGIN,authorization:auth},body:JSON.stringify({action,job})}))
let deliveries=0
globalThis.fetch=async(url,options)=>{
 if(url.endsWith('/auth/v1/user'))return options.headers.Authorization==='Bearer fixture'?Response.json({id:uid}):new Response(null,{status:401})
 if(url.includes('message_templates'))return Response.json({data:['renewal','cutoff','trial'].map(k=>({name:k+'_reminder',category:'UTILITY',status:'APPROVED',language:'en',components:[{type:'BODY',text:'{{1}} on {{2}}'}]}))})
 const body=JSON.parse(options.body)
 if(url.endsWith('manual_kapso_test')){
   assert.equal(body.recipient,config.KAPSO_TEST_RECIPIENT)
   assert.equal(body.account_id,uid)
   if(body.requested_job===null)return Response.json({job})
   assert.equal(body.requested_job,job)
   return Response.json({job,lease:'fixture',phone:body.recipient,reason:'renewal',name:'Fixture',lang:'english',day:'2030-01-01',tz:'UTC'})
 }
 if(url.endsWith('/messages')){
   deliveries++
   if(mode===0)throw Error()
   if(mode===429)return Response.json({error:{code:130429}},{status:429})
   assert.equal(body.template.name,'renewal_reminder')
   assert.equal(body.to,'12025550100')
   return Response.json({messages:[{id:'queued'}]})
 }
 assert.equal(body.retryable,false)
 assert.equal(body.message_id,mode===200?'queued':null)
 return new Response()
}
assert.equal((await manual('send','Bearer invalid')).status,401)
assert.equal((await (await manual('send')).json()).state,'billing')
config.KAPSO_BILLING_VERIFIED='true'
assert.equal(await run(config.WORKER_TOKEN),204)
assert.equal((await (await manual('status')).json()).state,'ready')
assert.equal(deliveries,0)
for(mode of [0,429,200])assert.equal((await (await manual('send')).json()).state,mode===0?'unknown':mode===429?'failed':'accepted')
assert.equal(deliveries,3)
const original=globalThis.fetch
let allowance=1
globalThis.fetch=async(url,options)=>{
 if(!url.endsWith('/automatic_kapso'))return original(url,options)
 const args=JSON.parse(options.body)
 if(!allowance)return Response.json(null)
 if(!args.take_job)return Response.json({due:true,remaining:allowance})
 assert.equal(args.account_id,null)
 allowance--
 return Response.json({job,lease:'fixture',phone:args.recipient,reason:'renewal',name:'Fixture',lang:'english',day:'2030-01-01',tz:'UTC'})
}
Object.assign(config,{WHATSAPP_ENABLED:'true',KAPSO_PRODUCTION_APPROVED:'true'})
assert.equal(await run(config.WORKER_TOKEN),204)
assert.equal(allowance,1)
config.KAPSO_CONTROLLED_TEST='false'
assert.equal((await (await manual('send')).json()).state,'locked')
assert.equal((await (await manual('status')).json()).state,'active')
assert.equal(allowance,1)
assert.equal(await run(config.WORKER_TOKEN),204)
assert.equal(await run(config.WORKER_TOKEN),204)
assert.equal(deliveries,4)
assert.equal((await (await manual('status')).json()).state,'paused')
console.log('PASS mock Kapso worker gating, recipient and renewal template')
