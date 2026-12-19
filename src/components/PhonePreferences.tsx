import { useEffect, useState } from "react";
import { useStore } from "../store";
import { phoneConsent } from "../lib/phone";
import { getSupabase } from "../lib/supabase";

type Job = {id:string; subscription_id:string; reason:string; scheduled_at:string; state:string; delivery_status:string|null};
const types = {renewal:"Renewal",trial:"Trial expiry",cutoff:"Cancellation deadline"};

export function PhonePreferences() {
  const { settings, services, navigate, updateSettings, turnOffWhatsApp } = useStore();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const available = import.meta.env.VITE_WHATSAPP_READY === "true" && !settings.demoProfile;
  const [recipient, setRecipient] = useState<{digits:string; consent:boolean} | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [state, status] = useState("Loading preferences…");
  const [revision, reload] = useState(0);
  const [gate,setGate]=useState<{state:string;job?:string}>({state:"checking"});
  const [attempt,track]=useState("");
  const candidate=jobs.find(j=>j.id===gate.job && j.state==="pending");
  const ready=enabledForTest();
  function enabledForTest(){
    return available && recipient?.consent && !state && gate.state==="ready" && !!candidate && !attempt;
  }
  async function sendTest(){
    if(!ready||busy||!candidate)return;
    if(!window.confirm("Send one "+types[candidate.reason as keyof typeof types].toLowerCase()+" reminder for "+services.find(s=>s.id===candidate.subscription_id)?.name+" to •••• "+recipient?.digits+"? This uses the only approved attempt. No automatic retry."))return;
    setBusy(true);
    track(candidate.id);
    setNote("Sending the test reminder…");
    try{
      const {data,error}=await getSupabase().functions.invoke("autopay",{body:{action:"send",job:candidate.id}});
      if(error)throw error;
      if(data?.state==="locked"||data?.state==="billing"){
        track("");
        setNote("No attempt made. Eligibility changed.");
      }else if(data?.state==="accepted")setNote("Accepted by provider. Awaiting delivery confirmation.");
      else if(data?.state==="failed")setNote("Provider rejected the reminder.");
      else throw Error();
    }catch{setNote("Outcome unknown. Refresh delivery status before taking any further action.")}
    finally{setBusy(false);reload(n=>n+1)}
  }
  const enabled = !!recipient?.consent;
  // Refresh only the submitted job. A status read never invokes the sender.
  useEffect(()=>{
    if (!attempt || busy || !available) return;
    let active=true;
    let timer:number;
    async function refreshDelivery(index:number){
      const {data,error}=await getSupabase().from("reminder_jobs")
        .select("id,state,delivery_status").eq("channel","whatsapp").eq("id",attempt).maybeSingle();
      if (!active || error || !data) return;
      const row=data as unknown as Pick<Job,"id"|"state"|"delivery_status">;
      setJobs(prev=>prev.map(j=>j.id===attempt?{...j,...row}:j));
      if(row.delivery_status)setNote("Test reminder · "+row.delivery_status);
      if(index<4 && !["read","delivered","failed"].includes(row.delivery_status || row.state)){
        timer=window.setTimeout(()=>void refreshDelivery(index+1),2000*2**index);
      }
    }
    timer=window.setTimeout(()=>void refreshDelivery(1),2500);
    return ()=>{active=false;window.clearTimeout(timer)};
  },[attempt,busy,available]);
  useEffect(()=>{
    if (!available) return;
    let active=true;
    async function read(){
      const db=getSupabase();
      const phone=await db.from("phone_verifications").select("phone_e164,verified_at,consented_at").maybeSingle();
      if (!active) return;
      if (phone.error) throw phone.error;
      const record=phone.data;
      if (!record?.verified_at) {setRecipient(null);status("Restricted to the authorized test account.");return;}
      setRecipient({digits:record.phone_e164.slice(-4),consent:!!record.consented_at});
      const base=()=>db.from("reminder_jobs").select("id,subscription_id,reason,scheduled_at,state,delivery_status").eq("channel","whatsapp");
      const [pending,history,eligibility]=await Promise.all([
        base().eq("state","pending").order("scheduled_at").limit(3),
        base().neq("state","pending").order("scheduled_at",{ascending:false}).limit(3),
        db.functions.invoke("autopay",{body:{action:"status"}})
      ]);
      if (!active) return;
      if(pending.error||history.error) throw Error();
      const records=[...pending.data,...history.data] as unknown as Job[];
      setJobs(records);
      const sent=records.find(j=>j.id===attempt);
      if(sent?.delivery_status)setNote("Test reminder · "+sent.delivery_status);
      setGate(eligibility.error||!eligibility.data?{state:"unavailable"}:eligibility.data);
      status("");
    }
    void read().catch(()=>{if(active)status("Could not load reminder details. Retry below.")});
    return ()=>{active=false};
  },[available,revision]);
  async function change(action: "enable" | "disable") {
    if (busy || !available || !recipient) return;
    setBusy(true);
    setNote("");
    try {
      if (action === "disable") {
        await phoneConsent(false);
        turnOffWhatsApp();
        setRecipient({...recipient,consent:false});
        setGate({state:"locked"});
        setJobs([]);
        reload(n=>n+1);
        setNote("WhatsApp off.");
        return;
      }
      if (action === "enable") {
        await phoneConsent(true);
        setRecipient({...recipient,consent:true});
        reload(n=>n+1);
        updateSettings({ channels: { ...settings.channels, whatsapp: true } });
        setNote("Opted in. Confirm individual reminders on each service.");
        return;
      }
    } catch {
      setNote("Could not save consent. Check your account and try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="rc-channel my-3" aria-label="WhatsApp">
      <header><h3>WhatsApp</h3><span>Automatic sending paused</span></header>
      <p role="status">{attempt ? "Manual test submitted · no automatic retry." : ready && candidate ? "One manual test available · "+services.find(s=>s.id===candidate.subscription_id)?.name+" · "+types[candidate.reason as keyof typeof types] :
        gate.state==="billing" ? "Awaiting billing approval." : gate.state==="unavailable" ? "Could not verify test eligibility." :
        "A test requires billing approval, consent, one authorized attempt and a due reminder."}</p>
      {!available ? <p>Preferences are limited to the authorized test account.</p> :
        state && <p role="status">{state}</p>}
      {available && recipient && (
        <>
          <p>
            •••• {recipient.digits} · {enabled ? "Opted in" : "Opted out"} · Reminders include service names and dates. Reply STOP or opt out here.
          </p>
          <button
            disabled={busy}
            onClick={() => change(enabled ? "disable" : "enable")}
          >
            {enabled ? "Opt out" : "I agree to WhatsApp reminders"}
          </button>
          {enabled && services.filter(s=>s.status==="active").map(s=>
            <button key={s.id} onClick={()=>navigate({name:"detail",id:s.id,from:"settings"})}>{s.name} · {s.whatsapp?"On":"Off"} · Manage</button>)}
          {!state && !jobs.length && <p>No WhatsApp reminder records yet.</p>}
          {!state && jobs.map((j,i)=><p key={i}>{services.find(s=>s.id===j.subscription_id)?.name ?? "Service"} · {types[j.reason as keyof typeof types]} · {new Date(j.scheduled_at).toLocaleString(undefined,{timeZoneName:"short"})} · {j.delivery_status || (j.state==="sent"?"Accepted by provider":j.state==="pending"?"Scheduled · paused":j.state)}</p>)}
        </>
      )}
      <p>Renewal, trial expiry and cancellation deadline reminders follow each service’s saved dates and lead time.</p>
      <div className="flex flex-wrap gap-2">
        <button disabled={!ready||busy} onClick={sendTest}>{ready?"Send one test reminder":"Test reminder · locked"}</button>
        {available && <button disabled={busy} onClick={()=>{status("Refreshing…");reload(n=>n+1)}}>Refresh status</button>}
      </div>
      {(busy || note) && <p role="status">{busy && !attempt ? "Saving…" : note}</p>}
    </section>
  );
}
