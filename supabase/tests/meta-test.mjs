import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {validateSandbox,sendTemplate} from '../functions/_shared/whatsapp.mjs'
const c={version:'v24.0',sender:'123456',waba:'654321',access:'fixture',to:'+12025550100'}
let mode='LIVE',posts=0
globalThis.fetch=async (url,opts)=>{
  assert.equal(opts.redirect,'error')
  assert.equal(opts.headers.Authorization,'Bearer fixture')
  assert.ok(!url.includes(c.access))
  if(opts.method==='GET'){
    assert.equal(url,'https://graph.facebook.com/v24.0/654321/phone_numbers?fields=id,account_mode')
    return Response.json({data:[{id:c.sender,account_mode:mode}]})
  }
  posts++
  assert.equal(url,'https://graph.facebook.com/v24.0/123456/messages')
  assert.equal(JSON.parse(opts.body).to,c.to.slice(1))
  return Response.json({messages:[{id:'fixture'}]})
}
assert.equal(await validateSandbox(c),false)
mode='SANDBOX'
assert.equal(await validateSandbox({...c,sender:'888888'}),false)
await assert.rejects(validateSandbox({...c,waba:'../../'}))
assert.equal(await validateSandbox(c),true)
assert.equal(posts,0)
await sendTemplate(c,c.to.slice(1),{name:'hello_world',language:{code:'en_US'}})
assert.equal(posts,1)
const templates=JSON.parse(readFileSync(new URL('../whatsapp-templates.json',import.meta.url)))
for(const reason of ['renewal','cutoff','trial','price_increase']) for(const lang of ['english','hinglish']){
 const {body}=templates[reason+'_'+lang]
 assert.deepEqual(body.match(/{{\d+}}/g),['{{1}}','{{2}}','{{3}}','{{4}}'].slice(0,reason==='price_increase'?4:2))
}
console.log('PASS sandbox isolation, transport and eight template contracts')
