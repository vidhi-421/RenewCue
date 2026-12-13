import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store'
import { fmtShortVal } from '../lib/dates'
import { fmtMoney } from '../lib/reminders'
import { SUGGESTIONS, cueAnswer, type CueReply } from '../lib/cue'
import { prepareCueAction, executeCueAction } from '../lib/cueTransaction'
import { getSupabase } from '../lib/supabase'
import { portfolioAnswer } from '../lib/cuePortfolio'
import { TODAY } from '../lib/dates'
import { billingDetails, collectBilling, missingBilling, newVoiceService, type BillingDraft } from '../lib/cueCreate'
import type { Service } from '../lib/types'
import { normalizeCueCommand } from '../lib/cueNormalize'
import { proposedCueEdit } from '../lib/cueEdit'
import { VoiceInput } from '../components/VoiceInput'
import { CueMark } from '../components/brand'
import { Button, IconButton, cx } from '../components/ui'
import { IconArrowLeft, IconSend, IconX } from '../components/icons'

type Turn = { q: string; a: CueReply; via: 'tap' | 'type' | 'voice' }
type Mode = 'ready' | 'listening' | 'thinking' | 'answered'

const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function AskCue() {
  const { cue, services, settings, upsertService, closeCue, navigate } = useStore()
  const s = services.find((x) => x.id === cue)
  const [thread, setThread] = useState<Turn[]>([])
  const [mode, setMode] = useState<Mode>(thread.length ? 'answered' : 'ready')
  const [turns, setTurns] = useState<[number, number, number]>([0, 0, 0])
  const [proposal, propose] = useState<{command:string;before:typeof s}|null>(null)
  const [adding,setAdding]=useState('')
  const billing=useRef<BillingDraft>({})
  const [creation,setCreation]=useState<Service|null>(null)
  const [feedback, report] = useState('')
  const saving=useRef(false)
  const transaction=useRef('')
  const confirmationExpires=useRef(0)
  const confirmationOwner=useRef('')
  const confirmButton=useRef<HTMLButtonElement>(null)
  const transcript = useRef('')
  const [draft, setDraft] = useState('')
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

  useEffect(() => { setThread([]); billing.current={};setAdding('');setCreation(null);propose(null); report(''); setDraft('') }, [cue])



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

  const ask = async (q: string, via: Turn['via']) => {
    let text = normalizeCueCommand(q)
    const {data:identity}=await getSupabase().auth.getUser()
    if(!identity.user || settings.demoProfile){report('Sign in to use CueVoice actions.');return}
    const owner=identity.user.id
    if (!text) return
    if((creation || proposal) && /^(confirm|yes confirm|हाँ पुष्टि करें|पुष्टि करें|haan confirm)$/i.test(text)){confirmButton.current?.click();return}
    if(/^(cancel|रद्द करें)$/i.test(text)){setAdding('');setCreation(null);propose(null);report('');return}
    if(saving.current)return
    confirmationOwner.current=owner
    confirmationExpires.current=Date.now()+120000
    propose(null)
    report('')
    if(!settings.demoProfile && (via==='voice' || /[ऀ-ॿ]/.test(text))){
      try{
        const {data,error}=await getSupabase().functions.invoke('cuevoice',{body:{action:'intent',text}})
        if(!error && typeof data?.command==='string')text=data.command
      }catch{/* The reviewed transcript still supports the local command parser. */}
    }
    setCreation(null)
    const add=/^add my (.{1,70}) subscription$/i.exec(text) || /^(.{1,70}) ka subscription add karo$/i.exec(text) || /^(.{1,70}) की सदस्यता जोड़ो$/i.exec(text)
    if(add || adding){
      if(settings.demoProfile){report('Sign in to add a subscription.');return}
      if(text.toLowerCase()==='cancel'){setAdding('');return}
      const name=add?.[1]??adding
      if(services.some(item=>item.name.toLowerCase()===name.toLowerCase())){setAdding('');report('This subscription already exists.');return}
      if(add)billing.current={}
      billing.current=add?{}:collectBilling(text,billing.current)
      const missing=missingBilling(billing.current)
      const details=missing?undefined:billing.current as NonNullable<ReturnType<typeof billingDetails>>
      if(!details){setAdding(name);report(name+' · '+missing);return}
      try{transaction.current=await prepareCueAction({action:'create',value:{name,...details,timezone:settings.timezone}});setAdding('');setCreation(newVoiceService(name,details,settings.timezone))}
      catch{report('Could not prepare subscription. Try again.')}return
    }
    const cancel=/^help me cancel (.{1,70})$/i.exec(text)
    if(cancel){
      const matches=services.filter(service=>service.name.toLowerCase()===cancel[1].toLowerCase())
      if(matches.length!==1){report('Which saved subscription do you mean?');return}
      closeCue();navigate({name:'detail',id:matches[0].id});return
    }
    if(/^(scan my gmail|continue gmail scan)$/i.test(text)){
      saving.current=true
      if(settings.demoProfile){saving.current=false;report('Sign in to scan Gmail.');return}
      try{
        const storageKey='cuevoice-gmail-page:'+owner
        const page=text.toLowerCase()==='continue gmail scan'?localStorage.getItem(storageKey) || undefined:undefined
        const {data,error}=await getSupabase().functions.invoke('gmail',{body:{action:'scan',page}})
        if(error||!Array.isArray(data?.messages))throw Error()
        if(data.page)localStorage.setItem(storageKey,data.page);else localStorage.removeItem(storageKey)
        report(data.page?'Scanned one page. Say continue Gmail scan for the next page. Review candidates in Gmail imports.':'Scan complete. Review candidates in Gmail imports.')
      }catch{report('Could not scan Gmail. Check your connection in Settings.')}
      finally{saving.current=false}
      return
    }
    if(/^(enable|disable) hourly gmail scanning$/i.test(text) && !settings.demoProfile){
      try{transaction.current=await prepareCueAction({action:'gmail',value:text.toLowerCase().startsWith('enable')});propose({command:text.toLowerCase(),before:s})}catch{report('Could not prepare Gmail preference.')}return
    }
    const targets=services.filter(item=>proposedCueEdit(text,item))
    if(targets.length>1 && !/^remind me /i.test(text)){report("Multiple subscriptions match. Open the one you want to edit.");return}
    const target=targets.length===1?targets[0]:s
    const edit=target && proposedCueEdit(text,target)
    if(edit){
      if(settings.demoProfile){report('Sign in to change a saved subscription.');return}
      const action='amount' in edit?'price':'frequency' in edit?'cycle':'nextCharge' in edit?'renewal':'reminder'
      const value='amount' in edit?edit.amount:'frequency' in edit?edit.frequency:'nextCharge' in edit?edit.nextCharge.date:edit.leadDays
      try{transaction.current=await prepareCueAction({action,id:target.id,value});propose({command:text,before:target})}catch{report('Could not prepare change.')}

      return
    }
    const query=text
    nudge()
    setMode('thinking')
    timers.current.push(
      window.setTimeout(
        () => {
          setThread((t) => [...t, { q: text, a: s ? (portfolioAnswer(query,services,s,TODAY) ?? cueAnswer(s, query, settings)) : {text:'Add a subscription by saying add my Netflix subscription.',grounded:true}, via }])
          setMode('answered')
          setTimeout(() => endRef.current?.scrollIntoView({ behavior: reduce() ? 'auto' : 'smooth', block: 'end' }), 40)
        },
        reduce() ? 150 : 650,
      ),
    )
  }

  const status = { ready: 'Ready', listening: 'Listening…', thinking: 'Thinking…', answered: 'Answered' }[mode]
  const compact = thread.length > 0 || mode === 'thinking'
  const facts = [
    s?.cutoff ? `Cancel by ${fmtShortVal(s.cutoff)}` : 'Cutoff unknown',
    s?.nextCharge ? `${s.amount != null ? fmtMoney(s.amount, s.currency) : 'Charge'} on ${fmtShortVal(s.nextCharge)}` : null,
  ].filter(Boolean)

  return (
    <section
      aria-label={`Ask Cue about ${s?.name ?? 'your subscriptions'}`}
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
          <span className="truncate">{s?.name ?? 'your subscriptions'}</span>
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
            <span className="font-semibold">{s?.name ?? 'your subscriptions'}</span>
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
                      if(s)navigate({ name: 'reminder', id: s.id })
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
              Cue is checking {s?.name ?? 'your subscriptions'}’s details…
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
        {creation && <div className="rounded-lg border border-line p-3"><p>Add {creation.name} · paid recurring · {creation.currency} {creation.amount} {creation.frequency} · next charge {creation.nextCharge?.date}</p>
          <Button onClick={()=>setCreation(null)}>Cancel</Button><button ref={confirmButton} className="px-3 py-2 text-primary" onClick={async()=>{
            if(saving.current || settings.demoProfile)return
            const {data}=await getSupabase().auth.getUser()
            if(data.user?.id!==confirmationOwner.current || Date.now()>confirmationExpires.current){setCreation(null);report('Confirmation expired. Please repeat your command.');return}
            saving.current=true;setCreation(null)
            try{await executeCueAction(transaction.current);report('Subscription saved.');window.dispatchEvent(new Event('cuevoice-saved'))}
            catch{report('Could not confirm the new subscription.')}
            finally{saving.current=false}
          }}>Confirm subscription</button></div>}
        {proposal && <div className="rounded-lg border border-line p-3"><p>{proposal.before?.name} · {proposal.command}</p>
          <Button onClick={()=>propose(null)}>Cancel</Button>
          <button ref={confirmButton} className="px-3 py-2 text-primary" onClick={async()=>{
            if(saving.current)return
            const {data:identity}=await getSupabase().auth.getUser()
            if(identity.user?.id!==confirmationOwner.current || Date.now()>confirmationExpires.current){propose(null);report('Confirmation expired. Please repeat your command.');return}
            if(/^(enable|disable) hourly gmail scanning$/.test(proposal.command)){
              const enabled=proposal.command.startsWith('enable')
              propose(null)
              if(settings.demoProfile)return
              saving.current=true
              try{
                const data=await executeCueAction(transaction.current)
                const error=false
                report(!error && data?.enabled===enabled?'Hourly Gmail scanning '+(enabled?'enabled.':'disabled.'):'Could not confirm hourly scanning.')
              }catch{report('Could not confirm hourly scanning.')}
              finally{saving.current=false}
              return
            }
            const target=services.find(item=>item.id===proposal.before?.id)
            const edit=target && proposedCueEdit(proposal.command,target)
            propose(null)
            if(!edit || !target || target!==proposal.before || settings.demoProfile){report('Subscription changed. Review it again.');return}
            saving.current=true
            try{await executeCueAction(transaction.current);report('Change saved.');window.dispatchEvent(new Event('cuevoice-saved'))}
            catch{report('Could not confirm the change.')}
            finally{saving.current=false}
          }}>Confirm change</button></div>}
        {feedback && <p role="status">{feedback}</p>}
        <VoiceInput answer={feedback || thread[thread.length-1]?.a.text} onTranscript={text=>{transcript.current=text;setDraft(text)}} />
          <form
            className="flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              void ask(draft, draft===transcript.current?'voice':'type')
              transcript.current=''
              setDraft('')
            }}
          >
            <label htmlFor="cue-input" className="sr-only">
              Type a question about {s?.name ?? 'your subscriptions'}
            </label>
            <input
              id="cue-input"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={`Ask about ${s?.name ?? 'your subscriptions'}`}
              autoComplete="off"
              className="min-h-12 min-w-0 flex-1 rounded-lg border border-line-strong bg-surface px-3 text-[16px] placeholder:text-faint focus:border-primary focus:outline-none focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-0"
            />
            <button
              type="submit"
              aria-label="Send question"
              disabled={!draft.trim() || mode === 'thinking'}
              className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-primary text-white hover:bg-primary-hover active:bg-primary-press disabled:bg-line-strong"
            >
              <IconSend size={20} />
            </button>
          </form>
      </div>
    </section>
  )
}
