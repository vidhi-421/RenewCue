import { useRef, useState, type ReactNode } from 'react'
import { useStore } from '../store'
import { fmtDay, fmtDowDay } from '../lib/dates'
import { reminderFor } from '../lib/reminders'
import type { Service } from '../lib/types'
import { BasisTag, Button, Choice, Dialog, Notice, SectionLabel } from '../components/ui'
import { IconArrowLeft, IconBell, IconShield } from '../components/icons'

function Highlight({ text, marks, active, pulse }: { text: string; marks: string[]; active?: string | null; pulse?: number }) {
  if (!marks.length) return <>{text}</>
  const re = new RegExp(`(${marks.map((m) => m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'g')
  const parts: ReactNode[] = text.split(re).map((p, i) =>
    marks.includes(p) ? (
      <mark
        key={p === active ? `${i}-${pulse}` : i}
        className={`rounded-sm px-0.5 font-semibold text-ink ${p === active ? 'src-flash bg-baby ring-2 ring-pink' : 'bg-lavender-strong'}`}
      >
        {p}
      </mark>
    ) : (
      p
    ),
  )
  return <>{parts}</>
}

export function EmailReviewScreen({ id }: { id: string }) {
  const { reviews, settings, confirmReview, dismissReview, navigate, toast } = useStore()
  const r = reviews.find((x) => x.id === id)
  const [charge, setCharge] = useState<string | null>(null)
  const [cutoff, setCutoff] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [dismissOpen, setDismissOpen] = useState(false)
  const [pulse, setPulse] = useState(0)
  const errRef = useRef<HTMLDivElement>(null)

  if (!r) {
    return (
      <div className="py-16">
        <h1 className="text-heading font-bold">Nothing to review</h1>
        <p className="mt-2 text-muted">This email has already been confirmed or dismissed.</p>
        <Button className="mt-4" onClick={() => navigate({ name: 'upcoming' })}>
          Back to Upcoming
        </Button>
      </div>
    )
  }

  const multiple = r.chargeChoices.length > 1
  const chosenCharge = charge ?? (multiple ? null : r.chargeChoices[0]?.date ?? null)

  const preview: Service | null = chosenCharge
    ? {
        id: 'p',
        name: r.name,
        plan: r.plan,
        amount: r.amount,
        currency: r.currency,
        frequency: r.frequency,
        trialEnd: null,
        nextCharge: { date: chosenCharge, time: null, tz: settings.timezone },
        cutoff: cutoff ? { date: cutoff, time: null, tz: settings.timezone } : null,
        status: 'active',
        providerUrl: '',
        source: { kind: 'manual' },
        leadDays: null,
        language: null,
        sendTime: '09:00',
        whatsapp: false,
        history: [],
      }
    : null
  const rem = preview ? reminderFor(preview, settings) : null

  const confirm = async () => {
    if (!chosenCharge) {
      setError('Choose which date is the next charge.')
      requestAnimationFrame(() => errRef.current?.focus())
      return
    }
    const newId = await confirmReview(r.id, { nextCharge: chosenCharge, cutoff })
    if (!newId) return
    const left = reviews.length - 1
    navigate({ name: 'detail', id: newId, from: 'upcoming' })
    toast(`${r.name} added with next charge ${fmtDay(chosenCharge)} · ${left === 0 ? 'no emails left to review' : `${left} left to review`}`)
  }

  return (
    <article>
      <div className="pt-4 lg:pt-10">
        <button
          type="button"
          onClick={() => navigate({ name: 'upcoming' })}
          className="-ml-2 inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-support font-medium text-muted hover:bg-lavender/60 hover:text-ink"
        >
          <IconArrowLeft size={18} /> Upcoming
        </button>
      </div>
      <header className="pb-6 pt-2">
        <p className="text-caption font-semibold uppercase tracking-[0.08em] text-muted">Review imported email</p>
        <h1 className="mt-1 font-serif text-heading">{r.name}</h1>
        <p className="mt-1 text-support text-muted tabular-nums">
          From {r.sender} · received {fmtDay(r.received)}
        </p>
      </header>

      <p className="mb-8 flex gap-2 text-support text-muted">
        <IconShield size={18} className="mt-0.5 shrink-0 text-primary" />
        The raw email was discarded after parsing. Only the extracted details and the short excerpt below are kept until you confirm or dismiss.
      </p>

      <section aria-labelledby="extracted">
        <div id="extracted">
          <SectionLabel>Extracted details</SectionLabel>
        </div>
        <dl>
          {r.fields.map((f) => (
            <div key={f.key} className="grid grid-cols-[1fr_auto] items-start gap-x-4 gap-y-0.5 border-b border-line py-3 sm:grid-cols-[180px_1fr_auto]">
              <dt className="text-support text-muted">{f.label}</dt>
              <dd className="col-start-1 row-start-2 min-w-0 tabular-nums sm:col-start-2 sm:row-start-1">
                <span className="text-[15px] text-ink">{f.value}</span>
                {f.note && <span className="block text-support text-muted">{f.note}</span>}
                {f.excerpt && <span className="mt-1 block border-l-2 border-pink pl-2 text-support text-muted">“{f.excerpt}”</span>}
              </dd>
              <dd className="col-start-2 row-span-2 row-start-1 sm:col-start-3 sm:row-span-1">
                <BasisTag basis={f.basis} />
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="disputed" className="mt-10">
        <div id="disputed">
          <SectionLabel>Dates to confirm</SectionLabel>
        </div>

        <div className="grid gap-6 border-b border-line py-6 md:grid-cols-[1fr_260px]">
          <fieldset>
            <div className="mb-3 flex items-center justify-between gap-3">
              <legend className="text-[15px] font-semibold">Next charge</legend>
              <BasisTag basis={multiple ? (charge ? 'you' : 'review') : 'email'} />
            </div>
            {multiple && (
              <p className="mb-3 text-support text-muted">The email mentions two dates. Which one is the next billing date? The matching words light up in the email.</p>
            )}
            <div ref={errRef} tabIndex={-1} className="grid gap-2 outline-none">
              {r.chargeChoices.map((c) => (
                <Choice
                  key={c.id}
                  name="charge"
                  checked={chosenCharge === c.date}
                  onChange={() => (setCharge(c.date), setError(null), setPulse((n) => n + 1))}
                  label={fmtDowDay(c.date)}
                  description={c.label}
                />
              ))}
              {r.chargeChoices.length === 0 && <p className="text-support text-muted">No billing date found. You can add it after confirming.</p>}
            </div>
            {error && (
              <div className="mt-3">
                <Notice tone="error" title={error} />
              </div>
            )}
          </fieldset>
          <aside aria-label="Excerpt from the email" className="md:pt-9">
            <p className="mb-2 text-caption font-semibold uppercase tracking-[0.08em] text-muted">From the email</p>
            <blockquote className="border-l-2 border-primary pl-3 text-[15px] leading-[22px] text-ink">
              “<Highlight text={r.excerpt} marks={r.highlights} active={chosenCharge ? fmtDay(chosenCharge) : null} pulse={pulse} />”
            </blockquote>
          </aside>
        </div>

        <fieldset className="border-b border-line py-6">
          <div className="mb-3 flex items-center justify-between gap-3">
            <legend className="text-[15px] font-semibold">Cancellation cutoff</legend>
            <BasisTag basis={cutoff ? 'you' : 'review'} />
          </div>
          <p className="mb-3 text-support text-muted">
            The email doesn’t state a cancellation cutoff. “Access ends” isn’t always the last day to cancel, so RenewCue leaves it unknown unless you choose otherwise.
          </p>
          <div className="grid gap-2">
            <Choice name="cutoff" checked={cutoff === null} onChange={() => setCutoff(null)} label="Unknown" description="Reminders are timed before the next charge" />
            {r.cutoffChoices.map((c) => (
              <Choice key={c.id} name="cutoff" checked={cutoff === c.date} onChange={() => setCutoff(c.date)} label={fmtDowDay(c.date)} description={c.label} />
            ))}
          </div>
        </fieldset>

        <div className="mt-6 flex gap-3 rounded-lg border border-line bg-surface px-4 py-3 text-support tabular-nums">
          <IconBell size={18} className="mt-0.5 shrink-0 text-primary" />
          {rem?.state === 'scheduled' ? (
            <div>
              <div className="font-medium">Reminder · {rem.when}</div>
              <div className="text-muted">
                {rem.rule} · <BasisTag basis="calculated" />
              </div>
            </div>
          ) : (
            <div className="text-muted">Choose the next charge to see when the reminder will be sent.</div>
          )}
        </div>
      </section>

      <div className="mt-8 flex flex-col-reverse gap-2 sm:flex-row">
        <Button onClick={() => setDismissOpen(true)}>Dismiss</Button>
        <Button variant="primary" onClick={confirm}>
          Confirm details
        </Button>
      </div>

      <Dialog
        open={dismissOpen}
        onClose={() => setDismissOpen(false)}
        title="Dismiss this email?"
        description={`RenewCue won’t track ${r.name} and the extracted details will be deleted. You can always add it manually later.`}
        footer={
          <>
            <Button onClick={() => setDismissOpen(false)}>Keep reviewing</Button>
            <Button
              variant="primary"
              onClick={() => {
                dismissReview(r.id)
                navigate({ name: 'upcoming' })
                toast('Email dismissed. Nothing was added.', 'neutral')
              }}
            >
              Dismiss email
            </Button>
          </>
        }
      />
    </article>
  )
}
