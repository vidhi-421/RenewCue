import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store'
import { fmtShortVal } from '../lib/dates'
import { fmtMoney } from '../lib/reminders'
import { SUGGESTIONS, cueAnswer, type CueReply } from '../lib/cue'
import { CueMark } from '../components/brand'
import { Button, IconButton, cx } from '../components/ui'
import { IconArrowLeft, IconMic, IconSend, IconX } from '../components/icons'

type Turn = { q: string; a: CueReply; via: 'tap' | 'type' | 'voice' }
type Mode = 'ready' | 'listening' | 'thinking' | 'answered'

// Conversations persist per service while the prototype is open.
const threads = new Map<string, Turn[]>()
const TRANSCRIPT = 'Paisa kab katega?'
const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function AskCue() {
  const { cue, services, settings, closeCue, navigate } = useStore()
  const s = services.find((x) => x.id === cue)
  const [thread, setThread] = useState<Turn[]>(() => (cue ? threads.get(cue) ?? [] : []))
  const [mode, setMode] = useState<Mode>(thread.length ? 'answered' : 'ready')
  const [turns, setTurns] = useState<[number, number, number]>([0, 0, 0])
  const [draft, setDraft] = useState('')
  const [heard, setHeard] = useState('')
  const headRef = useRef<HTMLHeadingElement>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const timers = useRef<number[]>([])
  const opener = useRef<Element | null>(null)

  useEffect(() => {
    opener.current = document.activeElement
    headRef.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      timers.current.forEach(clearTimeout)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (cue) threads.set(cue, thread)
  }, [cue, thread])

  if (!s) return null

  function close() {
    closeCue()
    ;(opener.current as HTMLElement | null)?.focus?.()
  }

  const nudge = () =>
    setTurns((t) => {
      const i = thread.length % 3
      const n = [...t] as [number, number, number]
      n[i] += 90
      return n
    })

  const ask = (q: string, via: Turn['via']) => {
    const text = q.trim()
    if (!text || !s) return
    nudge()
    setMode('thinking')
    timers.current.push(
      window.setTimeout(
        () => {
          setThread((t) => [...t, { q: text, a: cueAnswer(s, text, settings), via }])
          setMode('answered')
          setTimeout(() => endRef.current?.scrollIntoView({ behavior: reduce() ? 'auto' : 'smooth', block: 'end' }), 40)
        },
        reduce() ? 150 : 650,
      ),
    )
  }

  const startVoice = () => {
    setMode('listening')
    setHeard('')
    const words = TRANSCRIPT.split(' ')
    words.forEach((_, i) =>
      timers.current.push(window.setTimeout(() => setHeard(words.slice(0, i + 1).join(' ')), reduce() ? 0 : 450 + i * 420)),
    )
  }
  const finishVoice = () => {
    timers.current.forEach(clearTimeout)
    setHeard('')
    ask(TRANSCRIPT, 'voice')
  }
  const cancelVoice = () => {
    timers.current.forEach(clearTimeout)
    setHeard('')
    setMode(thread.length ? 'answered' : 'ready')
  }

  const status = { ready: 'Ready', listening: 'Listening…', thinking: 'Thinking…', answered: 'Answered' }[mode]
  const compact = thread.length > 0 || mode === 'thinking'
  const facts = [
    s.cutoff ? `Cancel by ${fmtShortVal(s.cutoff)}` : 'Cutoff unknown',
    s.nextCharge ? `${s.amount != null ? fmtMoney(s.amount, s.currency) : 'Charge'} on ${fmtShortVal(s.nextCharge)}` : null,
  ].filter(Boolean)

  return (
    <section
      aria-label={`Ask Cue about ${s.name}`}
      className="fixed inset-0 z-40 flex flex-col bg-canvas lg:left-auto lg:w-[440px] lg:border-l lg:border-line lg:shadow-[-24px_0_48px_-32px_rgb(41_16_68/0.25)]"
    >
      {/* Header: “‹ Study Desk” on mobile, title + close on desktop */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-line px-2 lg:h-16 lg:px-4">
        <button
          type="button"
          onClick={close}
          className="inline-flex min-h-11 min-w-0 items-center gap-1 rounded-lg px-2 text-[16px] font-medium text-ink hover:bg-lavender/60 lg:hidden"
        >
          <IconArrowLeft size={20} className="shrink-0" />
          <span className="truncate">{s.name}</span>
        </button>
        <div className="hidden items-center gap-2 lg:flex">
          <CueMark size={28} label="" />
          <span className="font-serif text-[22px]">Ask Cue</span>
        </div>
        <span className="mr-2 inline-flex items-center gap-1.5 text-caption font-semibold text-muted lg:mr-0 lg:ml-auto" role="status" aria-live="polite">
          <span className={cx('size-2 rounded-full', mode === 'listening' ? 'bg-pink' : mode === 'thinking' ? 'bg-lilac' : mode === 'answered' ? 'bg-success' : 'bg-line-strong')} aria-hidden />
          {status}
        </span>
        <IconButton label="Close Ask Cue" onClick={close} className="hidden lg:inline-flex">
          <IconX />
        </IconButton>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {/* Mark: generous when empty, shrinks above replies */}
        <div className={cx('cue-halo flex flex-col items-center px-4 text-center transition-[padding] duration-300 motion-reduce:transition-none', compact ? 'py-5' : 'py-12')}>
          <CueMark size={compact ? 56 : 148} turns={turns} listening={mode === 'listening'} />
          <h2 ref={headRef} tabIndex={-1} className={cx('font-serif outline-none transition-[font-size] duration-300 motion-reduce:transition-none', compact ? 'mt-2 text-[24px] leading-7' : 'mt-6 text-[34px] leading-[38px]')}>
            Ask about <em className="not-italic">this renewal.</em>
          </h2>
          <p className="mt-3 inline-flex max-w-full flex-wrap items-center justify-center gap-x-2 rounded-full border border-lavender bg-lavender px-3 py-1.5 text-support tabular-nums text-ink">
            <span className="font-semibold">{s.name}</span>
            {facts.map((f) => (
              <span key={f} className="text-muted">
                · {f}
              </span>
            ))}
          </p>
        </div>

        <div className="space-y-5 px-4 py-5 lg:px-5">
          {thread.map((t, i) => (
            <div key={i} className="wt-reveal space-y-2">
              <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-2 text-[15px] text-white">
                {t.q}
                {t.via === 'voice' && <span className="ml-2 text-caption text-white/80">(voice demo)</span>}
              </p>
              <div className="rounded-[20px] border border-line bg-surface p-4">
                <p className="text-[16px] leading-6 tabular-nums">{t.a.text}</p>
                {(t.a.details || t.a.source) && (
                  <div className="mt-3 space-y-0.5 border-t border-line pt-3 text-support tabular-nums">
                    {t.a.details && <div className="font-medium text-ink">{t.a.details}</div>}
                    {t.a.source && <div className="text-muted">{t.a.source}</div>}
                  </div>
                )}
                {!t.a.grounded && <div className="mt-3 border-t border-line pt-3 text-support text-muted">Not in this record, so Cue won’t guess.</div>}
                {t.a.action && (
                  <Button
                    variant={i === thread.length - 1 ? 'primary' : 'secondary'}
                    size="sm"
                    className="mt-3"
                    onClick={() => {
                      closeCue()
                      navigate({ name: 'reminder', id: s.id })
                    }}
                  >
                    {t.a.action === 'manage' ? 'Manage reminder' : 'Preview reminder'}
                  </Button>
                )}
              </div>
            </div>
          ))}
          {mode === 'thinking' && (
            <p className="wt-reveal text-support text-muted" aria-hidden>
              Cue is checking {s.name}’s details…
            </p>
          )}

          <div>
            <p className="mb-2 text-caption font-semibold uppercase tracking-[0.08em] text-muted">{thread.length ? 'Ask another' : 'Try asking'}</p>
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={mode === 'thinking' || mode === 'listening'}
                  onClick={() => ask(q, 'tap')}
                  className="min-h-11 rounded-full border border-line-strong bg-surface px-4 font-heading text-[14px] font-medium text-ink transition-[border-color,background-color,transform] hover:border-lilac hover:bg-lavender/40 motion-safe:active:scale-[0.97] disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
          <div ref={endRef} />
        </div>
      </div>

      {/* Composer: thumb reach */}
      <div className="shrink-0 border-t border-line bg-surface px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 lg:px-5">
        {mode === 'listening' ? (
          <div className="space-y-3">
            <div className="rounded-lg bg-lavender/60 px-4 py-3" aria-live="polite">
              <p className="text-caption font-semibold uppercase tracking-[0.08em] text-primary">Listening · simulated voice demo</p>
              <p className="mt-1 min-h-7 text-[18px] leading-7 text-ink">{heard || <span className="text-muted">Say your question…</span>}</p>
            </div>
            <div className="flex gap-2">
              <Button onClick={cancelVoice}>Cancel</Button>
              <Button variant="primary" className="flex-1" disabled={!heard} onClick={finishVoice}>
                Done speaking
              </Button>
            </div>
            <p className="text-caption text-muted">No microphone is used. This plays a sample transcript.</p>
          </div>
        ) : (
          <form
            className="flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              ask(draft, 'type')
              setDraft('')
            }}
          >
            <label htmlFor="cue-input" className="sr-only">
              Type a question about {s.name}
            </label>
            <input
              id="cue-input"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={`Ask about ${s.name}`}
              autoComplete="off"
              className="min-h-12 min-w-0 flex-1 rounded-lg border border-line-strong bg-surface px-3 text-[16px] placeholder:text-faint focus:border-primary focus:outline-none focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-0"
            />
            <button
              type="button"
              onClick={startVoice}
              disabled={mode === 'thinking'}
              aria-label="Start simulated voice demo"
              title="Voice demo (simulated)"
              className="flex size-12 shrink-0 items-center justify-center rounded-lg border border-line-strong text-primary hover:bg-lavender/60 active:bg-lavender disabled:opacity-50"
            >
              <IconMic size={20} />
            </button>
            <button
              type="submit"
              aria-label="Send question"
              disabled={!draft.trim() || mode === 'thinking'}
              className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-primary text-white hover:bg-primary-hover active:bg-primary-press disabled:bg-line-strong"
            >
              <IconSend size={20} />
            </button>
          </form>
        )}
      </div>
    </section>
  )
}
