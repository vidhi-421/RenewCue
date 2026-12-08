import { forwardRef, useId, type ButtonHTMLAttributes, type ReactNode } from 'react'

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

/* ---------- Cue mark: three open arcs around “cue” ---------- */
export function CueMark({
  size = 72,
  turns = [0, 0, 0],
  ring = false,
  className,
}: {
  size?: number
  /** rotation in degrees for violet, lilac and pink arcs */
  turns?: [number, number, number]
  /** briefly close the pink arc into a full ring */
  ring?: boolean
  className?: string
}) {
  const arcs = [
    { r: 44, color: '#6c44d9', dash: '62 38', start: -40, w: 5 },
    { r: 36, color: '#9671f6', dash: '48 52', start: 110, w: 5 },
    { r: 28, color: '#bca6ff', dash: '34 66', start: 220, w: 5 },
  ]
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="Cue" className={className}>
      {arcs.map((a, i) => (
        <g key={i} className="wt-arc" style={{ transform: `rotate(${a.start + turns[i]}deg)` }}>
          <circle
            cx="50"
            cy="50"
            r={a.r}
            fill="none"
            stroke={a.color}
            strokeWidth={a.w}
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray={a.dash}
            className={i === 2 && ring ? 'wt-ring' : undefined}
          />
        </g>
      ))}
      <text x="50" y="57" textAnchor="middle" fontFamily="Instrument Serif, serif" fontStyle="italic" fontSize="24" fill="#584575">
        cue
      </text>
    </svg>
  )
}

/* ---------- Buttons ---------- */
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { icon?: ReactNode }

export const PrimaryButton = forwardRef<HTMLButtonElement, BtnProps>(function PrimaryButton({ className, children, icon, type = 'button', ...rest }, ref) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx(
        'inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-wt-violet px-6 text-[16px] font-semibold text-white',
        'shadow-[0_8px_24px_-10px_rgb(109_40_206/0.7)] transition-[background-color,transform,box-shadow] duration-150',
        'hover:bg-wt-violet-press active:bg-wt-violet-press motion-safe:active:scale-[0.98] active:shadow-none',
        'focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-wt-pink',
        'disabled:cursor-default disabled:bg-wt-lilac disabled:shadow-none',
        className,
      )}
      {...rest}
    >
      {children}
      {icon}
    </button>
  )
})

export function SecondaryButton({ className, children, icon, type = 'button', ...rest }: BtnProps) {
  return (
    <button
      type={type}
      className={cx(
        'inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-wt-line bg-white px-5 text-[15px] font-medium text-wt-plum',
        'transition-[background-color,transform] duration-150 hover:bg-wt-lavender/60 active:bg-wt-lavender motion-safe:active:scale-[0.98]',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wt-violet',
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
    </button>
  )
}

/* ---------- Progress ---------- */
export function Progress({ step, total }: { step: number; total: number }) {
  return (
    <div className="flex items-center gap-3" role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={step} aria-label={`Step ${step} of ${total}`}>
      <div className="flex gap-1" aria-hidden>
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={cx(
              'h-1.5 rounded-full transition-all duration-300',
              i + 1 === step ? 'w-5 bg-wt-violet' : i + 1 < step ? 'w-1.5 bg-wt-pink' : 'w-1.5 bg-wt-line',
            )}
          />
        ))}
      </div>
      <span className="text-[13px] font-medium text-wt-soft tabular-nums">
        {step}/{total}
      </span>
    </div>
  )
}

/* ---------- Gradient stage behind the main preview ---------- */
export function Stage({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cx('rounded-[28px] bg-[linear-gradient(150deg,#ddd0ff_0%,#eee9ff_55%,#ddd0ff_100%)] p-3 sm:p-5', className)}>
      {children}
    </div>
  )
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('rounded-[20px] bg-white p-5 shadow-[0_1px_0_rgb(41_16_68/0.04),0_12px_32px_-20px_rgb(41_16_68/0.25)]', className)}>{children}</div>
}

/* ---------- Email excerpt with highlightable facts ---------- */
export type Segment = string | { key: 'amount' | 'charge' | 'cutoff'; text: string }

export function EmailExcerpt({
  from,
  subject,
  segments,
  lit,
}: {
  from: string
  subject: string
  segments: Segment[]
  lit: Partial<Record<'amount' | 'charge' | 'cutoff', boolean>>
}) {
  return (
    <Card>
      <div className="flex items-center gap-3 border-b border-wt-line pb-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-wt-lavender text-[15px] font-semibold text-wt-violet" aria-hidden>
          SD
        </span>
        <div className="min-w-0 text-[13px] leading-[18px]">
          <div className="font-semibold text-wt-plum">{from}</div>
          <div className="truncate text-wt-soft">{subject}</div>
        </div>
        <span className="ml-auto shrink-0 text-[12px] text-wt-soft tabular-nums">16 Nov</span>
      </div>
      <p className="pt-4 text-[17px] leading-[28px] text-wt-plum tabular-nums">
        {segments.map((s, i) =>
          typeof s === 'string' ? (
            <span key={i}>{s}</span>
          ) : (
            <mark key={i} data-on={!!lit[s.key]} className="wt-mark bg-transparent font-semibold text-wt-plum">
              {s.text}
            </mark>
          ),
        )}
      </p>
    </Card>
  )
}

/* ---------- Date row ---------- */
export function DateRow({
  label,
  value,
  emphasis,
  aside,
  quote,
}: {
  label: string
  value: ReactNode
  emphasis?: boolean
  aside?: ReactNode
  quote?: string
}) {
  return (
    <div className={cx('relative', emphasis ? 'rounded-2xl bg-wt-blush/70 p-4 pl-5' : 'px-1 py-3')}>
      {emphasis && <span aria-hidden className="absolute inset-y-4 left-0 w-1 rounded-full bg-wt-pink" />}
      <div className="flex items-baseline justify-between gap-3">
        <span className={cx('text-[13px] font-semibold uppercase tracking-[0.08em]', emphasis ? 'text-wt-violet' : 'text-wt-soft')}>{label}</span>
        {aside}
      </div>
      <div className={cx('mt-1 tabular-nums text-wt-plum', emphasis ? 'text-[26px] leading-8 font-semibold tracking-[-0.01em]' : 'text-[18px] leading-6 font-medium')}>
        {value}
      </div>
      {quote && <div className="mt-1.5 text-[13px] leading-[18px] text-wt-soft">from “<span className="wt-mark" data-on="true">{quote}</span>”</div>}
    </div>
  )
}

/* ---------- Choice group (timing + language selector) ---------- */
export function ChoiceGroup<T extends string | number>({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string; hint?: string }[]
}) {
  const id = useId()
  return (
    <div>
      <div id={id} className="mb-2 text-[14px] font-semibold text-wt-plum">
        {label}
      </div>
      <div role="radiogroup" aria-labelledby={id} className="grid grid-cols-2 gap-1 rounded-full bg-wt-lavender/70 p-1">
        {options.map((o) => {
          const sel = o.value === value
          return (
            <button
              key={String(o.value)}
              type="button"
              role="radio"
              aria-checked={sel}
              onClick={() => onChange(o.value)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                  e.preventDefault()
                  const i = options.findIndex((x) => x.value === value)
                  const n = options[(i + (e.key === 'ArrowRight' ? 1 : options.length - 1)) % options.length]
                  onChange(n.value)
                  ;(e.currentTarget.parentElement?.querySelectorAll('button')[options.indexOf(n)] as HTMLButtonElement)?.focus()
                }
              }}
              tabIndex={sel ? 0 : -1}
              className={cx(
                'min-h-11 rounded-full px-3 text-[15px] font-semibold transition-[background-color,color,box-shadow,transform] duration-150 motion-safe:active:scale-[0.97]',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wt-violet',
                sel ? 'bg-white text-wt-violet shadow-[0_2px_8px_-2px_rgb(109_40_206/0.35)]' : 'text-wt-soft hover:text-wt-plum',
              )}
            >
              {o.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export const LanguageSelector = ({ value, onChange }: { value: 'english' | 'hinglish'; onChange: (v: 'english' | 'hinglish') => void }) => (
  <ChoiceGroup
    label="Language"
    value={value}
    onChange={onChange}
    options={[
      { value: 'english', label: 'English' },
      { value: 'hinglish', label: 'Hinglish' },
    ]}
  />
)

/* ---------- WhatsApp message preview ---------- */
export function MessagePreview({ text, time, label = 'WhatsApp preview' }: { text: string; time: string; label?: string }) {
  return (
    <figure className="rounded-[20px] bg-[#F7F1FF] p-3">
      <figcaption className="mb-2 flex items-center gap-2 px-1 text-[12px] font-semibold uppercase tracking-[0.08em] text-wt-soft">
        <span className="flex size-6 items-center justify-center rounded-full bg-wt-violet text-white" aria-hidden>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 11.5a8 8 0 0 1-11.8 7.1L4 20l1.4-4.1A8 8 0 1 1 20 11.5Z" />
          </svg>
        </span>
        {label}
      </figcaption>
      <div className="relative max-w-[340px] rounded-2xl rounded-tl-md bg-white px-4 pb-2 pt-3 shadow-[0_1px_2px_rgb(41_16_68/0.08)]">
        <p className="text-[16px] leading-[24px] text-wt-plum tabular-nums" aria-live="polite">
          {text}
        </p>
        <p className="mt-1 text-right text-[12px] text-wt-soft tabular-nums">{time}</p>
      </div>
    </figure>
  )
}

/* ---------- Headline: Instrument Serif with one italic phrase ---------- */
export function Headline({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <div>
      <h1 tabIndex={-1} className="outline-none font-serif text-[40px] leading-[44px] tracking-[-0.01em] text-wt-plum sm:text-[52px] sm:leading-[56px]">{children}</h1>
      {sub && <p className="mt-3 text-[16px] leading-6 text-wt-soft">{sub}</p>}
    </div>
  )
}
