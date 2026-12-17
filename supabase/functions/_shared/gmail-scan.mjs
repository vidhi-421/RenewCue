import { InvalidGmailPage, refresh, listMessages, seal, unseal } from "./gmail.mjs";
import { vault, extract, keyBytes } from "./mail-store.mjs";

export async function scanStore(path, method = "GET", body) {
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const result = await fetch(Deno.env.get("SUPABASE_URL") + "/rest/v1/" + path, {
    method, redirect: "error", signal: AbortSignal.timeout(6000),
    headers: { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json",
      Prefer: method === "POST" && path === "gmail_scans" ? "resolution=ignore-duplicates,return=minimal" : "return=representation" },
    body: body && JSON.stringify(body),
  });
  if (!result.ok) throw Error("Scan store unavailable");
  const data = await result.text();
  return data ? JSON.parse(data) : null;
}

export function ownerPath(id) {
  return "gmail_scans?owner_id=eq." + encodeURIComponent(id);
}

export async function scanStatus(id) {
  const row = (await scanStore(ownerPath(id)))[0];
  const inbox = row?.inbox ? await unseal(row.inbox, keyBytes(), id + ":inbox") : null;
  return { enabled: !!row, failed: row?.failed, scannedAt: row?.scanned_at,
    messages: (inbox?.messages ?? []).filter(m => m.received > Date.now()-30*86400000) };
}

export function candidate(m) {
  if (!m.domain) return false;
  const text=m.text.split("\n").slice(2).join("\n");
  if (/\b(?:special offer|coupon|unsubscribe from marketing|promo code|save up to|one[- ]time (?:payment|purchase)|refund(?:ed| issued| processed)?|(?:payment|charge|debit) (?:was |has )?(?:failed|declined|rejected)|failed (?:payment|charge|debit))\b/i.test(text)) return false;
  return /your (?:subscription|membership|free trial)|next (?:payment|billing|charge)|auto.?pay|renews|renewal date|trial ends|subscribing to|(?:subscription|membership) cancel(?:l)?ed|cancellation confirmed|will not renew|(?:price|fee|subscription cost)[^\n]{0,40}from .{1,24} to /i.test(text);
}

export async function fetchPage(id, config, pageToken, after) {
  const grant = await vault(id, "grant");
  const { access_token } = await refresh(config, await unseal(grant, keyBytes(), id));
  const page = await listMessages(access_token, pageToken, fetch, after);
  const messages = await Promise.all((page.messages ?? []).slice(0, 10).map(async item => {
    if (!/^[a-f0-9]+$/i.test(item.id)) return null;
    const r = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/" +
      item.id + "?format=full&fields=id,internalDate,snippet,payload", {
      headers: { Authorization: "Bearer " + access_token }, redirect: "error", signal: AbortSignal.timeout(8000),
    });
    if (r.status === 404) return null;
    if (!r.ok) throw Error("Incomplete page");
    return extract(await r.json());
  }));
  return {messages:messages.filter(Boolean),page:page.nextPageToken};
}

// Persist only bounded, encrypted evidence. A revoked/replaced lease cannot publish.
export async function runScan(config) {
  const job = await scanStore("rpc/claim_gmail_scan","POST",{});
  if (!job) return;
  const id = job.owner_id;
  const path = ownerPath(id) + "&lease=eq." + job.lease;
  const key = keyBytes();
  const aad = id + ":inbox";
  const now = Date.now();
  const due = minutes => new Date(now + minutes * 60000).toISOString();
  try {
    const prior = job.inbox ? await unseal(job.inbox,key,aad) : {};
    const start = prior.start ?? now;
    const after = Math.floor((Date.parse(job.scanned_at ?? job.consented_at) - 300000)/1000);
    const result = await fetchPage(id,config,prior.page,after);
    const items = new Map();
    for (const m of [...(prior.messages ?? []), ...result.messages]) {
      if (candidate(m) && m.received >= Date.parse(job.consented_at) && m.received > now-30*86400000)
        items.set(m.id,m);
    }
    const messages = [...items.values()].sort((a,b)=>b.received-a.received).slice(0,50);
    const inbox=await seal({messages,...(result.page ? {page:result.page,start} : {})},key,aad);
    await scanStore(path,"PATCH",{lease:null,inbox,failed:false,due_at:due(result.page?5:60),
      scanned_at: result.page ? job.scanned_at : new Date(start).toISOString()});
  } catch (error) {
    // Keep the encrypted cursor on transient failures. Restart a rejected cursor from the watermark.
    if (job.inbox && error instanceof InvalidGmailPage) {
      const old = await unseal(job.inbox,key,aad);
      const messages = old.messages.filter(m=>m.received>now-30*86400000);
      job.inbox = await seal({messages},key,aad);
    }
    await scanStore(path,"PATCH",{lease:null,failed:true,inbox:job.inbox,due_at:due(60)});
    throw Error("Scan failed");
  }
}
