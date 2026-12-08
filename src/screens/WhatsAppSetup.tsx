import {requestPhoneOtp,verifyPhoneOtp,phoneConsent} from '../lib/phone'
import { useEffect, useRef, useState } from 'react'
import { messageFor } from '../lib/reminders'
import { SAMPLE_SERVICES } from '../lib/data'
import type { Settings } from '../lib/types'
import { MessagePreview } from '../components/MessagePreview'
import { Button, Choice, Dialog, Field, Input, Notice, Select } from '../components/ui'
import { IconCheck } from '../components/icons'

const COUNTRIES = [
  { code: '+91', label: 'India (+91)', digits: 10 },
  { code: '+1', label: 'United States (+1)', digits: 10 },
  { code: '+44', label: 'United Kingdom (+44)', digits: 10 },
  { code: '+971', label: 'UAE (+971)', digits: 9 },
  { code: '+65', label: 'Singapore (+65)', digits: 8 },
]
const CODES = ['246810', '135790', '864213']

type Step = 'intro' | 'number' | 'code' | 'done'

export function WhatsAppSetup({
  open,
  onClose,
  onVerified,
  onDone,
  settings,
}: {
  open: boolean
  onClose: () => void
  onVerified: (phone: { country: string; number: string }) => void
  /** Called from the final step; defaults to closing */
  onDone?: () => void
  settings: Settings
}) {
  const [step, setStep] = useState<Step>('intro')
  const [agree, setAgree] = useState(false)
  const [country, setCountry] = useState('+91')
  const [number, setNumber] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(0) // index into CODES
  const [issuedAt, setIssuedAt] = useState(0)
  const [expired, setExpired] = useState(false)
  const [now, setNow] = useState(Date.now())
  const [info, setInfo] = useState<string | null>(null)
  const codeRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      setStep('intro')
      setAgree(false)
      setNumber('')
      setCode('')
      setError(null)
      setInfo(null)
      setExpired(false)
    }
  }, [open])

  useEffect(() => {
    if (step !== 'code') return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [step])

  const digits = number.replace(/\D/g, '')
  const spec = COUNTRIES.find((c) => c.code === country)!
  const pretty = country === '+91' && digits.length === 10 ? `${country} ${digits.slice(0, 5)} ${digits.slice(5)}` : `${country} ${digits}`
  const elapsed = Math.floor((now - issuedAt) / 1000)
  const cooldown = Math.max(0, 60 - elapsed)
  const isExpired = expired || elapsed >= 300
  const remaining = Math.max(0, 300 - elapsed)

  const sendCode = async (first: boolean) => {
    if (!settings.demoProfile) {
      try { await requestPhoneOtp(country + digits) } catch { setError('Unable to send code. Wait before retrying or check provider setup.'); return false }
    }
    setIssuedAt(Date.now())
    setNow(Date.now())
    setExpired(false)
    setCode('')
    setError(null)
    if (!first) setSent((n) => (n + 1) % CODES.length)
    setInfo(first ? null : 'New code sent. Earlier codes no longer work.')
    setTimeout(() => codeRef.current?.focus(), 60)
    return true
  }

  const next = async () => {
    setError(null)
    if (step === 'intro') {
      if (!agree) return setError('Tick the box to agree before continuing.')
      setStep('number')
    } else if (step === 'number') {
      if (digits.length !== spec.digits || (country === '+91' && !/^[6-9]/.test(digits)))
        return setError(
          country === '+91' ? 'Enter a 10-digit Indian mobile number starting with 6, 7, 8 or 9.' : `Enter a ${spec.digits}-digit mobile number.`,
        )
      setSent(0)
      if(await sendCode(true)) setStep('code')
    } else if (step === 'code') {
      if (isExpired) return setError('This code has expired. Send a new code to continue.')
      if (code.trim().length !== 6) return setError('Enter the 6-digit code.')
      if (!settings.demoProfile) {
        try { await verifyPhoneOtp(country + digits,code.trim()); if (!agree) throw Error(); await phoneConsent(true) }
        catch { return setError('Verification failed. Check the code or request a new one.') }
      }
      if (settings.demoProfile && code.trim() !== CODES[sent]) {
        setInfo(null)
        return setError('That code doesn’t match. Check the latest message and try again.')
      }
      setStep('done')
      onVerified({ country, number: digits })
    } else (onDone ?? onClose)()
  }

  const studyDesk = SAMPLE_SERVICES[0]
  const titles: Record<Step, string> = {
    intro: 'Get reminders on WhatsApp',
    number: 'Your WhatsApp number',
    code: 'Enter the code',
    done: 'Phone verified',
  }
  const stepNo = { intro: 1, number: 2, code: 3, done: 3 }[step]

  return (
    <Dialog
      open={open}
      onClose={onClose}
      width={520}
      title={titles[step]}
      description={step !== 'done' ? `Step ${stepNo} of 3` : undefined}
      footer={
        <>
          {step !== 'done' && (
            <Button onClick={step === 'intro' ? onClose : () => (setError(null), setStep(step === 'code' ? 'number' : 'intro'))}>
              {step === 'intro' ? 'Not now' : 'Back'}
            </Button>
          )}
          <Button variant="primary" onClick={next} disabled={step === 'code' && isExpired}>
            {{ intro: 'Continue', number: 'Send code', code: 'Verify', done: 'Done' }[step]}
          </Button>
        </>
      }
    >
      {step === 'intro' && (
        <div className="space-y-4">
          <p className="text-support text-muted">You’ll get one message per reminder, at the time shown on each service. Here’s what it looks like:</p>
          <MessagePreview text={messageFor(studyDesk, settings.name || 'Riya', settings.language)} sendLabel="Wed, 18 Nov · 5:00 pm" />
          <ul className="space-y-1.5 text-support text-ink">
            {['Only the reminders you set up. No marketing.', 'Turn it off any time in Settings → Reminders.', 'Email and in-app reminders keep working either way.'].map((t) => (
              <li key={t} className="flex gap-2">
                <IconCheck size={16} className="mt-0.5 shrink-0 text-primary" />
                {t}
              </li>
            ))}
          </ul>
          <Choice
            type="checkbox"
            checked={agree}
            onChange={(v) => (setAgree(v), setError(null))}
            label="I agree to receive subscription reminders from RenewCue by SMS."
          />
          {error && <Notice tone="error" title={error} />}
        </div>
      )}

      {step === 'number' && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[180px_1fr]">
          <Field label="Country code" htmlFor="wa-cc">
            <Select id="wa-cc" value={country} onChange={(e) => (setCountry(e.target.value), setError(null))}>
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Mobile number" htmlFor="wa-num" error={error} hint="We’ll send a 6-digit code by SMS.">
            <Input
              id="wa-num"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              value={number}
              invalid={!!error}
              onChange={(e) => (setNumber(e.target.value), setError(null))}
              placeholder={country === '+91' ? '98765 43210' : ''}
            />
          </Field>
        </div>
      )}

      {step === 'code' && (
        <div className="space-y-4">
          <p className="text-support text-muted tabular-nums">
            We sent a 6-digit code to <span className="font-medium text-ink">{pretty}</span> by SMS.
          </p>
          {settings.demoProfile && <div className="rounded-lg border border-dashed border-line-strong bg-canvas px-3 py-2 text-support text-muted tabular-nums">
            Prototype: the current code is <span className="font-semibold tracking-wider text-ink">{CODES[sent]}</span>. No message is actually sent.
          </div>}
          <Field
            label="Verification code"
            htmlFor="wa-code"
            error={error}
            hint={isExpired ? undefined : `Code expires in ${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`}
          >
            <Input
              ref={codeRef}
              id="wa-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              invalid={!!error}
              disabled={isExpired}
              onChange={(e) => (setCode(e.target.value.replace(/\D/g, '')), setError(null))}
              onKeyDown={(e) => e.key === 'Enter' && next()}
              className="max-w-[200px] text-[20px] tracking-[0.3em]"
            />
          </Field>
          {isExpired && <Notice tone="caution" title="This code has expired">Send a new code to continue.</Notice>}
          {info && !error && <Notice tone="success" title={info} />}
          <div className="flex flex-wrap items-center gap-x-4">
            <Button variant="link" size="sm" disabled={cooldown > 0 && !isExpired} onClick={() => sendCode(false)}>
              {cooldown > 0 && !isExpired ? `Resend code in ${cooldown}s` : 'Resend code'}
            </Button>
            {settings.demoProfile && !isExpired && (
              <Button variant="link" size="sm" className="text-muted" onClick={() => (setExpired(true), setError(null), setInfo(null))}>
                Simulate expired code
              </Button>
            )}
          </div>
        </div>
      )}

      {step === 'done' && (
        <div className="space-y-3">
          <Notice tone="success" title={`Verified · ${country} ••••• ••${digits.slice(-3)}`}>
            Reminders can now arrive by SMS. Messages are simulated in this prototype.
          </Notice>
        </div>
      )}
    </Dialog>
  )
}
