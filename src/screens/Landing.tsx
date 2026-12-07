import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store'
import { messageFor } from '../lib/reminders'
import { SAMPLE_SERVICES } from '../lib/data'
import type { Language } from '../lib/types'
import { CueMark, LogoButton, RenewalSlip, Wordmark } from '../components/brand'
import { MessagePreview } from '../components/MessagePreview'
import { Button, Segmented, cx } from '../components/ui'
import { IconArrowRight, IconMail, IconRefresh } from '../components/icons'

const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

type Key = 'amount' | 'charge' | 'cutoff'
const SEGMENTS: (string | { key: Key; text: string })[] = [
  'Hi Riya, your first monthly charge of ',
  { key: 'amount', text: '₹499' },
  ' is on ',
  { key: 'charge', text: '20 November' },
  '. To avoid renewal, cancel by ',
  { key: 'cutoff', text: '19 November at 5 pm IST' },
  '.',
]

export function Landing() {
  const { startDemo, goSignIn } = useStore()
  const [lit, setLit] = useState<Partial<Record<Key, boolean>>>({})
  const [lang, setLang] = useState<Language>('hinglish')
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const read = () => {
    timers.current.forEach(clearTimeout)
    setLit({})
    const steps: Key[] = ['amount', 'cutoff', 'charge']
    steps.forEach((k, i) => timers.current.push(window.setTimeout(() => setLit((l) => ({ ...l, [k]: true })), reduce() ? 0 : 150 + i * 320)))
  }
  const done = lit.amount && lit.charge && lit.cutoff
  const studyDesk = { ...SAMPLE_SERVICES[0] }
  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: reduce() ? 'auto' : 'smooth', block: 'start' })

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <header className="sticky top-0 z-20 border-b border-line/70 bg-canvas/90 backdrop-blur-sm">
        <nav aria-label="Main" className="mx-auto flex h-16 max-w-[1200px] items-center gap-2 px-4 sm:px-8">
          <LogoButton className="mr-auto" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} />
          <a href="#how" onClick={(e) => (e.preventDefault(), scrollTo('how'))} className="hidden min-h-11 items-center rounded-lg px-3 text-support font-medium text-muted hover:text-ink sm:inline-flex">
            How it works
          </a>
          <a href="#reminders" onClick={(e) => (e.preventDefault(), scrollTo('reminders'))} className="hidden min-h-11 items-center rounded-lg px-3 text-support font-medium text-muted hover:text-ink sm:inline-flex">
            Reminders
          </a>
          <Button size="sm" onClick={goSignIn}>
            Sign in
          </Button>
        </nav>
      </header>

      <main id="top">
        {/* Hero */}
        <section className="mx-auto grid max-w-[1200px] items-center gap-10 px-4 pb-16 pt-10 sm:px-8 lg:grid-cols-[1fr_1.05fr] lg:gap-16 lg:pb-24 lg:pt-20">
          <div>
            <h1 className="font-serif text-[36px] leading-[42px] lg:text-[56px] lg:leading-[62px]">Know what renews next.</h1>
            <p className="mt-5 max-w-[460px] text-[17px] leading-[27px] text-muted">
              See your next charge, check the last day to cancel, and get a WhatsApp reminder while there’s still time.
            </p>
            <div className="mt-8 flex flex-col gap-2 sm:flex-row sm:items-center">
              <Button variant="primary" className="min-h-12 px-6 text-[16px]" icon={<IconArrowRight size={18} />} onClick={startDemo}>
                Try the demo
              </Button>
              <a
                href="#reminders"
                onClick={(e) => (e.preventDefault(), scrollTo('reminders'))}
                className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-lg px-4 font-heading text-[16px] font-semibold text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-primary"
              >
                See a reminder
              </a>
            </div>
            <p className="mt-4 text-support text-muted">No sign-up. The demo uses fictional data for Riya.</p>
          </div>

          <div className="glow-slip -mx-4 px-6 py-14 sm:mx-0 sm:px-12 sm:py-20">
            <RenewalSlip
              className="mx-auto max-w-[440px]"
              tag="Sample reminder"
              name="Study Desk"
              amount="₹499"
              amountHint="monthly after trial"
              rows={[
                { label: 'WhatsApp reminder', value: '18 Nov · 5 pm IST' },
                { label: 'Cancel by', value: '19 Nov · 5 pm IST', emphasis: true },
                { label: 'First charge', value: '₹499 on 20 Nov' },
              ]}
            />
          </div>
        </section>

        {/* Interaction 1 */}
        <section id="how" aria-labelledby="how-h" className="scroll-mt-16 border-t border-line">
          <div className="mx-auto max-w-[1200px] px-4 py-16 sm:px-8 lg:py-24">
            <p className="text-caption font-semibold uppercase tracking-[0.08em] text-muted">How it works</p>
            <h2 id="how-h" className="mt-2 font-serif text-[30px] leading-[38px] sm:text-[38px] sm:leading-[46px]">
              From email to <em className="not-italic">renewal date</em>
            </h2>
            <p className="mt-3 max-w-[520px] text-muted">Tap the sample email. RenewCue picks out the amount, the cutoff and the charge date, and keeps track of where each one came from.</p>

            <div className="mt-10 grid items-start gap-6 lg:grid-cols-2 lg:gap-10">
              <button
                type="button"
                onClick={read}
                aria-describedby="email-hint"
                className="group rounded-[20px] border border-line bg-surface p-5 text-left transition-[border-color,transform] hover:border-lilac motion-safe:active:scale-[0.99] sm:p-6"
              >
                <div className="flex items-center gap-3 border-b border-line pb-3">
                  <span className="flex size-10 items-center justify-center rounded-full bg-lavender text-primary" aria-hidden>
                    <IconMail size={18} />
                  </span>
                  <div className="min-w-0 text-support">
                    <div className="font-semibold">Study Desk</div>
                    <div className="truncate text-muted">Your free trial is active</div>
                  </div>
                </div>
                <p className="pt-4 text-[18px] leading-[30px] tabular-nums">
                  {SEGMENTS.map((s, i) =>
                    typeof s === 'string' ? (
                      <span key={i}>{s}</span>
                    ) : (
                      <mark key={i} data-on={!!lit[s.key]} className="wt-mark bg-transparent font-semibold text-ink">
                        {s.text}
                      </mark>
                    ),
                  )}
                </p>
                <p id="email-hint" className="mt-4 inline-flex items-center gap-1.5 text-support font-medium text-primary">
                  {done ? 'Read · tap to replay' : 'Tap to read this email'}
                  <IconArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
                </p>
              </button>

              <div className="bg-signature rounded-[28px] p-4 sm:p-8">
                <div aria-live="polite">
                  <RenewalSlip
                    name="Study Desk"
                    amount={lit.amount ? '₹499' : '—'}
                    amountHint={lit.amount ? 'monthly after trial' : 'amount'}
                    rows={[
                      { label: 'Cancel by', value: lit.cutoff ? 'Thu, 19 Nov · 5 pm IST' : '—', emphasis: true, flash: lit.cutoff, hint: lit.cutoff ? 'From “cancel by 19 November at 5 pm IST”' : undefined },
                      { label: 'First charge', value: lit.charge ? 'Fri, 20 Nov' : '—', flash: lit.charge, hint: lit.charge ? 'From “is on 20 November” · time not stated' : undefined },
                    ]}
                    footer={done ? 'Saved as a service record. The raw email is discarded.' : 'Waiting for an email…'}
                  />
                </div>
                {done && (
                  <Button variant="quiet" size="sm" className="mt-3" icon={<IconRefresh size={16} />} onClick={() => setLit({})}>
                    Reset
                  </Button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Interaction 2 */}
        <section id="reminders" aria-labelledby="rem-h" className="scroll-mt-16 border-t border-line">
          <div className="mx-auto grid max-w-[1200px] items-center gap-10 px-4 py-16 sm:px-8 lg:grid-cols-2 lg:py-24">
            <div>
              <p className="text-caption font-semibold uppercase tracking-[0.08em] text-muted">Reminders</p>
              <h2 id="rem-h" className="mt-2 font-serif text-[30px] leading-[38px] sm:text-[38px] sm:leading-[46px]">
                A reminder in <em className="not-italic">your own words</em>
              </h2>
              <p className="mt-3 max-w-[460px] text-muted">One WhatsApp message, timed before the cutoff, in English or Hinglish. Switch to see it change.</p>
              <div className="mt-6 max-w-[320px]">
                <Segmented
                  label="Message language"
                  value={lang}
                  onChange={setLang}
                  options={[
                    { value: 'english', label: 'English' },
                    { value: 'hinglish', label: 'Hinglish' },
                  ]}
                />
              </div>
            </div>
            <div className="bg-signature rounded-[28px] p-4 sm:p-10">
              <MessagePreview text={messageFor(studyDesk, 'Riya', lang)} language={lang === 'english' ? 'English' : 'Hinglish'} sendLabel="Wed, 18 Nov · 5:00 pm IST" />
            </div>
          </div>
        </section>

        {/* Ask Cue teaser */}
        <section aria-labelledby="cue-h" className="border-t border-line">
          <div className="mx-auto max-w-[1200px] px-4 py-16 sm:px-8 lg:py-24">
            <div className="cue-halo flex flex-col items-center rounded-[32px] px-6 py-14 text-center">
              <CueMark size={128} />
              <h2 id="cue-h" className="mt-6 font-serif text-[30px] leading-[38px] sm:text-[38px] sm:leading-[46px]">
                Ask about <em className="not-italic">this renewal</em>
              </h2>
              <p className="mt-3 max-w-[480px] text-muted">
                “Paisa kab katega?” Cue answers from the email you shared and tells you plainly when it doesn’t know.
              </p>
              <Button variant="primary" className="mt-8 min-h-12 px-6 text-[16px]" icon={<IconArrowRight size={18} />} onClick={startDemo}>
                Try the demo
              </Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-4 py-8 text-support text-muted sm:px-8">
          <Wordmark size={20} />
          <p className={cx('max-w-[520px]')}>A prototype. Services, people and messages are fictional. No email is read and no WhatsApp message is sent.</p>
        </div>
      </footer>
    </div>
  )
}
