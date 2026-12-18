import { useState } from "react";
import { forecast } from "../lib/forecast";
import { TODAY, fmtDay } from "../lib/dates";
import { fmtMoney } from "../lib/reminders";
import { useStore } from "../store";
import type { Currency } from "../lib/types";

export function PaymentCalendar() {
  const { services, navigate } = useStore();
  const [offset, move] = useState(0);
  const [selected, pick] = useState("");
  const first = new Date(TODAY + "T00:00:00Z");
  first.setUTCDate(1);
  first.setUTCMonth(first.getUTCMonth() + offset);
  const start = first.toISOString().slice(0, 10);
  const end = new Date(first);
  end.setUTCMonth(first.getUTCMonth() + 1);
  const days = (+end - +first) / 86400000;
  const result = forecast(services, start, days);
  const charges = result.charges
    .filter((c) => c.date >= TODAY)
    .sort((a, b) => a.date.localeCompare(b.date));
  const date = charges.some((c) => c.date === selected) ? selected : charges[0]?.date;
  return (
    <section
      className="mb-5 rounded-xl border border-[#E5E7EB] bg-white p-4"
      aria-label="Payment calendar"
    >
      <div className="flex items-center justify-between">
        <button
          className="p-2"
          disabled={!offset}
          aria-label="Previous month"
          onClick={() => move(offset - 1)}
        >
          ←
        </button>
        <h3>
          {first.toLocaleDateString("en", { month: "long", year: "numeric", timeZone: "UTC" })}
        </h3>
        <button className="p-2" aria-label="Next month" onClick={() => move(offset + 1)}>
          →
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
          <span key={d}>{d}</span>
        ))}
        {Array.from({ length: first.getUTCDay() }, (_, i) => (
          <span key={"pad" + i} />
        ))}
        {Array.from({ length: days }, (_, i) => {
          const d = start.slice(0, 8) + String(i + 1).padStart(2, "0");
          return (
            <button
              key={d}
              disabled={!charges.some((c) => c.date === d)}
              aria-label={d}
              aria-pressed={date === d}
              className="rounded-md bg-[#E5E7EB] py-2 disabled:bg-white disabled:text-[#6B7280] aria-pressed:bg-[#111827] aria-pressed:text-white"
              onClick={() => pick(d)}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
      {!date && <p>No known upcoming payments this month.</p>}
      {charges
        .filter((c) => c.date === date)
        .map((c) => (
          <button
            className="mt-2 block"
            key={c.id}
            onClick={() => navigate({ name: "detail", id: c.id })}
          >
            {fmtDay(c.date)} · {services.find((s) => s.id === c.id)?.name} ·{" "}
            {fmtMoney(c.amount, c.currency as Currency)}
          </button>
        ))}
    </section>
  );
}
