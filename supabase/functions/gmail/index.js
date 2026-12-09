import { authorization, exchange, refresh, listMessages, seal, unseal } from "../_shared/gmail.mjs";
import { vault, keyBytes, disconnect, extract } from "../_shared/mail-store.mjs";
const env = (k) => Deno.env.get(k);
Deno.serve(async (req) => {
  const origin = env("APP_ORIGIN");
  const headers = {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization,apikey,content-type,x-client-info",
    "Cache-Control": "no-store",
  };
  const reply = (data, status = 200) => Response.json(data, { headers, status });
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
    if (input.action === "status") return reply({ connected: !!(await vault(id, "grant")) });
    const config = {
      clientId: env("GMAIL_CLIENT_ID"),
      clientSecret: env("GMAIL_CLIENT_SECRET"),
      redirectUri: origin + "/gmail-callback.html",
    };
    const key = keyBytes();
    if (!config.clientId || !config.clientSecret) throw Error();
    if (input.action === "start") {
      const record = await authorization(config);
      await vault(id, "state", "POST", await seal(record, key, id + ":state"));
      return reply({ url: record.url });
    }
    if (input.action === "finish") {
      const record = await unseal(await vault(id, "state", "DELETE"), key, id + ":state");
      const grant = await exchange(config, record, input);
      if (!grant.refresh_token) throw Error();
      await vault(id, "grant", "POST", await seal(grant.refresh_token, key, id));
      return reply({ connected: true });
    }
    if (input.action !== "scan") return reply({}, 400);
    const { access_token } = await refresh(config, await unseal(await vault(id, "grant"), key, id));
    const page = await listMessages(access_token, input.page);
    const messages = [];
    for (const item of (page.messages || []).slice(0, 10)) {
      if (!/^[a-f0-9]+$/i.test(item.id)) continue;
      const r = await fetch(
        "https://gmail.googleapis.com/gmail/v1/users/me/messages/" +
          item.id +
          "?format=full&fields=id,internalDate,snippet,payload",
        {
          headers: { Authorization: "Bearer " + access_token },
          redirect: "error",
          signal: AbortSignal.timeout(8000),
        },
      );
      if (r.ok) messages.push(extract(await r.json()));
    }
    return reply({ messages, page: page.nextPageToken });
  } catch {
    return reply({ error: "Mailbox operation failed" }, 502);
  }
});
