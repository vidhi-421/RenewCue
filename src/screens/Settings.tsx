import { useEffect, useMemo, useState } from 'react'
import { useStore } from '../store'
import { TIMEZONES, tzAbbr } from '../lib/dates'
import { leadLabel, messageFor, reminderFor } from '../lib/reminders'
import type { Language, LeadDays, Settings } from '../lib/types'
import { MessagePreview } from '../components/MessagePreview'
import { Button, Choice, Dialog, Field, Input, Notice, PageHeader, Segmented, Select, Switch, cx } from '../components/ui'
import { IconBell, IconLogout, IconMail, IconMessage, IconShield, IconTrash } from '../components/icons'
import { PrototypeLinks } from '../components/Nav'
import {phoneConsent} from '../lib/phone'
import { WhatsAppSetup } from './WhatsAppSetup'
import { maskPhone } from '../lib/reminders'

type Prefs = Pick<Settings, 'name' | 'timezone' | 'language' | 'defaultLead'>

function Section({ id, title, intro, children }: { id: string; title: string; intro?: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-20 border-t border-ink/80 py-8 sm:grid sm:grid-cols-[200px_1fr] sm:gap-8">
      <div className="mb-4 sm:mb-0">
        <h2 id={`${id}-h`} className="font-heading text-service font-bold">
          {title}
        </h2>
        {intro && <p className="mt-1 text-support text-muted">{intro}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  )
}

export function SettingsScreen({ section }: { section?: string }) {
  const store = useStore()
  const { settings, services, updateSettings, navigate, toast, signOut, deleteAccount, goLanding, resetSample, turnOffWhatsApp } = store
  const saved: Prefs = { name: settings.name, timezone: settings.timezone, language: settings.language, defaultLead: settings.defaultLead }
  const [p, setP] = useState<Prefs>(saved)
  const [nameError, setNameError] = useState<string | null>(null)
  const [waSetup, setWaSetup] = useState(false)
  const [disconnectOpen, setDisconnectOpen] = useState(false)
  const [connectOpen, setConnectOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteAck, setDeleteAck] = useState(false)
  const dirty = JSON.stringify(p) !== JSON.stringify(saved)

  useEffect(() => {
    if (section) setTimeout(() => document.getElementById(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80)
  }, [section])

  // Preview the next reminder using the unsaved draft.
  const draftSettings: Settings = { ...settings, ...p }
  const candidates = useMemo(
    () =>
      services
        .map((s) => ({ s, r: reminderFor(s, draftSettings) }))
        .filter((x) => x.r.state === 'scheduled')
        .sort((a, b) => (a.r.state === 'scheduled' && b.r.state === 'scheduled' ? a.r.ms - b.r.ms : 0)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [services, p, settings.channels, settings.phone],
  )
  const [previewId, setPreviewId] = useState<string | null>(null)
  const previewItem = candidates.find((c) => c.s.id === previewId) ?? candidates[0]
  const waOn = settings.channels.whatsapp && !!settings.phone?.verified

  const save = () => {
    if (!p.name.trim()) {
      setNameError('Enter the name RenewCue should use in messages.')
      document.getElementById('profile')?.scrollIntoView({ behavior: 'smooth' })
      return
    }
    updateSettings({ ...p, name: p.name.trim() })
    const r = previewItem?.r
    toast(r && r.state === 'scheduled' ? `Settings saved · ${previewItem.s.name} reminder ${r.when}` : 'Settings saved')
  }

  const setChannel = (k: keyof Settings['channels'], v: boolean) => {
    if (k === 'whatsapp' && v && !settings.phone?.verified) {
      
      setWaSetup(true)
      return
    }
    if (k === 'whatsapp' && !v) {
      if (!settings.demoProfile) { void phoneConsent(false).then(() => turnOffWhatsApp()).catch(() => toast('Could not save opt-out. Please retry.', 'neutral')); return }
      turnOffWhatsApp()
      toast('WhatsApp off. Future WhatsApp reminders are cleared; email and in-app reminders are unchanged.')
      return
    }
    updateSettings({ channels: { ...settings.channels, [k]: v } })
    const label = { email: 'Email', inApp: 'In-app', whatsapp: 'WhatsApp' }[k]
    toast(`${label} reminders turned ${v ? 'on' : 'off'}`)
  }

  return (
    <>
      <PageHeader title="Settings" sub={`Signed in as ${settings.email}`} />

      <Section id="profile" title="Profile" intro="Your name, language and timezone appear in every reminder.">
        <div className="grid gap-4">
          <Field label="Preferred name" htmlFor="s-name" error={nameError} hint="RenewCue greets you with this in messages.">
            <Input id="s-name" value={p.name} invalid={!!nameError} onChange={(e) => (setP({ ...p, name: e.target.value }), setNameError(null))} />
          </Field>
          <Field label="Timezone" htmlFor="s-tz" hint={`Reminder times are shown in ${tzAbbr(p.timezone)}.`}>
            <Select id="s-tz" value={p.timezone} onChange={(e) => setP({ ...p, timezone: e.target.value })}>
              {Object.entries(TIMEZONES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </Select>
          </Field>
          <fieldset>
          <legend className="mb-1.5 text-support font-medium">Message language</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            <Choice name="lang" checked={p.language === 'english'} onChange={() => setP({ ...p, language: 'english' as Language })} label="English" />
            <Choice name="lang" checked={p.language === 'hinglish'} onChange={() => setP({ ...p, language: 'hinglish' as Language })} label="Hinglish" />
          </div>
        </fieldset>
          <p className="-mt-2 text-support text-muted">For WhatsApp messages. The app stays in English.</p>
        </div>
      </Section>


      <Section id="reminders" title="Reminder defaults" intro="Applies to services without their own reminder. Each channel works on its own.">
        <div>
          <p className="mb-2 text-support font-medium">Default timing</p>
          <Segmented
            label="Default reminder timing"
            value={String(p.defaultLead)}
            onChange={(v) => setP({ ...p, defaultLead: Number(v) as LeadDays })}
            options={[7, 3, 1].map((d) => ({ value: String(d), label: leadLabel(d as LeadDays) }))}
          />
          <p className="mt-2 text-support text-muted">Before the cancellation cutoff, or before the next charge when the cutoff is unknown.</p>
        </div>

        {/* Always preview the real send time before saving */}
        <div className="mt-4 rounded-lg border border-lavender-strong bg-lavender/60 px-4 py-3" aria-live="polite">
          <div className="flex items-start gap-3">
            <IconBell size={18} className="mt-0.5 shrink-0 text-primary" />
            <div className="min-w-0 flex-1 text-support tabular-nums">
              {previewItem && previewItem.r.state === 'scheduled' ? (
                <>
                  <div className="text-muted">Next send with {dirty ? 'these unsaved' : 'these'} settings</div>
                  <div className="mt-0.5 text-[15px] font-semibold text-ink">
                    {previewItem.s.name} · {previewItem.r.when}
                  </div>
                  <div className="text-muted">
                    {previewItem.r.rule} · {previewItem.r.channels.join(', ')}
                  </div>
                </>
              ) : (
                <div className="text-muted">No reminders scheduled. Turn on a channel or add a service with a date.</div>
              )}
            </div>
          </div>
          {candidates.length > 1 && (
            <div className="mt-3 border-t border-lavender-strong pt-3">
              <label htmlFor="s-prev" className="mb-1 block text-caption font-medium text-muted">
                Preview another service
              </label>
              <Select id="s-prev" value={previewItem?.s.id} onChange={(e) => setPreviewId(e.target.value)}>
                {candidates.map((c) => (
                  <option key={c.s.id} value={c.s.id}>
                    {c.s.name}
                  </option>
                ))}
              </Select>
            </div>
          )}
        </div>

        <div className="mt-6">
          <p className="text-support font-medium">Channels</p>
          <p className="text-support text-muted">Each channel works independently.</p>
          <div className="mt-1 divide-y divide-line border-y border-line">
            <Switch checked={settings.channels.email} onChange={(v) => setChannel('email', v)} label={<span className="inline-flex items-center gap-2"><IconMail size={18} className="text-muted" />Email</span>} description={`To ${settings.email || 'your sign-in email'}`} />
            <Switch checked={settings.channels.inApp} onChange={(v) => setChannel('inApp', v)} label={<span className="inline-flex items-center gap-2"><IconBell size={18} className="text-muted" />In-app</span>} description="Shown in RenewCue when you open it" />
            <div>
              <Switch
                checked={waOn}
                onChange={(v) => setChannel('whatsapp', v)}
                label={<span className="inline-flex items-center gap-2"><IconMessage size={18} className="text-muted" />WhatsApp</span>}
                description={
                  settings.phone?.verified ? (
                    <span className="tabular-nums">
                      {maskPhone(settings.phone)} · {settings.demoProfile ? 'demo profile, pre-verified' : 'verified'}{!settings.channels.whatsapp && ' · off'}
                    </span>
                  ) : (
                    settings.demoProfile ? 'Off. Set up with your mobile number and a code.' : 'Off. Verify your mobile number to save your preference.'
                  )
                }
              />
              {settings.phone?.verified && (
                <div className="-mt-1 flex gap-4 pb-3">
                  <Button variant="link" size="sm" onClick={() => setWaSetup(true)}>
                    Change number
                  </Button>
                  <Button
                    variant="link"
                    size="sm"
                    className="text-muted"
                    onClick={() => {
                      turnOffWhatsApp(true)
                      toast('Number removed. WhatsApp reminders are cleared; email and in-app are unchanged.')
                    }}
                  >
                    Remove number
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="mt-6">
          <p className="mb-2 text-support font-medium">Message preview</p>
        {previewItem && (
          <div>
            <MessagePreview
              text={messageFor(previewItem.s, p.name, p.language)}
              language={p.language === 'hinglish' ? 'Hinglish' : 'English'}
              sendLabel={previewItem.r.state === 'scheduled' ? previewItem.r.when : undefined}
              state={waOn ? 'scheduled' : 'off'}
              onView={() => navigate({ name: 'detail', id: previewItem.s.id, from: 'settings' })}
            />
            {!waOn && <p className="mt-2 text-support text-muted">WhatsApp is off. This is what you’d receive once it’s on.</p>}
          </div>
        )}
        </div>
      </Section>

      <Section id="mailbox" title="Connected accounts" intro="Optional. Pasting or uploading emails works without a connection.">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[15px] font-medium">Gmail</p>
            <p className="text-support text-muted">
              Optional test-account feature · {settings.mailbox.connected ? `Connected to ${settings.mailbox.address}` : 'Not connected'}
            </p>
          </div>
          {settings.mailbox.connected ? (
            <Button onClick={() => setDisconnectOpen(true)}>Disconnect</Button>
          ) : (
            <Button disabled={!settings.demoProfile} onClick={() => setConnectOpen(true)}>Connect test account</Button>
          )}
        </div>
        <p className="mt-3 text-support text-muted">Disconnecting stops future imports. Services you already track stay, with their dates and history.</p>
      </Section>

      <Section id="privacy" title="Privacy and account">
        <ul className="space-y-2 text-support text-muted">
          <li className="flex gap-2">
            <IconShield size={18} className="mt-px shrink-0 text-primary" />
            Raw emails are discarded after parsing. RenewCue keeps only the extracted details.
          </li>
          <li className="flex gap-2">
            <IconShield size={18} className="mt-px shrink-0 text-primary" />
            Your data is never sold or used for advertising.
          </li>
          <li className="flex gap-2">
            <IconShield size={18} className="mt-px shrink-0 text-primary" />
            Cue answers only from the details of the service you’re viewing.
          </li>
        </ul>
        <div className="mt-6 flex flex-wrap gap-2">
          {!settings.demoProfile && <Button onClick={store.choosePassword}>Change password</Button>}
          <Button icon={<IconLogout size={18} />} onClick={signOut}>
            Sign out
          </Button>
          {settings.demoProfile && <Button variant="quiet" className="text-error hover:bg-error-bg" icon={<IconTrash size={18} />} onClick={() => (setDeleteAck(false), setDeleteOpen(true))}>
            Delete account
          </Button>}
        </div>
      </Section>

      {settings.demoProfile && <section className="border-t border-line py-6 lg:hidden" aria-label="Prototype tools">
        <p className="mb-1 text-caption font-semibold uppercase tracking-[0.08em] text-faint">Prototype</p>
        <PrototypeLinks onFirst={goLanding} onComponents={() => navigate({ name: 'components' })} onReset={resetSample} />
      </section>}

      {/* Sticky save bar for the preference draft */}
      <div
        className={cx(
          'fixed inset-x-0 bottom-16 z-10 border-t border-line bg-surface transition-transform lg:bottom-0 lg:left-[216px]',
          dirty ? 'translate-y-0' : 'pointer-events-none translate-y-[200%]',
        )}
        aria-hidden={!dirty}
      >
        <div className="mx-auto flex max-w-[760px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-8 lg:px-0">
          <p className="min-w-0 text-support text-muted tabular-nums">
            Unsaved changes
            {previewItem?.r.state === 'scheduled' && (
              <>
                {' · '}
                <span className="text-ink">
                  {previewItem.s.name} sends {previewItem.r.when}
                </span>
              </>
            )}
          </p>
          <div className="flex gap-2">
            <Button tabIndex={dirty ? 0 : -1} onClick={() => (setP(saved), setNameError(null))}>
              Discard
            </Button>
            <Button tabIndex={dirty ? 0 : -1} variant="primary" onClick={save}>
              Save changes
            </Button>
          </div>
        </div>
      </div>
      {dirty && <div className="h-20" />}

      <WhatsAppSetup
        open={waSetup}
        settings={{ ...settings, ...p }}
        onClose={() => setWaSetup(false)}
        onVerified={(phone) => {
          updateSettings({ phone: { ...phone, verified: true }, channels: { ...settings.channels, whatsapp: true } })
          toast(`WhatsApp verified · ${maskPhone(phone)}`)
        }}
      />

      <Dialog
        open={connectOpen}
        onClose={() => setConnectOpen(false)}
        title="Connect a Gmail test account"
        description="This is an optional test-account feature. Only approved test accounts can connect for now."
        footer={
          <>
            <Button onClick={() => setConnectOpen(false)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={() => {
                updateSettings({ mailbox: { ...settings.mailbox, connected: true } })
                setConnectOpen(false)
                toast(`Connected to ${settings.mailbox.address} (simulated)`)
              }}
            >
              Connect (simulated)
            </Button>
          </>
        }
      >
        <ul className="space-y-1.5 text-support text-muted">
          <li>• Read-only access to subscription-related emails from the last 90 days.</li>
          <li>• Raw emails are discarded after parsing.</li>
          <li>• Disconnect any time; tracked services stay.</li>
        </ul>
      </Dialog>

      <Dialog
        open={disconnectOpen}
        onClose={() => setDisconnectOpen(false)}
        title="Disconnect Gmail?"
        description={`RenewCue will stop importing from ${settings.mailbox.address}. Services you already track stay, along with their dates, reminders and history.`}
        footer={
          <>
            <Button onClick={() => setDisconnectOpen(false)}>Keep connected</Button>
            <Button
              variant="primary"
              onClick={() => {
                updateSettings({ mailbox: { ...settings.mailbox, connected: false } })
                setDisconnectOpen(false)
                toast('Gmail disconnected. Your tracked services are unchanged.')
              }}
            >
              Disconnect
            </Button>
          </>
        }
      />

      <Dialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete your RenewCue account?"
        description="This can’t be undone. The following will be permanently removed:"
        width={520}
        footer={
          <>
            <Button onClick={() => setDeleteOpen(false)}>Keep account</Button>
            <Button variant="danger" disabled={!deleteAck} icon={<IconTrash size={18} />} onClick={deleteAccount}>
              Delete account
            </Button>
          </>
        }
      >
        <ul className="space-y-1.5 border-y border-line py-3 text-support text-ink">
          <li>• Your profile: name, email, timezone and language</li>
          <li>• {services.length} tracked services, with their dates and history</li>
          <li>• Pending email reviews and extracted details</li>
          <li>• Your WhatsApp number and every scheduled reminder</li>
          <li>• Gmail connection access, if connected</li>
        </ul>
        <div className="mt-3">
          <Notice title="Your subscriptions aren’t cancelled">Deleting RenewCue doesn’t cancel anything with providers. Cancel those directly.</Notice>
        </div>
        <div className="mt-3">
          <Choice type="checkbox" checked={deleteAck} onChange={setDeleteAck} label="I understand this permanently deletes my data." />
        </div>
      </Dialog>
    </>
  )
}
