import { useId } from 'react'
import { TIMEZONES } from '../lib/dates'
import { Input, Select, cx } from './ui'
import { IconAlert } from './icons'

export type DateDraft = { unknown: boolean; date: string; time: string; tz: string }
export const emptyDate = (tz: string): DateDraft => ({ unknown: true, date: '', time: '', tz })

/**
 * Date with optional exact time. A date without a time is stored and shown as a date only;
 * the timezone only applies when a time is entered.
 */
export function DateField({
  label,
  value,
  onChange,
  error,
  hint,
  unknownLabel = 'Unknown',
}: {
  label: string
  value: DateDraft
  onChange: (v: DateDraft) => void
  error?: string | null
  hint?: string
  unknownLabel?: string
}) {
  const id = useId()
  const set = (p: Partial<DateDraft>) => onChange({ ...value, ...p })
  return (
    <fieldset className={cx('relative rounded-lg border px-4 pb-4 pt-3', error ? 'border-error/60 bg-error-bg/30' : 'border-line bg-surface')}>
      <legend className="sr-only">{label}</legend>
      <div className="flex flex-wrap items-center justify-between gap-x-2">
        <span aria-hidden className="text-support font-medium text-ink">
          {label}
        </span>
        <label className="-mr-1 inline-flex min-h-11 cursor-pointer items-center gap-2 px-1 text-support text-muted">
          <input
            type="checkbox"
            className="size-4 accent-primary"
            checked={value.unknown}
            onChange={(e) => set({ unknown: e.target.checked })}
          />
          {unknownLabel}
        </label>
      </div>
      {!value.unknown && (
        <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_120px]">
          <div>
            <label htmlFor={`${id}-d`} className="mb-1 block text-caption font-medium text-muted">
              Date
            </label>
            <Input id={`${id}-d`} type="date" value={value.date} invalid={!!error} onChange={(e) => set({ date: e.target.value })} />
          </div>
          <div>
            <label htmlFor={`${id}-t`} className="mb-1 block text-caption font-medium text-muted">
              Time <span className="font-normal">(optional)</span>
            </label>
            <Input id={`${id}-t`} type="time" value={value.time} onChange={(e) => set({ time: e.target.value })} />
          </div>
          {value.time && (
            <div className="sm:col-span-2">
              <label htmlFor={`${id}-z`} className="mb-1 block text-caption font-medium text-muted">
                Timezone for this time
              </label>
              <Select id={`${id}-z`} value={value.tz} onChange={(e) => set({ tz: e.target.value })}>
                {Object.entries(TIMEZONES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </Select>
            </div>
          )}
        </div>
      )}
      {error ? (
        <p role="alert" className="mt-2 flex items-start gap-1.5 text-support text-error">
          <IconAlert size={16} className="mt-0.5 shrink-0" />
          {error}
        </p>
      ) : (
        <p className="mt-2 text-support text-muted">
          {value.unknown ? hint ?? 'Leave unknown if the provider hasn’t said.' : value.time ? 'Shown with time and timezone.' : 'No time given, so this shows as a date only.'}
        </p>
      )}
    </fieldset>
  )
}
