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
