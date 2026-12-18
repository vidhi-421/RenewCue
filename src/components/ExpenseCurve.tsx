import { useState } from "react";
import { useStore } from "../store";
import { forecast, monthlyTotals } from "../lib/forecast";
import { TODAY, fmtDay } from "../lib/dates";
import { fmtMoney } from "../lib/reminders";
import type { Currency } from "../lib/types";

export function ExpenseCurve() {
  const { services, navigate } = useStore();
  const [days, setDays] = useState(30);
  const [unit, setUnit] = useState("");
  const [focus, setFocus] = useState("");
  const [skip, simulate] = useState<string[]>([]);
  const result = forecast(services, TODAY, days);
  const currencies = Object.keys(result.totals) as Currency[];
  const currency = currencies.find((c) => c === unit) ?? currencies[0];
  const charges = result.charges
    .filter((c) => c.currency === currency)
    .sort((a, b) => a.date.localeCompare(b.date));
  const dates = [...new Set(charges.map((c) => c.date))];
  const daily = new Map<string, number>();
  for (const c of charges) daily.set(c.date, (daily.get(c.date) ?? 0) + Math.round(c.amount * 100));
  const amount = (date: string) => (daily.get(date) ?? 0) / 100;
  const peak = Math.max(1, ...dates.map(amount));
  const day = (i: number) => new Date(Date.parse(TODAY) + 86400000 * i).toISOString().slice(0, 10);
  const x = (i: number) => 8 + (584 * i) / (days - 1);
  const y = (d: string) => 130 - (114 * amount(d)) / peak;
  const selected = dates.includes(focus) ? focus : dates[0];
  const rows = (date?: string) =>
    charges
      .filter((c) => !date || c.date === date)
      .map((c) => {
        const s = services.find((s) => s.id === c.id)!;
        return (
          <button
            key={c.id + c.date}
            className="flex w-full items-center justify-between gap-3 border-t border-white/15 py-2 text-left hover:underline"
            onClick={() => navigate({ name: "detail", id: s.id, from: "services" })}
          >
            <span>
              {fmtDay(c.date)} · {s.name} ·{" "}
              {s.plan === "trial"
                ? "Estimated trial conversion"
                : s.payment === "recurring"
                  ? "Recurring"
                  : "Unconfirmed"}
            </span>
            <b>{fmtMoney(c.amount, currency)}</b>
          </button>
        );
      });
  const choices = services.filter((s) => monthlyTotals([s]).size);
  const savings = monthlyTotals(choices.filter((s) => skip.includes(s.id)));
  return (
    <>
      <section
        className="rounded-xl bg-[#374151] p-4 text-white sm:p-6"
        aria-label="Expense forecast"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 style={{ color: "white" }} className="text-lg">
              Expense forecast
            </h2>
            <p className="text-[#D1D5DB]">
              Scheduled amounts by day · {fmtDay(TODAY)} – {fmtDay(day(days - 1))}
            </p>
          </div>
          <div className="flex gap-1 rounded-lg bg-[#111827] p-1">
            {[7, 30, 90, 365].map((n) => (
              <button
                key={n}
                aria-pressed={n === days}
                onClick={() => {
                  setDays(n);
                  setFocus("");
                }}
                className="rounded-md px-2.5 py-2 aria-pressed:bg-white aria-pressed:text-[#111827]"
              >
                {n}d
              </button>
            ))}
          </div>
        </div>
        <div className="my-3 flex flex-wrap gap-4">
          {currencies.map((c) => (
            <button
              key={c}
              aria-pressed={currency === c}
              className="border-b-2 border-transparent py-1 text-lg text-[#D1D5DB] aria-pressed:border-white aria-pressed:text-white"
              onClick={() => setUnit(c)}
            >
              {c} {fmtMoney(result.totals[c], c)}
            </button>
          ))}
        </div>
        {selected ? (
          <>
            <div className="relative mx-2 h-40">
              <svg
                aria-hidden
                viewBox="0 0 600 140"
                preserveAspectRatio="none"
                className="size-full"
              >
                {[16, 54, 92, 130].map((n) => (
                  <path key={n} d={"M0 " + n + "H600"} stroke="#6B7280" strokeDasharray="4 4" />
                ))}
                <polyline
                  points={Array.from({ length: days }, (_, i) => x(i) + "," + y(day(i))).join(" ")}
                  fill="none"
                  stroke="white"
                  strokeWidth="2"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
              {dates.map((d) => (
                <button
                  key={d}
                  aria-label={fmtDay(d) + " " + fmtMoney(amount(d), currency)}
                  aria-pressed={d === selected}
                  onFocus={() => setFocus(d)}
                  onMouseEnter={() => setFocus(d)}
                  onClick={() => setFocus(d)}
                  style={{
                    left: x((Date.parse(d) - Date.parse(TODAY)) / 86400000) / 6 + "%",
                    top: y(d) / 1.4 + "%",
                  }}
                  className="absolute grid size-6 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full aria-pressed:ring-1"
                >
                  <span className="size-2 rounded-full bg-white" />
                </button>
              ))}
            </div>
            <div className="mt-3 rounded-lg bg-[#111827] px-3 py-1" aria-live="polite">
              {rows(selected)}
            </div>
            <details className="mt-3">
              <summary className="cursor-pointer">
                All {charges.length} charges · {currency}
              </summary>
              {rows()}
            </details>
          </>
        ) : (
          <p>No known charges in this period.</p>
        )}
        {!!result.omitted.length && (
          <p className="mt-2 text-[#D1D5DB]">
            {result.omitted.length} excluded for incomplete billing details.
          </p>
        )}
      </section>
      <details className="rounded-lg border border-[#E5E7EB] bg-white p-4">
        <summary className="cursor-pointer font-semibold">Simulate savings</summary>
        <p className="my-2">
          Assumes unchanged prices and no cancellation fees. No subscriptions will change.
        </p>
        {!choices.length && "No confirmed recurring paid plans."}
        {choices.map((s) => (
          <label key={s.id} className="mr-5 inline-flex items-center gap-2 py-2">
            <input
              type="checkbox"
              checked={skip.includes(s.id)}
              onChange={(e) =>
                simulate(e.target.checked ? [...skip, s.id] : skip.filter((id) => id !== s.id))
              }
            />
            {s.name}
          </label>
        ))}
        {[...savings].map(([c, n]) => (
          <p key={c}>
            {c} {fmtMoney(n, c)} monthly · {fmtMoney(n * 12, c)} annually
          </p>
        ))}
      </details>
    </>
  );
}
