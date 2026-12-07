import { fmtDateVal, fmtDowDay } from '../lib/dates'
import { FREQ_LABEL, fmtMoney, priceLabel, reminderFor } from '../lib/reminders'
import type { Service, Settings } from '../lib/types'
import { CueMark } from './brand'
import { IconBell, IconBellOff, IconChevronRight, IconMessage } from './icons'
import { StatusTag, cx } from './ui'

/** Upcoming variant: name and amount on top, dates stacked beneath, plus a contextual Ask Cue action. */
export function UpcomingRow({
  service: s,
  settings,
  onOpen,
  onAsk,
  selected,
}: {
  service: Service
  settings: Settings
  onOpen: () => void
  onAsk?: () => void
  /** Service currently open in Ask Cue */
  selected?: boolean
}) {
  const rem = reminderFor(s, settings)
  const charge = s.nextCharge
  const amount = s.amount != null ? fmtMoney(s.amount, s.currency) : null
  const after = s.frequency ? `then ${FREQ_LABEL[s.frequency].toLowerCase()}` : null

  return (
    <li className={cx('flex items-start gap-1 border-b border-line', selected && '-mx-2 rounded-lg bg-lavender px-2')} aria-current={selected || undefined}>
      <button
        type="button"
        onClick={onOpen}
        className="group min-w-0 flex-1 rounded-lg py-4 pr-2 text-left transition-colors hover:bg-lavender/35 sm:-ml-2 sm:pl-2"
      >
        <div className="flex items-baseline justify-between gap-3">
          <span className="min-w-0 font-heading text-service font-semibold break-words text-title">
            {s.name}
            {s.status === 'paused' && (
              <span className="ml-2 align-middle">
                <StatusTag status="paused" />
              </span>
            )}
          </span>
          <span className={cx('shrink-0 tabular-nums', amount ? 'font-heading text-service font-bold text-title' : 'text-support text-muted')}>{amount ?? 'Price unknown'}</span>
        </div>

        <div className="mt-1 space-y-0.5 tabular-nums">
          {s.cutoff ? (
            <>
              <p className="text-[16px] font-bold text-ink">Cancel by {fmtDateVal(s.cutoff)}</p>
              {charge && (
                <p className="text-support text-muted">
                  {s.plan === 'trial' ? 'First charge' : 'Next charge'} {fmtDowDay(charge.date)}
                  {after && ` · ${after}`}
                </p>
              )}
            </>
          ) : charge ? (
            <>
              <p className="text-[16px] font-semibold text-ink">
                {s.plan === 'trial' ? 'First charge' : 'Next charge'} {fmtDateVal(charge)}
              </p>
              <p className="text-support text-muted">Cancellation cutoff unknown</p>
            </>
          ) : s.trialEnd ? (
            <p className="text-[16px] font-semibold text-ink">Trial ends {fmtDateVal(s.trialEnd)}</p>
          ) : null}
        </div>

        <p className="mt-2 flex items-start gap-1.5 text-caption text-muted tabular-nums">
          {rem.state === 'scheduled' ? (
            <>
              {rem.whatsapp ? <IconMessage size={14} className="mt-px shrink-0" /> : <IconBell size={14} className="mt-px shrink-0" />}
              <span>
                Reminder {rem.short} · {rem.whatsapp ? 'WhatsApp' : rem.channels.join(', ')}
              </span>
            </>
          ) : (
            <>
              <IconBellOff size={14} className="mt-px shrink-0" />
              {rem.state === 'paused' ? 'Reminders paused · may still charge' : rem.state === 'noChannel' ? 'No reminder channel on' : 'No reminder scheduled'}
            </>
          )}
        </p>
      </button>
      {onAsk && (
        <button
          type="button"
          onClick={onAsk}
          aria-label={`Ask Cue about ${s.name}`}
          title={`Ask Cue about ${s.name}`}
          className="mt-3 flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-2 text-caption font-semibold text-primary hover:bg-lavender/60 active:bg-lavender"
        >
          <CueMark size={28} label="" />
          <span className="hidden sm:inline">Ask Cue</span>
        </button>
      )}
      <IconChevronRight className="mt-5 hidden shrink-0 text-faint sm:block" aria-hidden />
    </li>
  )
}

/** All-services variant: name, plan, price, billing frequency and status. */
export function ServiceListRow({ service: s, onOpen }: { service: Service; onOpen: () => void }) {
  const statusNote =
    s.status === 'paused'
      ? s.nextCharge
        ? `Reminders paused · charge still expected ${fmtDowDay(s.nextCharge.date)}`
        : 'Reminders paused · subscription still active'
      : s.status === 'cancelled'
        ? 'Cancelled with the provider'
        : null
  return (
    <li className="border-b border-line">
      <button
        type="button"
        onClick={onOpen}
        className="group grid w-full grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 rounded-lg py-4 text-left hover:bg-lavender/35 sm:-mx-2 sm:w-[calc(100%+16px)] sm:grid-cols-[1fr_168px_120px_auto] sm:px-2"
      >
        <div className="min-w-0">
          <div className={cx('font-heading text-service font-semibold break-words', s.status === 'cancelled' ? 'text-muted' : 'text-title')}>{s.name}</div>
          <div className="mt-0.5 text-support text-muted">
            {s.plan === 'trial' ? 'Free trial, then paid' : 'Paid plan'}
            <span className="tabular-nums sm:hidden"> · {priceLabel(s)}</span>
          </div>
          {statusNote && <div className="mt-0.5 text-support text-muted tabular-nums">{statusNote}</div>}
          <div className="mt-1 sm:hidden">
            <StatusTag status={s.status} />
          </div>
        </div>
        <div className={cx('hidden tabular-nums sm:block', s.amount == null ? 'text-muted' : 'text-ink')}>
          <div className="text-[16px]">{s.amount != null ? fmtMoney(s.amount, s.currency) : 'Price unknown'}</div>
          <div className="text-support text-muted">{s.frequency ? FREQ_LABEL[s.frequency] : 'Frequency unknown'}</div>
        </div>
        <div className="hidden sm:block">
          <StatusTag status={s.status} />
        </div>
        <IconChevronRight className="text-faint group-hover:text-primary" />
      </button>
    </li>
  )
}

/**
 * Dashboard card: one subscription with its amount, deadline, expected charge and reminder.
 * The service name is the card's link; Ask Cue sits above it as a separate control.
 */
export function SubscriptionCard({
  service: s,
  settings,
  onOpen,
  onAsk,
  selected,
}: {
  service: Service
  settings: Settings
  onOpen: () => void
  onAsk: () => void
  selected?: boolean
}) {
  const rem = reminderFor(s, settings)
  const amount = s.amount != null ? fmtMoney(s.amount, s.currency) : null
  const freq = s.frequency ? FREQ_LABEL[s.frequency].toLowerCase() : null
  const rows: { label: string; value: string; strong?: boolean; hint?: string }[] = []
  if (s.cutoff) rows.push({ label: 'Cancel by', value: fmtDateVal(s.cutoff), strong: true })
  else rows.push({ label: 'Cancel by', value: 'Unknown', hint: 'Not specified' })
  rows.push({
    label: s.plan === 'trial' ? 'First charge' : 'Next charge',
    value: s.nextCharge ? fmtDateVal(s.nextCharge) : 'Unknown',
  })
  rows.push({
    label: 'Reminder',
    value: rem.state === 'scheduled' ? rem.short : rem.state === 'paused' ? 'Paused' : 'None',
    hint: rem.state === 'scheduled' ? (rem.whatsapp ? 'WhatsApp' : rem.channels.join(', ')) : rem.state === 'paused' ? 'May still charge' : undefined,
  })

  return (
    <li
      className={cx(
        'group relative flex flex-col rounded-[16px] border bg-surface transition-[border-color,box-shadow]',
        selected ? 'border-primary/40 bg-lavender' : 'border-line hover:border-line-strong hover:shadow-[0_8px_24px_-18px_rgb(36_33_45/0.35)]',
      )}
    >
      <div className="flex items-start gap-3 px-4 pt-4">
        <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-lavender font-heading text-[15px] font-semibold text-primary">
          {s.name.charAt(0)}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[16px] leading-[22px] font-semibold break-words">
            <button type="button" onClick={onOpen} className="text-left after:absolute after:inset-0 after:rounded-[16px] after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-primary">
              {s.name}
            </button>
          </h3>
          <p className="mt-0.5 text-[13px] leading-[18px] text-muted">
            {s.plan === 'trial' ? `Free trial${freq ? ` · then ${freq}` : ''}` : `Paid${freq ? ` · ${freq}` : ''}`}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <div className={cx('font-heading tabular-nums', amount ? 'text-[18px] leading-6 font-bold text-title' : 'text-[13px] text-muted')}>{amount ?? 'Price unknown'}</div>
        </div>
      </div>

      <dl className="mx-4 mt-4 divide-y divide-line border-t border-line">
        {rows.map((r) => (
          <div key={r.label} className="flex items-baseline justify-between gap-3 py-2.5">
            <dt className={cx('text-[13px]', r.strong ? 'font-heading font-semibold text-title' : 'text-muted')}>{r.label}</dt>
            <dd className="min-w-0 text-right tabular-nums">
              <span className={cx('text-[14px]', r.strong ? 'font-heading font-bold text-title' : 'text-ink')}>{r.value}</span>
              {r.hint && <span className="block text-[12px] text-muted">{r.hint}</span>}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-auto flex items-center justify-between gap-2 border-t border-line px-4 py-2">
        <StatusTag status={s.status === 'active' && s.plan === 'trial' ? 'trial' : s.status} />
        <button
          type="button"
          onClick={onAsk}
          aria-label={`Ask Cue about ${s.name}`}
          className="relative z-10 -mr-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 font-heading text-[13px] font-semibold text-primary hover:bg-lavender active:bg-lavender-strong"
        >
          <CueMark size={24} label="" />
          Ask Cue
        </button>
      </div>
    </li>
  )
}
