import assert from 'node:assert/strict'
import {authorization,exchange,refresh,seal,unseal,listMessages} from '../functions/_shared/gmail.mjs'
const config={clientId:'fixture',clientSecret:'fixture',redirectUri:'https://fixture.invalid/callback'}
const record=await authorization(config)
assert.equal(new URL(record.url).searchParams.get('code_challenge_method'),'S256')
assert.notEqual(record.state,(await authorization(config)).state)
let calls=0
const transport=async(url,options)=>{calls++;assert.equal(options.redirect,'error');return Response.json({access_token:'fixture',expires_in:3600})}
await assert.rejects(exchange(config,record,{state:'wrong',code:'fixture'},transport))
await assert.rejects(exchange(config,{...record,expiresAt:0},{state:record.state,code:'fixture'},transport))
assert.equal(calls,0)
assert.equal((await exchange(config,record,{state:record.state,code:'fixture'},transport)).expires_in,3600)
await refresh(config,'fixture',transport)
await assert.rejects(refresh(config,'fixture',async()=>new Response(null,{status:400})))
const key=crypto.getRandomValues(new Uint8Array(32))
const encrypted=await seal({refresh:'fixture'},key,'owner-a')
assert.deepEqual(await unseal(encrypted,key,'owner-a'),{refresh:'fixture'})
await assert.rejects(unseal(encrypted,key,'owner-b'))
encrypted.data[0]^=1
await assert.rejects(unseal(encrypted,key,'owner-a'))
await assert.rejects(listMessages('fixture',null,async()=>new Response(null,{status:401})))
console.log('PASS Gmail helper fixtures: PKCE, state, expiry, exchange/refresh contracts, owner-bound encryption, tampering and API rejection. No real Google connection tested.')
