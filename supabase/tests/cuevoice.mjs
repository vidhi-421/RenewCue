import assert from 'node:assert/strict'
import {createServer} from 'vite'
const vite=await createServer({configFile:false,server:{middlewareMode:true,hmr:false},optimizeDeps:{noDiscovery:true}})
try{
 const {proposedCueEdit}=await vite.ssrLoadModule('/src/lib/cueEdit.ts')
 const {portfolioAnswer}=await vite.ssrLoadModule('/src/lib/cuePortfolio.ts')
 const s={id:'1',name:'Netflix',currency:'INR',status:'active',frequency:'monthly',payment:'recurring',amount:799,nextCharge:{date:'2028-01-31'}}
 const plans=[{...s,plan:'paid'},{...s,id:'2',plan:'paid',payment:'unknown',amount:999},{...s,id:'3',plan:'paid',currency:'USD',frequency:'yearly',amount:120}]
 const ask=q=>portfolioAnswer(q,plans,s,'2028-01-31').text
 assert.equal(ask('How much am I spending every month?'),'Estimated monthly cost of confirmed recurring paid plans: INR 799.00, USD 10.00')
 assert.match(ask('What subscriptions are renewing this week?'),/Next 7 days.*USD 120/)
 assert.doesNotMatch(ask('When does my next subscription renew?'),/999|USD/)
 assert.deepEqual(proposedCueEdit('Change my Netflix price to ₹799',s),{amount:799})
 assert.equal(proposedCueEdit('Change my Spotify price to ₹799',s),undefined)
 assert.equal(proposedCueEdit('Change my Netflix price to USD799',s),undefined)
 assert.deepEqual(proposedCueEdit('Remind me three days before renewal',s),{leadDays:3})
 assert.match(portfolioAnswer('next month',[s],s,'2028-01-31').text,/INR 799/)
 assert.match(portfolioAnswer('save by cancelling Netflix',[s],s,'2028-01-31').text,/9,588/)
}finally{await vite.close()}
