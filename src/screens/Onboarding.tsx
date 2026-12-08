import { useState } from 'react'
import { useStore } from '../store'
import { TIMEZONES, tzAbbr } from '../lib/dates'
import { Wordmark } from '../components/brand'
import { Button, Field, Input, Select } from '../components/ui'

export function Onboarding() {
  const { settings, finishOnboarding, choosePassword, signOut } = useStore()
  const [step, setStep] = useState<1 | 2>(1)
  const [name, setName] = useState(settings.name)
  const [busy, setBusy] = useState(false)
  const [tz, setTz] = useState(settings.timezone)
  const [error, setError] = useState<string | null>(null)

  const nextFromName = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setError('Enter a name so reminders feel like they’re for you.')
    if (name.trim().length > 120) return setError('Use up to 120 characters.')
    setError(null)
    setStep(2)
  }

  return (
    <div className="flex min-h-dvh flex-col bg-canvas px-4">
      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col py-6">
        <div className="flex items-center justify-between">
          <Wordmark size={26} />
          <span className="text-support text-muted tabular-nums">Step {step} of 2</span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2" aria-hidden>
          {[1, 2].map((n) => (
            <span key={n} className={`h-1 rounded-full ${n <= step ? 'bg-primary' : 'bg-line'}`} />
          ))}
        </div>

        <div key={step} className="rc-rise flex flex-1 flex-col justify-center py-12">
          {step === 1 ? (
            <form noValidate onSubmit={nextFromName}>
              <h1 className="font-serif text-[34px] leading-[42px]">
                What should we <em className="not-italic">call you?</em>
              </h1>
              <p className="mt-3 text-muted">We’ll use this in your reminders, like “Hi Riya”.</p>
              <div className="mt-8">
                <Field label="Preferred name" htmlFor="ob-name" error={error}>
                  <Input id="ob-name" autoFocus value={name} invalid={!!error} onChange={(e) => (setName(e.target.value), setError(null))} placeholder="Riya" />
                </Field>
              </div>
              <Button variant="primary" type="submit" className="mt-6 min-h-12" block>
                Continue
              </Button>
            </form>
          ) : (
            <div>
              <h1 className="font-serif text-[34px] leading-[42px]">
                Is this your <em className="not-italic">timezone?</em>
              </h1>
              <p className="mt-3 text-muted">Deadlines and reminder times are shown in this timezone.</p>
              <div className="mt-8">
                <Field label="Timezone" htmlFor="ob-tz" hint={`Selected timezone: ${TIMEZONES[tz].label}`}>
                  <Select id="ob-tz" value={tz} onChange={(e) => setTz(e.target.value)}>
                    {Object.entries(TIMEZONES).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row">
                <Button disabled={busy} onClick={() => setStep(1)}>Back</Button>
                <Button variant="primary" className="min-h-12 flex-1" disabled={busy} onClick={async () => {
                  setBusy(true)
                  setError(null)
                  try { await finishOnboarding(name.trim(), tz) }
                  catch { setError('Could not save your profile. Please retry.') }
                  finally { setBusy(false) }
                }}>
                  Yes, use {tzAbbr(tz)}
                </Button>
              </div>
              {error && <p role="alert" className="text-error">{error}</p>}
              <p className="mt-6 text-support text-muted">WhatsApp reminders are off for now. You’ll set them up the first time you choose WhatsApp.</p>
            </div>
          )}
        </div>
        <Button variant="link" disabled={busy} onClick={choosePassword}>Set a new password</Button>
        <Button variant="link" disabled={busy} onClick={signOut}>Sign out</Button>
      </div>
    </div>
  )
}
