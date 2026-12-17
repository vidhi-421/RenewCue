import { payments } from '../lib/types'
import { forecast, monthlyTotals } from '../lib/forecast'
import { ServiceLogo } from "../components/ServiceLogo";
import { useEffect, useState } from "react";
import { getSupabase } from "../lib/supabase";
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

function DeliveredReminders() {
  const [items, setItems] = useState<{id:string; message:string; is_read:boolean}[]>([]);
  const [readError,setReadError]=useState(false);
  async function markRead(id:string){
    setReadError(false);
    try {
      const {error}=await getSupabase().from("notifications").update({is_read:true}).eq("id",id).select("id").single();
      if(error)throw error;
      setItems(rows=>rows.map(row=>row.id===id?{...row,is_read:true}:row));
    } catch {setReadError(true)}
  }
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    async function refresh() {
      if (document.hidden) return;
      const {data,error} = await getSupabase().from("notifications").select("id,message,is_read")
        .order("created_at",{ascending:false}).limit(20);
      if (active) { setItems(data ?? []); setFailed(!!error); }
    }
    void refresh();
    const timer = window.setInterval(refresh,60000);
    document.addEventListener("visibilitychange",refresh);
    return () => {active=false; clearInterval(timer); document.removeEventListener("visibilitychange",refresh)};
  },[]);
  if (failed) return <p role="status">Recent reminders could not be loaded.</p>;
  return items.length ? <section className={panel+" p-4 text-sm"}>
    <h2>Recent reminders</h2>
    {readError && <p role="alert">Could not mark the reminder as read. Try again.</p>}
    {items.map(item=><p className="mt-2" key={item.id}>{item.message} {!item.is_read && <button type="button" className="ml-2 text-primary" onClick={()=>void markRead(item.id)}>Mark as read</button>}</p>)}
  </section> : null;
}

export function Dashboard() {
  const { openCue, services, settings, navigate, route, openSheet } = useStore();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("Renewal date");
  const reminders = route.name === "reminders",
    calendar = route.name === "calendar";
  const active = services.filter((s) => s.status === "active");
  const totals = monthlyTotals(active, settings.demoProfile);
  const rows = active.map((s) => {
    const r = reminderFor(s, settings);
    return {
      s,
      date: s.plan==="trial" && s.trialEnd ? s.trialEnd.date : s.nextCharge?.date,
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
      {reminders && !settings.demoProfile && <DeliveredReminders key={settings.email} />}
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
      <button className="mb-4 rounded-lg border border-line bg-white px-4 py-3 font-heading text-primary" onClick={()=>openCue(services[0]?.id ?? "global")}>Talk to CueVoice · Microphone</button>
      {!calendar && !reminders && (
        <>
          <section className="grid grid-cols-2 gap-3 @min-[728px]:grid-cols-4">
            {stats.map(({ label, value, note, Icon }) => (
              <div key={label} className={panel + " p-4"}>
                <div className="flex items-center justify-between gap-1 text-ink text-[13px] [&_svg]:shrink-0 [&_svg]:text-primary">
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
          <section className={panel + ' mt-3 p-4'} aria-label="Expense forecast">
            <h2 className="text-lg">Expense forecast</h2>
{services.filter(s=>s.status==='active' && (s.plan==='trial'||s.history.find(h=>h.text.startsWith('Price changed from '))?.text.includes('· Increase of'))).map(s=><button key={s.id} className="block text-left text-sm text-primary mt-2" onClick={()=>navigate({name:'detail',id:s.id,from:'services'})}>{s.name} · {s.plan==='trial' ? 'Trial deadline '+(s.cutoff?.date||s.trialEnd?.date||s.nextCharge?.date||'unknown') : s.history.find(h=>h.text.startsWith('Price changed from '))?.text}</button>)}
<details className="mt-2"><summary className="cursor-pointer">Next 30 days by charge</summary>{forecast(services,TODAY,30).charges.sort((a,b)=>a.date.localeCompare(b.date)).map(c=><p key={c.id+c.date}>{c.date} · {services.find(s=>s.id===c.id)?.name} · {fmtMoney(c.amount,c.currency as Currency)}</p>)}</details>
            <div className="grid grid-cols-2 gap-3 mt-3 @min-[728px]:grid-cols-4">
              {[7,30,90,365].map(days => {
                const result = forecast(services, TODAY, days)
                return <div key={days}><p className="text-xs">Next {days} days</p><strong className="text-ink">{Object.entries(result.totals).map(([currency,value]) => fmtMoney(value,currency as Currency)).join(' + ') || 'No known charges'}</strong>{result.omitted.length > 0 && <p className="text-xs">{result.omitted.length} missing amount or date</p>}</div>
              })}
            </div>
            <p className="mt-2 text-xs">Includes today. Future repeats require confirmed recurring payments. Currencies stay separate. Estimates assume unchanged prices.</p>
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
                  <p className="text-[13px]">{s.payment && s.payment !== "unknown" ? payments[s.payment] : s.plan === "trial" ? "Free trial" : "Paid plan"}</p>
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
                <strong className="font-heading text-xl leading-7 tabular-nums text-title [overflow-wrap:anywhere]">
                  {s.amount == null ? "Price unknown" : fmtMoney(s.amount, s.currency)}
                </strong>
                {s.frequency && <span>/ {s.frequency.replace(/ly$/, "")}</span>}
                {s.plan === "trial" && " after trial"}
              </div>
              <div className="mb-1.5 grid gap-1.5 border-t border-line pt-2.5 text-[13px] leading-5">
                {(
                  [
                    [
                      s.plan==="trial" ? (s.trialEnd?"Trial ends":"First charge") : "Next renewal",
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
                    <span className="ml-auto text-right tabular-nums text-title">{d ? dateLabel(d) : "—"}</span>
                  </div>
                ))}
              </div>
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
