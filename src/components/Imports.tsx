import { useState, useEffect, useRef } from "react";
import { getSupabase } from "../lib/supabase";
import { useStore } from "../store";
import { brands, identifyBrand } from "../lib/brands";
import { parseEmail } from "../lib/parser";
import { TODAY } from "../lib/dates";
import type { Service } from "../lib/types";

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
  const { settings, services, upsertService } = useStore();
  const [rows, set] = useState<Draft[]>([]);
  const [msg, say] = useState("");
  const [busy, lock] = useState(false);
  const [connected, connect] = useState(false);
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
  useEffect(() => {
    alive.current = true;
    if (!settings.demoProfile)
      mail("status")
        .then((d) => connect(d.connected))
        .catch(() => say("Gmail backend unavailable. Screenshot review still works."));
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
        connect(true);
        say("Gmail connected.");
      });
    }
    window.addEventListener("message", receive);
    return () => {
      alive.current = false;
      window.removeEventListener("message", receive);
    };
  }, []);
  function review(items: { id: string; text: string; date: string }[], ocr = false) {
    const found: Draft[] = [];
    for (const m of items) {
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
        const name = brand?.name || r?.name || "";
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
    set((prev) => [...prev, ...found]);
    say(found.length + " new candidates. Verify each field against the source before selecting.");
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
      className="grid gap-3 text-sm [&_button]:text-primary [&_button]:font-semibold [&_input]:min-w-0 [&_input]:border [&_input]:rounded-md [&_input]:p-2"
    >
      {!settings.demoProfile && (
        <div className="flex flex-wrap gap-4">
          {connected ? (
            <>
              <button
                onClick={() =>
                  run(async () => {
                    const d = await mail("scan", { page });
                    review(d.messages);
                    next(d.page || "");
                  })
                }
              >
                {page ? "Scan next 10" : "Scan Gmail"}
              </button>
              <button
                onClick={() =>
                  run(async () => {
                    await mail("disconnect");
                    connect(false);
                    next("");
                    set((prev) => prev.filter((x) => x.key.startsWith("ocr:")));
                  })
                }
              >
                Disconnect Gmail
              </button>
            </>
          ) : (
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
          )}
        </div>
      )}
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
      <p role="status">{busy ? "Working…" : msg}</p>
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
