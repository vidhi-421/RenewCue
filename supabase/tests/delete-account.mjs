import assert from 'node:assert/strict'
let handler, calls=0
const config={APP_ORIGIN:'https://renewcue.example'}
globalThis.Deno={env:{get:k=>config[k]},serve:f=>handler=f}
globalThis.fetch=async()=>{calls++;return new Response(null,{status:401})}
await import('../functions/delete-account/index.js')
const request=(headers={},body={confirm:'DELETE MY ACCOUNT'})=>new Request('https://local/',{method:'POST',headers,body:JSON.stringify(body)})
assert.equal((await handler(request())).status,503)
config.ACCOUNT_DELETION_ENABLED='true'
assert.equal((await handler(request())).status,401)
assert.equal((await handler(request({origin:'https://evil.example'}))).status,403)
assert.equal((await handler(request({authorization:'Bearer fixture'},{}))).status,400)
assert.equal((await handler(request({authorization:'Bearer fixture'}))).status,401)
assert.equal(calls,1)
console.log('PASS deletion disabled, missing auth, wrong origin, missing confirmation and rejected token')
const owner='11111111-1111-4111-8111-111111111111'
let deletionCalls=0
globalThis.fetch=async(url)=>{if(String(url).endsWith('/user')) return Response.json({id:owner});deletionCalls++;throw Error('Unexpected external operation')}
assert.equal((await handler(request({authorization:'Bearer fixture'},{confirm:'DELETE MY ACCOUNT',target:'22222222-2222-4222-8222-222222222222'}))).status,403)
assert.equal(deletionCalls,0)
console.log('PASS authenticated cross-account deletion rejected before cleanup or admin API')
config.ACCOUNT_DELETION_ENABLED='false'
config.ACCOUNT_DELETION_TEST_USER_ID='22222222-2222-4222-8222-222222222222'
assert.equal((await handler(request({authorization:'Bearer fixture'},{confirm:'DELETE MY ACCOUNT',target:owner}))).status,403)
assert.equal(deletionCalls,0)
console.log('PASS disposable-only mode rejects another authenticated owner')
