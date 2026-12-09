export type DateVal = { date: string; time: string | null; tz: string }

export type Status = 'active' | 'paused' | 'cancelled'
export type Frequency = 'weekly' | 'monthly' | 'quarterly' | 'yearly'
export type Currency = 'INR' | 'USD' | 'EUR' | 'GBP'
export type LeadDays = 7 | 3 | 1
export type Language = 'english' | 'hinglish'

export type HistoryEvent = { id: string; at: string; text: string }

export const payments = { unknown: 'Not confirmed', recurring: 'Recurring AutoPay', once: 'One-time purchase', prepaid: 'Prepaid plan', coins: 'Coin purchase' }
export type Service = {
  customInterval?: { unit: 'days' | 'months'; count: number }
  payment?: keyof typeof payments
  id: string
  name: string
  plan: 'trial' | 'paid'
  amount: number | null
  currency: Currency
  frequency: Frequency | null
  trialEnd: DateVal | null
  nextCharge: DateVal | null
  cutoff: DateVal | null
  status: Status
  providerUrl: string
  customLogo?: string
  source: { kind: 'manual'; importKey?: string } | { kind: 'email'; sender: string; received: string; label: string }
  /** null = follow the default from Settings */
  leadDays: LeadDays | null
  /** null = follow the default language from Settings */
  language: Language | null
  /** Local send time for date-only deadlines, e.g. '09:00' */
  sendTime: string
  /** WhatsApp reminder confirmed for this service */
  whatsapp: boolean
  history: HistoryEvent[]
}

export type Basis = 'email' | 'calculated' | 'review'

export type ReviewField = {
  key: string
  label: string
  value: string
  basis: Basis
  note?: string
  /** The sentence in the email this value came from */
  excerpt?: string
}

export type DateChoice = { id: string; date: string; label: string }

export type EmailReview = {
  id: string
  name: string
  sender: string
  received: string
  plan: 'trial' | 'paid'
  amount: number | null
  currency: Currency
  frequency: Frequency | null
  fields: ReviewField[]
  /** Candidate dates for the next charge, with the email sentence they came from */
  chargeChoices: DateChoice[]
  cutoffChoices: DateChoice[]
  excerpt: string
  highlights: string[]
}

export type Settings = {
  name: string
  email: string
  timezone: string
  language: Language
  defaultLead: LeadDays
  channels: { email: boolean; inApp: boolean; whatsapp: boolean }
  phone: { country: string; number: string; verified: boolean } | null
  mailbox: { connected: boolean; address: string }
  /** Clearly identified demo profile with a pre-verified WhatsApp number */
  demoProfile: boolean
}
