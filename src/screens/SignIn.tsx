import { getSupabase } from '../lib/supabase'
import { useRef, useState } from 'react'
import { useStore } from '../store'
import { LogoButton } from '../components/brand'
import { Button, Field, Input, Notice } from '../components/ui'
import { IconArrowLeft } from '../components/icons'

type Mode = 'signin' | 'create' | 'reset' | 'sent' | 'recovery'

export function SignIn() {
  const { phase, authError, signOut, cancelPassword, goSignIn, goLanding, startDemo } = useStore()
  const recovering = phase === 'recovery'
  const back = recovering ? cancelPassword : goLanding
  const [mode, setMode] = useState<Mode>(recovering ? 'recovery' : 'signin')
  const [verification, setVerification] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<{ email?: string; password?: string; confirm?: string; form?: string }>({form: authError})
  const [retryAt,setRetryAt]=useState(0)
  const [emailNote,setEmailNote]=useState('')
  const [busy, setBusy] = useState(false)
  const errRef = useRef<HTMLDivElement>(null)

  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  const switchTo = (m: Mode) => {
    setMode(m)
    setErrors({})
    setPassword('')
    setConfirm('')
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const errs: typeof errors = {}
    if (!recovering && !validEmail) errs.email = 'Enter an email address like name@example.com.'
    if (mode === 'signin' && !password) errs.password = 'Enter your password.'
    if ((recovering || mode === 'create') && password.length < 8) errs.password = 'Use at least 8 characters.'
    if ((recovering || mode === 'create') && confirm !== password) errs.confirm = 'The passwords don’t match.'
    setErrors(errs)
    if (Object.keys(errs).length) {
      requestAnimationFrame(() => errRef.current?.focus())
      return
    }
    setBusy(true)
    try {
      const auth = getSupabase().auth
      const address = email.trim()
      const redirectTo = location.origin + "/"
      if (mode === 'recovery') {
        const { error } = await auth.updateUser({ password })
        if (error) throw error
        await signOut()
        goSignIn()
      } else if (mode === 'signin') {
        const { error } = await auth.signInWithPassword({ email: address, password })
        if (error) throw error
      } else {
        const { error } = mode === 'create'
          ? await auth.signUp({ email: address, password, options: { emailRedirectTo: redirectTo } })
          : await auth.resetPasswordForEmail(address, { redirectTo })
        if (error) throw error
        setRetryAt(Date.now()+60000)
        setVerification(mode === 'create')
        switchTo('sent')
      }
    } catch (error) {
      const code = error instanceof Error && 'code' in error ? error.code : ''
      const messages: Record<string, string> = {
        invalid_credentials: 'Email or password incorrect. Use Forgot password to set a new password.',
        over_email_send_rate_limit: 'The email limit has been reached. Try the latest link in your inbox or wait before requesting another email.',
        over_request_rate_limit: 'Too many attempts. Please wait before trying again.',
      }
      setErrors({ form: (typeof code === 'string' && messages[code]) || (error instanceof Error ? error.message : 'Please try again.') })
      errRef.current?.focus()
    } finally {
      setBusy(false)
    }
  }

  async function resendEmail(){
    if(busy)return
    if(Date.now()<retryAt){setErrors({form:'Please wait one minute between email requests.'});return}
    setBusy(true);setErrors({});setEmailNote('')
    try{
      const auth=getSupabase().auth
      const {error}=verification
        ?await auth.resend({type:'signup',email:email.trim(),options:{emailRedirectTo:location.origin+'/'}})
        :await auth.resetPasswordForEmail(email.trim(),{redirectTo:location.origin+'/'})
      if(error)throw error
      setRetryAt(Date.now()+60000)
      setEmailNote('Request accepted. Check your inbox and spam folder. Delivery may take a few minutes.')
    }catch(error){setErrors({form:error instanceof Error?error.message:'Email request failed. Try again.'})}
    finally{setBusy(false)}
  }
  const title = { recovery: 'Choose a new password', signin: 'Sign in', create: 'Create your account', reset: 'Reset your password', sent: 'Check your email' }[mode]

  return (
    <div className="bg-signature flex min-h-dvh flex-col px-4">
      <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between">
        <LogoButton onClick={() => { if (!busy) void back() }} />
        <Button variant="quiet" size="sm" icon={<IconArrowLeft size={16} />} disabled={busy} onClick={back}>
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
              <Notice tone="success" title={verification ? "Verify your email" : "Password recovery"}>
                {verification ? `Check ${email.trim()} for a confirmation link before signing in.` : `If an account exists for ${email.trim()}, check your inbox for a reset link.`}
              </Notice>
              {errors.form && <Notice tone="error" title={errors.form}/>}
              {emailNote && <p>{emailNote}</p>}
              <Button block disabled={busy} onClick={()=>void resendEmail()}>{busy?'Requesting…':verification?'Resend verification email':'Resend reset email'}</Button>
              <p className="text-support text-muted">A successful request does not confirm delivery. If you already registered, use sign in or password recovery.</p>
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
              {!recovering && <Field label="Email" htmlFor="si-email" error={errors.email}>
                <Input id="si-email" type="email" autoComplete="email" value={email} invalid={!!errors.email} onChange={(e) => setEmail(e.target.value)} />
              </Field>}
              {mode !== 'reset' && (
                <Field label="Password" htmlFor="si-pw" error={errors.password} hint={mode === 'create' ? 'At least 8 characters.' : undefined}>
                  <Input
                    id="si-pw"
                    type="password"
                    autoComplete={recovering || mode === 'create' ? 'new-password' : 'current-password'}
                    value={password}
                    invalid={!!errors.password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </Field>
              )}
              {(recovering || mode === 'create') && (
                <Field label="Confirm password" htmlFor="si-pw2" error={errors.confirm}>
                  <Input id="si-pw2" type="password" autoComplete="new-password" value={confirm} invalid={!!errors.confirm} onChange={(e) => setConfirm(e.target.value)} />
                </Field>
              )}
              <Button variant="primary" type="submit" block className="min-h-12" disabled={busy}>
                {busy ? 'One moment…' : { recovery: 'Save password and sign out', signin: 'Sign in', create: 'Create account', reset: 'Send reset link' }[mode]}
              </Button>
              {!recovering && !busy && <div className="flex flex-wrap items-center justify-between gap-2 text-support">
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
              </div>}
            </form>
          )}
        </div>
        {!recovering && !busy && <Button variant="link" size="sm" className="mx-auto mt-2" onClick={startDemo}>
          Skip and try the demo
        </Button>}
      </div>
    </div>
  )
}
