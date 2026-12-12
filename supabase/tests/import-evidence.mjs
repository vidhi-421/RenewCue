import assert from "node:assert/strict"
import {createServer} from "vite"
const vite = await createServer({configFile:false,server:{middlewareMode:true,hmr:false},optimizeDeps:{noDiscovery:true}})
try {
  const {parseEmail}=await vite.ssrLoadModule("/src/lib/parser.ts")
  function read(text) {
    const result=parseEmail("From: Netflix <billing@netflix.com>\nDate: 2026-12-01\nSubscription\n"+text,[],[],true)
    assert.equal(result.kind,"parsed")
    return result.review
  }
  const renewal=read("Next payment 31 January 2027 INR 499 quarterly")
  assert.equal(renewal.frequency,"quarterly")
  assert.equal(renewal.amount,499)
  assert.equal(renewal.chargeChoices[0].date,"2027-01-31")
  assert.equal(read("Paid 1 December 2026. Renews 4 January").chargeChoices.length,0)
  assert.equal(read("Next charge 31 February 2027").chargeChoices.length,0)
  assert.equal(read("INR 20 today. INR 299 at renewal").amount,null)
  assert.equal(read("Free trial ends 29 February 2028").chargeChoices[0].date,"2028-02-29")
  assert.equal(read("Free trial. Next billing 10 March 2027").chargeChoices.length,0)
  console.log("PASS import evidence, quarterly billing, ambiguous prices, missing year, invalid and leap dates, trial separation")
} finally {await vite.close()}
