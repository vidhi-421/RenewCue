import { useEffect, useRef, useState } from "react";
import { useStore } from "../store";
import { getSupabase } from "../lib/supabase";
import { Switch } from "./ui";

const reasons = { renewal: "Renewal", trial: "Trial expiry", cutoff: "Cancellation deadline" };
const countries = [
  ["91","India"],["1","US / Canada"],["44","UK"],["61","Australia"],["971","UAE"],
  ["65","Singapore"],["49","Germany"],["33","France"],["977","Nepal"],["880","Bangladesh"],
  ["94","Sri Lanka"],["92","Pakistan"],["","Other"],
];
type Preferences = {renewal:boolean;trial:boolean;cutoff:boolean;lead:number|null;time:string|null};
type Status = Preferences & {connected:boolean;digits?:string;pending:boolean;state:string;job?:string;remaining?:number;
  issue?:string;expires?:string;times?:Record<string,{zone:string;custom:boolean}>};
const issues:Record<string,string>={
  expired:"The confirmation expired. Connect again to get a fresh message.",
  already_linked:"This number is linked to another account. Disconnect it there first.",
  sender_mismatch:"Send the original message from the number you entered, or cancel and correct it."
};
type Job = {id:string;subscription_id:string;subscriptions?:{name:string}|null;reason:keyof typeof reasons;scheduled_at:string;state:string;delivery_status:string|null};

function deliveryLabel(job:Job) {
  switch(job.delivery_status){
    case "read": return "Read";
    case "delivered": return "Delivered";
    case "failed": return "Failed";
    case "sent": return "Sent · awaiting delivery";
  }
  if(job.state==="processing")return "Sending";
  if(job.state==="sent")return "Accepted · awaiting delivery";
  return "Failed or unconfirmed";
}

async function request(action:string, fields:object={}) {
  const {data,error}=await getSupabase().functions.invoke("autopay",{body:{action,...fields}});
  if(error || !data?.state)throw Error();
  return data;
}

export function PhonePreferences() {
  const {settings,services,goSignIn,navigate,updateSettings,turnOffWhatsApp}=useStore();
  const available=import.meta.env.VITE_WHATSAPP_READY==="true"&&!settings.demoProfile;
  const [info,setInfo]=useState<Status|null>(null);
  const [jobs,setJobs]=useState<Job[]>([]);
  const [historyError,setHistoryError]=useState(false);
  const [timing,setTiming]=useState({job:"",when:""});
  const [code,setCode]=useState("91");
  const [number,setNumber]=useState("");
  const [consent,setConsent]=useState(false);
  const [editing,edit]=useState(false);
  const [link,setLink]=useState("");
  const [note,tell]=useState("");
  const [busy,lock]=useState(false);
  const [failure,fail]=useState(false);
  const [confirmation,confirm]=useState("");
  const [revision,reload]=useState(0);
  const [prefs,setPrefs]=useState<Preferences|null>(null);
  const [attempt,track]=useState("");
  const pending=useRef("");
  const refresh=()=>reload(i=>i+1);
  useEffect(()=>{
    if(!available||busy)return;
    let live=true;
    async function load(){
      const db=getSupabase();
      const base=()=>db.from("reminder_jobs").select("id,subscription_id,subscriptions(name),reason,scheduled_at,state,delivery_status").eq("channel","whatsapp");
      const [status,upcoming,history]=await Promise.all([
        request("status"),base().eq("state","pending").order("scheduled_at").limit(10),
        base().in("state",["sent","failed","processing"]).order("scheduled_at",{ascending:false}).limit(10)
      ]);
      if(!live)return;
      if(typeof status.connected!=="boolean")throw Error();
      setHistoryError(!!(upcoming.error||history.error));
      const rows=[...(upcoming.data??[]),...(history.data??[])] as unknown as Job[];
      if(status.job&&!rows.some(row=>row.id===status.job)){
        const exact=await base().eq("id",status.job).maybeSingle();
        if(!live)return;
        if(exact.error)setHistoryError(true);
        if(exact.data)rows.unshift(exact.data as unknown as Job);
      }
      setJobs(rows);setInfo(status);fail(false);
      if(!status.pending){
        if(pending.current){
          const matched=status.connected&&status.confirmation===pending.current;
          tell(matched?"Number confirmed. Review the services enabled below.":status.issue?"":"New connection not confirmed. Check your number and try again.");
          pending.current="";edit(false);setNumber("");setConsent(false);setPrefs(null);
          if(matched){track("");confirm("")}
        }
        setLink("");
      }
      if(status.connected){
        updateSettings({phone:{country:"",number:status.digits,verified:true},channels:{...settings.channels,whatsapp:true}});
      }else if(settings.phone?.verified||settings.channels.whatsapp)turnOffWhatsApp(true);
      const receipt=rows.find(j=>j.id===attempt);
      if(receipt&&receipt.state!=="pending"){
        tell("Test reminder · "+deliveryLabel(receipt));
        if(receipt.state==="failed"||["delivered","read","failed"].includes(receipt.delivery_status??""))track("");
      }
    }
    void load().catch(()=>{if(live){fail(true);setInfo(null);tell("Could not load WhatsApp. Refresh status or sign in again.")}});
    return ()=>{live=false};
  },[available,revision,busy]);
  useEffect(()=>{
    if(!available)return;
    const check=()=>{if(!busy&&!document.hidden)refresh()};
    window.addEventListener("focus",check);
    document.addEventListener("visibilitychange",check);
    const waiting=info?.pending||link;
    const timers=(waiting||attempt?[3000,8000,18000,35000]:[]).map(ms=>window.setTimeout(check,ms));
    // The server creates jobs on the next minute tick, often after the first status load.
    const later=waiting||info?.connected?window.setInterval(check,waiting?45000:65000):undefined;
    const expiry=info?.pending&&info.expires?window.setTimeout(check,Math.max(1500,Date.parse(info.expires)-Date.now()+500)):undefined;
    return ()=>{window.removeEventListener("focus",check);document.removeEventListener("visibilitychange",check);
      timers.forEach(window.clearTimeout);window.clearInterval(later);window.clearTimeout(expiry)};
  },[available,busy,link,attempt,info?.pending,info?.expires,info?.connected]);
  const candidate=jobs.find(j=>j.id===info?.job&&j.state==="pending");
  const serviceName=(j:Job)=>j.subscriptions?.name??services.find(s=>s.id===j.subscription_id)?.name??"Service";
  const ready=info?.connected&&info.state==="ready"&&candidate&&!attempt&&!info.pending;
  async function run(action:string, fields:object={}){
    if(busy)return;
    lock(true);tell("");confirm("");
    if(action==="send")track(candidate!.id);
    try{
      const result=await request(action,fields);
      if(action==="begin"){
        if(result.state==="cooldown"){tell("Wait 45 seconds before requesting a new connection.");return}
        if(result.state!=="pending"||!/^https:\/\/wa\.me\/[1-9]\d{7,14}\?text=/.test(result.link)){
          tell("Could not open a secure WhatsApp connection. Try again later.");return
        }
        setLink(result.link);pending.current=result.ticket;
      }else if(action==="schedule"){
        if(result.state==="saved"){
          setTiming({job:"",when:""});
          tell("Timing saved. The schedule updates on the next minute tick.");
        }else tell(result.state==="invalid_time"?"Choose a valid future time before the event.":"This reminder changed. Refresh its schedule.");
      }else if(action==="send"){
        tell(result.state==="accepted"?"Accepted by Kapso. Waiting for delivery.":result.state==="failed"?"Provider rejected the reminder.":
          result.state==="locked"?"No attempt made. Eligibility changed.":"Outcome unknown. Check history before retrying.");
        if(result.state==="locked")track("");
      }else{
        pending.current="";edit(false);setLink("");setConsent(false);setNumber("");setPrefs(null);
        if(action==="disconnect"){turnOffWhatsApp(true);tell("WhatsApp disconnected. Pending sends cancelled.")}
        if(action==="preferences")tell("Preferences saved. The schedule updates on the next minute tick.");
        if(action==="cancel")tell("Connection request cancelled.");
      }
      refresh();
    }catch{tell(action==="send"?"Outcome unknown. Check delivery history before retrying.":"Could not save this change. Refresh status and try again.")}
    finally{lock(false)}
  }
  function connect(){
    const clean=number.trim().replace(/[ ()-]/g,"");
    const phone=code?"+"+code+clean:clean;
    if(!/^\+[1-9]\d{7,14}$/.test(phone)||(phone.startsWith("+91")&&!/^\+91[6-9]\d{9}$/.test(phone))){
      tell(code==="91"?"Enter a 10-digit Indian mobile number without +91.":"Check the country code and number.");return
    }
    if(consent)void run("begin",{phone,consent});
  }
  const current=prefs??info;
  const connected=info?.connected;
  const schedule=(upcoming:boolean)=>{
    const rows=jobs.filter(j=>(j.state==="pending")===upcoming);
    return <div className="wa-block"><h4>{upcoming?"Upcoming reminders":"Delivery history"}</h4>
      {!rows.length&&!historyError&&<p>{upcoming?"No upcoming WhatsApp reminders. New schedules can take a minute to appear.":"No delivery attempts yet."}</p>}
      {rows.map(j=>{
        const event=info?.times?.[j.id];
        return <div key={j.id}><div className="wa-row"><div><strong>{serviceName(j)}</strong> · {reasons[j.reason]}
          <div>{new Date(j.scheduled_at).toLocaleString(undefined,{timeZone:event?.zone??settings.timezone,timeZoneName:"short"})}</div></div>
          <span>{!upcoming?deliveryLabel(j):ready&&candidate.id===j.id?"Ready for test":info?.state==="active"?"Scheduled":"Scheduled · sending paused"}</span>
        </div>
        {upcoming&&event&&(timing.job!==j.id?
          <button disabled={busy} onClick={()=>setTiming({job:j.id,when:""})}>Change date and time</button>:
          <div className="grid min-w-0 gap-2">
            <label>Reminder date and time · {event.zone}
              <input className="block w-full min-w-0 rounded-lg border border-line bg-white p-2" type="datetime-local" value={timing.when}
                onChange={e=>setTiming({job:j.id,when:e.target.value})}/></label>
            <div className="flex flex-wrap gap-2">
              <button disabled={busy||!timing.when} onClick={()=>run("schedule",timing)}>Save time</button>
              {event.custom&&<button disabled={busy} onClick={()=>run("schedule",{job:j.id,when:null})}>Use default</button>}
              <button onClick={()=>setTiming({job:"",when:""})}>Cancel</button>
            </div>
          </div>)}
        </div>
      })}</div>
  };
  return <section className="rc-channel wa-panel my-3" aria-label="WhatsApp">
    <header><h3>WhatsApp</h3><span>{!available?"Unavailable":failure?"Unavailable":!info?"Checking…":info.pending?"Awaiting confirmation":connected?"Connected · •••• "+info.digits:"Disconnected"}</span></header>
    {settings.demoProfile?<button onClick={goSignIn}>Sign in to connect WhatsApp</button>:!available?<p>WhatsApp is unavailable.</p>:<>
      {info&&<>
        {info.issue&&issues[info.issue]&&<p role="alert">{issues[info.issue]}</p>}
        {historyError&&<p role="alert">Could not load all reminder records. Refresh status to retry.</p>}
        {connected&&<div className="wa-row"><p>Delivery · {info.state==="active"?"Active · "+info.remaining+" attempts left":ready?"One test available · automatic sending paused":"Paused"}</p>
          <div className="flex flex-wrap gap-2">{!editing&&!info.pending&&<button disabled={busy} onClick={()=>{edit(true);tell("");confirm("")}}>Edit number</button>}
          <button disabled={busy} onClick={()=>confirm("disconnect")}>Disconnect</button></div></div>}
        {confirmation==="disconnect"&&<div><p>Disconnect and clear WhatsApp reminders for all services?</p>
          <button disabled={busy} onClick={()=>run("disconnect")}>Confirm disconnect</button> <button onClick={()=>confirm("")}>Cancel</button></div>}
        {info.pending||link?<div className="wa-block">
          <p>Send the prefilled message from your own WhatsApp within 10 minutes. Never share the link. Then return here and refresh.</p>
          {link&&<a href={link} target="_blank" rel="noreferrer noopener">Open WhatsApp ↗</a>}
          <button disabled={busy} onClick={()=>run("cancel")}>Cancel request</button>
        </div>:(!connected||editing)&&<>
          {connected&&<p>The current number stays linked until you confirm the new one. Enabled reminders then follow the verified number where prepaid coverage allows.</p>}
          <div className="wa-fields">
            <label>Country code<select value={code} onChange={e=>setCode(e.target.value)}>{countries.map(([c,name])=><option key={c} value={c}>{name}{c?" +"+c:""}</option>)}</select></label>
            <label>WhatsApp number<input type="tel" autoComplete="tel-national" value={number} maxLength={24} onChange={e=>setNumber(e.target.value)} placeholder={code?"Mobile number":"Include + and country code"}/></label>
          </div>
          <label className="flex items-start gap-2"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>I own this number and agree to receive subscription names and reminder dates on WhatsApp. Reply STOP at any time.</label>
          <div><button className="wa-primary" disabled={busy||!consent||!number.trim()} onClick={connect}>Connect WhatsApp</button>
          {editing&&<> <button onClick={()=>{edit(false);setConsent(false);setNumber("")}}>Cancel</button></>}</div>
        </>}
        {connected&&current&&!editing&&!info.pending&&<>
          <div className="wa-block">
            <h4>Reminder preferences</h4>
            {(Object.keys(reasons) as (keyof typeof reasons)[]).map(k=><Switch key={k} disabled={busy} label={reasons[k]} checked={current[k]} onChange={value=>setPrefs({...current,[k]:value})}/>)}
            <div className="wa-fields">
              <label>Remind me<select value={current.lead??""} onChange={e=>setPrefs({...current,lead:Number(e.target.value)||null})}>
                <option value="">Service default</option>{[1,3,7].map(n=><option value={n} key={n}>{n} day{n===1?"":"s"} before</option>)}</select></label>
              <label>Time (optional)<input type="time" value={current.time??""} onChange={e=>setPrefs({...current,time:e.target.value||null})}/></label>
            </div>
            <p>Uses the saved event time zone, or {settings.timezone} for date-only reminders. Clear the time to use service defaults.</p>
            <button disabled={!prefs||busy} onClick={()=>run("preferences",prefs!)}>Save preferences</button>
          </div>
          <div className="wa-block"><h4>Services</h4><p>Only services marked On can send. Reply STOP to opt out.</p>
            {services.filter(s=>s.status==="active").map(s=><button key={s.id} onClick={()=>navigate({name:"detail",id:s.id,from:"settings"})}>{s.name} · {s.whatsapp?"On":"Off"} · Manage</button>)}
          </div>
          <div className="wa-block"><button disabled={!ready||busy} onClick={()=>confirm(candidate!.id)}>Test reminder</button>
            {!ready&&<p>A test needs a due reminder and a separate prepaid test allowance.</p>}
            {candidate&&confirmation===candidate.id&&ready&&<><p>Send one {reasons[candidate.reason].toLowerCase()} reminder for {serviceName(candidate)} to •••• {info.digits}? This uses one attempt.</p>
              <button disabled={busy} onClick={()=>run("send",{job:candidate.id})}>Confirm one test</button> <button onClick={()=>confirm("")}>Cancel</button></>}
          </div>
          {schedule(true)}
        </>}
        {(connected||jobs.some(j=>j.state!=="pending"))&&schedule(false)}
      </>}
      <button disabled={busy} onClick={refresh}>Refresh status</button>
      <p role="status">{busy?"Saving…":note}</p>
    </>}
  </section>
}
