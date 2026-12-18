import assert from 'node:assert/strict'
import {approvedKapsoTemplates,sendKapsoTemplate} from '../functions/_shared/kapso.mjs'
let sent
globalThis.fetch=async(url,options)=>{
 sent={url,options}
 return Response.json({data:['renewal','cutoff','trial','price'].map(reason=>({name:reason+'_reminder',language:'en',status:'APPROVED',category:'UTILITY',components:[{type:'BODY',text:'{{1}} on {{2}}'}]}))})
}
const templates=await approvedKapsoTemplates('fixture','4715839978660791')
assert.equal(templates.renewal_hinglish.code,'en')
await sendKapsoTemplate('fixture','1453732037829875','919999999999',{name:'renewal_reminder'})
assert.equal(sent.options.headers['X-API-Key'],'fixture')
assert.match(sent.url,/api.kapso.ai\/meta\/whatsapp\/v24.0/)
globalThis.fetch=async()=>Response.json({data:[]})
await assert.rejects(approvedKapsoTemplates('fixture','4715839978660791'))
console.log('PASS mocked Kapso routing, English template mapping and fail-closed approval check')
