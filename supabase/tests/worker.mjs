import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
let handler, deliveries=0, mode=200, allowance=1
const config={WORKER_TOKEN:'x'.repeat(40),WHATSAPP_PROVIDER:'kapso',KAPSO_API_KEY:'fixture',KAPSO_PRODUCTION_WABA_ID:'12345',
  KAPSO_PRODUCTION_PHONE_NUMBER_ID:'12345678',KAPSO_WEBHOOK_SECRET:'fixture',KAPSO_PRODUCTION_APPROVED:'false',
  KAPSO_CONTROLLED_TEST:'true',SUPABASE_URL:'https://fixture.invalid',APP_ORIGIN:'https://example.invalid',WHATSAPP_ENABLED:'false'}
globalThis.Deno={env:{get:k=>config[k]},serve:f=>handler=f}
await import('../functions/autopay/index.js')
const run=async token=>(await handler(new Request(config.APP_ORIGIN,{method:'POST',headers:{'x-worker-token':token}}))).status
const uid='11111111-1111-4111-8111-111111111111',job='22222222-2222-4222-8222-222222222222'
const manual=async(action,fields={},auth='Bearer fixture')=>handler(new Request(config.APP_ORIGIN,{method:'POST',
 headers:{origin:config.APP_ORIGIN,authorization:auth},body:JSON.stringify({action,job,account_id:job,...fields})}))
globalThis.fetch=async(url,options)=>{
 if(url.endsWith('/auth/v1/user'))return options.headers.Authorization==='Bearer fixture'?Response.json({id:uid}):new Response(null,{status:401})
 if(url.includes('message_templates'))return Response.json({data:['renewal','cutoff','trial'].map(k=>({name:k+'_reminder',category:'UTILITY',status:'APPROVED',language:'en',components:[{type:'BODY',text:'{{1}} on {{2}}'}]}))})
 if(url.includes('/phone_numbers?'))return Response.json({data:[{id:'12345678',display_phone_number:'+1 202 555 0100'}]})
 const body=JSON.parse(options.body)
 if(url.endsWith('wa_control')){
   assert.equal(body.account_id,uid)
   if(body.operation==='begin'){
     assert.match(body.payload.digest,/^[a-f0-9]{64}$/)
     assert.equal(body.payload.consent,true)
     return Response.json({state:'pending'})
   }
   return Response.json({connected:true,mode:config.WHATSAPP_ENABLED==='true'?'automatic':'test',job,remaining:allowance})
 }
 if(url.endsWith('wa_claim')){
   assert.equal(body.account_id,config.WHATSAPP_ENABLED==='true'?null:uid)
   assert.equal(body.requested_job,body.account_id?job:null)
   if(!allowance)return Response.json(null)
   if(!body.reserve)return Response.json({due:true})
   allowance--
   return Response.json({job,lease:'fixture',phone:'+12025550101',reason:'renewal',name:'Fixture',lang:'english',day:'2030-01-01',tz:'UTC'})
 }
 if(url.endsWith('/messages')){
   deliveries++
   if(mode===0)throw Error()
   if(mode===429)return Response.json({error:{code:130429}},{status:429})
   assert.equal(body.template.name,'renewal_reminder')
   assert.equal(body.to,'12025550101')
   return Response.json({messages:[{id:'queued'}]})
 }
 assert.ok(url.endsWith('finish_autopay'))
 assert.equal(body.retryable,false)
 assert.equal(body.message_id,mode===200?'queued':null)
 return new Response()
}
assert.equal(await run('bad'),403)
assert.equal((await manual('send',{},'Bearer invalid')).status,401)
assert.equal((await manual('begin',{phone:'+91123',consent:true})).status,400)
assert.equal((await manual('begin',{phone:'+919999999999'})).status,400)
assert.equal((await manual('preferences',{renewal:true,trial:true,cutoff:false,time:'25:30',lead:1})).status,400)
assert.match((await (await manual('begin',{phone:'+919999999999',consent:true})).json()).link,/^https:\/\/wa.me\/12025550100\?text=.*[a-f0-9]{32}$/)
config.KAPSO_BILLING_VERIFIED='true'
assert.equal((await (await manual('send')).json()).state,'locked')
config.KAPSO_PREPAID_ONLY='true'
assert.equal(await run(config.WORKER_TOKEN),204)
assert.equal((await (await manual('status')).json()).state,'ready')
assert.equal(deliveries,0)
for(mode of [0,429,200]){
 allowance=1
 assert.equal((await (await manual('send',{phone:'+919999999999'})).json()).state,mode===0?'unknown':mode===429?'failed':'accepted')
 assert.equal((await (await manual('send')).json()).state,'locked')
}
assert.equal(deliveries,3)
const operator=async(owner=uid,id=job,token=config.WORKER_TOKEN)=>handler(new Request(config.APP_ORIGIN,{
 method:'POST',headers:{'x-worker-token':token,'x-controlled-test':'once'},
 body:JSON.stringify({owner,job:id,phone:'+919999999999'})
}))
assert.equal((await operator()).status,403)
config.KAPSO_TEST_JOB_SHA256=createHash('sha256').update(uid+':'+job).digest('hex')
assert.equal((await operator(uid,job,'invalid')).status,403)
assert.equal((await operator(job)).status,403)
assert.equal((await operator(uid,uid)).status,403)
allowance=1
assert.equal(await run(config.WORKER_TOKEN),204)
assert.equal(allowance,1)
assert.equal((await (await operator()).json()).state,'accepted')
assert.equal((await (await operator()).json()).state,'locked')
assert.equal(deliveries,4)
allowance=1
Object.assign(config,{WHATSAPP_ENABLED:'true',KAPSO_PRODUCTION_APPROVED:'true'})
assert.equal(await run(config.WORKER_TOKEN),204)
assert.equal(allowance,1)
config.KAPSO_CONTROLLED_TEST='false'
assert.equal((await operator()).status,403)
assert.equal((await (await manual('send')).json()).state,'locked')
assert.equal((await (await manual('status')).json()).state,'active')
assert.equal(await run(config.WORKER_TOKEN),204)
assert.equal(await run(config.WORKER_TOKEN),204)
assert.equal(deliveries,5)
console.log('PASS local authenticated account, connection, worker gating, fixed recipient, budget and ambiguous result fixtures')
