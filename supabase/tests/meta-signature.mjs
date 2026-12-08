import assert from 'node:assert/strict'
import {createHmac} from 'node:crypto'
import {verifyMetaSignature} from '../functions/_shared/meta-signature.mjs'
const body=new TextEncoder().encode('{"object":"whatsapp_business_account"}')
const secret='local-test-fixture'
const signature='sha256='+createHmac('sha256',secret).update(body).digest('hex')
assert(await verifyMetaSignature(secret,signature,body))
assert.equal(await verifyMetaSignature('wrong',signature,body),false)
assert.equal(await verifyMetaSignature(secret,signature,new Uint8Array([...body,32])),false)
assert.equal(await verifyMetaSignature(secret,null,body),false)
assert.equal(await verifyMetaSignature(secret,'sha256=bad',body),false)
console.log('PASS valid signature, wrong secret, modified body, missing and malformed signature')
