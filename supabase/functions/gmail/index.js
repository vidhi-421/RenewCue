import { isAppOrigin } from '../_shared/origins.mjs'
import { fetchPage, scanStatus, ownerPath, scanStore, runScan } from "../_shared/gmail-scan.mjs";
import { authorization, exchange, seal, unseal } from "../_shared/gmail.mjs";
import { vault, keyBytes, disconnect } from "../_shared/mail-store.mjs";
const env = (k) => Deno.env.get(k);
Deno.serve(async (req) => {
  const requested = req.headers.get("origin");
  const origin = isAppOrigin(requested, env)
    ? requested : "";
  const headers = {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization,apikey,content-type,x-client-info",
    "Cache-Control": "no-store",
    "Vary": "Origin",
  };
  const reply = (data, status = 200) => Response.json(data, { headers, status });
  const config = {
    clientId: env("GMAIL_CLIENT_ID"), clientSecret: env("GMAIL_CLIENT_SECRET"),
    redirectUri: origin + "/gmail-callback.html",
  };
  if (req.headers.has("x-gmail-scan-token")) {
    const secret = env("GMAIL_SCAN_TOKEN");
    if (req.method !== "POST" || !secret || secret.length < 32 ||
        req.headers.get("x-gmail-scan-token") !== secret) return reply({},403);
    try { await runScan(config); return reply({}); }
    catch { return reply({},502); }
  }
  if (!origin || req.headers.get("origin") !== origin) return reply({}, 403);
  if (req.method === "OPTIONS") return reply({});
  if (req.method !== "POST") return reply({}, 405);
  try {
    const token = req.headers.get("authorization");
    if (!token?.startsWith("Bearer ")) return reply({}, 401);
    const auth = await fetch(env("SUPABASE_URL") + "/auth/v1/user", {
      headers: { apikey: env("SUPABASE_SERVICE_ROLE_KEY"), Authorization: token },
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    });
    if (!auth.ok) return reply({}, 401);
    const { id } = await auth.json();
    if (!/^[a-f0-9-]{36}$/i.test(id)) return reply({}, 401);
    const input = await req.json();
    if (input.action === "disconnect") {
      await disconnect(id);
      return reply({ connected: false });
    }
    if (input.action === "status") return reply({ connected: !!(await vault(id, "grant")), backgroundAvailable: !!env("GMAIL_SCAN_TOKEN") });
    if (input.action === "queue") return reply(await scanStatus(id));
    if (input.action === "background") {
      if (input.enabled === false) await scanStore(ownerPath(id),"DELETE");
      else if (input.enabled === true && env("GMAIL_SCAN_TOKEN")?.length >= 32 && await vault(id,"grant"))
        await scanStore("gmail_scans","POST",{owner_id:id});
      else return reply({},400);
      return reply(await scanStatus(id));
    }
    const key = keyBytes();
    if (!config.clientId || !config.clientSecret) throw Error();
    if (input.action === "start") {
      const record = await authorization(config);
      await vault(id, "state", "POST", await seal(record, key, id + ":state:" + origin));
      return reply({ url: record.url });
    }
    if (input.action === "finish") {
      const record = await unseal(await vault(id, "state", "DELETE"), key, id + ":state:" + origin);
      const grant = await exchange(config, record, input);
      if (!grant.refresh_token) throw Error();
      await vault(id, "grant", "POST", await seal(grant.refresh_token, key, id));
      return reply({ connected: true });
    }
    if (input.action !== "scan") return reply({}, 400);
    return reply(await fetchPage(id, config, input.page));
  } catch {
    return reply({ error: "Mailbox operation failed" }, 502);
  }
});
