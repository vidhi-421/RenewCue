import assert from 'node:assert/strict'
import {candidate} from '../functions/_shared/gmail-scan.mjs'
for(const reason of ['payment declined','refund issued','one-time purchase','charge failed']){
 assert.equal(candidate({domain:'example.com',text:'Provider\nDate\nYour subscription '+reason}),false)
}
import {seal} from '../functions/_shared/gmail.mjs'
const id='11111111-1111-4111-8111-111111111111'
const cfg={APP_ORIGIN:'https://client.invalid',GMAIL_SCAN_TOKEN:'x'.repeat(40),GMAIL_KEY_BASE64:btoa('k'.repeat(32)),SUPABASE_SERVICE_ROLE_KEY:'fixture',SUPABASE_URL:'https://data.invalid',GMAIL_CLIENT_ID:'fixture',GMAIL_CLIENT_SECRET:'fixture'}
let handler,row,refreshes=0
globalThis.Deno={env:{get:k=>cfg[k]},serve:f=>handler=f}
const grant=await seal('fixture',new TextEncoder().encode('k'.repeat(32)),id)
globalThis.fetch=async(url,opts)=>{
 const u=new URL(url)
 if(u.pathname==='/auth/v1/user')return Response.json({id})
 if(u.pathname==='/rest/v1/gmail_private')return Response.json([{encrypted:grant}])
 if(u.pathname==='/rest/v1/rpc/claim_gmail_scan')return Response.json(row??null)
 if(u.pathname==='/rest/v1/gmail_scans'){
   if(opts.method==='POST'){
     assert.equal(JSON.parse(opts.body).owner_id,id)
     row={owner_id:id,lease:'fixture',consented_at:new Date(Date.now()-50000).toISOString()}
   }else{
     assert.equal(u.searchParams.get('owner_id'),'eq.'+id)
     if(opts.method==='DELETE')row=null
     if(opts.method==='PATCH'){
       assert.equal(u.searchParams.get('lease'),'eq.fixture')
       Object.assign(row,JSON.parse(opts.body))
     }
   }
   return Response.json(row?[row]:[])
 }
 if(u.pathname==='/token'){refreshes++;return Response.json({access_token:'fixture',expires_in:60})}
 if(u.pathname.endsWith('/messages')){
   assert.match(u.searchParams.get('q'),/^after:/)
   return Response.json({messages:[{id:'abc'},{id:'def'}]})
 }
 if(u.pathname.includes('/messages/')){
   const mid=u.pathname.split('/').at(-1)
   return Response.json({id:mid,internalDate:Date.now(),payload:{headers:[
    {name:'Subject',value:'Your monthly subscription renews'},
    {name:'From',value:'Netflix <billing@netflix.com>'},
    {name:'Authentication-Results',value:'mx.google.com; dmarc='+(mid==='abc'?'pass':'fail')+' header.from=netflix.com'}]}})
 }
 throw Error('Unexpected endpoint')
}
await import('../functions/gmail/index.js')
const call=(body,headers={origin:cfg.APP_ORIGIN,authorization:'Bearer fixture'})=>handler(new Request(cfg.SUPABASE_URL,{method:'POST',headers,body:JSON.stringify(body)}))
const tick=()=>call({},{'x-gmail-scan-token':cfg.GMAIL_SCAN_TOKEN})
assert.equal((await call({},{'x-gmail-scan-token':'bad'})).status,403)
assert.equal((await tick()).status,200)
assert.equal(refreshes,0)
assert.equal((await call({action:'background',enabled:true,owner_id:'other'})).status,200)
assert.equal((await tick()).status,200)
assert.equal(refreshes,1)
assert(!JSON.stringify(row).includes('Netflix'))
assert.equal(row.lease,null)
assert(Date.parse(row.due_at)-Date.parse(row.scanned_at)===3600000)
const queue=await (await call({action:'queue'})).json()
assert.deepEqual(queue.messages.map(m=>m.id),['abc'])
assert.equal((await call({action:'background',enabled:false})).status,200)
assert.equal(row,null)
await tick()
assert.equal(refreshes,1)
console.log('PASS scheduled handler with fixtures: access control, explicit opt-in, refresh, DMARC filtering, encrypted queue, hourly cadence and opt-out')
