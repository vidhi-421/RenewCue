import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { MONTHLY_FACTOR, fmtMoney } from '../lib/reminders'
import type { Currency, Status } from '../lib/types'
import { ServiceListRow } from '../components/ServiceRow'
import { Button, Input, PageHeader, Segmented, SectionLabel } from '../components/ui'
import { IconChevronRight, IconMail, IconPlus, IconSearch, IconX } from '../components/icons'
import { fmtDay } from '../lib/dates'

const EMPTY_COPY: Record<Status, { title: string; body: string }> = {
  active: { title: 'No active services', body: 'Add a subscription or free trial and RenewCue will track its dates.' },
  paused: {
    title: 'No paused services',
    body: 'Pausing a service stops its reminders while RenewCue keeps its dates. Pause from a service’s detail page.',
  },
  cancelled: {
    title: 'Nothing cancelled yet',
    body: 'After you cancel with a provider, mark it cancelled on the service’s page so reminders stop.',
  },
}

export function AllServices({ initialFilter }: { initialFilter?: Status }) {
  const { services, reviews, navigate, openSheet } = useStore()
  const [filter, setFilter] = useState<Status>(initialFilter ?? 'active')
  const [q, setQ] = useState('')

  const counts = useMemo(
    () => ({
      active: services.filter((s) => s.status === 'active').length,
      paused: services.filter((s) => s.status === 'paused').length,
      cancelled: services.filter((s) => s.status === 'cancelled').length,
    }),
    [services],
  )

  const query = q.trim().toLowerCase()
  const matches = (name: string) => !query || name.toLowerCase().includes(query)
  const visible = services.filter((s) => s.status === filter && matches(s.name)).sort((a, b) => a.name.localeCompare(b.name))
  const elsewhere = query ? services.filter((s) => s.status !== filter && matches(s.name)) : []

  // Recurring spend: monthly equivalent of active + paused services, grouped by currency.
  const spend = useMemo(() => {
    const byCur = new Map<Currency, { total: number; count: number }>()
    const unknown: string[] = []
    for (const s of services) {
      if (s.status === 'cancelled') continue
      if (s.amount == null || !s.frequency) {
        unknown.push(s.name)
        continue
      }
      const cur = byCur.get(s.currency) ?? { total: 0, count: 0 }
      cur.total += s.amount * MONTHLY_FACTOR[s.frequency]
      cur.count++
      byCur.set(s.currency, cur)
    }
    return { byCur: [...byCur], unknown }
  }, [services])

  return (
    <>
      <PageHeader
        title="All services"
        sub={`${services.length} tracked`}
        action={
          <Button variant="primary" icon={<IconPlus size={18} />} onClick={() => openSheet({ kind: 'add', tab: 'manual' })}>
            Add service
          </Button>
        }
      />

      {reviews.length > 0 && (
        <section className="mb-10" aria-labelledby="needs-review">
          <div id="needs-review">
            <SectionLabel count={reviews.length}>Needs review</SectionLabel>
          </div>
          <ul>
            {reviews.map((r) => (
              <li key={r.id} className="border-b border-line">
                <button
                  type="button"
                  onClick={() => navigate({ name: 'review', id: r.id })}
                  className="group flex w-full items-center gap-4 py-4 text-left hover:bg-lavender/35 sm:-mx-2 sm:w-[calc(100%+16px)] sm:px-2"
                >
                  <IconMail className="shrink-0 text-caution" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-heading text-service font-semibold">{r.name}</span>
                    <span className="block text-support text-muted tabular-nums">
                      Imported email from {r.sender} · {fmtDay(r.received)} · dates need a check
                    </span>
                  </span>
                  <span className="hidden text-support font-medium text-primary sm:inline">Review</span>
                  <IconChevronRight className="text-faint group-hover:text-primary" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="spend" className="mb-10">
        <div id="spend">
          <SectionLabel>Recurring spend · monthly equivalent</SectionLabel>
        </div>
        <dl className="divide-y divide-line">
          {spend.byCur.map(([cur, v]) => (
            <div key={cur} className="flex items-baseline justify-between gap-4 py-3 tabular-nums">
              <dt className="text-support text-muted">
                {cur} · {v.count} {v.count === 1 ? 'service' : 'services'}
              </dt>
              <dd className="font-heading text-service font-bold text-title">{fmtMoney(Math.round(v.total * 100) / 100, cur)} / month</dd>
            </div>
          ))}
          {spend.unknown.length > 0 && (
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3">
              <dt className="text-support text-muted">Price unknown · not included</dt>
              <dd className="min-w-0 text-support text-ink sm:text-right">{spend.unknown.join(', ')}</dd>
            </div>
          )}
          {spend.byCur.length === 0 && spend.unknown.length === 0 && <p className="py-3 text-support text-muted">No recurring services yet.</p>}
        </dl>
        <p className="mt-2 text-caption text-muted">
          Totals are kept separate per currency. Yearly and weekly plans are converted to a monthly figure; trials count at their price after the trial.
        </p>
      </section>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <label htmlFor="svc-search" className="sr-only">
            Search services
          </label>
          <IconSearch size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <Input id="svc-search" type="search" placeholder="Search services" value={q} onChange={(e) => setQ(e.target.value)} className="pl-10 pr-10" />
          {q && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQ('')}
              className="absolute right-0 top-0 flex size-11 items-center justify-center text-muted hover:text-ink"
            >
              <IconX size={18} />
            </button>
          )}
        </div>
        <Segmented
          label="Filter by status"
          value={filter}
          onChange={setFilter}
          options={(['active', 'paused', 'cancelled'] as Status[]).map((s) => ({
            value: s,
            label: (
              <span className="tabular-nums">
                {s[0].toUpperCase() + s.slice(1)} <span className="font-normal text-muted">{counts[s]}</span>
              </span>
            ),
          }))}
        />
      </div>

      <p className="mt-3 text-support text-muted">
        {filter === 'active' && 'Being tracked with reminders on.'}
        {filter === 'paused' && 'Reminders are paused, but the subscription is still active and may charge.'}
        {filter === 'cancelled' && 'Cancelled with the provider. No reminders and not in your forecast.'}
      </p>

      <div className="mt-6 hidden grid-cols-[1fr_168px_120px_24px] gap-x-4 border-b border-ink/80 pb-2 text-caption font-semibold uppercase tracking-[0.08em] sm:grid">
        <span>Service</span>
        <span>Price · frequency</span>
        <span>Status</span>
        <span />
      </div>

      {visible.length > 0 ? (
        <ul className="border-t border-ink/80 sm:border-t-0">
          {visible.map((s) => (
            <ServiceListRow key={s.id} service={s} onOpen={() => navigate({ name: 'detail', id: s.id, from: 'services' })} />
          ))}
        </ul>
      ) : query ? (
        <div className="border-t border-ink/80 py-10 sm:border-t-0" role="status">
          <h2 className="font-heading text-service font-bold">No {filter} services match “{q.trim()}”</h2>
          {elsewhere.length > 0 ? (
            <p className="mt-1 text-muted">
              Found in other filters:{' '}
              {elsewhere.map((s, i) => (
                <span key={s.id}>
                  {i > 0 && ', '}
                  <button type="button" className="font-medium text-primary underline decoration-primary/30 underline-offset-4" onClick={() => setFilter(s.status)}>
                    {s.name} ({s.status})
                  </button>
                </span>
              ))}
            </p>
          ) : (
            <p className="mt-1 text-muted">Check the spelling, or add it if you haven’t tracked it yet.</p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={() => setQ('')}>Clear search</Button>
            {elsewhere.length === 0 && (
              <Button variant="quiet" icon={<IconPlus size={18} />} onClick={() => openSheet({ kind: 'add', tab: 'manual', prefillName: q.trim() })}>
                Add “{q.trim()}”
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="border-t border-ink/80 py-10 sm:border-t-0" role="status">
          <h2 className="font-heading text-service font-bold">{EMPTY_COPY[filter].title}</h2>
          <p className="mt-1 max-w-[480px] text-muted">{EMPTY_COPY[filter].body}</p>
          {filter === 'active' && (
            <div className="mt-4">
              <Button icon={<IconPlus size={18} />} onClick={() => openSheet({ kind: 'add', tab: 'manual' })}>
                Add service
              </Button>
            </div>
          )}
        </div>
      )}
      <p className="sr-only" aria-live="polite">
        {visible.length} {filter} services shown
      </p>
    </>
  )
}
