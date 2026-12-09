import { unseal } from "./gmail.mjs";
const env = (k) => Deno.env.get(k);
export async function vault(owner, kind, method = "GET", encrypted) {
  const key = env("SUPABASE_SERVICE_ROLE_KEY");
  const base = env("SUPABASE_URL") + "/rest/v1/gmail_private";
  const r = await fetch(
    base + (method === "POST" ? "" : "?owner_id=eq." + owner + "&kind=eq." + kind),
    {
      method,
      redirect: "error",
      signal: AbortSignal.timeout(8000),
      headers: {
        apikey: key,
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=representation",
      },
      body: encrypted ? JSON.stringify({ owner_id: owner, kind, encrypted }) : undefined,
    },
  );
  if (!r.ok) throw Error();
  return (await r.json())[0]?.encrypted;
}
export function keyBytes() {
  const key = Uint8Array.from(atob(env("GMAIL_KEY_BASE64") || ""), (c) => c.charCodeAt(0));
  if (key.length !== 32) throw Error();
  return key;
}
export async function disconnect(owner) {
  const grant = await vault(owner, "grant");
  if (grant) {
    const token = await unseal(grant, keyBytes(), owner);
    const r = await fetch("https://oauth2.googleapis.com/revoke", {
      method: "POST",
      redirect: "error",
      body: new URLSearchParams({ token }),
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok && !(r.status === 400 && (await r.json()).error === "invalid_token")) throw Error();
    await vault(owner, "grant", "DELETE");
  }
  await vault(owner, "state", "DELETE");
}
export function extract(m) {
  const headers = m.payload.headers || [];
  const header = (k) =>
    String(headers.find((h) => h.name.toLowerCase() === k)?.value || "")
      .replace(/[\r\n]/g, " ")
      .slice(0, 240);
  function plain(p) {
    if (p.filename) return "";
    if (p.mimeType === "text/plain" && p.body?.data?.length < 200000)
      return new TextDecoder().decode(
        Uint8Array.from(atob(p.body.data.replaceAll("-", "+").replaceAll("_", "/")), (c) =>
          c.charCodeAt(0),
        ),
      );
    return (p.parts || []).map(plain).join("\n").trim();
  }
  const date = new Date(Number(m.internalDate)).toISOString().slice(0, 10);
  const text = (plain(m.payload) || m.snippet || "")
    .split(/\n(?:On .+ wrote:|>)/)[0]
    .slice(0, 20000);
  return {
    id: m.id,
    date,
    text:
      "From: " +
      header("from") +
      "\nDate: " +
      date +
      "\n" +
      header("subject") +
      "\n" +
      text
        .split(/\n/)
        .filter((l) =>
          /renew|subscription|trial|billing|payment|charge|cancel|autopay|₹|\$|INR|USD|monthly|yearly/i.test(
            l,
          ),
        )
        .map((l) => l.slice(0, 400))
        .slice(0, 8)
        .join("\n"),
  };
}
