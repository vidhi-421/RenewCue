import { useRef, useState } from 'react'
import { useStore } from '../store'
import { LogoButton } from '../components/brand'
import { Button, Field, Input, Notice } from '../components/ui'
import { IconArrowLeft } from '../components/icons'

type Mode = 'signin' | 'create' | 'reset' | 'sent'

export function SignIn() {
  const { signIn, goLanding, startDemo } = useStore()
  const [mode, setMode] = useState<Mode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<{ email?: string; password?: string; confirm?: string; form?: string }>({})
  const [busy, setBusy] = useState(false)
  const errRef = useRef<HTMLDivElement>(null)

  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  const switchTo = (m: Mode) => {
    setMode(m)
    setErrors({})
    setPassword('')
    setConfirm('')
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const errs: typeof errors = {}
    if (!validEmail) errs.email = 'Enter an email address like name@example.com.'
    if (mode !== 'reset' && password.length < 8) errs.password = 'Use at least 8 characters.'
    if (mode === 'create' && confirm !== password) errs.confirm = 'The passwords don’t match.'
    // Simulated wrong password so the error state can be demonstrated.
    if (mode === 'signin' && !errs.email && !errs.password && password === 'wrongpass') errs.form = 'That email and password don’t match. Try again or reset your password.'
    setErrors(errs)
    if (Object.keys(errs).length) {
      requestAnimationFrame(() => errRef.current?.focus())
      return
    }
    setBusy(true)
    setTimeout(() => {
      setBusy(false)
      if (mode === 'reset') setMode('sent')
      else signIn(email.trim())
    }, 700)
  }

  const title = { signin: 'Sign in', create: 'Create your account', reset: 'Reset your password', sent: 'Check your email' }[mode]

  return (
    <div className="bg-signature flex min-h-dvh flex-col px-4">
      <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between">
        <LogoButton onClick={goLanding} />
        <Button variant="quiet" size="sm" icon={<IconArrowLeft size={16} />} onClick={goLanding}>
          Back
        </Button>
      </div>
      <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center pb-16 pt-6">
        <h1 className="font-serif text-[34px] leading-[42px]">
          Renewal se pehle, <em className="not-italic">ek ping.</em>
        </h1>
        <div className="rc-rise mt-8 rounded-[20px] bg-surface p-6 shadow-[0_20px_48px_-28px_rgb(41_16_68/0.35)]">
          {mode === 'sent' ? (
            <div className="space-y-4" role="status">
              <h2 className="font-heading text-service font-bold">{title}</h2>
              <Notice tone="success" title="Reset link sent">
                If an account exists for {email.trim()}, a link is on its way. This is simulated. No email is sent.
              </Notice>
              <Button block onClick={() => switchTo('signin')}>
                Back to sign in
              </Button>
            </div>
          ) : (
            <form noValidate onSubmit={submit} className="space-y-4">
              <h2 className="font-heading text-service font-bold">{title}</h2>
              {mode === 'reset' && <p className="-mt-2 text-support text-muted">We’ll email you a link to choose a new password.</p>}
              <div ref={errRef} tabIndex={-1} className="outline-none">
                {errors.form && <Notice tone="error" title={errors.form} />}
              </div>
              <Field label="Email" htmlFor="si-email" error={errors.email}>
                <Input id="si-email" type="email" autoComplete="email" value={email} invalid={!!errors.email} onChange={(e) => setEmail(e.target.value)} />
              </Field>
              {mode !== 'reset' && (
                <Field label="Password" htmlFor="si-pw" error={errors.password} hint={mode === 'create' ? 'At least 8 characters.' : undefined}>
                  <Input
                    id="si-pw"
                    type="password"
                    autoComplete={mode === 'create' ? 'new-password' : 'current-password'}
                    value={password}
                    invalid={!!errors.password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </Field>
              )}
              {mode === 'create' && (
                <Field label="Confirm password" htmlFor="si-pw2" error={errors.confirm}>
                  <Input id="si-pw2" type="password" autoComplete="new-password" value={confirm} invalid={!!errors.confirm} onChange={(e) => setConfirm(e.target.value)} />
                </Field>
              )}
              <Button variant="primary" type="submit" block className="min-h-12" disabled={busy}>
                {busy ? 'One moment…' : { signin: 'Sign in', create: 'Create account', reset: 'Send reset link' }[mode]}
              </Button>
              <div className="flex flex-wrap items-center justify-between gap-2 text-support">
                {mode === 'signin' ? (
                  <>
                    <Button variant="link" size="sm" onClick={() => switchTo('reset')}>
                      Forgot password?
                    </Button>
                    <Button variant="link" size="sm" onClick={() => switchTo('create')}>
                      Create an account
                    </Button>
                  </>
                ) : (
                  <Button variant="link" size="sm" onClick={() => switchTo('signin')}>
                    {mode === 'create' ? 'Already have an account? Sign in' : 'Back to sign in'}
                  </Button>
                )}
              </div>
            </form>
          )}
        </div>
        <p className="mt-4 text-center text-caption text-muted">
          Simulated locally. Any email works and creates a new, empty account. Use riya.sharma@example.in to load Riya’s data, or the password
          “wrongpass” to see an error.
        </p>
        <Button variant="link" size="sm" className="mx-auto mt-2" onClick={startDemo}>
          Skip and try the demo
        </Button>
      </div>
    </div>
  )
}
