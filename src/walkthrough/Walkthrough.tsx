import { useEffect, useRef, useState } from 'react'
import { CueMark, DateRow, EmailExcerpt, Headline, LanguageSelector, ChoiceGroup, MessagePreview, PrimaryButton, Progress, SecondaryButton, Stage, Card, type Segment } from './parts'
import { DEMO, MESSAGE, PRESETS, REMINDER_TIME, answer, type Answer, type Lang, type Timing } from './demo'

const TOTAL = 5
const reduceMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

const SEGMENTS: Segment[] = [
  'Hi Riya, your first monthly charge of ',
  { key: 'amount', text: '₹499' },
  ' is on ',
  { key: 'charge', text: '20 November' },
  '. To avoid renewal, cancel by ',
  { key: 'cutoff', text: '19 November at 5 pm IST' },
  '.',
]

const Arrow = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
)

type Thread = { q: string; a: Answer }[]

export function Walkthrough() {
  const [step, setStep] = useState(1)
  const [dir, setDir] = useState<'fwd' | 'back'>('fwd')
  // Choices persist across Back / Edit.
  const [timing, setTiming] = useState<Timing>(1)
  const [lang, setLang] = useState<Lang>('english')
  const [thread, setThread] = useState<Thread>([])
  const [turns, setTurns] = useState<[number, number, number]>([0, 0, 0])
  const [typing, setTyping] = useState(false)
  const [draft, setDraft] = useState('')
  const [lit, setLit] = useState<{ amount?: boolean; charge?: boolean; cutoff?: boolean }>({})
  const [reading, setReading] = useState(false)
  const timers = useRef<number[]>([])
  const headRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const threadEnd = useRef<HTMLDivElement>(null)

  const go = (n: number) => {
    setDir(n > step ? 'fwd' : 'back')
    setStep(n)
    window.scrollTo({ top: 0 })
  }

  useEffect(() => {
    headRef.current?.querySelector('h1')?.focus({ preventScroll: true })
    if (step === 1) {
      setLit({})
      setReading(false)
    }
  }, [step])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const readEmail = () => {
    if (reading) return
    setReading(true)
    const rm = reduceMotion()
    const at = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, rm ? 0 : ms))
    at(0, () => setLit({ amount: true }))
    at(280, () => setLit({ amount: true, charge: true }))
    at(560, () => setLit({ amount: true, charge: true, cutoff: true }))
    timers.current.push(window.setTimeout(() => go(2), rm ? 1100 : 1700))
  }

  const ask = (q: string, a?: Answer) => {
    const text = q.trim()
    if (!text) return
    const res = a ?? answer(text)
    setThread((t) => [...t.filter((x) => x.q !== text), { q: text, a: res }])
    setTurns((t) => {
      const i = thread.length % 3
      const next = [...t] as [number, number, number]
      next[i] += 72
      return next
    })
    setTimeout(() => threadEnd.current?.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'nearest' }), 60)
  }

  const rem = REMINDER_TIME[timing]
  const remText = `${rem.date} · ${rem.time}`
  const anim = dir === 'fwd' ? 'wt-in-fwd' : 'wt-in-back'

  return (
    <div className="min-h-dvh bg-wt-canvas font-sans text-wt-plum">
      <div className="mx-auto flex min-h-dvh w-full max-w-[560px] flex-col px-4 sm:px-6 lg:max-w-[600px]">
        {/* Top bar: Back after step 1, wordmark, progress */}
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between gap-3 bg-wt-canvas/95 lg:h-20">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => go(step - 1)}
              className="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-[15px] font-medium text-wt-plum hover:bg-wt-lavender/60 active:bg-wt-lavender focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wt-violet"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M19 12H5M11 6l-6 6 6 6" />
              </svg>
              Back
            </button>
          ) : (
            <span className="inline-flex items-center gap-2 text-[16px] font-semibold tracking-[-0.01em]">
              <span className="size-2.5 rounded-full bg-wt-pink" aria-hidden />
              RenewCue
            </span>
          )}
          <Progress step={step} total={TOTAL} />
        </header>

        <main key={step} ref={headRef} className={`${anim} flex-1 pb-6 pt-4 lg:pt-10`}>
          {step === 1 && (
            <div className="space-y-6">
              <Headline sub={<>RenewCue reads the dates that matter, so you can act <em className="font-serif text-[19px] italic text-wt-violet">before it renews</em>.</>}>
                <span>
                  Start with <em className="italic text-wt-violet">one email.</em>
                </span>
              </Headline>
              <Stage>
                <EmailExcerpt from="Study Desk" subject="Your free trial is active" segments={SEGMENTS} lit={lit} />
                <div className="flex min-h-[44px] flex-wrap items-center gap-x-4 gap-y-1 px-2 pt-3 text-[13px] font-medium text-wt-soft" aria-live="polite">
                  {reading ? (
                    <>
                      {lit.amount && <span className="wt-reveal">Amount found</span>}
                      {lit.charge && <span className="wt-reveal">· Charge date found</span>}
                      {lit.cutoff && <span className="wt-reveal">· Cancellation cutoff found</span>}
                    </>
                  ) : (
                    <span>Sample email · demo data for Riya</span>
                  )}
                </div>
              </Stage>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <Headline sub="The one date to remember is the cancellation cutoff.">
                <span>
                  Here’s your <em className="italic text-wt-violet">renewal.</em>
                </span>
              </Headline>
              <Stage>
                <Card className="space-y-2">
                  <div className="flex items-baseline justify-between gap-3 px-1 pb-2">
                    <h2 className="text-[20px] font-semibold tracking-[-0.01em]">{DEMO.service}</h2>
                    <span className="text-[13px] text-wt-soft tabular-nums">Free trial → ₹499/month</span>
                  </div>
                  <DateRow
                    emphasis
                    label="Cancel by"
                    value={DEMO.cutoffShort}
                    aside={<span className="rounded-full bg-white px-2.5 py-0.5 text-[12px] font-semibold text-wt-violet tabular-nums">in 3 days</span>}
                    quote="19 November at 5 pm IST"
                  />
                  <div className="border-t border-wt-line" />
                  <DateRow label="First charge" value={`${DEMO.amount} on ${DEMO.chargeShort}`} quote="₹499 is on 20 November" />
                </Card>
                <p className="flex items-center gap-2 px-2 pt-3 text-[13px] font-medium text-wt-soft">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                    <rect x="3.5" y="5.5" width="17" height="13" rx="2" />
                    <path d="m4 7 8 6 8-6" />
                  </svg>
                  From your Study Desk email
                </p>
              </Stage>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-6">
              <div className="flex items-start justify-between gap-4">
                <Headline sub="Tap a question. No typing needed.">
                  <span>
                    Ask about <em className="italic text-wt-violet">this renewal.</em>
                  </span>
                </Headline>
                <CueMark size={76} turns={turns} className="mt-1 shrink-0" />
              </div>

              <Stage>
                <div className="flex items-center justify-between gap-3 rounded-2xl bg-white/80 px-4 py-3 text-[14px] tabular-nums">
                  <span className="font-semibold">{DEMO.service}</span>
                  <span className="text-wt-soft">Cancel by {DEMO.cutoffShort}</span>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {PRESETS.map((p) => {
                    const asked = thread.some((t) => t.q === p.q)
                    return (
                      <button
                        key={p.q}
                        type="button"
                        onClick={() => ask(p.q, p.a)}
                        aria-pressed={asked}
                        className={`min-h-11 rounded-full border px-4 text-[15px] font-medium transition-[background-color,border-color,transform] duration-150 motion-safe:active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wt-violet ${
                          asked ? 'border-wt-violet bg-wt-violet/10 text-wt-violet' : 'border-white bg-white text-wt-plum hover:border-wt-lilac'
                        }`}
                      >
                        {p.q}
                      </button>
                    )
                  })}
                </div>

                {thread.length > 0 && (
                  <div className="mt-4 space-y-4" aria-live="polite">
                    {thread.map((t) => (
                      <div key={t.q} className="wt-reveal space-y-2">
                        <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-wt-violet px-4 py-2 text-[15px] text-white">{t.q}</p>
                        <Card className="!p-4">
                          <p className="text-[16px] leading-6 tabular-nums">{t.a.text}</p>
                          {t.a.sourced ? (
                            <div className="mt-3 border-t border-wt-line pt-3 text-[13px] leading-[18px] text-wt-soft tabular-nums">
                              <div className="font-medium text-wt-plum">Expected: ₹499 on 20 Nov · Cancel by 19 Nov, 5 pm IST</div>
                              <div className="mt-0.5">Source: Study Desk confirmation email</div>
                            </div>
                          ) : (
                            <div className="mt-3 border-t border-wt-line pt-3 text-[13px] text-wt-soft">Not in your email, so Cue won’t guess.</div>
                          )}
                        </Card>
                      </div>
                    ))}
                    <div ref={threadEnd} />
                  </div>
                )}

                <div className="mt-4">
                  {typing ? (
                    <form
                      className="wt-reveal flex gap-2"
                      onSubmit={(e) => {
                        e.preventDefault()
                        ask(draft)
                        setDraft('')
                      }}
                    >
                      <label htmlFor="cue-q" className="sr-only">
                        Your question
                      </label>
                      <input
                        id="cue-q"
                        ref={inputRef}
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        placeholder="e.g. Kitna charge hoga?"
                        className="min-h-12 min-w-0 flex-1 rounded-full border border-white bg-white px-4 text-[16px] text-wt-plum placeholder:text-wt-soft/70 focus:border-wt-violet focus:outline-none focus-visible:outline-2 focus-visible:outline-wt-violet"
                      />
                      <button
                        type="submit"
                        aria-label="Ask"
                        disabled={!draft.trim()}
                        className="flex size-12 shrink-0 items-center justify-center rounded-full bg-wt-plum text-white transition-transform motion-safe:active:scale-95 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wt-violet"
                      >
                        <Arrow />
                      </button>
                    </form>
                  ) : (
                    <SecondaryButton
                      onClick={() => {
                        setTyping(true)
                        setTimeout(() => inputRef.current?.focus(), 30)
                      }}
                      icon={
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
                          <path d="M4.5 19.5 5.3 16 15.8 5.5a1.8 1.8 0 0 1 2.6 0l.1.1a1.8 1.8 0 0 1 0 2.6L8 18.7z" />
                        </svg>
                      }
                    >
                      Type a question
                    </SecondaryButton>
                  )}
                  {typing && <p className="mt-2 px-2 text-[13px] text-wt-soft">Demo answers cover the amount, charge date and cancellation cutoff.</p>}
                </div>
              </Stage>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-6">
              <Headline sub="One WhatsApp message, before the cancellation cutoff.">
                <span>
                  When should we <em className="italic text-wt-violet">remind you?</em>
                </span>
              </Headline>
              <div className="grid gap-4">
                <ChoiceGroup
                  label="Timing · before the cancellation cutoff"
                  value={timing}
                  onChange={setTiming}
                  options={[
                    { value: 1, label: '1 day before' },
                    { value: 3, label: '3 days before' },
                  ]}
                />
                <LanguageSelector value={lang} onChange={setLang} />
              </div>
              <Stage>
                <Card className="!p-4">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-[13px] font-semibold uppercase tracking-[0.08em] text-wt-violet">Reminder time</span>
                    {rem.note && <span className="rounded-full bg-wt-baby px-2.5 py-0.5 text-[12px] font-semibold text-wt-plum">{rem.note}</span>}
                  </div>
                  <div className="mt-1 text-[24px] leading-8 font-semibold tracking-[-0.01em] tabular-nums">{remText}</div>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 border-t border-wt-line pt-2 text-[13px] text-wt-soft tabular-nums">
                    <span>Cancel by {DEMO.cutoffShort}</span>
                    <span>First charge ₹499 on {DEMO.chargeShort}</span>
                  </div>
                </Card>
                <div className="mt-3">
                  <MessagePreview text={MESSAGE[lang]} time={rem.time.replace(' IST', '')} label={`WhatsApp preview · ${lang === 'english' ? 'English' : 'Hinglish'}`} />
                </div>
              </Stage>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-6">
              <div className="flex items-start justify-between gap-4">
                <Headline sub="You’ll get one ping before the cutoff.">
                  <span>
                    Reminder <em className="italic text-wt-violet">saved.</em>
                  </span>
                </Headline>
                <span className="wt-pop mt-1 shrink-0">
                  <CueMark size={76} turns={turns} ring />
                </span>
              </div>
              <Stage>
                <Card className="!p-0">
                  <dl className="divide-y divide-wt-line tabular-nums">
                    {[
                      ['Reminder time', remText],
                      ['Timing', `${timing} day${timing === 1 ? '' : 's'} before the cutoff`],
                      ['Language', lang === 'english' ? 'English' : 'Hinglish'],
                      ['Service', `${DEMO.service} · cancel by ${DEMO.cutoffShort}`],
                    ].map(([k, v], i) => (
                      <div key={k} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 px-5 py-3">
                        <dt className="text-[14px] text-wt-soft">{k}</dt>
                        <dd className={i === 0 ? 'text-[17px] font-semibold' : 'text-[15px]'}>{v}</dd>
                      </div>
                    ))}
                  </dl>
                </Card>
                <div className="mt-3">
                  <MessagePreview text={MESSAGE[lang]} time={rem.time.replace(' IST', '')} label="Your message" />
                </div>
                <p className="mt-3 flex items-center justify-center gap-2 text-[13px] font-semibold text-wt-plum">
                  <span className="size-1.5 rounded-full bg-wt-pink" aria-hidden />
                  Demo only · No WhatsApp message sent.
                </p>
              </Stage>
            </div>
          )}
        </main>

        {/* Primary action, kept within thumb reach on mobile */}
        <footer className="sticky bottom-0 z-10 -mx-4 bg-gradient-to-t from-wt-canvas from-70% to-transparent px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-6 sm:-mx-6 sm:px-6 lg:static lg:bg-none lg:pb-12">
          {step === 1 && (
            <PrimaryButton onClick={readEmail} disabled={reading} icon={!reading && <Arrow />}>
              {reading ? 'Reading…' : 'Read sample email'}
            </PrimaryButton>
          )}
          {step === 2 && (
            <PrimaryButton onClick={() => go(3)} icon={<Arrow />}>
              Ask Cue
            </PrimaryButton>
          )}
          {step === 3 && (
            <PrimaryButton onClick={() => go(4)} icon={<Arrow />}>
              Preview my reminder
            </PrimaryButton>
          )}
          {step === 4 && <PrimaryButton onClick={() => go(5)}>Confirm demo reminder</PrimaryButton>}
          {step === 5 && (
            <div className="flex flex-col gap-2">
              <PrimaryButton onClick={() => go(4)}>Edit reminder</PrimaryButton>
              <button
                type="button"
                onClick={() => {
                  window.location.hash = ''
                }}
                className="mx-auto min-h-11 rounded-full px-4 text-[14px] font-medium text-wt-soft underline decoration-wt-pink decoration-2 underline-offset-4 hover:text-wt-plum focus-visible:outline-2 focus-visible:outline-wt-violet"
              >
                Explore the full RenewCue prototype
              </button>
            </div>
          )}
        </footer>
      </div>
    </div>
  )
}
