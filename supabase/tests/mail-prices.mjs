import assert from "node:assert/strict"
import {createServer} from "vite"
import {extract} from "../functions/_shared/mail-store.mjs"
const vite=await createServer({configFile:false,server:{middlewareMode:true,hmr:false},optimizeDeps:{noDiscovery:true}})
try {
  const {proposedPrice,verifiedProvider}=await vite.ssrLoadModule("/src/lib/mailEvidence.ts")
  const {forecast}=await vite.ssrLoadModule("/src/lib/forecast.ts")
  const {cueAnswer}=await vite.ssrLoadModule("/src/lib/cue.ts")
  const {TODAY}=await vite.ssrLoadModule("/src/lib/dates.ts")
  const s={id:"1",name:"Netflix",currency:"INR",frequency:"monthly",payment:"recurring",status:"active",amount:100,history:[],plan:"paid",source:{kind:"manual"},nextCharge:{date:TODAY,time:null,tz:"UTC"}}
  const msg=extract({id:"abc",internalDate:Date.now(),payload:{headers:[
    {name:"From",value:"Netflix <account@netflix.com>"},
    {name:"Authentication-Results",value:"mx.google.com; dmarc=pass (p=REJECT) header.from=netflix.com"},
    {name:"Subject",value:"Your monthly subscription price will change from INR 100 to INR 125"}]}})
  assert.equal(verifiedProvider(msg).name,"Netflix")
  const change=proposedPrice(msg,[s])
  assert.equal(change.change.percent,25)
  const after={...s,amount:change.amount}
  for(const days of [7,30,90,365]) {
    assert.equal(forecast([after],TODAY,days).totals.INR,forecast([s],TODAY,days).totals.INR*1.25)
  }
  assert.match(cueAnswer(after,"forecast next 7 days",{}).text,/125/)
  for(const m of [{...msg,domain:null},{...msg,domain:"netflix.com.example.org"},{...msg,text:msg.text+" offer"},{...msg,received:1}])
    assert.equal(proposedPrice(m,[s]),undefined)
  for(const rows of [[s,s],[after],[{...s,frequency:"yearly"}],[{...s,currency:"USD"}],[{...s,history:[{id:"gmail:abc"}]}]])
    assert.equal(proposedPrice(msg,rows),undefined)
  console.log("PASS sender, price evidence, replay, four forecast windows and Ask Cue updates")
} finally {await vite.close()}
