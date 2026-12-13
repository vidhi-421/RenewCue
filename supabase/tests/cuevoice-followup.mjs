import assert from 'node:assert/strict'
import {createServer} from 'vite'
const vite=await createServer({configFile:false,server:{middlewareMode:true,hmr:false},optimizeDeps:{noDiscovery:true}})
try{
 const {collectBilling,missingBilling}=await vite.ssrLoadModule('/src/lib/cueCreate.ts')
 let draft=collectBilling('649 rupees')
 assert.equal(draft.amount,649);assert.equal(draft.currency,'INR')
 assert.match(missingBilling(draft),/weekly/)
 draft=collectBilling('मासिक',draft)
 assert.match(missingBilling(draft),/date/)
 draft=collectBilling('2027-01-31',draft)
 assert.equal(missingBilling(draft),'')
 assert.equal(draft.amount,649)
 assert.equal(collectBilling('2027-02-30',draft).date,'2027-01-31')
 console.log('PASS progressive billing collection, Hindi cycle, preserved amount and invalid date rejection')
}finally{await vite.close()}
