import assert from "node:assert/strict"
import {createServer} from "vite"
import {extract} from "../functions/_shared/mail-store.mjs"
import {InvalidGmailPage,listMessages} from "../functions/_shared/gmail.mjs"
await assert.rejects(listMessages("",null,async url=>{
  for(const term of ["price increase","price decrease","price decreased","price decreasing"])
    assert.ok(url.searchParams.get("q").includes('"'+term+'"'))
  throw Error("query inspected")
}),/^Error: query inspected$/)
for (const status of [400,429,503]) {
  await assert.rejects(listMessages("", "cursor", async()=>new Response(null,{status})),
    error => (error instanceof InvalidGmailPage) === (status===400))
}
const vite=await createServer({configFile:false,server:{middlewareMode:true,hmr:false},optimizeDeps:{noDiscovery:true}})
try {
  const {proposedPrice,proposedRenewal,verifiedProvider,cancellationNotice}=await vite.ssrLoadModule("/src/lib/mailEvidence.ts")
  const {forecast}=await vite.ssrLoadModule("/src/lib/forecast.ts")
  const {cueAnswer}=await vite.ssrLoadModule("/src/lib/cue.ts")
  const {TODAY}=await vite.ssrLoadModule("/src/lib/dates.ts")
  const s={id:"1",name:"Netflix",currency:"INR",frequency:"monthly",payment:"recurring",status:"active",amount:100,history:[],plan:"paid",source:{kind:"manual"},nextCharge:{date:TODAY,time:null,tz:"UTC"}}
  const msg=extract({id:"abc",internalDate:Date.now(),payload:{headers:[
    {name:"From",value:"Netflix <account@netflix.com>"},
    {name:"Authentication-Results",value:"mx.google.com; dmarc=pass (p=REJECT) header.from=netflix.com"},
    {name:"Subject",value:"Your monthly subscription price will change from INR 100 to INR 125"}]}})
  assert.equal(verifiedProvider(msg).name,"Netflix")
  const notice={...msg,text:msg.text.split("\n").slice(0,2).join("\n")+"\nYour subscription has been canceled"}
  assert(cancellationNotice(notice))
  assert(!cancellationNotice({...notice,domain:null}))
  assert(!cancellationNotice({...notice,text:"From: Netflix\nDate: today\nIf your subscription has been cancelled"}))
  const change=proposedPrice(msg,[s])
  assert.equal(change.change.percent,25)
  assert.equal(proposedPrice({...msg,text:msg.text.replace("INR 125","₹125")},[s]).amount,125)
  const after={...s,amount:change.amount}
  const decrease={...msg,text:msg.text.replace("change from INR 100 to INR 125","decrease from INR 125 to INR 100")}
  assert.equal(proposedPrice(decrease,[after]).change.percent,20)
  assert.equal(proposedPrice({...decrease,text:decrease.text.replace("decrease","increase")},[after]),undefined)
  const renewal={...msg,text:msg.text.split("\n").slice(0,2).join("\n")+"\nYour monthly subscription renews on 10 March 2035 for INR 100"}
  assert.equal(proposedRenewal(renewal,[s]).date,"2035-03-10")
  assert.equal(proposedRenewal(renewal,[after]),undefined)
  assert.equal(proposedRenewal({...renewal,text:renewal.text+" payment failed"},[s]),undefined)
  assert.equal(proposedRenewal(renewal,[{...s,nextCharge:{date:"2035-03-10"}}]),undefined)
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
