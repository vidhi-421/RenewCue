import assert from 'node:assert/strict'

let handler, providerCalls=0, providerStatus=402
const env={APP_ORIGIN:'http://127.0.0.1:8443',SUPABASE_URL:'https://fixture.invalid',SUPABASE_ANON_KEY:'fixture',GNANI_API_KEY:'fixture'}
globalThis.Deno={env:{get:key=>env[key]},serve:fn=>handler=fn}
globalThis.fetch=async url=>{
  if(url.endsWith('/rpc/reserve_cuevoice'))return Response.json(0)
  if(url==='https://fixture.invalid/auth/v1/user')return Response.json({id:'test-user'})
  assert.equal(url,'https://api.vachana.ai/api/v1/tts/inference')
  providerCalls++
  return new Response(null,{status:providerStatus})
}
await import('../functions/cuevoice/index.js')
const request=()=>new Request('https://fixture.invalid/voice',{method:'POST',headers:{origin:env.APP_ORIGIN,Authorization:'Bearer fixture','Content-Type':'application/json'},body:JSON.stringify({action:'speak',text:'Hello',language:'en-IN'})})
let response=await handler(request())
assert.equal(response.status,503)
assert.equal((await response.json()).error,'billing_confirmation_required')
assert.equal(providerCalls,0)
env.CUEVOICE_FREE_USAGE_VERIFIED='true'
env.SUPABASE_SERVICE_ROLE_KEY='fixture'
const intent=new Request(request(),{body:JSON.stringify({action:'intent',text:'upcoming payments'})})
assert.equal((await handler(intent)).status,503)
assert.equal(providerCalls,0)
response=await handler(request())
assert.equal(response.status,402)
assert.equal((await response.json()).error,'credits_exhausted')
assert.equal(providerCalls,1)
providerStatus=429
response=await handler(request())
assert.equal(response.status,429)
assert.equal((await response.json()).error,'quota_or_rate_limit')
assert.equal(providerCalls,2)
console.log('PASS mocked HTTP: billing gate sends no provider request; 402/429 preserved without retries. No live provider calls.')
