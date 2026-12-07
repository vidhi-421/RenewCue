import { useState } from "react";
import { useStore } from "../store";
import { fmtDay, fmtLong, TODAY, daysFromToday, msToLocal } from "../lib/dates";
import { fmtMoney, reminderFor } from "../lib/reminders";
import type { Currency } from "../lib/types";
import {
  IconCalendar,
  IconBell,
  IconGrid,
  IconPlus,
  IconClock,
  IconArrowRight,
  IconRefresh,
} from "../components/icons";

const panel = "rounded-[10px] border border-line bg-white shadow-[0_2px_4px_#24123104]";
function Mark({ name }: { name: string }) {
  const shape: Record<string, React.ReactNode> = {
    Spotify: (
      <>
        <circle cx="22" cy="22" r="22" fill="#1ed760" />
        <path
          d="M8 16Q23 11 36 18M10 23Q23 18 34 25M12 29Q22 25 31 31"
          stroke="#101010"
          strokeWidth="3.4"
          strokeLinecap="round"
          fill="none"
        />
      </>
    ),
    Netflix: (
      <>
        <rect width="44" height="44" rx="10" />
        <path fill="#b20710" d="M14 8h6v28l-6 1zM24 8h6v29l-6-1z" />
        <path fill="#ed0714" d="M14 8h6l10 29-6-1z" />
      </>
    ),
    "YouTube Premium": (
      <>
        <rect y="7" width="44" height="30" rx="9" fill="red" />
        <path fill="white" d="M18 15v14l12-7z" />
      </>
    ),
    "Study Desk": (
      <>
        <rect width="44" height="44" rx="10" fill="#2863ba" />
        <path fill="white" d="M5 18l17-8 17 8-17 8zm7 5 10 5 10-5v7q-10 7-20 0z" />
      </>
    ),
    "Film Club": (
      <>
        <rect width="44" height="44" rx="10" fill="#fa6743" />
        <path fill="white" d="M16 11v22l17-11z" />
      </>
    ),
    "Pixel Sketch Pro": (
      <>
        <rect width="44" height="44" rx="10" fill="#212239" />
        <path fill="#ffca50" d="M6 18l7-8h18l7 8-16 17z" />
        <path fill="#ff9142" d="M6 18h32L22 35z" />
        <path fill="#ffe19b" d="M15 18l7-8 7 8-7 17z" />
      </>
    ),
  };
  return (
    <svg aria-hidden viewBox="0 0 44 44" className="size-11 shrink-0">
      {shape[name] ?? (
        <>
          <rect width="44" height="44" rx="10" fill="#eeeaf6" />
          <text x="22" y="29" textAnchor="middle" fontSize="20">
            {name[0]}
          </text>
        </>
      )}
    </svg>
  );
}
export function Dashboard() {
  const { services, settings, navigate, route, openSheet } = useStore();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("Renewal date");
  const reminders = route.name === "reminders",
    calendar = route.name === "calendar";
  const active = services.filter((s) => s.status === "active");
  const totals = new Map<Currency, number>();
  for (const s of active)
    if (s.plan === "paid" && s.amount != null && s.frequency)
      totals.set(
        s.currency,
        (totals.get(s.currency) ?? 0) +
          s.amount * { weekly: 52 / 12, monthly: 1, quarterly: 1 / 3, yearly: 1 / 12 }[s.frequency],
      );
  const rows = active.map((s) => {
    const r = reminderFor(s, settings);
    return {
      s,
      date: s.nextCharge?.date ?? s.trialEnd?.date,
      rem: r.state === "scheduled" ? msToLocal(r.ms, settings.timezone).date : undefined,
    };
  });
  const soon = (date?: string) => date && daysFromToday(date) >= 0 && daysFromToday(date) < 7;
  const stats = [
    {
      label: "Monthly spending",
      value: [...totals].map(([c, v]) => fmtMoney(v, c)).join(" + ") || "—",
      note: "Paid plans · known prices",
      Icon: IconRefresh,
    },
    {
      label: "Upcoming charges",
      value: rows.filter((x) => soon(x.s.nextCharge?.date)).length,
      note: "Next 7 days",
      Icon: IconClock,
    },
    {
      label: "Upcoming reminders",
      value: rows.filter((x) => soon(x.rem)).length,
      note: "Next 7 days",
      Icon: IconBell,
    },
    {
      label: "Active services",
      value: active.length,
      note:
        active.filter((s) => s.plan === "paid").length +
        " paid · " +
        active.filter((s) => s.plan === "trial").length +
        " on trial",
      Icon: IconGrid,
    },
  ];
  const visible = rows
    .filter((x) =>
      reminders
        ? x.rem
        : calendar
          ? x.date
          : x.s.name.toLowerCase().includes(query.trim().toLowerCase()),
    )
    .sort((a, b) =>
      sort === "Name"
        ? a.s.name.localeCompare(b.s.name)
        : ((reminders ? a.rem : a.date) ?? "z").localeCompare((reminders ? b.rem : b.date) ?? "z"),
    );
  const dateLabel = (d: string) => fmtDay(d) + ", " + d.slice(0, 4);
  return (
    <div className="@container text-sm text-muted [&_button]:font-heading [&_button]:font-semibold">
      <header className="flex items-center gap-4 py-5">
        <h1 className="mr-auto text-2xl tracking-tight sm:text-[28px]">
          {reminders ? "Reminders" : calendar ? "Calendar" : "Dashboard"}
        </h1>
        <button
          className="relative hidden sm:block"
          aria-label="Upcoming reminders"
          onClick={() => navigate({ name: "reminders" })}
        >
          <IconBell size={23} />
          {!!stats[2].value && (
            <span className="absolute right-0 top-0 size-2 rounded-full bg-primary" />
          )}
        </button>
        <button
          aria-label="Profile"
          className="flex items-center gap-2 border-l border-line pl-4 text-ink"
          onClick={() => navigate({ name: "settings", section: "profile" })}
        >
          <span className="grid size-9 place-items-center rounded-full bg-lavender-strong">
            {settings.name[0]?.toUpperCase() || "U"}
          </span>
          <span className="max-w-28 truncate max-sm:hidden">{settings.name}</span>
        </button>
      </header>
      <div className="flex items-center justify-between border-t border-line py-5">
        <div>
          <h2 className="text-lg">
            {calendar ? "Renewal schedule" : reminders ? "Scheduled reminders" : "Overview"}
          </h2>
          <p className="text-[13px]">{fmtLong(TODAY)}</p>
        </div>
        <button
          className="flex items-center gap-2 rounded-lg bg-primary px-4 py-3 text-[13px] text-white hover:bg-primary-hover"
          onClick={() => openSheet({ kind: "add", tab: "manual" })}
        >
          <IconPlus size={17} />
          Add service
        </button>
      </div>
      {!calendar && !reminders && (
        <>
          <section className="grid grid-cols-2 gap-3 @min-[728px]:grid-cols-4">
            {stats.map(({ label, value, note, Icon }) => (
              <div key={label} className={panel + " p-4"}>
                <div className="flex items-center justify-between gap-1 text-ink text-[13px] [&_svg]:shrink-0 [&_svg]:text-muted">
                  {label}
                  <Icon size={18} />
                </div>
                <h3 className="my-2 text-xl @min-[500px]:text-[24px] leading-8 tracking-tight">
                  {value}
                </h3>
                <p className="text-xs">{note}</p>
              </div>
            ))}
          </section>
          <div className="mt-7 mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg mr-auto">My subscriptions</h2>
            <input
              type="search"
              aria-label="Search subscriptions"
              placeholder="Search subscriptions"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="min-w-0 w-full @min-[570px]:w-48 rounded-lg border border-line bg-white px-3 py-2 text-[13px]"
            />
            <select
              aria-label="Sort subscriptions"
              className="rounded-lg border border-line bg-white px-3 py-2 text-[13px]"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="Renewal date">Sort by renewal date</option>
              <option value="Name">Sort by name</option>
            </select>
          </div>
        </>
      )}
      {!visible.length && (
        <p className={panel + " p-6"}>
          {reminders
            ? "No reminders scheduled."
            : calendar
              ? "No renewals scheduled."
              : query.trim()
                ? "No matching subscriptions. Try another name."
                : "Add a service to start tracking subscriptions."}
        </p>
      )}
      <section
        className={
          calendar || reminders
            ? "grid gap-2"
            : "grid gap-4 @min-[570px]:grid-cols-2 @min-[790px]:grid-cols-3"
        }
      >
        {visible.map(({ s, date, rem }) => {
          const manage = () => navigate({ name: "detail", id: s.id, from: "services" });
          const editReminder = () => navigate({ name: "reminder", id: s.id });
          if (calendar || reminders)
            return (
              <button
                key={s.id}
                className={
                  panel + " flex flex-wrap items-center gap-4 p-4 text-left hover:border-primary"
                }
                onClick={reminders ? editReminder : manage}
              >
                <span className="w-28">{dateLabel((reminders ? rem : date)!)}</span>
                <Mark name={s.name} />
                <span className="mr-auto text-ink">{s.name}</span>
                <IconArrowRight />
              </button>
            );
          return (
            <article
              key={s.id}
              className={panel + " relative flex flex-col p-4 @min-[930px]:p-[18px]"}
            >
              <div className="flex items-center gap-3">
                <Mark name={s.name} />
                <div className="min-w-0">
                  <h3 className="truncate text-base" title={s.name}>
                    {s.name}
                  </h3>
                  <p className="text-[13px]">{s.plan === "trial" ? "Free trial" : "Paid plan"}</p>
                </div>
                <details
                  className="ml-auto"
                  onBlur={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false;
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") e.currentTarget.open = false;
                  }}
                >
                  <summary
                    aria-label={"Options for " + s.name}

                    className="list-none cursor-pointer rounded-lg p-2 hover:bg-lavender"
                  >
                    <svg width="18" height="18" fill="currentColor">
                      {[3, 9, 15].map((cx) => (
                        <circle key={cx} cx={cx} cy="9" r="1.6" />
                      ))}
                    </svg>
                  </summary>
                  <div className="absolute right-4 z-10 grid rounded-lg border border-line bg-white p-1 shadow-md text-xs [&_button]:rounded-md [&_button]:p-3 [&_button]:text-left">
                    <button
                      className="hover:bg-lavender"
                      onClick={(e) => {
                        e.currentTarget.closest("details")!.open = false;
                        openSheet({ kind: "edit", id: s.id });
                      }}
                    >
                      Edit subscription
                    </button>
                    <button className="hover:bg-lavender" onClick={editReminder}>
                      Manage reminder
                    </button>
                  </div>
                </details>
              </div>
              <div className="my-3 flex flex-wrap items-baseline gap-1.5">
                <strong className="font-heading text-[22px] leading-7 text-ink">
                  {s.amount == null ? "Price unknown" : fmtMoney(s.amount, s.currency)}
                </strong>
                {s.frequency && <span>/ {s.frequency.replace(/ly$/, "")}</span>}
                {s.plan === "trial" && " after trial"}
              </div>
              <div className="mb-4 grid gap-2 border-t border-line pt-3 text-[13px]">
                {(
                  [
                    [
                      s.nextCharge ? "Next renewal" : s.trialEnd ? "Trial ends" : "Next renewal",
                      date,
                      IconCalendar,
                    ],
                    ["Cancel by", s.cutoff?.date, IconClock],
                    ["Reminder", rem, IconBell],
                  ] as const
                ).map(([label, d, Icon]) => (
                  <div key={label} className="flex items-center gap-2">
                    <Icon size={16} />
                    {label}
                    <span className="ml-auto text-ink">{d ? dateLabel(d) : "—"}</span>
                  </div>
                ))}
              </div>
              <button
                className="mt-auto flex w-full items-center justify-center gap-2 rounded-lg border border-lavender-strong bg-[#faf7ff] py-2.5 text-[13px] text-primary hover:bg-lavender"
                onClick={manage}
              >
                Manage Subscription
                <IconArrowRight size={16} />
              </button>
            </article>
          );
        })}
      </section>
      <div className="mt-4 flex gap-5 text-primary lg:hidden">
        <button onClick={() => navigate({ name: "calendar" })}>Calendar</button>
        <button onClick={() => navigate({ name: "reminders" })}>Reminders</button>
      </div>
    </div>
  );
}
