import assert from 'node:assert/strict'
import {createHmac} from 'node:crypto'
import {createClient} from '@supabase/supabase-js'
let handler, calls=[]
const config={META_APP_SECRET:'fixture',META_VERIFY_TOKEN:'challenge',META_WABA_ID:'waba',META_PHONE_NUMBER_ID:'sender',SUPABASE_URL:'https://fixture.invalid',SUPABASE_SERVICE_ROLE_KEY:'fixture'}
globalThis.Deno={env:{get:k=>config[k]},serve:f=>handler=f}
const original=globalThis.fetch
globalThis.fetch=async(url,options)=>{calls.push(JSON.parse(options.body));return new Response(null,{status:503})}
await import('../functions/whatsapp-webhook/index.js')
assert.equal((await handler(new Request('https://local/?hub.mode=subscribe&hub.verify_token=wrong'))).status,403)
assert.equal(await (await handler(new Request('https://local/?hub.mode=subscribe&hub.verify_token=challenge&hub.challenge=123'))).text(),'123')
assert.equal((await handler(new Request('https://local/',{method:'PUT'}))).status,405)
const body=JSON.stringify({object:'whatsapp_business_account',entry:[{id:'waba',changes:[{value:{metadata:{phone_number_id:'sender'},statuses:[{id:'message',status:'delivered',timestamp:'1700000000'}]}}]}]})
const signature='sha256='+createHmac('sha256','fixture').update(body).digest('hex')
assert.equal((await handler(new Request('https://local/',{method:'POST',body}))).status,403)
assert.equal(calls.length,0)
assert.equal((await handler(new Request('https://local/',{method:'POST',body,headers:{'x-hub-signature-256':signature}}))).status,503)
assert.equal(calls[0].mid,'message')
assert.equal(calls[0].status_value,'delivered')
globalThis.fetch=original
const requests=[]
const client=createClient('https://fixture.invalid','fixture',{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:async(url,options)=>{
 requests.push({url:String(url),body:JSON.parse(options.body??'{}')})
 return Response.json({message:'Token has expired or is invalid',code:'otp_expired'},{status:403})
}}})
assert((await client.auth.updateUser({phone:'+12025550100'})).error)
assert((await client.auth.verifyOtp({phone:'+12025550100',token:'000000',type:'phone_change'})).error)
assert.equal(requests.at(-1).body.type,'phone_change')
assert((await client.rpc('whatsapp_consent',{agree:false})).error)
assert.equal(requests.at(-1).body.agree,false)
console.log('PASS HTTP challenge, method, signature rejection, persistence failure; SDK missing-session, invalid OTP and opt-out failure contracts')
