import { useEffect, useState } from "react";
import { useStore } from "../store";
import { phoneConsent } from "../lib/phone";
import { getSupabase } from "../lib/supabase";

type Job = {subscription_id:string; reason:string; scheduled_at:string; state:string; delivery_status:string|null};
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
  const enabled = !!recipient?.consent;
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
      const base=()=>db.from("reminder_jobs").select("subscription_id,reason,scheduled_at,state,delivery_status").eq("channel","whatsapp");
      const [pending,history]=await Promise.all([
        base().eq("state","pending").order("scheduled_at").limit(3),
        base().neq("state","pending").order("scheduled_at",{ascending:false}).limit(3)
      ]);
      if (!active) return;
      if(pending.error||history.error) throw Error();
      setJobs([...pending.data,...history.data] as unknown as Job[]);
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
        setJobs([]);
        reload(n=>n+1);
        setNote("WhatsApp off.");
        return;
      }
      if (action === "enable") {
        await phoneConsent(true);
        setRecipient({...recipient,consent:true});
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
      <header><h3>WhatsApp</h3><span>Sending paused</span></header>
      <p>Configured · Awaiting billing approval. No messages will be sent.</p>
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
        <button disabled title="Requires billing approval and an authorized allowance">Test reminder · locked</button>
        {available && <button disabled={busy} onClick={()=>{status("Refreshing…");reload(n=>n+1)}}>Refresh status</button>}
      </div>
      {(busy || note) && <p role="status">{busy ? "Saving…" : note}</p>}
    </section>
  );
}
