import assert from 'node:assert/strict'
import {createServer} from 'vite'
const vite=await createServer({configFile:false,server:{middlewareMode:true,hmr:false},optimizeDeps:{noDiscovery:true}})
try{
 const {proposedCueEdit}=await vite.ssrLoadModule('/src/lib/cueEdit.ts')
 const {portfolioAnswer}=await vite.ssrLoadModule('/src/lib/cuePortfolio.ts')
 const s={id:'1',name:'Netflix',currency:'INR',status:'active',frequency:'monthly',payment:'recurring',amount:799,nextCharge:{date:'2028-01-31'}}
 assert.deepEqual(proposedCueEdit('Change my Netflix price to ₹799',s),{amount:799})
 assert.equal(proposedCueEdit('Change my Spotify price to ₹799',s),undefined)
 assert.equal(proposedCueEdit('Change my Netflix price to USD799',s),undefined)
 assert.deepEqual(proposedCueEdit('Remind me three days before renewal',s),{leadDays:3})
 assert.match(portfolioAnswer('next month',[s],s,'2028-01-31').text,/INR 799/)
 assert.match(portfolioAnswer('save by cancelling Netflix',[s],s,'2028-01-31').text,/9,588/)
}finally{await vite.close()}
