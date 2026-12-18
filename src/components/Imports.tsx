import { useState, useEffect, useRef } from "react";
import { getSupabase } from "../lib/supabase";
import { useStore } from "../store";
import { brands, identifyBrand } from "../lib/brands";
import { parseEmail } from "../lib/parser";
import { TODAY } from "../lib/dates";
import type { Service } from "../lib/types";
import { cancellationNotice, proposedPrice, proposedRenewal, verifiedProvider, type Evidence } from "../lib/mailEvidence";

type Draft = {
  key: string;
  name: string;
  amount: string;
  currency: Service["currency"] | "";
  date: string;
  frequency: string;
  trial: boolean;
  selected: boolean;
  evidence: string;
};
const norm = (s: string) => identifyBrand(s)?.id || s.trim().toLowerCase();
async function mail(action: string, fields = {}) {
  const { data, error } = await getSupabase().functions.invoke("gmail", {
    body: { action, ...fields },
  });
  if (error || !data) throw Error();
  return data;
}
export function Imports() {
  const { settings, services, upsertService, goSignIn } = useStore();
  const [rows, set] = useState<Draft[]>([]);
  const [msg, say] = useState("");
  const [busy, lock] = useState(false);
  const [connected, connect] = useState<boolean | null>(null);
  const [checking, check] = useState(!settings.demoProfile);
  const [manual, scanned] = useState("");
  const [queueKnown, known] = useState(false);
  const [background, enable] = useState(false);
  const [available, setAvailable] = useState(false);
  const [prices, setPrices] = useState<Evidence[]>([]);
  const [renewals, setRenewals] = useState<Evidence[]>([]);
  const [cancellations, setCancellations] = useState<Evidence[]>([]);
  const [scanNote, note] = useState("");
  const [page, next] = useState("");
  const popup = useRef<Window | null>(null);
  const alive = useRef(true);
  async function run(fn: () => Promise<void>) {
    lock(true);
    say("");
    try {
      await fn();
    } catch {
      say("Operation failed. Check the connection or file and try again.");
    } finally {
      lock(false);
    }
  }
  async function refresh() {
    check(true);
    let received = false;
    try {
      const d = await mail("status");
      if (!alive.current || typeof d.connected !== "boolean") throw Error();
      connect(d.connected);
      received = true;
      setAvailable(!!d.backgroundAvailable);
      if (d.connected && d.backgroundAvailable) showQueue(await mail("queue"));
      else clearMail();
    } catch {
      if (!received) connect(null);
      known(false);
      say("Could not check Gmail. Retry to refresh the connection and scan status.");
    } finally { check(false); }
  }
  useEffect(() => {
    alive.current = true;
    if (!settings.demoProfile) void refresh();
    function receive(e: MessageEvent) {
      if (
        !popup.current ||
        e.source !== popup.current ||
        e.origin !== location.origin ||
        e.data?.type !== "gmail"
      )
        return;
      popup.current = null;
      void run(async () => {
        await mail("finish", { code: e.data.code, state: e.data.state });
        await refresh();
      });
    }
    window.addEventListener("message", receive);
    return () => {
      alive.current = false;
      window.removeEventListener("message", receive);
    };
  }, []);
  function showQueue(queue: {enabled:boolean;failed?:boolean;scannedAt?:string;messages:Evidence[]}) {
    known(true);
    enable(queue.enabled);
    note(!queue.enabled ? "" : (queue.failed ? "Latest scan failed. Check your connection. " : "") +
      (queue.scannedAt ? "Last completed background scan · " + new Date(queue.scannedAt).toLocaleString() : "No completed background scan yet."));
    if (queue.messages.length) review(queue.messages);
  }
  function clearMail() {
    setPrices([]);
    setRenewals([]);
    setCancellations([]);
    next("");
    scanned("");
    note("");
    enable(false);
    set(prev => prev.filter(x => x.key.startsWith("ocr:")));
  }
  function review(items: Evidence[], ocr = false) {
    const found: Draft[] = [];
    const changes: Evidence[] = [];
    for (const m of items) {
      const provider = !ocr && verifiedProvider(m);
      if (!ocr) {
        if (!provider || /\b(?:refund(?:ed)?|failed|declined|one[- ]time (?:purchase|payment)|promo code|special offer|coupon)\b/i.test(m.text)) continue;
        if (cancellationNotice(m)) {
          if (m.received && Math.abs(Date.now()-m.received)<30*86400000)
            setCancellations(prev => prev.some(x=>x.id===m.id) ? prev : [...prev,m]);
          continue;
        }
        if (/cancel(?:l)?ed|will not renew|cancellation (?:confirmed|pending)/i.test(m.text)) continue;
        if (proposedPrice(m, services)) { changes.push(m); continue; }
        const renewal = proposedRenewal(m,services);
        if (renewal) {
          setRenewals(prev => {
            const old=prev.find(x=>verifiedProvider(x)?.id===provider.id);
            if(old && Number(old.received)>=Number(m.received)) return prev;
            return [...prev.filter(x=>x!==old),m];
          });
          continue;
        }
        if (/price (?:change|increase|decrease)|(?:offer|discount|save)\b/i.test(m.text)) continue;
        if (!/your (?:subscription|membership|free trial)|next (?:payment|billing|charge)|auto.?pay|renews|renewal date|trial ends|subscribing to/i.test(m.text)) continue;
      }
      const parts = ocr ? m.text.split(/\n(?=[^\n]{1,80}\n)/) : [m.text];
      const groups: string[] = [];
      for (const part of parts) {
        if (
          !ocr ||
          brands.some((b) =>
            [b.name, ...b.aliases].some(
              (a) => a.length >= 3 && part.toLowerCase().includes(a.toLowerCase()),
            ),
          )
        )
          groups.push(part);
        else if (groups.length) groups[groups.length - 1] += "\n" + part;
        else groups.push(part);
      }
      for (const [index,text] of groups.entries()) {
        const key = ocr ? "ocr:" + m.id + ":" + index : "gmail:" + m.id;
        if (services.some(s => s.source.kind === "manual" && s.source.importKey === key) ||
            [...rows, ...found].some(row => row.key === key)) continue;
        const brand = ocr
          ? brands.find((b) =>
              [b.name, ...b.aliases].some(
                (a) => a.length >= 3 && text.toLowerCase().includes(a.toLowerCase()),
              ),
            )
          : undefined;
        const parsed = parseEmail(
          (brand ? "From: " + brand.name + "\n" : "") +
            text.replace(/autopay|mandate/gi, "subscription"),
          [],
          [],
          true,
        );
        if (parsed.kind !== "parsed" && !brand) continue;
        const r = parsed.kind === "parsed" ? parsed.review : null;
        const name = (provider && provider.name) || brand?.name || r?.name || "";
        if ([...services, ...rows, ...found].some((x) => norm(x.name) === norm(name))) continue;
        const dates = r?.chargeChoices || [];
        found.push({
          key,
          name,
          currency: r?.amount != null ? r.currency : "",
          amount: r?.amount?.toString() ?? "",
          frequency: r?.frequency || "",
          trial: r?.plan === "trial",
          date: dates.length === 1 ? dates[0].date : "",
          selected: false,
          evidence: text.slice(0, 600),
        });
      }
    }
    setPrices(prev => {
      const byService = new Map<string,Evidence>();
      for (const message of [...prev,...changes]) {
        const match=proposedPrice(message,services);
        if(!match) continue;
        const existing=byService.get(match.service.id);
        if(!existing || Number(message.received)>Number(existing.received)) byService.set(match.service.id,message);
      }
      return [...byService.values()];
    });
    set((prev) => [...prev, ...found.filter(x=>!prev.some(y=>y.key===x.key))]);
    if (ocr || found.length) say(found.length + " new subscription candidates. Verify details against the source before saving.");
  }
  async function save() {
    const seen = new Set(services.map((s) => norm(s.name)));
    let count = 0;
    for (const r of rows.filter((x) => x.selected)) {
      if (!alive.current) return;
      if (
        !r.name.trim() ||
        seen.has(norm(r.name)) ||
        !r.date ||
        !r.currency ||
        !r.amount.trim() ||
        !Number.isFinite(+r.amount) ||
        +r.amount < 0
      ) {
        say("Check names, duplicate services, prices and dates. Unconfirmed rows remain here.");
        return;
      }
      const due = { date: r.date, time: null, tz: settings.timezone };
      const saved = await upsertService({
        id: crypto.randomUUID(),
        name: r.name.trim(),
        amount: +r.amount,
        currency: r.currency,
        plan: r.trial ? "trial" : "paid",
        trialEnd: r.trial ? due : null,
        nextCharge: r.trial ? null : due,
        cutoff: null,
        frequency: (r.frequency || null) as Service["frequency"],
        status: "active",
        source: { kind: "manual", importKey: r.key },
        providerUrl: "",
        leadDays: null,
        language: null,
        sendTime: "09:00",
        whatsapp: false,
        history: [
          {
            id: crypto.randomUUID(),
            at: TODAY,
            text: "Confirmed from " + (r.key.startsWith("ocr:") ? "AutoPay screenshot" : "Gmail"),
          },
        ],
      });
      if (!saved) {
        say("Save stopped. Check for an existing import.");
        return;
      }
      seen.add(norm(r.name));
      count++;
      set((prev) => prev.filter((x) => x.key !== r.key));
    }
    say(count + " subscriptions saved.");
  }
  return (
    <fieldset
      disabled={busy}
      className="rc-imports grid min-w-0 gap-3 text-sm [&_button]:font-semibold [&_input]:min-w-0 [&_input]:border [&_input]:rounded-md [&_input]:p-2"
    >
        <section className="rc-channel" aria-label="Gmail">
          <header><h3>Gmail</h3><span role="status">{settings.demoProfile ? "Guest mode" : checking ? "Checking…" : connected === null ? "Unavailable" : connected ? "Connected" : "Not connected"}</span></header>
          {settings.demoProfile ? <><p>Connect Gmail to review subscription emails privately. Guest mode has no mailbox access.</p><button onClick={goSignIn}>Sign in to connect Gmail</button></> :
          checking ? <p>Checking your mailbox connection…</p> : connected ? (
            <>
              <p>Read-only access · Mailbox address private</p>
              <p>Hourly scanning · {!available ? "Unavailable" : !queueKnown ? "Status unavailable" : background ? "On" : "Off"}</p>
              {available && queueKnown && <label><input type="checkbox" checked={background}
                onChange={e=>{
                  const enabled=e.target.checked;
                  void run(async()=>{
                    const result=await mail("background",{enabled});
                    if(!enabled) clearMail();
                    showQueue(result);
                  });
                }} /> Scan new Gmail messages hourly, even when RenewCue is closed. Keep up to 50 encrypted review excerpts for 30 days. Turn off to clear them.</label>}
              {queueKnown && scanNote && <p role="status">{scanNote}</p>}
              {manual && <p>{manual}</p>}
              <p>{rows.filter(r=>r.key.startsWith("gmail:")).length} subscription candidates awaiting review</p>
              <div className="flex flex-wrap gap-2">
              <button
                onClick={() =>
                  run(async () => {
                    const d = await mail("scan", { page });
                    review(d.messages);
                    scanned("Manual scan · " + new Date().toLocaleString() + " · " + d.messages.length + " emails returned on this page");
                    next(d.page || "");
                  })
                }
              >
                {page ? "Scan next 10" : "Scan Gmail"}
              </button>
              <button
                onClick={() =>
                  run(async () => {
                    if (!window.confirm("Disconnect Gmail and clear pending Gmail excerpts? Saved subscriptions will stay.")) return;
                    const result = await mail("disconnect");
                    if(result.connected !== false) throw Error();
                    connect(false);
                    clearMail();
                    say("Gmail disconnected. Background scanning stopped.");
                  })
                }
              >
                Disconnect Gmail
              </button>
              <button onClick={()=>run(refresh)}>Refresh status</button>
              </div>
            </>
          ) : connected === null ? <button onClick={()=>run(refresh)}>Retry</button> : (
            <>
            <p>Find subscriptions in read-only email. Review each suggestion before saving.</p>
            <button
              onClick={() => {
                popup.current = window.open("about:blank", "_blank");
                void run(async () => {
                  if (!popup.current) throw Error();
                  const d = await mail("start");
                  popup.current.location.href = d.url;
                });
              }}
            >
              Connect Gmail
            </button>
            </>
          )}

        </section>
      <p role="status">{busy ? "Working…" : msg}</p>
      <label>
        Scan AutoPay screenshots locally (up to 5 images, 8 MB each)
        <input
          className="block w-full"
          type="file"
          multiple
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => {
            const files = Array.from(e.target.files || []);
            e.target.value = "";
            if (!files.length) return;
            void run(async () => {
              if (
                files.length > 5 ||
                files.some(
                  (f) =>
                    f.size > 8388608 || !["image/png", "image/jpeg", "image/webp"].includes(f.type),
                )
              )
                throw Error();
              const { createWorker } = await import("tesseract.js");
              const worker = await createWorker("eng");
              try {
                const items = [];
                for (const f of files) {
                  const bitmap = await createImageBitmap(f);
                  const pixels = bitmap.width * bitmap.height; bitmap.close();
                  if (pixels > 24000000) throw Error();
                  const result = await worker.recognize(f);
                  const hash = await crypto.subtle.digest("SHA-256",await f.arrayBuffer());
                  items.push({ id: Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,"0")).join(""), date: TODAY, text: result.data.text });
                }
                review(items, true);
              } finally {
                await worker.terminate();
              }
            });
          }}
        />
      </label>
      {renewals.map(m=>{
        const proposal=proposedRenewal(m,services);
        if(!proposal) return null;
        const {service,date}=proposal;
        return <div key={m.id} className="grid gap-2 rounded-lg border border-line p-3">
          <strong>{service.name} · Next charge {date}</strong>
          <p className="whitespace-pre-wrap break-words text-xs">{m.text.slice(0,600)}</p>
          <button onClick={()=>run(async()=>{
            const nextCharge={date,time:service.nextCharge?.time ?? null,tz:service.nextCharge?.tz ?? settings.timezone};
            if(await upsertService({...service,nextCharge,history:[{id:"gmail:"+m.id,at:TODAY,text:"Confirmed next billing date: "+date},...service.history]}))
              setRenewals(prev=>prev.filter(x=>x.id!==m.id));
            else say("Could not save the renewal date. Check your subscription and retry.");
          })}>I verified this new billing date</button>
          <button onClick={()=>setRenewals(prev=>prev.filter(x=>x.id!==m.id))}>Dismiss</button>
        </div>;
      })}
      {cancellations.map(m=>{
        const brand=verifiedProvider(m);
        const matches=services.filter(s=>s.status==="active" && identifyBrand(s.name)?.id===brand?.id);
        const service=matches[0];
        if(!brand || matches.length!==1 || service.history.some(h=>h.id==="gmail:"+m.id)) return null;
        return <div key={m.id} className="grid gap-2 rounded-lg border border-line p-3">
          <strong>{service.name} · Cancellation notice · {m.date}</strong>
          <p className="whitespace-pre-wrap break-words text-xs">{m.text.slice(0,600)}</p>
          <button onClick={()=>run(async()=>{
            if(await upsertService({...service,status:"cancelled",history:[{id:"gmail:"+m.id,at:TODAY,text:"Cancellation confirmed from Gmail"},...service.history]}))
              setCancellations(prev=>prev.filter(x=>x.id!==m.id));
            else say("Could not save the cancellation. Check your subscription and retry.");
          })}>I verified cancellation. Mark cancelled in RenewCue</button>
          <button onClick={()=>setCancellations(prev=>prev.filter(x=>x.id!==m.id))}>Dismiss</button>
        </div>;
      })}
      {prices.map(m=>{
        const proposal=proposedPrice(m,services);
        if(!proposal) return null;
        const {service,amount,change}=proposal;
        const summary=service.name+" · "+service.currency+" "+service.amount+" → "+amount+
          (change.percent==null?"":" ("+change.percent+"% "+change.direction.toLowerCase()+")");
        return <div key={m.id} className="grid gap-2 rounded-lg border border-line p-3">
          <strong>{summary}</strong>
          <p className="whitespace-pre-wrap break-words text-xs">{m.text.slice(0,600)}</p>
          <button onClick={()=>run(async()=>{
            if(await upsertService({...service,amount,history:[{id:"gmail:"+m.id,at:TODAY,text:"Confirmed price change: "+summary},...service.history]}))
              setPrices(prev=>prev.filter(x=>x.id!==m.id));
            else say("Could not confirm this price. Refresh and check the current subscription.");
          })}>I verified this price is now effective</button>
          <button onClick={()=>setPrices(prev=>prev.filter(x=>x.id!==m.id))}>Dismiss</button>
        </div>;
      })}
      {rows.map((r) => {
        const patch = (v: Partial<Draft>) =>
          set((prev) => prev.map((x) => (x.key === r.key ? { ...x, ...v } : x)));
        return (
          <div key={r.key} className="grid gap-2 rounded-lg border border-line p-3">
            <p className="whitespace-pre-wrap break-words text-xs">{r.evidence}</p>
            <input
              aria-label="Service"
              value={r.name}
              onChange={(e) => patch({ name: e.target.value })}
            />
            <div className="flex gap-2">
              <select
                aria-label="Currency"
                value={r.currency}
                onChange={(e) => patch({ currency: e.target.value as Draft["currency"] })}
              >
                <option value="">Choose currency</option>
                {["INR", "USD", "GBP", "EUR"].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <input
                aria-label="Amount"
                type="number"
                min="0"
                step=".01"
                value={r.amount}
                onChange={(e) => patch({ amount: e.target.value })}
              />
            </div>
            <select
              aria-label="Frequency"
              value={r.frequency}
              onChange={(e) => patch({ frequency: e.target.value })}
            >
              <option value="">Unknown cycle</option>
              {["weekly", "monthly", "quarterly", "yearly"].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <label>
              <input
                type="checkbox"
                checked={r.trial}
                onChange={(e) => patch({ trial: e.target.checked })}
              />{" "}
              Free trial
            </label>
            <label>
              {r.trial ? "Trial ends" : "Next charge"}{" "}
              <input type="date" value={r.date} onChange={(e) => patch({ date: e.target.value })} />
            </label>
            <label>
              <input
                type="checkbox"
                checked={r.selected}
                onChange={(e) => patch({ selected: e.target.checked })}
              />{" "}
              I verified these details
            </label>
            <button onClick={() => set(rows.filter((x) => x !== r))}>Dismiss</button>
          </div>
        );
      })}
      {rows.length > 0 && (
        <button disabled={!rows.some((x) => x.selected)} onClick={() => run(save)}>
          Save selected subscriptions
        </button>
      )}
    </fieldset>
  );
}
