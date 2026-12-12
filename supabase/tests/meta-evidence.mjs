import assert from 'node:assert/strict'
import {matchesTestEvidence,validateTestTarget} from '../functions/_shared/whatsapp.mjs'
const config={version:'v24.0',sender:'123456',waba:'654321',to:'+12025550100',access:'fixture'}
const evidence={sender:config.sender,waba:config.waba,recipient:config.to,source:'Meta API Setup dashboard',testNumber:true,recipientVerified:true,verifiedAt:Date.now()}
let calls=0
globalThis.fetch=async(url,options)=>{calls++;assert.equal(options.method,'GET');return Response.json({data:[{id:config.sender,account_mode:'LIVE'}]})}
assert.equal(await validateTestTarget(config,evidence),true)
assert.equal(await validateTestTarget({...config,to:'+12025550101'},evidence),false)
assert.equal(await validateTestTarget({...config,sender:'999999'},evidence),false)
assert.equal(matchesTestEvidence(config,{...evidence,verifiedAt:Date.now()-900001}),false)
assert.equal(matchesTestEvidence(config,{...evidence,testNumber:false}),false)
assert.equal(matchesTestEvidence(config,{...evidence,recipientVerified:false}),false)
assert.equal(calls,1)
console.log('PASS evidence binding, expiry, exact recipient, sender mismatch and LIVE mode with independent evidence. No messages sent.')
