import {
  forwardRef,
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react'
import { IconAlert, IconCheck, IconChevronDown, IconInfo, IconX } from './icons'
import { useStore } from '../store'

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

/* ---------- Button ---------- */
type Variant = 'primary' | 'secondary' | 'quiet' | 'danger' | 'link'
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant
  icon?: ReactNode
  size?: 'md' | 'sm'
  block?: boolean
}

const VARIANT: Record<Variant, string> = {
  primary:
    'bg-primary text-white hover:bg-primary-hover active:bg-primary-press disabled:bg-line-strong disabled:text-white',
  secondary:
    'bg-surface text-ink border border-line-strong hover:border-primary hover:bg-lavender/50 active:bg-lavender disabled:text-faint disabled:border-line disabled:bg-surface',
  quiet: 'text-primary hover:bg-lavender active:bg-lavender-strong disabled:text-faint disabled:bg-transparent',
  danger: 'bg-error text-white hover:bg-[#8a2824] disabled:bg-line-strong',
  link: 'text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-primary disabled:text-faint !px-0 !min-h-0',
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', icon, size = 'md', block, className, children, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-lg font-heading font-semibold transition-colors disabled:cursor-not-allowed whitespace-nowrap',
        size === 'md' ? 'min-h-11 px-4 text-[15px]' : 'min-h-11 px-3 text-support',
        block && 'w-full',
        VARIANT[variant],
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
    </button>
  )
})

export function IconButton({ label, children, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx('inline-flex size-11 items-center justify-center rounded-lg text-muted hover:bg-lavender hover:text-ink', className)}
      {...rest}
    >
      {children}
    </button>
  )
}

/* ---------- Switch ---------- */
export function Switch({
  checked,
  onChange,
  label,
  description,
  disabled,
  id,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: ReactNode
  description?: ReactNode
  disabled?: boolean
  id?: string
}) {
  const auto = useId()
  const sid = id ?? auto
  return (
    <div className={cx('flex items-start justify-between gap-4 py-3', disabled && 'opacity-60')}>
      <div className="min-w-0">
        <label htmlFor={sid} className="block text-[15px] font-medium text-ink">
          {label}
        </label>
        {description && (
          <div id={`${sid}-d`} className="mt-0.5 text-support text-muted">
            {description}
          </div>
        )}
      </div>
      <button
        id={sid}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-describedby={description ? `${sid}-d` : undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="group -my-1 inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-1 disabled:cursor-not-allowed"
      >
        <span className="w-6 text-right text-caption font-medium text-muted tabular-nums">{checked ? 'On' : 'Off'}</span>
        <span
          className={cx(
            'relative h-6 w-10 rounded-full border transition-colors',
            checked ? 'border-primary bg-primary' : 'border-line-strong bg-surface group-hover:border-primary',
          )}
        >
          <span
            className={cx(
              'absolute top-[3px] size-4 rounded-full transition-all',
              checked ? 'left-[19px] bg-white' : 'left-[3px] bg-faint',
            )}
          />
        </span>
      </button>
    </div>
  )
}

/* ---------- Form fields ---------- */
export function Field({
  label,
  hint,
  error,
  children,
  htmlFor,
  optional,
}: {
  label: ReactNode
  hint?: ReactNode
  error?: string | null
  children: ReactNode
  htmlFor?: string
  optional?: boolean
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={htmlFor} className="mb-1.5 block text-support font-medium text-ink">
        {label}
        {optional && <span className="ml-1 font-normal text-muted">(optional)</span>}
      </label>
      {children}
      {error ? (
        <p id={htmlFor ? `${htmlFor}-err` : undefined} className="mt-1.5 flex items-start gap-1.5 text-support text-error">
          <IconAlert size={16} className="mt-0.5 shrink-0" />
          {error}
        </p>
      ) : hint ? (
        <p id={htmlFor ? `${htmlFor}-hint` : undefined} className="mt-1.5 text-support text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

export const inputClass = (invalid?: boolean) =>
  cx(
    'block w-full min-h-11 rounded-lg border bg-surface px-3 text-[15px] text-ink placeholder:text-faint transition-colors tabular-nums',
    'hover:border-muted focus:border-primary focus:bg-lavender/40 focus:outline-none focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-0',
    'disabled:bg-canvas disabled:text-faint disabled:border-line disabled:cursor-not-allowed',
    invalid ? 'border-error bg-error-bg/40' : 'border-line-strong',
  )

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(
  function Input({ invalid, className, ...rest }, ref) {
    return (
      <input
        ref={ref}
        aria-invalid={invalid || undefined}
        aria-describedby={rest.id ? (invalid ? `${rest.id}-err` : `${rest.id}-hint`) : undefined}
        className={cx(inputClass(invalid), className)}
        {...rest}
      />
    )
  },
)

export function Select({ invalid, className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }) {
  return (
    <div className="relative">
      <select aria-invalid={invalid || undefined} className={cx(inputClass(invalid), 'appearance-none pr-9', className)} {...rest}>
        {children}
      </select>
      <IconChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" />
    </div>
  )
}

export function Choice({
  type = 'radio',
  name,
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  type?: 'radio' | 'checkbox'
  name?: string
  checked: boolean
  onChange: (v: boolean) => void
  label: ReactNode
  description?: ReactNode
  disabled?: boolean
}) {
  return (
    <label
      className={cx(
        'flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 transition-colors',
        checked ? 'border-primary bg-lavender' : 'border-line-strong bg-surface hover:border-muted',
        disabled && 'cursor-not-allowed opacity-60',
      )}
    >
      <input
        type={type}
        name={name}
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-[3px] size-4 shrink-0 accent-primary"
      />
      <span className="min-w-0">
        <span className="block text-[15px] text-ink tabular-nums">{label}</span>
        {description && <span className="mt-0.5 block text-support text-muted">{description}</span>}
      </span>
    </label>
  )
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: ReactNode }[]
  label: string
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex w-full rounded-lg border border-line-strong bg-surface p-1 sm:w-auto">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            'min-h-10 flex-1 rounded-md px-3 font-heading text-support font-semibold transition-colors sm:flex-none',
            value === o.value ? 'bg-lavender text-primary' : 'text-muted hover:text-ink',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/* ---------- Status ---------- */
export function StatusTag({ status }: { status: 'active' | 'paused' | 'cancelled' | 'trial' | 'review' }) {
  const map = {
    active: { t: 'Active', dot: 'bg-success', c: 'text-success' },
    trial: { t: 'Free trial', dot: 'bg-primary', c: 'text-primary' },
    paused: { t: 'Paused', dot: 'bg-caution', c: 'text-caution' },
    cancelled: { t: 'Cancelled', dot: 'bg-faint', c: 'text-muted' },
    review: { t: 'Needs review', dot: 'bg-caution', c: 'text-caution' },
  }[status]
  return (
    <span className={cx('inline-flex items-center gap-1.5 text-support font-medium', map.c)}>
      <span className={cx('size-1.5 rounded-full', map.dot)} aria-hidden />
      {map.t}
    </span>
  )
}

export function BasisTag({ basis }: { basis: 'email' | 'calculated' | 'review' | 'you' }) {
  const map = {
    email: { t: 'From email', c: 'border-line-strong text-muted bg-surface' },
    calculated: { t: 'Calculated', c: 'border-line-strong text-muted bg-canvas' },
    review: { t: 'Needs review', c: 'border-caution/40 text-caution bg-caution-bg' },
    you: { t: 'Confirmed by you', c: 'border-success/30 text-success bg-success-bg' },
  }[basis]
  return (
    <span className={cx('inline-flex h-6 items-center whitespace-nowrap rounded-md border px-2 text-caption font-medium', map.c)}>{map.t}</span>
  )
}

export function Notice({
  tone = 'neutral',
  children,
  title,
}: {
  tone?: 'neutral' | 'error' | 'success' | 'caution'
  children?: ReactNode
  title?: ReactNode
}) {
  const c = {
    neutral: 'bg-lavender/60 border-lavender-strong text-ink',
    error: 'bg-error-bg border-error/25 text-ink',
    success: 'bg-success-bg border-success/25 text-ink',
    caution: 'bg-caution-bg border-caution/25 text-ink',
  }[tone]
  const Icon = tone === 'success' ? IconCheck : tone === 'neutral' ? IconInfo : IconAlert
  const ic = { neutral: 'text-primary', error: 'text-error', success: 'text-success', caution: 'text-caution' }[tone]
  return (
    <div role={tone === 'error' ? 'alert' : undefined} className={cx('flex gap-3 rounded-lg border px-3 py-3 text-support', c)}>
      <Icon size={18} className={cx('mt-px shrink-0', ic)} />
      <div className="min-w-0">
        {title && <div className="font-medium">{title}</div>}
        {children && <div className={cx(!!title && 'mt-0.5', 'text-muted')}>{children}</div>}
      </div>
    </div>
  )
}

export function Spinner({ size = 18 }: { size?: number }) {
  return (
    <span
      aria-hidden
      className="rc-spin inline-block rounded-full border-2 border-lavender-strong border-t-primary"
      style={{ width: size, height: size }}
    />
  )
}

/* ---------- Dialog & Sheet (native <dialog>: focus trap + Escape for free) ---------- */
export function useModal(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDialogElement>(null)
  const lastFocus = useRef<Element | null>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) {
      lastFocus.current = document.activeElement
      d.showModal()
    } else if (!open && d.open) {
      d.close()
      ;(lastFocus.current as HTMLElement | null)?.focus?.()
    }
  }, [open])
  useEffect(() => {
    const d = ref.current
    if (!d) return
    const onCancel = (e: Event) => {
      e.preventDefault()
      onClose()
    }
    d.addEventListener('cancel', onCancel)
    return () => d.removeEventListener('cancel', onCancel)
  }, [onClose])
  return ref
}

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  width = 480,
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  description?: ReactNode
  children?: ReactNode
  footer?: ReactNode
  width?: number
}) {
  const ref = useModal(open, onClose)
  const id = useId()
  return (
    <dialog
      ref={ref}
      aria-labelledby={`${id}-t`}
      className="m-auto w-[calc(100%-32px)] rounded-lg border border-line bg-surface p-0 shadow-[0_24px_64px_-24px_rgb(40_34_45/0.35)] backdrop:bg-ink/30"
      style={{ maxWidth: width }}
    >
      {open && (
        <div className="rc-rise">
          <div className="flex items-start justify-between gap-4 px-6 pt-6">
            <div>
              <h2 id={`${id}-t`} className="text-[20px] leading-7 font-bold tracking-[-0.01em]">
                {title}
              </h2>
              {description && <p className="mt-1.5 text-support text-muted">{description}</p>}
            </div>
            <IconButton label="Close" onClick={onClose} className="-mr-3 -mt-2">
              <IconX />
            </IconButton>
          </div>
          {children && <div className="px-6 pt-4">{children}</div>}
          {footer && <div className="flex flex-col-reverse gap-2 px-6 pb-6 pt-6 sm:flex-row sm:justify-end">{footer}</div>}
          {!footer && <div className="h-6" />}
        </div>
      )}
    </dialog>
  )
}

/** Desktop: right-hand sheet. Mobile: full-screen form. */
export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  children: ReactNode
  footer?: ReactNode
}) {
  const ref = useModal(open, onClose)
  const id = useId()
  return (
    <dialog
      ref={ref}
      aria-labelledby={`${id}-t`}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-surface p-0 md:left-auto md:w-[600px] md:border-l md:border-line"
    >
      {open && (
        <div className="rc-slide flex h-full flex-col">
          <header className="flex shrink-0 items-center justify-between gap-4 border-b border-line px-4 py-2 md:px-8 md:py-4">
            <h2 id={`${id}-t`} className="text-[20px] leading-7 font-bold tracking-[-0.01em]">
              {title}
            </h2>
            <IconButton label="Close" onClick={onClose} className="-mr-2">
              <IconX />
            </IconButton>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6 md:px-8">{children}</div>
          {footer && (
            <footer className="flex shrink-0 flex-col-reverse gap-2 border-t border-line bg-surface px-4 py-3 sm:flex-row sm:justify-end md:px-8 md:py-4">
              {footer}
            </footer>
          )}
        </div>
      )}
    </dialog>
  )
}

/* ---------- Toasts ---------- */
export function Toasts() {
  const { toasts } = useStore()
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-[88px] z-50 flex flex-col items-center gap-2 lg:bottom-8 lg:left-[216px]"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="rc-rise pointer-events-auto flex max-w-[480px] items-start gap-2.5 rounded-lg bg-ink px-4 py-3 text-support text-white shadow-lg"
        >
          {t.tone === 'success' ? (
            <IconCheck size={18} className="mt-px shrink-0 text-[#c9b3e6]" />
          ) : (
            <IconInfo size={18} className="mt-px shrink-0 text-[#c9b3e6]" />
          )}
          {t.text}
        </div>
      ))}
    </div>
  )
}

/* ---------- Layout helpers ---------- */
export function PageHeader({ title, sub, action, back }: { title: ReactNode; sub?: ReactNode; action?: ReactNode; back?: ReactNode }) {
  return (
    <header className="pb-6 pt-6 lg:pt-12">
      {back}
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h1 className="font-serif text-heading text-title">{title}</h1>
          {sub && <p className="mt-1 text-support text-muted tabular-nums">{sub}</p>}
        </div>
        {action}
      </div>
    </header>
  )
}

export function SectionLabel({ children, count }: { children: ReactNode; count?: number }) {
  return (
    <h2 className="flex items-baseline justify-between border-b border-line pb-3 text-[17px] leading-6 font-bold tracking-[-0.01em] text-title">
      <span>{children}</span>
      {count != null && <span className="text-support font-medium text-muted tabular-nums">{count}</span>}
    </h2>
  )
}

export function Fact({ label, children, sub }: { label: ReactNode; children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-0.5 border-b border-line py-3 sm:grid-cols-[200px_1fr] sm:gap-6">
      <dt className="text-support text-muted">{label}</dt>
      <dd className="min-w-0 tabular-nums">
        <div className="text-[15px] text-ink">{children}</div>
        {sub && <div className="mt-0.5 text-support text-muted">{sub}</div>}
      </dd>
    </div>
  )
}
