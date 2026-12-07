import { useStore } from '../store'
import { NOW_MS, fmtLong, fmtShortVal, toMs, TODAY, tzAbbr } from '../lib/dates'
import { anchorOf, fmtMoney, forecast, reminderFor } from '../lib/reminders'
import type { Service } from '../lib/types'
import { SubscriptionCard } from '../components/ServiceRow'
import { CueMark } from '../components/brand'
import { Button, PageHeader } from '../components/ui'
import { IconChevronRight, IconMail, IconPlus } from '../components/icons'

const WEEK_END = '2026-11-22'
const MONTH_END = '2026-11-30'
const isDesktop = () => window.matchMedia('(min-width: 1024px)').matches

export function Upcoming() {
  const { services, settings, reviews, navigate, openSheet, openCue, cue } = useStore()
  const tz = settings.timezone

  const tracked = services
    .filter((s) => s.status !== 'cancelled')
    .map((s) => ({ s, a: anchorOf(s) }))
    .filter((x): x is { s: Service; a: NonNullable<ReturnType<typeof anchorOf>> } => !!x.a && toMs(x.a.value, tz) > NOW_MS)
    .sort((x, y) => toMs(x.a.value, tz) - toMs(y.a.value, tz))

  const groups = [
    { label: 'This week', items: tracked.filter((x) => x.a.value.date <= WEEK_END) },
    { label: 'Later this month', items: tracked.filter((x) => x.a.value.date > WEEK_END && x.a.value.date <= MONTH_END) },
    { label: 'Later', items: tracked.filter((x) => x.a.value.date > MONTH_END) },
  ].filter((g) => g.items.length)

  const f = forecast(services)
  const unknownNames = f.unknown.map((s) => s.name)
  const nextRem = tracked
    .map(({ s }) => reminderFor(s, settings))
    .flatMap((r) => (r.state === 'scheduled' ? [r] : []))
    .sort((a, b) => a.ms - b.ms)[0]

  const open = (id: string) => navigate({ name: 'detail', id, from: 'upcoming' })
  const ask = (id: string) => {
    // Desktop: show the subscription beside the panel. Mobile: Cue opens full screen over the list.
    if (isDesktop()) navigate({ name: 'detail', id, from: 'upcoming' })
    openCue(id)
  }

  if (services.length === 0) {
    return (
      <>
        <PageHeader title="Upcoming" sub={`${fmtLong(TODAY)} · ${tzAbbr(tz)}`} />
        <section className="cue-halo rounded-[28px] px-6 py-12 text-center sm:px-12">
          <CueMark size={96} className="mx-auto" />
          <h2 className="mt-6 font-serif text-[28px] leading-9">
            {settings.name ? <>Nothing to track yet, <em className="not-italic">{settings.name}.</em></> : 'Nothing to track yet.'}
          </h2>
          <p className="mx-auto mt-2 max-w-[420px] text-muted">Add a subscription or free trial. RenewCue will show when to act and remind you before it renews.</p>
          <div className="mx-auto mt-8 flex max-w-[360px] flex-col gap-2">
            <Button variant="primary" className="min-h-12" icon={<IconPlus size={18} />} onClick={() => openSheet({ kind: 'add', tab: 'manual' })}>
              Add your first service
            </Button>
            <Button icon={<IconMail size={18} />} onClick={() => openSheet({ kind: 'add', tab: 'import' })}>
              Import an email
            </Button>
          </div>
        </section>
      </>
    )
  }

  // Explain the part of the forecast that depends on a choice (trials); otherwise list what's included.
  const trialItems = f.items.filter(({ s }) => s.plan === 'trial')
  const explanation = trialItems.length
    ? `Includes ${trialItems.map(({ s, amount }) => `${fmtMoney(amount, s.currency)} if ${s.name} continues after the trial`).join(' and ')}.`
    : f.items.length
      ? `Includes ${f.items.map(({ s, amount }) => `${fmtMoney(amount, s.currency)} for ${s.name}`).join(' and ')}.`
      : 'No expected charges with a known price.'
  const nextDeadline = tracked[0]
  const active = services.filter((s) => s.status === 'active').length
  const paused = services.filter((s) => s.status === 'paused').length

  return (
    <div className="@container">
      <PageHeader
        title="Upcoming"
        sub={`${fmtLong(TODAY)} · ${tzAbbr(tz)}`}
        action={
          <Button variant="primary" icon={<IconPlus size={18} />} onClick={() => openSheet({ kind: 'add', tab: 'manual' })}>
            Add service
          </Button>
        }
      />

      {/* Financial summary */}
      <section aria-label="Summary" className="mb-10 grid grid-cols-2 gap-3 @3xl:grid-cols-4">
        <SummaryCard
          className="col-span-2 @3xl:col-span-1"
          label="Expected through 30 Nov"
          value={f.totals.length ? f.totals.map(([c, v]) => fmtMoney(v, c)).join(' + ') : fmtMoney(0, 'INR')}
          note={explanation + (unknownNames.length ? ` ${unknownNames.join(', ')} isn’t included because the price is unknown.` : '')}
          live
        />
        <SummaryCard
          label="Next deadline"
          value={nextDeadline ? fmtShortVal(nextDeadline.a.value) : 'None'}
          note={nextDeadline ? `${nextDeadline.a.kind === 'cutoff' ? 'Cancel' : 'Charge for'} ${nextDeadline.s.name}` : 'Nothing due'}
        />
        <SummaryCard label="Next reminder" value={nextRem ? nextRem.short : 'None'} note={nextRem ? (nextRem.whatsapp ? 'WhatsApp' : nextRem.channels.join(', ')) : 'No reminders scheduled'} />
        <SummaryCard
          className="col-span-2 @3xl:col-span-1"
          label="Active services"
          value={String(active)}
          note={[paused && `${paused} paused`, reviews.length && `${reviews.length} email to review`].filter(Boolean).join(' · ') || 'All up to date'}
        />
      </section>

      {groups.length === 0 ? (
        <section className="rounded-[16px] border border-line bg-surface px-6 py-10">
          <h2 className="text-[18px]">Nothing to act on right now</h2>
          <p className="mt-1">Services without a known date are in All services.</p>
        </section>
      ) : (
        <div className="space-y-10">
          {groups.map((g) => (
            <section key={g.label} aria-labelledby={`g-${g.label}`}>
              <div className="mb-4 flex items-baseline justify-between">
                <h2 id={`g-${g.label}`} className="text-[18px] leading-6 tracking-[-0.01em]">
                  {g.label}
                </h2>
                <span className="text-[13px] text-muted tabular-nums">
                  {g.items.length} {g.items.length === 1 ? 'service' : 'services'}
                </span>
              </div>
              <ul className="grid grid-cols-1 gap-3 @xl:grid-cols-2 @4xl:grid-cols-3">
                {g.items.map(({ s }) => (
                  <SubscriptionCard key={s.id} service={s} settings={settings} onOpen={() => open(s.id)} onAsk={() => ask(s.id)} selected={cue === s.id} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {reviews.length > 0 && (
        <button
          type="button"
          onClick={() => navigate({ name: 'review', id: reviews[0].id })}
          className="group mt-10 flex w-full items-center gap-3 rounded-[16px] border border-line bg-surface p-4 text-left hover:border-line-strong"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-baby text-primary">
            <IconMail size={20} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-heading text-[15px] font-semibold text-primary">
              Review {reviews.length} {reviews.length === 1 ? 'email' : 'emails'} · {reviews.map((r) => r.name).join(', ')}
            </span>
            <span className="block text-[13px] text-muted">Confirm the next billing date</span>
          </span>
          <IconChevronRight className="text-faint group-hover:text-primary" />
        </button>
      )}
    </div>
  )
}

function SummaryCard({ label, value, note, className, live }: { label: string; value: string; note: string; className?: string; live?: boolean }) {
  return (
    <div className={`rounded-[16px] border border-line bg-surface px-4 py-4 ${className ?? ''}`}>
      <p className="text-[13px] text-muted">{label}</p>
      <p className="mt-1 font-heading text-[22px] leading-8 font-bold tracking-[-0.01em] text-title tabular-nums" aria-live={live ? 'polite' : undefined}>
        {value}
      </p>
      <p className="mt-1 text-[12px] leading-[17px] text-muted">{note}</p>
    </div>
  )
}
