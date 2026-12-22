import { PaymentCalendar } from "../components/PaymentCalendar";
import { ExpenseCurve } from "../components/ExpenseCurve";
import { identifyBrand } from "../lib/brands";
import { IconMic } from "../components/icons";
import { payments } from "../lib/types";
import { forecast, monthlyTotals } from "../lib/forecast";
import { ServiceLogo } from "../components/ServiceLogo";
import { useEffect, useState } from "react";
import { getSupabase } from "../lib/supabase";
import { useStore } from "../store";
import { fmtDay, fmtLong, TODAY, daysFromToday, msToLocal, setAccountClock } from "../lib/dates";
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

function DeliveredReminders() {
  const [items, setItems] = useState<{ id: string; message: string; is_read: boolean }[]>([]);
  const [loading, setLoading] = useState(true);
  const [jobs, setJobs] = useState<
    {
      id: string;
      state: string;
      delivery_status: string | null;
      reason: string;
      subscription_id: string;
    }[]
  >([]);
  const { services } = useStore();
  const [readError, setReadError] = useState(false);
  async function markRead(id: string) {
    setReadError(false);
    try {
      const { error } = await getSupabase()
        .from("notifications")
        .update({ is_read: true })
        .eq("id", id)
        .select("id")
        .single();
      if (error) throw error;
      setItems((rows) => rows.map((row) => (row.id === id ? { ...row, is_read: true } : row)));
    } catch {
      setReadError(true);
    }
  }
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    async function refresh() {
      if (document.hidden) return;
      const { data, error } = await getSupabase()
        .from("notifications")
        .select("id,message,is_read")
        .order("created_at", { ascending: false })
        .limit(20);
      const result = await getSupabase()
        .from("reminder_jobs")
        .select("id,state,delivery_status,reason,subscription_id")
        .eq("channel", "whatsapp")
        .order("scheduled_at", { ascending: false })
        .limit(20);
      if (active) {
        setLoading(false);
        setFailed(!!error || !!result.error);
        setItems(data ?? []);
        setJobs(Array.isArray(result.data) ? (result.data as unknown as typeof jobs) : []);
      }
    }
    void refresh();
    const timer = window.setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  if (failed) return <p role="status">Recent reminders could not be loaded.</p>;
  if (loading) return <p role="status">Loading notifications…</p>;
  return items.length || jobs.length ? (
    <section className={panel + " p-4 text-sm"}>
      <h2>Recent reminders · {items.filter((i) => !i.is_read).length} unread</h2>
      {jobs.map((j) => (
        <p key={j.id}>
          WhatsApp · {services.find((s) => s.id === j.subscription_id)?.name} · {j.reason} ·{" "}
          {j.delivery_status ??
            (j.state === "sent"
              ? "Accepted by provider"
              : j.state === "pending"
                ? "Scheduled"
                : j.state)}
        </p>
      ))}
      {readError && <p role="alert">Could not mark the reminder as read. Try again.</p>}
      {items.map((item) => (
        <p className="mt-2" key={item.id}>
          {item.message}{" "}
          {!item.is_read && (
            <button
              type="button"
              className="ml-2 text-primary"
              onClick={() => void markRead(item.id)}
            >
              Mark as read
            </button>
          )}
        </p>
      ))}
    </section>
  ) : !failed ? (
    <p>No recent notifications.</p>
  ) : null;
}

export function Dashboard() {
  const { goSignIn, openCue, services, settings, navigate, route, openSheet } = useStore();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("Renewal date");
  const reminders = route.name === "reminders",
    calendar = route.name === "calendar";
  const [, refreshClock] = useState(0);
  useEffect(() => {
    if (settings.demoProfile) return;
    const refresh = () => {
      if (!document.hidden) {
        setAccountClock(settings.timezone);
        refreshClock((t) => t + 1);
      }
    };
    refresh();
    const timer = setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [settings.timezone, settings.demoProfile]);
  const active = services.filter((s) => s.status === "active");
  const totals = monthlyTotals(active, settings.demoProfile);
  const [focus, select] = useState(-1);
  const [filter, setFilter] = useState("active");
  const [category, setCategory] = useState("");

  const [notice, show] = useState(false);
  const [sync, setSync] = useState("");
  useEffect(() => {
    if (settings.demoProfile) return;
    let live = true;
    const call = async (action: string) => {
      const { data, error } = await getSupabase().functions.invoke("gmail", { body: { action } });
      if (error) throw error;
      return data;
    };
    void (async () => {
      const connected = (await call("status")).connected;
      const q = connected ? await call("queue") : null;
      if (live)
        setSync(
          !connected
            ? "Disconnected"
            : !q.enabled
              ? "Connected · manual"
              : q.failed
                ? "Scan failed"
                : q.scannedAt
                  ? "Synced " + new Date(q.scannedAt).toLocaleString()
                  : "First scan pending",
        );
    })().catch(() => {
      if (live) setSync("Status unavailable");
    });
    return () => {
      live = false;
    };
  }, [settings.email, settings.demoProfile]);
  const group = (name: string) => identifyBrand(name)?.category || "Other";
  const week = forecast(services, TODAY, 7).charges;
  const rows = services.map((s) => {
    const r = reminderFor(s, settings);
    return {
      s,
      date: s.plan === "trial" && s.trialEnd ? s.trialEnd.date : s.nextCharge?.date,
      rem:
        s.status === "active" && r.state === "scheduled" && !r.catchUp
          ? msToLocal(r.ms, settings.timezone).date
          : undefined,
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
      value: week.length,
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
          ? x.s.status === "active" && x.date
          : (!category || group(x.s.name) === category) &&
            (filter === "all" ||
              x.s.status === filter ||
              (x.s.status === "active" && x.s.plan === filter)) &&
            x.s.name.toLowerCase().includes(query.trim().toLowerCase()),
    )
    .sort((a, b) =>
      sort === "Name"
        ? a.s.name.localeCompare(b.s.name)
        : ((reminders ? a.rem : a.date) ?? "z").localeCompare((reminders ? b.rem : b.date) ?? "z"),
    );
  const dateLabel = (d: string) => fmtDay(d) + ", " + d.slice(0, 4);
  return (
    <div className="rc-dashboard @container text-sm tabular-nums">
      {settings.demoProfile && <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line py-2 text-xs"><span>Guest preview · Sample data · Changes reset on refresh</span><button className="font-semibold underline" onClick={goSignIn}>Sign in for private data</button></div>}
      <header className="flex items-center gap-4 py-5">
        <h1 className="mr-auto text-2xl tracking-tight sm:text-[28px]">
          {reminders ? "Reminders" : calendar ? "Calendar" : "Dashboard"}
        </h1>
        <button
          className="relative p-2"
          aria-label="Notifications"
          aria-expanded={notice}
          onClick={() => show(!notice)}
        >
          <IconBell size={23} />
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
      {(notice || reminders) &&
        (settings.demoProfile ? (
          <p>Demo · No received notifications</p>
        ) : (
          <DeliveredReminders key={settings.email} />
        ))}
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
      {calendar && <PaymentCalendar />}
      {!calendar && !reminders && (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <button
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-white transition hover:bg-primary-hover active:scale-95"
              onClick={() => openCue(services[0]?.id ?? "global")}
            >
              <IconMic size={18} />
              Talk to CueVoice{import.meta.env.VITE_GNANI_READY==="true" ? "" : " · Mic off"}
            </button>
            {!settings.demoProfile && (
              <button className="text-xs" onClick={() => navigate({ name: "settings" })}>
                Gmail · {sync || "Checking…"}
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3 @min-[780px]:grid-cols-[1.3fr_1fr_1fr_1fr]">
            {stats.map(({ label, value, note, Icon }, i) => (
              <button
                key={label}
                aria-expanded={focus === i}
                onClick={() => {
                  select(i === focus ? -1 : i);
                  if (i === 3) {
                    setFilter("active");
                    setQuery("");
                    setCategory("");
                  }
                }}
                className="min-w-0 rounded-xl bg-(--dashboard-panel) p-4 text-left text-title transition first:bg-(--dashboard-highlight) hover:-translate-y-0.5 aria-expanded:ring-2 aria-expanded:ring-primary aria-expanded:ring-offset-2"
              >
                <span className="flex items-center justify-between gap-1 text-[13px] text-muted">
                  {label}
                  <Icon size={16} />
                </span>
                <span className="my-2 block text-xl font-semibold">{value}</span>
                <span className="text-xs text-muted">{note}</span>
              </button>
            ))}
          </div>
          {focus >= 0 && (
            <section className="mt-3 space-y-2 rounded-lg border border-line bg-white p-4">
              <h3>{stats[focus].label}</h3>
              {focus === 1
                ? week.length
                  ? week.map((c) => (
                      <button
                        className="block"
                        key={c.id + c.date}
                        onClick={() => navigate({ name: "detail", id: c.id })}
                      >
                        {services.find((s) => s.id === c.id)?.name} · {c.date} ·{" "}
                        {fmtMoney(c.amount, c.currency as Currency)} ·{" "}
                        {services.find((s) => s.id === c.id)?.plan === "trial"
                          ? "Estimated conversion"
                          : "Expected"}
                      </button>
                    ))
                  : "No known charges this week."
                : null}
              {focus === 2 && (
                <button onClick={() => navigate({ name: "reminders" })}>
                  Manage schedule and view received alerts →
                </button>
              )}
              {focus === 3 && (
                <button onClick={() => document.getElementById("service-search")?.focus()}>
                  Search and filter active services ↓
                </button>
              )}
              {focus !== 1 &&
                rows
                  .filter(
                    (x) =>
                      x.s.status === "active" &&
                      (focus === 0
                        ? monthlyTotals([x.s], settings.demoProfile).size || x.s.plan === "trial"
                        : focus === 2
                          ? soon(x.rem)
                          : true),
                  )
                  .map(({ s, rem }) => (
                    <button
                      className="block text-left"
                      key={s.id}
                      onClick={() =>
                        navigate({ name: focus === 2 ? "reminder" : "detail", id: s.id })
                      }
                    >
                      {s.name} ·{" "}
                      {focus === 2
                        ? "Scheduled " + rem
                        : s.plan === "trial"
                          ? "Trial · excluded from monthly spending"
                          : focus === 0
                            ? [...monthlyTotals([s], settings.demoProfile)].map(
                                ([c, n]) => fmtMoney(n, c) + " / month",
                              )
                            : s.plan}
                    </button>
                  ))}
              {focus === 0 && !totals.size && "No confirmed paid recurring expenses."}
              {focus === 2 && !stats[2].value && " No scheduled reminders this week."}
            </section>
          )}
          <div className="mt-4 space-y-3">
            {active.map((s) => {
              const date = s.cutoff?.date || s.trialEnd?.date;
              const n = date ? daysFromToday(date) : null;
              const price = s.history.find((h) => h.text.startsWith("Price changed from "))?.text;
              return s.plan === "trial" || price?.includes("· Increase of") ? (
                <button
                  key={s.id}
                  className="block text-left text-sm"
                  onClick={() => navigate({ name: "detail", id: s.id })}
                >
                  {s.name} ·{" "}
                  {s.plan === "trial"
                    ? (s.cutoff ? "Cancel by " : "Trial ends ") +
                      (date || "unknown") +
                      (n === null
                        ? ""
                        : n < 0
                          ? " · passed"
                          : n === 0
                            ? " · today"
                            : " · " + n + " days left")
                    : price}
                </button>
              ) : null;
            })}
            <ExpenseCurve />
          </div>
          <div className="mt-7 mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg mr-auto">My subscriptions</h2>
            <button
              className="rounded-lg border border-line bg-white px-3 py-2"
              onClick={() => navigate({ name: "calendar" })}
            >
              Payment calendar
            </button>
            <input
              id="service-search"
              type="search"
              aria-label="Search subscriptions"
              placeholder="Search subscriptions"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="min-w-0 w-full @min-[570px]:w-48 rounded-lg border border-line bg-white px-3 py-2 text-[13px]"
            />
            <select
              className="rounded-lg border border-line p-2"
              aria-label="Subscription status"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              {["active", "paid", "trial", "paused", "cancelled", "all"].map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
            <select
              className="max-w-full rounded-lg border border-line p-2"
              aria-label="Category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">All categories</option>
              {[...new Set(services.map((s) => group(s.name)))].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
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
              : services.length || query.trim()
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
                  panel + " flex flex-wrap items-center gap-4 p-4 text-left hover:border-lilac"
                }
                onClick={reminders ? editReminder : manage}
              >
                <span className="w-28">{dateLabel((reminders ? rem : date)!)}</span>
                <ServiceLogo {...s} />
                <span className="mr-auto font-heading font-bold text-title">{s.name}</span>
                <IconArrowRight />
              </button>
            );
          return (
            <article
              key={s.id}
              className="relative flex min-w-0 flex-col rounded-[8px] border border-line bg-white px-4 pt-4 pb-2"
            >
              <div className="flex items-center gap-3">
                <ServiceLogo {...s} />
                <div className="min-w-0">
                  <h3 className="truncate text-base" title={s.name}>
                    {s.name}
                  </h3>
                  <p className="text-[13px]">
                    {s.status !== "active"
                      ? s.status
                      : s.payment && s.payment !== "unknown"
                        ? payments[s.payment]
                        : s.plan === "trial"
                          ? "Free trial"
                          : "Paid plan"}
                  </p>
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
              <div className="my-2.5 flex flex-wrap items-baseline gap-1.5 text-[13px]">
                <strong className="text-xl leading-7 tabular-nums text-title [overflow-wrap:anywhere]">
                  {s.amount == null ? "Price unknown" : fmtMoney(s.amount, s.currency)}
                </strong>
                {s.frequency && <span>/ {s.frequency.replace(/ly$/, "")}</span>}
                {s.plan === "trial" && " after trial"}
              </div>
              <div className="mb-1.5 grid gap-1.5 border-t border-line pt-2.5 text-[13px] leading-5">
                {(
                  [
                    [
                      s.plan === "trial"
                        ? s.trialEnd
                          ? "Trial ends"
                          : "First charge"
                        : "Next renewal",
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
                    <span className="ml-auto text-right tabular-nums text-title">
                      {d ? dateLabel(d) : "—"}
                    </span>
                  </div>
                ))}
              </div>
              <details className="mb-2">
                <summary className="cursor-pointer">Details</summary>
                <p>
                  {group(s.name)} · {s.status}
                </p>
                <p>{s.history[0]?.text}</p>
              </details>
              <button
                className="mt-auto inline-flex min-h-9 items-center gap-1.5 self-start text-[13px] text-primary hover:text-primary-press hover:underline underline-offset-4"
                onClick={manage}
              >
                Manage subscription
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
