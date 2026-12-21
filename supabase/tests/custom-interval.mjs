import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'
// Exercise the actual persistence codec with network imports replaced by a throwing stub.
let source=fs.readFileSync('src/lib/services/subscriptions.ts','utf8')
source=source.replace("import { getSupabase } from '../supabase'","const getSupabase=()=>{throw Error('Network forbidden in codec test')}")
source=source.replace("import { payments, type Service, type DateVal } from '../types'","const payments={unknown:'',recurring:'',once:'',prepaid:'',coins:''}")
const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText
const {encodeSubscription,decodeSubscription,isArchivedDeliveryTest}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'))
const archived={status:'cancelled',source:{kind:'manual',archivedDeliveryTest:true,testMarker:'fixture'}}
assert.equal(isArchivedDeliveryTest(archived),true)
assert.equal(isArchivedDeliveryTest({...archived,status:'active'}),false)
assert.equal(isArchivedDeliveryTest({...archived,source:{kind:'manual'}}),false)
const service={name:'Custom fixture',providerUrl:'',source:{kind:'manual'},payment:'recurring',frequency:null,customInterval:{unit:'months',count:2},sendTime:'09:00',history:[]}
const encoded=encodeSubscription(service)
assert.deepEqual(decodeSubscription(encoded).customInterval,service.customInterval)
for(const count of [0,-1,1.5,1201,NaN]) assert.throws(()=>encodeSubscription({...service,customInterval:{unit:'days',count}}))
assert.equal(decodeSubscription({...encoded,source:{kind:'manual',customInterval:{unit:'years',count:1}}}).customInterval,undefined)
assert.equal(encodeSubscription({...service,customInterval:undefined}).source.customInterval,undefined)
console.log('PASS actual codec round trip, invalid intervals, invalid stored unit and removal')
