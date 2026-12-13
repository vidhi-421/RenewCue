import { priceChange } from '../lib/priceChange'
import { identifyBrand, searchBrands } from '../lib/brands'
import { payments } from '../lib/types'
import { ServiceLogo } from '../components/ServiceLogo'
import { useEffect, useRef, useState } from 'react'
import { event, useStore } from '../store'
import { TODAY, fmtDateVal, toMs } from '../lib/dates'
import { FREQ_LABEL, fmtMoney, priceLabel, reminderFor } from '../lib/reminders'
import type { Currency, DateVal, Frequency, Service } from '../lib/types'
import { parseEmail, type ParseResult } from '../lib/parser'
import { DESIGN_NOTES_EMAIL, DUPLICATE_EMAIL, UNRELATED_EMAIL } from '../lib/data'
import { DateField, emptyDate, type DateDraft } from '../components/DateField'
import { Button, Choice, Field, Input, Notice, Segmented, Select, Sheet, Spinner, cx } from '../components/ui'
import { IconBell, IconFile, IconShield, IconUpload } from '../components/icons'

type Draft = {
  name: string
  plan: 'trial' | 'paid'
  amount: string
  currency: Currency
  frequency: Frequency | '' | 'custom'
  intervalCount?: string
  intervalUnit?: 'days' | 'months'
  trialEnd: DateDraft
  nextCharge: DateDraft
  cutoff: DateDraft
  providerUrl: string
}
type Errors = Partial<Record<'name' | 'amount' | 'trialEnd' | 'nextCharge' | 'cutoff', string>>

const toDraft = (v: DateVal | null, tz: string): DateDraft => (v ? { unknown: false, date: v.date, time: v.time ?? '', tz: v.tz } : emptyDate(tz))
const fromDraft = (d: DateDraft): DateVal | null => (d.unknown || !d.date ? null : { date: d.date, time: d.time || null, tz: d.tz })

function draftFrom(s: Service | undefined, tz: string, name = ''): Draft {
  return {
    name: s?.name ?? name,
    plan: s?.plan ?? 'paid',
    amount: s?.amount != null ? String(s.amount) : '',
    currency: s?.currency ?? 'INR',
    frequency: s?.customInterval ? 'custom' : s?.frequency ?? '',
    intervalCount: String(s?.customInterval?.count ?? 1),
    intervalUnit: s?.customInterval?.unit ?? 'days',
    trialEnd: toDraft(s?.trialEnd ?? null, tz),
    nextCharge: toDraft(s?.nextCharge ?? null, tz),
    cutoff: toDraft(s?.cutoff ?? null, tz),
    providerUrl: s?.providerUrl ?? '',
  }
}

const STUDY_DESK_EXAMPLE = (tz: string): Draft => ({
  name: 'Study Desk',
  plan: 'trial',
  amount: '499',
  currency: 'INR',
  frequency: 'monthly',
  trialEnd: { unknown: false, date: '2026-11-20', time: '', tz },
  nextCharge: { unknown: false, date: '2026-11-20', time: '', tz },
  cutoff: { unknown: false, date: '2026-11-19', time: '17:00', tz: 'Asia/Kolkata' },
  providerUrl: 'studydesk.in/account',
})

export function ServiceSheet() {
  const { sheet, closeSheet, services, openCue } = useStore()
  const open = !!sheet
  const editing = sheet?.kind === 'edit' ? services.find((s) => s.id === sheet.id) : undefined
  const [tab, setTab] = useState<'manual' | 'import'>('manual')
  useEffect(() => {
    if (sheet?.kind === 'add') setTab(sheet.tab)
  }, [sheet])

  const title = editing ? `Edit ${editing.name}` : 'Add a service'
  return (
    <Sheet
      open={open}
      onClose={closeSheet}
      title={title}
      footer={
        <>
      <button className="mb-3 text-primary" onClick={()=>{closeSheet();openCue(services[0]?.id ?? "global")}}>Use CueVoice microphone</button>
          <Button onClick={closeSheet}>Cancel</Button>
          {tab === 'manual' || editing ? (
            <Button variant="primary" type="submit" form="service-form">
              {editing ? 'Save changes' : 'Save service'}
            </Button>
          ) : (
            <Button variant="primary" type="submit" form="import-form">
              Read email
            </Button>
          )}
        </>
      }
    >
      {!editing && (
        <div className="mb-6">
          <Segmented
            label="How to add"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'manual', label: 'Enter manually' },
              { value: 'import', label: 'Import an email' },
            ]}
          />
        </div>
      )}
      {open && (tab === 'manual' || editing) && (
        <ManualForm key={sheet?.kind === 'edit' ? sheet.id : 'new'} editing={editing} prefillName={sheet?.kind === 'add' ? sheet.prefillName : undefined} />
      )}
      {open && tab === 'import' && !editing && <ImportPane onManual={() => setTab('manual')} />}
    </Sheet>
  )
}

function ManualForm({ editing, prefillName }: { editing?: Service; prefillName?: string }) {
  const { settings, services, upsertService, navigate, toast } = useStore()
  const tz = settings.timezone
  const [d, setD] = useState<Draft>(() => draftFrom(editing, tz, prefillName))
  const [payment, setPayment] = useState<keyof typeof payments>(editing?.payment ?? 'unknown')
  const single = payment !== 'unknown' && payment !== 'recurring'
  const [searching, setSearching] = useState(false)
  const choices = searching ? searchBrands(d.name) : []
  const [customLogo, setCustomLogo] = useState(editing?.customLogo)
  const [logoError, setLogoError] = useState('')
  const [readingLogo, setReadingLogo] = useState(false)
  const [errors, setErrors] = useState<Errors>({})
  const summaryRef = useRef<HTMLDivElement>(null)
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }))

  const amountNum = d.amount.trim() === '' ? null : Number(d.amount.replace(/,/g, ''))
  const preview: Service = {
    ...(editing ?? ({} as Service)),
    id: editing?.id ?? 'draft',
    name: d.name || 'This service',
    plan: d.plan,
    amount: amountNum != null && !Number.isNaN(amountNum) ? amountNum : null,
    currency: d.currency,
    payment,
    frequency: single || d.frequency === 'custom' ? null : d.frequency || null,
    customInterval: !single && d.frequency === 'custom' ? {unit:d.intervalUnit ?? 'days',count:Number(d.intervalCount)} : undefined,
    trialEnd: d.plan === 'trial' ? fromDraft(d.trialEnd) : null,
    nextCharge: single ? null : fromDraft(d.nextCharge),
    cutoff: fromDraft(d.cutoff),
    status: editing?.status === 'cancelled' ? 'cancelled' : editing?.status ?? 'active',
    leadDays: editing?.leadDays ?? null,
    language: editing?.language ?? null,
    sendTime: editing?.sendTime ?? '09:00',
    whatsapp: editing?.whatsapp ?? false,
    providerUrl: d.providerUrl,
    customLogo,
    source: editing?.source ?? { kind: 'manual' },
    history: editing?.history ?? [],
  }
  const rem = reminderFor(preview, settings)

  const validate = (): Errors => {
    const e: Errors = {}
    if (!single && d.frequency === 'custom' && (!Number.isInteger(Number(d.intervalCount)) || Number(d.intervalCount) < 1 || Number(d.intervalCount) > 1200)) e.amount = 'Enter a whole billing interval from 1 to 1200.'
    const name = d.name.trim()
    if (!name) e.name = 'Enter the service name.'
    else if (services.some((s) => s.id !== editing?.id && s.name.toLowerCase() === name.toLowerCase()))
      e.name = `You already track a service called ${name}. Use a different name or edit the existing one.`
    if (d.amount.trim() && (amountNum == null || Number.isNaN(amountNum) || amountNum <= 0))
      e.amount = 'Enter an amount like 499, or leave it blank if you don’t know it.'
    for (const k of ['trialEnd', 'nextCharge', 'cutoff'] as const) {
      if (single && k === 'nextCharge') continue
      if (k === 'trialEnd' && d.plan !== 'trial') continue
      const v = d[k]
      if (!v.unknown && !v.date) e[k] = 'Choose a date, or tick Unknown.'
      else if (!v.unknown && v.date < TODAY && !editing) e[k] = 'This date has already passed. Check the year.'
    }
    const cut = fromDraft(d.cutoff)
    const next = preview.nextCharge
    if (!e.cutoff && cut && next && toMs(cut, tz) > toMs(next, tz))
      e.cutoff = 'The cutoff is after the next charge. Check the provider’s terms.'
    return e
  }

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault()
    if (readingLogo) return
    const e = validate()
    setErrors(e)
    if (Object.keys(e).length) {
      requestAnimationFrame(() => summaryRef.current?.focus())
      return
    }
    const name = d.name.trim()
    const id = editing?.id ?? `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`
    const history = editing ? [...diffHistory(editing, preview), ...editing.history] : [event('Added manually')]
    const svc: Service = { ...preview, id, name, history }
    const saved = await upsertService(svc)
    if (!saved) return
    navigate({ name: 'detail', id: saved, from: 'upcoming' })
    const r = reminderFor(svc, settings)
    toast(`${name} saved${r.state === 'scheduled' ? ` · reminder ${r.when}` : ''}`)
  }

  const errorList = Object.entries(errors).filter(([, v]) => v)
  const isEmpty = !d.name && !d.amount && d.nextCharge.unknown && d.cutoff.unknown

  return (
    <form id="service-form" noValidate onSubmit={submit} className="space-y-6">
      {errorList.length > 0 && (
        <div ref={summaryRef} tabIndex={-1} className="outline-none">
          <Notice tone="error" title={`Fix ${errorList.length} ${errorList.length === 1 ? 'thing' : 'things'} to save`}>
            Your entries are kept. {errorList.map(([, v]) => v).join(' ')}
          </Notice>
        </div>
      )}
      {!editing && isEmpty && (
        <p className="text-support text-muted">
          Demo shortcut:{' '}
          <button type="button" className="font-medium text-primary underline decoration-primary/30 underline-offset-4" onClick={() => setD(STUDY_DESK_EXAMPLE(tz))}>
            Fill with the Study Desk example
          </button>
        </p>
      )}

      <Field label="Service name" htmlFor="f-name" error={errors.name}>
        <Input id="f-name" value={d.name} invalid={!!errors.name} onFocus={() => setSearching(true)} onKeyDown={e => { if (e.key === 'Escape' && choices.length) { e.stopPropagation(); setSearching(false) } }} onChange={(e) => { setSearching(true); const name = e.target.value; setD(prev => ({ ...prev, name, providerUrl: prev.providerUrl === 'https://' + identifyBrand(prev.name)?.domain ? '' : prev.providerUrl })) }} autoComplete="off" placeholder="e.g. Study Desk" />
      </Field>
      {!!choices.length && <div aria-label="Matching services" role="group" className="max-h-56 overflow-auto rounded-lg border border-line">
        {choices.map(brand => <button key={brand.id} type="button" className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-lavender" onClick={() => {
          setD(prev => ({ ...prev, name: brand.name, providerUrl: brand.logo ? 'https://' + brand.domain : '' }))
          setSearching(false)
        }}>
          <ServiceLogo name={brand.name} providerUrl={brand.domain} />
          <span>{brand.name}<span className="block font-sans text-caption font-normal text-muted">{brand.category}</span></span>
        </button>)}
        <button type="button" className="w-full p-3 text-left text-support text-primary" onClick={() => setSearching(false)}>Keep custom name</button>
      </div>}
      <div className="flex items-center gap-3">
        <ServiceLogo name={d.name} providerUrl={d.providerUrl} customLogo={customLogo} />
        <div className="min-w-0">
          <label className="relative inline-block cursor-pointer rounded font-heading text-support font-semibold text-primary focus-within:outline-2">
            {readingLogo ? 'Reading logo…' : customLogo ? 'Replace logo' : 'Upload logo (optional)'}
            <input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" disabled={readingLogo}
              onChange={async e => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (!file) return
                setLogoError('')
                if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 2097152) {
                  setLogoError('Choose a PNG, JPG or WebP up to 2 MB.')
                  return
                }
                setReadingLogo(true)
                try {
                  const image = await createImageBitmap(file)
                  try {
                    const canvas = document.createElement('canvas')
                    const scale = Math.min(1, 144 / Math.max(image.width, image.height))
                    canvas.width = Math.max(1, Math.round(image.width * scale))
                    canvas.height = Math.max(1, Math.round(image.height * scale))
                    const context = canvas.getContext('2d')
                    if (!context) throw new Error()
                    context.drawImage(image, 0, 0, canvas.width, canvas.height)
                    setCustomLogo(canvas.toDataURL('image/png'))
                  } finally {
                    image.close()
                  }
                } catch {
                  setLogoError('This image could not be read. Choose another file.')
                } finally {
                  setReadingLogo(false)
                }
              }}
            />
          </label>
          {customLogo && <button type="button" disabled={readingLogo} className="ml-3 text-support text-muted" onClick={() => { setCustomLogo(undefined); setLogoError('') }}>Remove</button>}
          <p className="text-caption text-muted">PNG, JPG or WebP · up to 2 MB</p>
          {logoError && <p role="alert" className="text-caption text-error">{logoError}</p>}
        </div>
      </div>

      <Field label="Payment type" htmlFor="payment-type" hint="Confirm AutoPay from your billing agreement. A service name alone cannot establish it.">
        <Select id="payment-type" value={payment} onChange={e => setPayment(e.target.value as keyof typeof payments)}>
          {Object.entries(payments).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </Select>
      </Field>
      <fieldset>
        <legend className="mb-1.5 text-support font-medium">Plan</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Choice name="plan" checked={d.plan === 'trial'} onChange={() => set('plan', 'trial')} label="Free trial" description="Turns into a paid plan" />
          <Choice name="plan" checked={d.plan === 'paid'} onChange={() => set('plan', 'paid')} label="Paid plan" description="Already charging" />
        </div>
      </fieldset>

      <div className="grid grid-cols-[1fr_112px] gap-3 sm:grid-cols-[1fr_120px_1fr]">
        <Field label={d.plan === 'trial' ? 'Amount after trial' : 'Amount'} htmlFor="f-amt" error={errors.amount} optional>
          <Input id="f-amt" inputMode="decimal" value={d.amount} invalid={!!errors.amount} onChange={(e) => set('amount', e.target.value)} placeholder="499" />
        </Field>
        <Field label="Currency" htmlFor="f-cur">
          <Select id="f-cur" value={d.currency} onChange={(e) => set('currency', e.target.value as Currency)}>
            {(['INR', 'USD', 'EUR', 'GBP'] as Currency[]).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        </Field>
        <div className="col-span-2 sm:col-span-1">
          <Field label="Billing frequency" htmlFor="f-freq">
            <Select disabled={single} id="f-freq" value={single ? '' : d.frequency} onChange={(e) => set('frequency', e.target.value as Draft['frequency'])}>
              <option value="custom">Custom interval</option>
              {(Object.keys(FREQ_LABEL) as Frequency[]).map((f) => (
                <option key={f} value={f}>
                  {FREQ_LABEL[f]}
                </option>
              ))}
              <option value="">Unknown</option>
            </Select>
          </Field>
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="text-support font-semibold">Dates</h3>
        {!single && d.frequency === 'custom' && <div className="grid grid-cols-2 gap-3">
          <Field label="Repeat every" htmlFor="interval-count"><Input id="interval-count" type="number" min={1} max={1200} step={1} value={d.intervalCount ?? '1'} onChange={e=>set('intervalCount',e.target.value)} /></Field>
          <Field label="Interval unit" htmlFor="interval-unit"><Select id="interval-unit" value={d.intervalUnit ?? 'days'} onChange={e=>set('intervalUnit',e.target.value as 'days'|'months')}><option value="days">Days</option><option value="months">Months</option></Select></Field>
        </div>}
        {d.plan === 'trial' && <DateField label="Trial ends" value={d.trialEnd} onChange={(v) => set('trialEnd', v)} error={errors.trialEnd} />}
        {!single && <DateField label={d.plan === 'trial' ? 'First charge' : 'Next charge'} value={d.nextCharge} onChange={(v) => set('nextCharge', v)} error={errors.nextCharge} />}
        <DateField
          label="Cancellation cutoff"
          value={d.cutoff}
          onChange={(v) => set('cutoff', v)}
          error={errors.cutoff}
          hint="If unknown, reminders are timed before the next charge."
        />
      </div>

      <div
        aria-live="polite"
        className={cx('flex gap-3 rounded-lg border px-4 py-3', rem.state === 'scheduled' ? 'border-lavender-strong bg-lavender/60' : 'border-line bg-canvas')}
      >
        <IconBell size={18} className="mt-0.5 shrink-0 text-primary" />
        <div className="text-support tabular-nums">
          {rem.state === 'scheduled' ? (
            <>
              <div className="font-medium text-ink">Reminder · {rem.when}</div>
              <div className="text-muted">
                {rem.rule} · {rem.channels.join(', ')}
              </div>
            </>
          ) : (
            <div className="text-muted">
              {rem.state === 'noDate'
                ? 'Add a next charge or cutoff to schedule a reminder.'
                : rem.state === 'paused'
                  ? 'Reminders are paused for this service.'
                  : rem.state === 'cancelled'
                    ? 'This service is cancelled, so no reminders are sent.'
                    : 'No reminder will be scheduled.'}
            </div>
          )}
        </div>
      </div>

      <Field label="Provider website" htmlFor="f-url" optional hint="Used by Open provider. Tracking continues after you open it.">
        <Input id="f-url" value={d.providerUrl} onChange={(e) => set('providerUrl', e.target.value)} placeholder="studydesk.in/account" />
      </Field>
    </form>
  )
}

export function diffHistory(before: Service, after: Service) {
  const out = []
  const fmt = (v: DateVal | null) => (v ? fmtDateVal(v) : 'unknown')
  const pairs: [string, DateVal | null, DateVal | null][] = [
    ['Cancellation cutoff', before.cutoff, after.cutoff],
    [before.plan === 'trial' ? 'First charge' : 'Next charge', before.nextCharge, after.nextCharge],
    ['Trial end', before.trialEnd, after.trialEnd],
  ]
  for (const [label, a, b] of pairs) if (fmt(a) !== fmt(b)) out.push(event(`${label} changed from ${fmt(a)} to ${fmt(b)}`))
  if (priceLabel(before) !== priceLabel(after)) {
    const change = priceChange(before, after)
    const percent = change?.percent == null ? '' : ' (' + change.percent + '%)'
    const comparison = change ? ' · ' + change.direction + ' of ' + fmtMoney(change.amount, after.currency) + percent : ''
    out.push(event('Price changed from ' + priceLabel(before) + ' to ' + priceLabel(after) + comparison))
  }
  if (before.name !== after.name) out.push(event(`Renamed from ${before.name}`))
  if (!out.length) out.push(event('Edited'))
  return out
}

/* ---------- Import ---------- */
function ImportPane({ onManual }: { onManual: () => void }) {
  const { services, reviews, addReview, navigate, settings } = useStore()
  const [mode, setMode] = useState<'paste' | 'upload'>('paste')
  const [text, setText] = useState('')
  const [file, setFile] = useState<{ name: string; text: string } | null>(null)
  const [state, setState] = useState<'idle' | 'reading' | 'done'>('idle')
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<ParseResult | null>(null)

  const run = (ev: React.FormEvent) => {
    ev.preventDefault()
    const body = mode === 'paste' ? text : file?.text ?? ''
    if (!body.trim()) {
      setError(mode === 'paste' ? 'Paste the email text first.' : 'Choose an .eml file first.')
      return
    }
    setError(null)
    setState('reading')
    setResult(null)
    setTimeout(() => {
      const r = parseEmail(
        body,
        services.map((s) => s.name),
        reviews.map((x) => x.name),
      )
      if (r.kind === 'parsed') {
        addReview(r.review)
        navigate({ name: 'review', id: r.review.id })
        return
      }
      setResult(r)
      setState('done')
    }, 1400)
  }

  const dup = result?.kind === 'duplicate' ? result.name : null
  const dupService = dup ? services.find((s) => s.name === dup) : undefined
  const dupReview = dup ? reviews.find((r) => r.name === dup) : undefined

  if (state === 'reading') {
    return (
      <div role="status" className="flex flex-col items-start gap-4 py-12">
        <Spinner size={28} />
        <div>
          <p className="font-heading text-service font-semibold">Reading email…</p>
          <p className="mt-1 text-support text-muted">Looking for the service, price, billing dates and cutoff. The raw text is discarded once done.</p>
        </div>
      </div>
    )
  }

  return (
    <form id="import-form" noValidate onSubmit={run} className="space-y-6">
      <div className="flex gap-3 text-support text-muted">
        <IconShield size={18} className="mt-0.5 shrink-0 text-primary" />
        <p>
          RenewCue extracts the subscription details: service, price, billing cycle and dates. The raw email is discarded after parsing.
          Anything uncertain is marked for you to review.
        </p>
      </div>

      {result?.kind === 'duplicate' && (
        <div className="space-y-3">
          <Notice tone="caution" title={`You already have ${dup}`}>
            {dupReview ? 'An email for this service is waiting for review. Nothing new was added.' : 'This email matches a service you already track. Nothing new was added.'}
          </Notice>
          <Button
            variant="secondary"
            onClick={() => (dupService ? navigate({ name: 'detail', id: dupService.id, from: 'services' }) : dupReview && navigate({ name: 'review', id: dupReview.id }))}
          >
            {dupService ? `Open ${dup}` : `Review ${dup}`}
          </Button>
        </div>
      )}
      {result?.kind === 'unrelated' && (
        <div className="space-y-3">
          <Notice tone="caution" title="No subscription details found">
            This email doesn’t mention a plan, price or billing date. You can enter the service yourself.
          </Notice>
          <Button onClick={onManual}>Enter manually</Button>
        </div>
      )}

      <Segmented
        label="Email source"
        value={mode}
        onChange={(m) => {
          setMode(m)
          setError(null)
        }}
        options={[
          { value: 'paste', label: 'Paste email' },
          { value: 'upload', label: 'Upload .eml' },
        ]}
      />

      {mode === 'paste' ? (
        <div>
          <Field label="Email text" htmlFor="imp-text" error={error} hint="Include the From and Subject lines if you can.">
            <textarea
              id="imp-text"
              value={text}
              onChange={(e) => {
                setText(e.target.value)
                setResult(null)
              }}
              rows={9}
              aria-invalid={!!error || undefined}
              className={cx(
                'block w-full rounded-lg border bg-surface px-3 py-2.5 text-support text-ink placeholder:text-faint hover:border-muted focus:border-primary focus:outline-none focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-0',
                error ? 'border-error' : 'border-line-strong',
              )}
              placeholder={'From: …\nSubject: …\n\nPaste the full email here'}
            />
          </Field>
          <div className="mt-3 flex flex-wrap items-center gap-x-1 gap-y-0 text-support text-muted">
            <span className="mr-1">Try a sample:</span>
            {[
              ['Design Notes renewal', DESIGN_NOTES_EMAIL],
              ['Study Desk trial (already tracked)', DUPLICATE_EMAIL],
              ['Library newsletter', UNRELATED_EMAIL],
            ].map(([label, body]) => (
              <Button key={label} variant="quiet" size="sm" onClick={() => (setText(body), setResult(null), setError(null))}>
                {label}
              </Button>
            ))}
          </div>
        </div>
      ) : (
        <div>
          <label
            htmlFor="imp-file"
            className={cx(
              'flex min-h-[140px] cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-4 text-center hover:border-primary hover:bg-lavender/40',
              error ? 'border-error bg-error-bg/30' : 'border-line-strong bg-canvas',
            )}
          >
            {file ? <IconFile className="text-primary" /> : <IconUpload className="text-primary" />}
            <span className="text-[15px] font-medium text-ink">{file ? file.name : 'Choose an .eml file'}</span>
            <span className="text-support text-muted">{file ? 'Ready to read · choose again to replace' : 'Saved emails from Gmail, Outlook or Apple Mail'}</span>
          </label>
          <input
            id="imp-file"
            type="file"
            accept=".eml,message/rfc822,.txt"
            className="sr-only"
            onChange={async (e) => {
              const f = e.target.files?.[0]
              if (!f) return
              setFile({ name: f.name, text: await f.text() })
              setError(null)
              setResult(null)
            }}
          />
          {error && <p className="mt-1.5 text-support text-error">{error}</p>}
          <Button variant="link" size="sm" className="mt-3" onClick={() => setFile({ name: 'design-notes-renewal.eml', text: DESIGN_NOTES_EMAIL })}>
            Use a sample .eml file
          </Button>
        </div>
      )}

      <div className="border-t border-line pt-4">
        <p className="text-support font-medium text-ink">Gmail connection</p>
        <p className="mt-0.5 text-support text-muted">
          Optional test-account feature. {settings.mailbox.connected ? `Connected to ${settings.mailbox.address}.` : 'Not connected.'}{' '}
          <button type="button" className="font-medium text-primary underline decoration-primary/30 underline-offset-4" onClick={() => navigate({ name: 'settings', section: 'mailbox' })}>
            Manage in Settings
          </button>
        </p>
      </div>
    </form>
  )
}

