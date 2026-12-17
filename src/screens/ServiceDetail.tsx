import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store'
import { fmtDateVal, fmtDay, fmtDowDay, relative } from '../lib/dates'
import { FREQ_LABEL, anchorOf, fmtMoney, forecast, reminderFor } from '../lib/reminders'
import { RenewalSlip, type SlipRow } from '../components/brand'
import { Button, Dialog, Fact, SectionLabel, StatusTag, cx, useModal } from '../components/ui'
import { IconArrowLeft, IconBell, IconExternal, IconPencil, IconPlay, IconRefresh, IconSpark } from '../components/icons'

export function ServiceDetail({ id, from }: { id: string; from?: 'upcoming' | 'services' | 'settings' }) {
  const { services, settings, navigate, openSheet, upsertService, updateService, openCue, toast, cue } = useStore()
  const s = services.find((x) => x.id === id)
  const [handoff, setHandoff] = useState<'idle' | 'confirm-open' | 'away' | 'ask'>('idle')

  if (!s) {
    return (
      <div className="py-16">
        <h1 className="font-serif text-heading">Service not found</h1>
        <Button className="mt-4" onClick={() => navigate({ name: 'services' })}>
          Back to All services
        </Button>
      </div>
    )
  }

  const rem = reminderFor(s, settings)
  const anchor = anchorOf(s)
  const backTo = from ?? 'upcoming'
  const backLabel = { upcoming: 'Upcoming', services: 'All services', settings: 'Settings' }[backTo]
  const host = s.providerUrl.replace(/^https?:\/\//i, '').split('/')[0] || 'the provider'
  const amount = s.amount != null ? fmtMoney(s.amount, s.currency) : null
  const chargeWord = s.plan === 'trial' ? 'First charge' : 'Next charge'

  const markCancelled = async () => {
    if (!await updateService(s.id, { status: 'cancelled', whatsapp: false }, 'Marked cancelled · pending reminders cleared')) return
    setHandoff('idle')
    const f = forecast(services.map((x) => (x.id === s.id ? { ...x, status: 'cancelled' as const } : x)))
    const total = f.totals.map(([c, v]) => fmtMoney(v, c)).join(' + ') || fmtMoney(0, 'INR')
    toast(`${s.name} moved to Cancelled. Reminders cleared. Forecast is now ${total}.`)
  }
  const keepTracking = () => {
    setHandoff('idle')
    updateService(s.id, {}, `Opened ${host} · still tracking`)
    toast(`Still tracking ${s.name}`, 'neutral')
  }

  const lead = (() => {
    if (s.status === 'cancelled' || !anchor) return null
    if (anchor.kind === 'cutoff')
      return {
        title: `Cancel by ${fmtDateVal(anchor.value)}`,
        sub: [relative(anchor.value.date), s.nextCharge && amount && `otherwise ${amount} is expected on ${fmtDowDay(s.nextCharge.date)}`].filter(Boolean).join(' · '),
        violet: true,
      }
    if (anchor.kind === 'charge')
      return {
        title: `${chargeWord}${amount ? ` · ${amount}` : ''} on ${fmtDateVal(anchor.value)}`,
        sub: `${relative(anchor.value.date)} · Cancellation cutoff unknown, so act before the charge`,
        violet: false,
      }
    return { title: `Trial ends ${fmtDateVal(anchor.value)}`, sub: relative(anchor.value.date), violet: false }
  })()

  const slipRows: SlipRow[] = []
  if (s.status !== 'cancelled') {
    slipRows.push({ label: 'Cancel by', value: s.cutoff ? fmtDateVal(s.cutoff) : 'Unknown', emphasis: !!s.cutoff, hint: s.cutoff ? undefined : 'Not specified by the provider' })
    if (s.plan === 'trial' && s.trialEnd) slipRows.push({ label: 'Trial ends', value: fmtDateVal(s.trialEnd) })
    slipRows.push({ label: chargeWord, value: s.nextCharge ? fmtDateVal(s.nextCharge) : 'Unknown', hint: s.nextCharge && !s.nextCharge.time ? 'Expected · time not stated' : 'Expected' })
    slipRows.push({
      label: 'Next reminder',
      value: rem.state === 'scheduled' ? rem.short : rem.state === 'paused' ? 'Paused' : 'None',
      hint: rem.state === 'scheduled' ? rem.channels.join(', ') : undefined,
    })
  }

  return (
    <article className={cx(cue === s.id && 'lg:pb-10')}>
      <div className="pt-3 lg:pt-10">
        <button
          type="button"
          onClick={() => navigate(backTo === 'services' ? { name: 'services' } : backTo === 'settings' ? { name: 'settings' } : { name: 'upcoming' })}
          className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-[16px] font-medium text-ink hover:bg-lavender/60"
        >
          <IconArrowLeft size={20} /> {backLabel}
        </button>
      </div>

      <header className="pb-6 pt-3">
        <h1 className="font-serif text-heading break-words">{s.name}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-support text-muted">
          <StatusTag status={s.status} />
          <span aria-hidden>·</span>
          <span>{s.plan === 'trial' ? `Free trial, then ${amount ? `${amount} ${s.frequency ?? ''}` : 'paid'}` : 'Paid plan'}</span>
        </div>
      </header>

      <section aria-label="Next action" className="pb-6">
        {s.status === 'cancelled' ? (
          <>
            <p className="text-caption font-semibold uppercase tracking-[0.08em] text-muted">Status</p>
            <p className="mt-2 text-[24px] leading-8 font-semibold">Cancelled · no reminders pending</p>
            <p className="mt-1 text-support text-muted">Not included in your forecast. Its history stays below.</p>
          </>
        ) : lead ? (
          <>
            <p className="text-caption font-semibold uppercase tracking-[0.08em] text-muted">Next to act on</p>
            <p className={cx('mt-2 font-heading text-[24px] leading-8 font-bold tracking-[-0.01em] tabular-nums', lead.violet ? 'font-bold text-ink' : 'text-ink')}>{lead.title}</p>
            <p className="mt-1 text-support text-muted tabular-nums">{lead.sub}</p>
          </>
        ) : (
          <>
            <p className="text-caption font-semibold uppercase tracking-[0.08em] text-muted">Next to act on</p>
            <p className="mt-2 text-[20px] leading-7 font-semibold">No dates yet</p>
            <p className="mt-1 text-support text-muted">Add a charge date or cutoff so RenewCue can remind you.</p>
          </>
        )}
      </section>

      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {s.status !== 'cancelled' && (
          <Button variant="primary" className="col-span-2 sm:col-span-1" icon={<IconBell size={18} />} onClick={() => navigate({ name: 'reminder', id: s.id })}>
            Manage reminder
          </Button>
        )}
        <Button icon={<IconSpark size={18} />} onClick={() => openCue(s.id)} aria-label={`Ask Cue about ${s.name}`}>
          Ask Cue
        </Button>
        <Button icon={<IconPencil size={18} />} onClick={() => openSheet({ kind: 'edit', id: s.id })}>
          Edit
        </Button>
        {s.status !== 'cancelled' ? (
          <Button className="col-span-2 sm:col-span-1" icon={<IconExternal size={18} />} onClick={() => {
            if(settings.demoProfile) return setHandoff('confirm-open')
            try {
              if(!s.providerUrl) throw Error()
              const url=new URL(/^https?:\/\//i.test(s.providerUrl)?s.providerUrl:'https://'+s.providerUrl)
              if(url.protocol!=='https:'||url.username||url.password) throw Error()
              if(window.confirm('Open '+url.hostname+' to manage your subscription?')) window.open(url.href,'_blank','noopener,noreferrer')
            } catch {toast('Add a valid HTTPS provider address in Edit, or cancel through your app store.', 'neutral')}
          }}>
            Open provider
          </Button>
        ) : (
          <Button className="col-span-2 sm:col-span-1" icon={<IconRefresh size={18} />} onClick={() => updateService(s.id, { status: 'active' }, 'Tracking restarted')}>
            Track again
          </Button>
        )}
        {s.status === 'paused' && (
          <Button className="col-span-2 sm:col-span-1" icon={<IconPlay size={18} />} onClick={() => (updateService(s.id, { status: 'active' }, 'Reminders resumed'), toast(`Reminders resumed for ${s.name}`))}>
            Resume reminders
          </Button>
        )}
      </div>

      {s.status !== 'cancelled' && (
        <div className="bg-signature mt-8 rounded-[28px] p-3 sm:p-6">
          <RenewalSlip name={s.name} amount={amount ?? 'Price unknown'} amountHint={amount && s.frequency ? FREQ_LABEL[s.frequency].toLowerCase() : undefined} rows={slipRows} />
        </div>
      )}

      {s.status === 'active' && (
        <section className="mt-5 rounded-lg border border-line bg-white p-4 text-sm text-muted">
          <h2 className="mb-2">{s.plan === 'trial' ? 'Before your trial ends' : 'How to stop renewal'}</h2>
          {s.plan === 'trial' && !s.trialEnd && <p>Trial end unknown. Check your signup confirmation for the exact date.</p>}
          {s.plan === 'trial' && rem.state !== 'scheduled' && <p>No reminder scheduled. Check your dates and reminder settings.</p>}
          <p>{s.cutoff ? 'Cancel by ' + fmtDateVal(s.cutoff) + '.' : 'Confirm the cancellation deadline with your provider.'} Open subscriptions in the provider account or app store that billed you. Turn off renewal and save the confirmation before marking this service cancelled here.</p>
          <p className="mt-2">Stopping a payment mandate alone may leave the subscription active.</p>
          {!settings.demoProfile && <Button className="mt-3" onClick={()=>setHandoff('ask')}>Mark as cancelled in RenewCue</Button>}
        </section>
      )}

      <section aria-labelledby="facts" className="mt-10">
        <div id="facts">
          <SectionLabel>Details</SectionLabel>
        </div>
        <dl>
          <Fact label="Expected charge">{s.nextCharge ? `${amount ?? 'Amount unknown'} on ${fmtDateVal(s.nextCharge)}` : <span className="text-muted">Unknown</span>}</Fact>
          <Fact label="Price">{amount ? `${amount} (${s.currency})` : <span className="text-muted">Unknown</span>}</Fact>
          <Fact label="Billing frequency">{s.frequency ? FREQ_LABEL[s.frequency] : <span className="text-muted">Unknown</span>}</Fact>
          <Fact label="Source" sub={s.source.kind === 'email' ? `From ${s.source.sender} on ${fmtDay(s.source.received)}. Raw email discarded after parsing.` : undefined}>
            {s.source.kind === 'email' ? s.source.label : 'Entered manually'}
          </Fact>
          <Fact
            label="Next reminder"
            sub={
              rem.state === 'scheduled'
                ? `${rem.rule} · ${rem.channels.join(', ')}${rem.whatsapp ? ` · ${rem.language === 'hinglish' ? 'Hinglish' : 'English'}` : ''}`
                : undefined
            }
          >
            {rem.state === 'scheduled' ? (
              <span className="font-medium">{rem.when}</span>
            ) : (
              <span className="text-muted">
                {
                  {
                    paused: 'Paused · the subscription may still charge',
                    cancelled: 'None · pending reminders cleared',
                    noDate: 'None · add a date to schedule one',
                    noChannel: 'None · all reminder channels are off',
                    passed: 'None · the date has passed',
                  }[rem.state]
                }
              </span>
            )}
          </Fact>
          {rem.state === 'scheduled' && !rem.whatsapp && (
            <Fact label="WhatsApp">
              <span className="text-muted">
                {!settings.channels.whatsapp ? 'Off in Settings · email and in-app still on' : 'No WhatsApp reminder yet'}
              </span>
            </Fact>
          )}
        </dl>
      </section>

      {!settings.demoProfile && <Button variant="quiet" className="text-error" onClick={async () => {
        if (window.confirm('Delete this tracking record and its history? Your provider subscription will continue.') && await upsertService(s, true)) navigate({ name: 'services' })
      }}>Delete tracking record</Button>}
      {s.history.some(h => h.text.startsWith('Price changed from ')) && (
        <section className="mt-8">
          <SectionLabel>Price history</SectionLabel>
          {s.history.filter(h => h.text.startsWith('Price changed from ')).map(h => (
            <p key={h.id} className="mt-2 text-sm text-muted">{h.at} · {h.text}</p>
          ))}
        </section>
      )}
      <section aria-labelledby="history" className="mt-10">
        <div id="history">
          <SectionLabel>Recent changes</SectionLabel>
        </div>
        <ol className="text-support">
          {s.history.slice(0, 6).map((h) => (
            <li key={h.id} className="grid grid-cols-[64px_1fr] gap-4 border-b border-line py-2.5 tabular-nums">
              <span className="text-muted">{fmtDay(h.at)}</span>
              <span className="text-ink">{h.text}</span>
            </li>
          ))}
        </ol>
      </section>

      <Dialog
        open={handoff === 'confirm-open'}
        onClose={() => setHandoff('idle')}
        title={`Open ${host}?`}
        description={`You’ll manage or cancel ${s.name} on the provider’s site. RenewCue keeps tracking while you’re away and checks in when you return.`}
        footer={
          <>
            <Button onClick={() => setHandoff('idle')}>Not now</Button>
            <Button variant="primary" icon={<IconExternal size={18} />} onClick={() => setHandoff('away')}>
              Open provider demo
            </Button>
          </>
        }
      />
      <ProviderPage open={handoff === 'away'} host={s.providerUrl || host} name={s.name} onReturn={() => setHandoff('ask')} />
      <Dialog
        open={handoff === 'ask'}
        onClose={keepTracking}
        title={`Have you cancelled ${s.name}?`}
        description={`Only choose Yes if the provider confirmed it. RenewCue will move ${s.name} to Cancelled, take it out of your forecast and clear pending reminders.`}
        footer={
          <>
            <Button onClick={keepTracking}>Keep tracking</Button>
            <Button variant="primary" onClick={markCancelled}>
              Yes, mark cancelled
            </Button>
          </>
        }
      />
    </article>
  )
}

/** Simulated provider site so the handoff works without leaving the prototype. */
function ProviderPage({ open, host, name, onReturn }: { open: boolean; host: string; name: string; onReturn: () => void }) {
  const ref = useModal(open, onReturn)
  const btn = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (open) setTimeout(() => btn.current?.focus(), 50)
  }, [open])
  return (
    <dialog ref={ref} aria-label={`${host}, simulated provider site`} className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-[#f4f4f5] p-0">
      {open && (
        <div className="flex h-full flex-col">
          <div className="flex items-center gap-3 border-b border-[#dcdce0] bg-white px-4 py-2">
            <div className="flex min-h-9 flex-1 items-center truncate rounded-md bg-[#f0f0f2] px-3 text-support text-[#55555c]">https://{host}</div>
            <span className="hidden text-caption text-[#77777f] sm:inline">Provider demo</span>
          </div>
          <div className="flex flex-1 items-start justify-center overflow-auto p-6">
            <div className="mt-8 w-full max-w-[440px] rounded-md bg-white p-6 shadow-sm">
              <p className="text-caption uppercase tracking-wider text-[#77777f]">Account · Billing</p>
              <h2 className="mt-2 text-[20px] font-semibold text-[#1f1f23]">{name} plan</h2>
              <p className="mt-2 text-support text-[#55555c]">This stands in for the provider’s page. Cancellation happens with the provider, never inside RenewCue.</p>
              <div className="mt-4 min-h-11 rounded-md border border-[#dcdce0] px-3 py-3 text-support text-[#1f1f23]">Cancel subscription (demo)</div>
            </div>
          </div>
          <div className="border-t border-line bg-surface px-4 py-3 pb-[max(12px,env(safe-area-inset-bottom))]">
            <div className="mx-auto flex max-w-[760px] flex-wrap items-center justify-between gap-3">
              <p className="text-support text-muted">You’re on {host.split('/')[0]}. RenewCue is still tracking {name}.</p>
              <Button ref={btn} variant="primary" className="w-full sm:w-auto" icon={<IconArrowLeft size={18} />} onClick={onReturn}>
                Return to RenewCue
              </Button>
            </div>
          </div>
        </div>
      )}
    </dialog>
  )
}
