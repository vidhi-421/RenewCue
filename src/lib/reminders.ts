import { NOW_MS, TODAY, addDays, fmtDay, fmtMs, fmtMsShort, fmtTime, localToMs, toMs, tzAbbr } from './dates'
import type { Currency, DateVal, Frequency, Language, LeadDays, Service, Settings } from './types'

export function fmtMoney(amount: number, currency: Currency) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: amount % 1 ? 2 : 0,
    minimumFractionDigits: amount % 1 ? 2 : 0,
  }).format(amount)
}

export const FREQ_LABEL: Record<Frequency, string> = {
  weekly: 'Weekly',
  monthly: 'Monthly',
  quarterly: 'Every 3 months',
  yearly: 'Yearly',
}
const FREQ_UNIT: Record<Frequency, string> = { weekly: 'week', monthly: 'month', quarterly: 'quarter', yearly: 'year' }
export const MONTHLY_FACTOR: Record<Frequency, number> = { weekly: 52 / 12, monthly: 1, quarterly: 1 / 3, yearly: 1 / 12 }

export function priceLabel(s: Pick<Service, 'amount' | 'currency' | 'frequency'>) {
  if (s.amount == null) return 'Price unknown'
  return s.frequency ? `${fmtMoney(s.amount, s.currency)} / ${FREQ_UNIT[s.frequency]}` : fmtMoney(s.amount, s.currency)
}

export type Anchor = { kind: 'cutoff' | 'charge' | 'trialEnd'; value: DateVal }

/** The earliest date the person needs to act on. */
export function anchorOf(s: Pick<Service, 'cutoff' | 'nextCharge' | 'trialEnd'> & Partial<Pick<Service,'plan'>>): Anchor | null {
  if (s.cutoff) return { kind: 'cutoff', value: s.cutoff }
  if (s.plan === 'trial' && s.trialEnd) return { kind: 'trialEnd', value: s.trialEnd }
  if (s.nextCharge) return { kind: 'charge', value: s.nextCharge }
  if (s.trialEnd) return { kind: 'trialEnd', value: s.trialEnd }
  return null
}

export const ANCHOR_LABEL: Record<Anchor['kind'], string> = {
  cutoff: 'cancellation cutoff',
  charge: 'next charge',
  trialEnd: 'trial end',
}

export const leadLabel = (days: LeadDays) => `${days} day${days === 1 ? '' : 's'} before`

/** Send time for a given lead, or null if it has already passed. */
export function sendTimeFor(s: Service, days: LeadDays, settings: Settings, sendTime = s.sendTime) {
  const anchor = anchorOf(s)
  if (!anchor) return null
  const ms = anchor.value.time
    ? localToMs(addDays(anchor.value.date,-days),anchor.value.time,anchor.value.tz||settings.timezone)
    : localToMs(addDays(anchor.value.date, -days), sendTime || '09:00', settings.timezone)
  return { ms, elapsed: ms <= NOW_MS, when: fmtMs(ms, settings.timezone), short: fmtMsShort(ms, settings.timezone) }
}

export type Reminder =
  | {
      state: 'scheduled'
      ms: number
      when: string
      short: string
      rule: string
      channels: string[]
      whatsapp: boolean
      language: Language
      catchUp: boolean
    }
  | { state: 'paused' | 'cancelled' | 'noDate' | 'noChannel' | 'passed' }

export function reminderFor(s: Service, settings: Settings): Reminder {
  if (s.status === 'cancelled') return { state: 'cancelled' }
  if (s.status === 'paused') return { state: 'paused' }
  if (['once','prepaid','coins'].includes(s.payment??'')) return {state:'noChannel'}
  const anchor = anchorOf(s)
  if (!anchor) return { state: 'noDate' }
  const anchorMs = anchor.value.time ? toMs(anchor.value,settings.timezone) : localToMs(anchor.value.date,'00:00',settings.timezone)
  if (anchorMs <= NOW_MS) return { state: 'passed' }

  const days = s.leadDays ?? settings.defaultLead
  const t = sendTimeFor(s, days, settings)!
  let ms = t.ms
  let catchUp = false
  if (t.elapsed) {
    // Too late for the chosen lead time: send a catch-up reminder this evening.
    catchUp = true
    const evening = localToMs(TODAY, '18:00', settings.timezone)
    ms = settings.demoProfile ? (evening < anchorMs ? evening : NOW_MS + 3_600_000) : t.ms
  }
  const whatsapp = settings.channels.whatsapp && !!settings.phone?.verified && s.whatsapp
  const channels = [settings.channels.inApp && 'In-app', whatsapp && 'WhatsApp'].filter(
    Boolean,
  ) as string[]
  if (!channels.length) return { state: 'noChannel' }
  return {
    state: 'scheduled',
    ms,
    when: fmtMs(ms, settings.timezone),
    short: fmtMsShort(ms, settings.timezone),
    rule: catchUp ? `Catch-up · ${leadLabel(days)} has passed` : `${leadLabel(days)} ${ANCHOR_LABEL[anchor.kind]}`,
    channels,
    whatsapp,
    language: s.language ?? settings.language,
    catchUp,
  }
}

function hinglishTime(time: string) {
  const h = Number(time.split(':')[0])
  const part = h < 12 ? 'subah' : h < 16 ? 'dopahar' : h < 20 ? 'shaam' : 'raat'
  return `${part} ${fmtTime(time).replace(/ (am|pm)$/, '')} baje`
}

/** The WhatsApp message RenewCue would send for this service. */
export function messageFor(s: Service, name: string, language: Language) {
  const who = name.trim() || 'there'
  const charge = s.nextCharge ?? s.trialEnd
  const amount = s.amount != null ? fmtMoney(s.amount, s.currency) : null
  const chargeDay = charge ? fmtDay(charge.date) : null
  const cut = s.cutoff

  if (language === 'hinglish') {
    const first =
      amount && chargeDay
        ? `${s.name} ka ${amount} charge ${chargeDay} ko expected hai.`
        : chargeDay
          ? `${s.name} ka agla charge ${chargeDay} ko expected hai.`
          : `${s.name} ka renewal aa raha hai.`
    const second = cut
      ? cut.time
        ? `Cancel karna hai toh ${fmtDay(cut.date)}, ${hinglishTime(cut.time)} ${tzAbbr(cut.tz)} tak kar lena.`
        : `Cancel karna hai toh ${fmtDay(cut.date)} tak kar lena.`
      : `Cancellation cutoff pata nahi hai, toh cancel karna hai toh charge se pehle kar lena.`
    return `Hi ${who}, ${first} ${second}`
  }
  const first =
    amount && chargeDay
      ? `${s.name} renews for ${amount} on ${chargeDay}.`
      : chargeDay
        ? `${s.name} renews on ${chargeDay}.`
        : `${s.name} renews soon.`
  const second = cut
    ? cut.time
      ? `If you want to cancel, the cutoff is ${fmtDay(cut.date)} at ${fmtTime(cut.time)} ${tzAbbr(cut.tz)}.`
      : `If you want to cancel, the cutoff is ${fmtDay(cut.date)}.`
    : `The cancellation cutoff isn’t known, so cancel before the charge if you want to stop.`
  return `Hi ${who}, ${first} ${second}`
}

export const FORECAST_END = '2026-11-30'

/** Expected charges through 30 Nov, per currency. Unknown prices are listed, not guessed. */
export function forecast(services: Service[]) {
  const items: { s: Service; amount: number }[] = []
  const unknown: Service[] = []
  for (const s of services) {
    if (s.status === 'cancelled' || !s.nextCharge || s.nextCharge.date > FORECAST_END) continue
    if (toMs({ ...s.nextCharge, time: s.nextCharge.time }, 'Asia/Kolkata') <= NOW_MS) continue
    if (s.amount == null) unknown.push(s)
    else items.push({ s, amount: s.amount })
  }
  const totals = new Map<Currency, number>()
  for (const i of items) totals.set(i.s.currency, (totals.get(i.s.currency) ?? 0) + i.amount)
  return { items, unknown, totals: [...totals] }
}

export function maskPhone(p: { country: string; number: string } | null) {
  if (!p) return ''
  return `${p.country} ••••• ••${p.number.slice(-3)}`
}
