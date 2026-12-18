import assert from 'node:assert/strict'
let handler, calls=0, result, mode
const config={WORKER_TOKEN:'x'.repeat(40),GRAPH_VERSION:'v0.0',META_PHONE_NUMBER_ID:'1',META_ACCESS_TOKEN:'fixture',
  META_TEMPLATES:JSON.stringify(Object.fromEntries(['renewal','cutoff','trial'].flatMap(r=>
    ['english','hinglish'].map(l=>[r+'_'+l,{name:r,code:'en'}]))))}
globalThis.Deno={env:{get:k=>config[k]},serve:f=>handler=f}
globalThis.fetch=async(url,opts)=>{
  calls++
  if(url.endsWith('claim_autopay')) return Response.json(result?null:{
    lease:'fixture',phone:'+12025550100',name:'Test',reason:'cutoff',lang:'english',day:'2030-01-01',tz:'UTC'})
  if(url.endsWith('finish_autopay')) {result=JSON.parse(opts.body);return new Response()}
  if(mode===0) throw Error('timeout')
  if(mode===429) return Response.json({error:{code:130429}},{status:429})
  return Response.json({messages:[{id:'accepted'}]})
}
await import('../functions/autopay/index.js')
const run=async token=>(await handler(new Request('https://example.invalid',{method:'POST',headers:{'x-worker-token':token}}))).status
assert.equal(await run('bad'),403)
assert.equal(await run(config.WORKER_TOKEN),204)
assert.equal(calls,0)
config.WHATSAPP_ENABLED='true'
for(mode of [0,429,200]){
  result=null
  assert.equal(await run(config.WORKER_TOKEN),204)
  assert.equal(result.retryable,mode===429)
  assert.equal(result.message_id,mode===200?'accepted':null)
}
console.log('PASS mock worker authentication, disabled mode, timeout, rate limit and acceptance')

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
   assert.equal(body.template.name,'renewal_reminder')
   assert.equal(body.to,'12025550100')
   return Response.json({messages:[{id:'queued'}]})
 }
 assert.equal(body.message_id,'queued')
 return new Response()
}
assert.equal(await run(config.WORKER_TOKEN),204)
assert.equal(deliveries,1)
console.log('PASS mock Kapso worker gating, recipient and renewal template')
