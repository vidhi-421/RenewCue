import type { ReactNode } from 'react'
import { cx } from './ui'

/** Instrument Serif wordmark with a pink “ping” dot. */
export function Wordmark({ className, size = 24 }: { className?: string; size?: number }) {
  return (
    <span className={cx('inline-flex items-baseline gap-0.5 font-sans font-semibold leading-none tracking-[-0.02em] text-ink', className)} style={{ fontSize: size }}>
      Renew<span className="text-primary">Cue</span>
      <span aria-hidden className="ml-0.5 inline-block size-[0.22em] translate-y-[-0.55em] rounded-full bg-pink" />
    </span>
  )
}

/**
 * Cue mark: three open arcs (violet, lilac, pink) around “cue” set in Poppins.
 * `turns` rotates each arc; `listening` spins one arc; `ring` closes the pink arc briefly.
 */
export function CueMark({
  size = 72,
  turns = [0, 0, 0],
  ring = false,
  listening = false,
  className,
  label = 'Cue',
}: {
  size?: number
  turns?: [number, number, number]
  ring?: boolean
  listening?: boolean
  className?: string
  label?: string
}) {
  const arcs = [
    // Violet, lilac and a small baby-pink accent
    { r: 44, color: '#6c44d9', dash: '62 38', start: -40 },
    { r: 36, color: '#9671f6', dash: '44 56', start: 110 },
    { r: 28, color: '#bca6ff', dash: '18 82', start: 230 },
  ]
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label={label}
      className={cx('transition-[width,height] duration-300 ease-out motion-reduce:transition-none', className)}
    >
      {arcs.map((a, i) => (
        <g key={i} className="wt-arc" style={{ transform: `rotate(${a.start + turns[i]}deg)` }}>
          <g className={listening && i === 1 ? 'cue-listen' : undefined}>
            <circle
              cx="50"
              cy="50"
              r={a.r}
              fill="none"
              stroke={a.color}
              strokeWidth={5}
              strokeLinecap="round"
              pathLength={100}
              strokeDasharray={a.dash}
              className={i === 2 && ring ? 'cue-ring' : undefined}
            />
          </g>
        </g>
      ))}
      <text x="50" y="57" textAnchor="middle" fontFamily="Poppins, sans-serif" fontWeight="700" fontSize="19" fill="#584575">
        cue
      </text>
    </svg>
  )
}

export type SlipRow = { label: string; value: ReactNode; emphasis?: boolean; hint?: ReactNode; flash?: boolean }

/**
 * The renewal slip: service name, amount and up to three aligned dates.
 * The emphasised row (usually “Cancel by”) carries the urgency in words and weight.
 */
export function RenewalSlip({
  name,
  amount,
  amountHint,
  rows,
  tag,
  footer,
  className,
}: {
  name: ReactNode
  amount?: ReactNode
  amountHint?: ReactNode
  rows: SlipRow[]
  tag?: ReactNode
  footer?: ReactNode
  className?: string
}) {
  return (
    <div className={cx('rounded-[20px] bg-surface shadow-[0_1px_0_rgb(41_16_68/0.04),0_20px_48px_-28px_rgb(41_16_68/0.35)]', className)}>
      <div className="flex items-start justify-between gap-4 px-5 pb-4 pt-5 sm:px-6">
        <div className="min-w-0">
          {tag && <div className="mb-1 text-caption font-semibold uppercase tracking-[0.08em] text-muted">{tag}</div>}
          <div className="font-heading text-[22px] leading-[28px] font-bold tracking-[-0.01em] text-title break-words">{name}</div>
        </div>
        {amount != null && (
          <div className="shrink-0 text-right">
            <div className="font-heading text-[22px] leading-7 font-bold tabular-nums text-title">{amount}</div>
            {amountHint && <div className="text-caption text-muted">{amountHint}</div>}
          </div>
        )}
      </div>
      {/* perforation */}
      <div aria-hidden className="relative mx-5 border-t-2 border-dashed border-line sm:mx-6" />
      <dl className="px-3 py-3 sm:px-4">
        {rows.map((r) => (
          <div
            key={r.label}
            className={cx(
              'grid grid-cols-[minmax(96px,auto)_1fr] items-baseline gap-x-4 rounded-lg px-2 py-2.5 sm:grid-cols-[140px_1fr]',
              r.emphasis && 'my-1 bg-lavender',
              r.flash && 'src-flash',
            )}
          >
            <dt className={cx('text-support', r.emphasis ? 'font-semibold text-ink' : 'text-muted')}>{r.label}</dt>
            <dd className="min-w-0 text-right tabular-nums">
              <span className={cx(r.emphasis ? 'text-[18px] leading-6 font-bold text-ink' : 'text-[16px] text-ink')}>{r.value}</span>
              {r.hint && <div className="text-caption text-muted">{r.hint}</div>}
            </dd>
          </div>
        ))}
      </dl>
      {footer && <div className="border-t border-line px-5 py-3 text-support text-muted sm:px-6">{footer}</div>}
    </div>
  )
}

/**
 * RenewCue logo: violet ribbon “q” with a pink fold.
 * Stand-in drawing until the supplied artwork is attached; replace the paths here to swap it.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" focusable="false" className={className}>
      {/* bowl */}
      <path d="M21.5 15.5A7.5 7.5 0 1 1 14 8a7.5 7.5 0 0 1 7.5 7.5Z" stroke="#6c44d9" strokeWidth="4.5" />
      {/* ribbon stem */}
      <path d="M21.5 9.5V25" stroke="#6c44d9" strokeWidth="4.5" strokeLinecap="butt" />
      {/* pink fold at the ribbon end */}
      <g className="logo-fold">
        <path d="M19.25 25H23.75L27.5 29.5H19.25Z" fill="#bca6ff" />
      </g>
    </svg>
  )
}

/** 44 × 44 px home control. Mark is 28 px on mobile, 32 px on desktop. */
export function LogoButton({ onClick, className }: { onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="RenewCue home"
      className={cx(
        'logo-btn -ml-2 inline-flex size-11 shrink-0 items-center justify-center rounded-lg lg:-ml-1.5',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        className,
      )}
    >
      <LogoMark className="size-7 lg:size-8" />
    </button>
  )
}
