import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store'
import { fmtShortVal, fmtTime, tzAbbr } from '../lib/dates'
import { ANCHOR_LABEL, anchorOf, leadLabel, messageFor, reminderFor, sendTimeFor } from '../lib/reminders'
import { suggestedLead } from '../lib/cue'
import type { Language, LeadDays } from '../lib/types'
import { CueMark } from '../components/brand'
import { MessagePreview } from '../components/MessagePreview'
import { Button, Choice, Notice, Segmented, Select, cx } from '../components/ui'
import { IconArrowLeft, IconPause, IconPlay } from '../components/icons'
import { WhatsAppSetup } from './WhatsAppSetup'
import { maskPhone } from '../lib/reminders'

type Draft = { lead: LeadDays; language: Language; sendTime: string; scope: 'service' | 'default' }
// Choices survive navigating away and back.
const drafts = new Map<string, Draft>()

const TIMES = ['08:00', '09:00', '12:00', '18:00', '20:00']

export function ReminderScreen({ id }: { id: string }) {
  const { services, settings, navigate, saveReminder, updateSettings, updateService, toast } = useStore()
  const s = services.find((x) => x.id === id)
  const [saved, setSaved] = useState(false)
  const [setup, setSetup] = useState(false)
  const announce = useRef<HTMLDivElement>(null)

  const initial = (): Draft => {
    const existing = drafts.get(id)
    if (existing) return existing
    const effective = s ? s.leadDays ?? settings.defaultLead : 1
    const ok = s && sendTimeFor(s, effective, settings) && !sendTimeFor(s, effective, settings)!.elapsed
    return {
      lead: ok ? effective : (s && suggestedLead(s, settings)) || 1,
      language: s?.language ?? settings.language,
      sendTime: s?.sendTime ?? '09:00',
      scope: 'service',
    }
  }
  const [d, setD] = useState<Draft>(initial)
  useEffect(() => {
    drafts.set(id, d)
  }, [id, d])

  const [sendingBusy,setSendingBusy]=useState(false)
  if (!s) return null
  const anchor = anchorOf(s)
  const dateOnly = !!anchor && !anchor.value.time
  const opt = sendTimeFor(s, d.lead, settings, d.sendTime)
  const waReady = settings.channels.whatsapp && !!settings.phone?.verified
  const current = reminderFor(s, settings)

  const confirm = async () => {
    if (!opt || opt.elapsed) return
    if (!settings.phone?.verified || !settings.channels.whatsapp) {
      if(!settings.demoProfile){ navigate({name:'settings'});return }
      setSetup(true)
      return
    }
    if(!settings.demoProfile){
      if(sendingBusy)return
      setSendingBusy(true)
      try{if(await updateService(s.id,{whatsapp:true,leadDays:d.lead,sendTime:d.sendTime,language:d.language,status:'active'},'WhatsApp reminder requested'))setSaved(true);else toast('Could not save reminder.','neutral')}finally{setSendingBusy(false)}
      return
    }
    doSave()
  }
  const doSave = () => {
    saveReminder(
      s.id,
      { leadDays: d.lead, language: d.language, sendTime: d.sendTime, scope: d.scope },
      `WhatsApp reminder confirmed · ${opt!.short} · ${d.language === 'hinglish' ? 'Hinglish' : 'English'}${d.scope === 'default' ? ' · set as default' : ''}`,
    )
    if (s.status === 'paused') updateService(s.id, { status: 'active' })
    setSaved(true)
    window.scrollTo({ top: 0 })
    setTimeout(() => announce.current?.focus(), 50)
  }

  const back = () => navigate({ name: 'detail', id: s.id })

  if (saved && opt) {
    return (
      <div className="pb-10 pt-4 lg:pt-10">
        <div ref={announce} tabIndex={-1} role="status" className="outline-none">
          <div className="cue-halo flex flex-col items-center rounded-[28px] px-6 py-10 text-center">
            <CueMark size={96} ring turns={[30, 60, 0]} />
            <h1 className="mt-5 font-serif text-[34px] leading-[42px]">
              Reminder <em className="not-italic">saved.</em>
            </h1>
            <p className="mt-2 text-muted">WhatsApp reminder for {s.name}</p>
            <p className="mt-4 font-heading text-[26px] leading-8 font-bold tabular-nums text-title">{opt.short}</p>
            <p className="mt-1 text-support text-muted">
              {leadLabel(d.lead)} {anchor ? ANCHOR_LABEL[anchor.kind] : ''} · {d.language === 'hinglish' ? 'Hinglish' : 'English'}
              {d.scope === 'default' && ' · also your default'}
            </p>
          </div>
        </div>
        <div className="mt-6">
          <MessagePreview text={messageFor(s, settings.name, d.language)} language={d.language === 'hinglish' ? 'Hinglish' : 'English'} sendLabel={opt.when} />
        </div>
        <p className="mt-3 text-center text-support font-medium text-ink">Demo reminder · delivery is simulated and no WhatsApp message will be sent.</p>
        <div className="mt-8 flex flex-col gap-2 sm:flex-row">
          <Button variant="primary" className="sm:flex-1" onClick={back}>
            Back to {s.name}
          </Button>
          <Button onClick={() => setSaved(false)}>Edit reminder</Button>
        </div>
      </div>
    )
  }

  return (
    <div className="pb-40 lg:pb-16">
      <div className="pt-3 lg:pt-10">
        <button
          type="button"
          onClick={back}
          className="-ml-2 inline-flex min-h-11 max-w-full items-center gap-1 rounded-lg px-2 text-[16px] font-medium text-ink hover:bg-lavender/60"
        >
          <IconArrowLeft size={20} className="shrink-0" />
          <span className="truncate">{s.name}</span>
        </button>
      </div>

      <header className="pb-6 pt-3">
        <h1 className="font-serif text-heading">
          When should we <em className="not-italic">remind you?</em>
        </h1>
        <p className="mt-2 text-support text-muted tabular-nums">
          {s.name} · {s.cutoff ? `Cancel by ${fmtShortVal(s.cutoff)}` : s.nextCharge ? `Next charge ${fmtShortVal(s.nextCharge)} · cutoff unknown` : 'No dates yet'}
        </p>
      </header>

      {!anchor ? (
        <Notice tone="caution" title="Add a date first">
          This service has no charge date or cutoff, so there’s nothing to time a reminder against.
        </Notice>
      ) : (
        <div className="space-y-8">
          <fieldset>
            <legend className="mb-1 text-[16px] font-semibold">Timing</legend>
            <p className="mb-3 text-support text-muted">{anchor.kind === 'cutoff' ? 'Before the cancellation cutoff' : 'Before next charge'}</p>
            <div className="grid gap-2">
              {([7, 3, 1] as LeadDays[]).map((n) => {
                const t = sendTimeFor(s, n, settings, d.sendTime)!
                return (
                  <Choice
                    key={n}
                    name="lead"
                    checked={d.lead === n}
                    disabled={t.elapsed}
                    onChange={() => setD({ ...d, lead: n })}
                    label={
                      <span className="flex flex-wrap justify-between gap-x-3">
                        <span>{leadLabel(n)}</span>
                        <span className={cx('tabular-nums', t.elapsed ? 'text-faint line-through' : 'text-muted')}>{t.short}</span>
                      </span>
                    }
                    description={t.elapsed ? 'Already passed. Choose a shorter lead time.' : undefined}
                  />
                )
              })}
            </div>
          </fieldset>

          {dateOnly && (
            <div>
              <label htmlFor="rem-time" className="mb-1 block text-[16px] font-semibold">
                Time of day
              </label>
              <p id="rem-time-hint" className="mb-3 text-support text-muted">
                The billing time isn’t known, so choose when the message arrives ({tzAbbr(settings.timezone)}).
              </p>
              <Select id="rem-time" aria-describedby="rem-time-hint" value={d.sendTime} onChange={(e) => setD({ ...d, sendTime: e.target.value })}>
                {TIMES.map((t) => (
                  <option key={t} value={t}>
                    {fmtTime(t)} {tzAbbr(settings.timezone)}
                  </option>
                ))}
              </Select>
            </div>
          )}

          <div>
            <p className="mb-3 text-[16px] font-semibold">Language</p>
            <Segmented
              label="Message language"
              value={d.language}
              onChange={(v) => setD({ ...d, language: v })}
              options={[
                { value: 'english', label: 'English' },
                { value: 'hinglish', label: 'Hinglish' },
              ]}
            />
          </div>

          <fieldset>
            <legend className="mb-3 text-[16px] font-semibold">Apply to</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              <Choice name="scope" checked={d.scope === 'service'} onChange={() => setD({ ...d, scope: 'service' })} label={`Just ${s.name}`} description="Other services keep their settings" />
              {settings.demoProfile && <Choice
                name="scope"
                checked={d.scope === 'default'}
                onChange={() => setD({ ...d, scope: 'default' })}
                label="Default for future services"
                description={`${leadLabel(d.lead)}, in ${d.language === 'hinglish' ? 'Hinglish' : 'English'}`}
              />}
            </div>
          </fieldset>

          <div>
            <p className="mb-3 text-[16px] font-semibold">Preview</p>
            <div className="bg-signature rounded-[24px] p-3 sm:p-5">
              <MessagePreview text={messageFor(s, settings.name, d.language)} language={d.language === 'hinglish' ? 'Hinglish' : 'English'} sendLabel={opt && !opt.elapsed ? opt.when : undefined} />
            </div>
            <p className="mt-2 text-support text-muted">
              {waReady
                ? `${settings.demoProfile ? 'Demo profile · pre-verified number ' : 'Sends to '}${maskPhone(settings.phone)}`
                : 'WhatsApp isn’t set up yet. You’ll verify your number when you confirm.'}
            </p>
          </div>

          <div className="border-t border-line pt-6">
            {s.status === 'paused' ? (
              <>
                <Button variant="link" icon={<IconPlay size={16} />} onClick={() => (updateService(s.id, { status: 'active' }, 'Reminders resumed'), toast(`Reminders resumed for ${s.name}`))}>
                  Resume reminders
                </Button>
                <p className="mt-1 text-support text-muted">Reminders are paused. Confirming this reminder also resumes them.</p>
              </>
            ) : (
              <>
                <Button
                  variant="link"
                  icon={<IconPause size={16} />}
                  onClick={() => {
                    updateService(s.id, { status: 'paused' }, 'Reminders paused · subscription still active')
                    toast(`Reminders paused for ${s.name}. It isn’t cancelled.`)
                    back()
                  }}
                >
                  Pause all reminders for {s.name}
                </Button>
                <p className="mt-1 text-support text-muted">Pausing stops reminders. It doesn’t cancel the subscription, so charges may still happen.</p>
              </>
            )}
            {current.state === 'scheduled' && current.whatsapp && (
              <p className="mt-3 text-support text-muted tabular-nums">Current WhatsApp reminder: {current.short}</p>
            )}
          </div>
        </div>
      )}

      {/* Exact send time above the confirmation, kept in thumb reach */}
      {anchor && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface pb-[max(12px,env(safe-area-inset-bottom))] lg:sticky lg:-mx-0 lg:mt-8 lg:rounded-[20px] lg:border lg:pb-0">
          <div className="mx-auto max-w-[760px] px-4 pt-3 sm:px-8 lg:px-5 lg:py-4">
            <p className="text-support tabular-nums" aria-live="polite">
              {opt && !opt.elapsed ? (
                <>
                  <span className="text-muted">Sends </span>
                  <span className="font-semibold text-ink">{opt.when}</span>
                  <span className="text-muted"> · {settings.timezone}</span>
                </>
              ) : (
                <span className="text-error">That time has passed. Choose another.</span>
              )}
            </p>
            {settings.channels.inApp && s.status==='active' && <Button block disabled={sendingBusy||!opt||opt.elapsed||d.scope==='default'} onClick={async()=>{
              setSendingBusy(true)
              try{if(await updateService(s.id,{leadDays:d.lead,sendTime:d.sendTime,language:d.language,whatsapp:false},'In-app reminder only')){toast('In-app reminder saved');back()}}
              finally{setSendingBusy(false)}
            }}>Save in-app only</Button>}
            <Button variant="primary" block className="mt-2 min-h-12" disabled={import.meta.env.VITE_WHATSAPP_READY!=="true" || sendingBusy || (!settings.demoProfile && (import.meta.env.VITE_WHATSAPP_READY!=='true'||s.status==='cancelled'||d.scope==='default')) || !opt || opt.elapsed} onClick={confirm}>
              {import.meta.env.VITE_WHATSAPP_READY!=='true'?'WhatsApp disabled':!settings.demoProfile ? import.meta.env.VITE_WHATSAPP_READY!=='true'?'WhatsApp unavailable':d.scope==='default'?'Select this service only':waReady?'Confirm WhatsApp reminder':'Verify in Settings' : waReady ? 'Confirm demo reminder' : 'Verify WhatsApp and confirm'}
            </Button>
          </div>
        </div>
      )}

      <WhatsAppSetup
        open={setup && settings.demoProfile}
        settings={{ ...settings, language: d.language }}
        onClose={() => setSetup(false)}
        onVerified={(phone) => {
          updateSettings({ phone: { ...phone, verified: true }, channels: { ...settings.channels, whatsapp: true } })
          toast(`WhatsApp verified · ${maskPhone(phone)}`)
        }}
        onDone={() => {
          setSetup(false)
          doSave()
        }}
      />
    </div>
  )
}
