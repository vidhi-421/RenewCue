import { IconCheck, IconMessage } from './icons'
import { cx } from './ui'

/** Mirrors the WhatsApp template RenewCue sends. Simulated: no real message leaves the prototype. */
export function MessagePreview({
  text,
  sendLabel,
  onView,
  language,
  state = 'scheduled',
  className,
}: {
  text: string
  sendLabel?: string
  onView?: () => void
  language?: string
  state?: 'scheduled' | 'delivered' | 'off'
  className?: string
}) {
  return (
    <figure className={cx('rounded-lg border border-line bg-surface p-4', state === 'off' && 'opacity-60', className)}>
      <figcaption className="mb-3 flex items-center justify-between gap-2 text-caption font-medium text-muted">
        <span className="inline-flex items-center gap-1.5">
          <IconMessage size={14} /> WhatsApp from RenewCue{language && ` · ${language}`}
        </span>
        {state === 'delivered' ? (
          <span className="inline-flex items-center gap-1 text-success">
            <IconCheck size={14} /> Delivered (simulated)
          </span>
        ) : state === 'off' ? (
          <span>Won’t be sent</span>
        ) : (
          <span>Preview</span>
        )}
      </figcaption>
      <div className="max-w-[420px] rounded-lg rounded-tl-sm border border-line bg-[#F7F3FF]">
        <p className="px-3.5 pb-2 pt-3 text-[15px] leading-[22px] text-ink tabular-nums">{text}</p>
        {sendLabel && <p className="px-3.5 pb-2 text-right text-caption text-faint tabular-nums">{sendLabel}</p>}
        {onView && (
          <button
            type="button"
            onClick={onView}
            className="flex min-h-11 w-full items-center justify-center border-t border-line text-support font-medium text-primary hover:bg-lavender/50"
          >
            View subscription
          </button>
        )}
      </div>
    </figure>
  )
}
