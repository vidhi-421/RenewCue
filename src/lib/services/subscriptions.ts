import type { Database } from '../database.types'
import { getSupabase } from '../supabase'
import { payments, type Service, type DateVal } from '../types'

type Row = Database['public']['Tables']['subscriptions']['Row']

function deadline(date: string | null, time: string | null, tz: string | null): DateVal | null {
  return date && tz ? { date, time: time?.slice(0, 5) ?? null, tz } : null
}

// Presentation metadata is private to the owner. Never treat it as delivery or consent evidence.
export function decodeSubscription(row: Row): Service {
  const source = row.source as Service['source'] & {
    payment?: keyof typeof payments
    customLogo?: string
    history?: Service['history']
    customInterval?: Service['customInterval']
  }
  return {
    id: row.id, name: row.name, amount: row.amount,
    customInterval: source.customInterval && ['days','months'].includes(source.customInterval.unit) && Number.isInteger(source.customInterval.count) && source.customInterval.count > 0 && source.customInterval.count <= 1200 ? source.customInterval : undefined,
    plan: row.plan as Service['plan'], currency: row.currency as Service['currency'],
    frequency: row.frequency as Service['frequency'], status: row.status as Service['status'],
    trialEnd: deadline(row.trial_end_date, row.trial_end_time, row.trial_end_timezone),
    nextCharge: deadline(row.next_charge_date, row.next_charge_time, row.next_charge_timezone),
    cutoff: deadline(row.cutoff_date, row.cutoff_time, row.cutoff_timezone),
    providerUrl: row.provider_url ?? '',
    source: source.kind === 'email'
      ? { kind: 'email', sender: String(source.sender), received: String(source.received), label: String(source.label) }
      : { kind: 'manual', importKey: typeof source.importKey === 'string' ? source.importKey : undefined },
    language: row.language as Service['language'], leadDays: row.lead_days as Service['leadDays'],
    sendTime: row.send_time.slice(0, 5), whatsapp: row.whatsapp_enabled,
    payment: source.payment && Object.prototype.hasOwnProperty.call(payments, source.payment) ? source.payment : 'unknown',
    customLogo: typeof source.customLogo === 'string' && source.customLogo.startsWith('data:image/png;base64,') ? source.customLogo : undefined,
    history: Array.isArray(source.history) ? source.history.filter(h => h && typeof h.id === 'string' && typeof h.at === 'string' && typeof h.text === 'string') : [],
  }
}

export function encodeSubscription(s: Service) {
  if (s.customInterval && (!['days','months'].includes(s.customInterval.unit) || !Number.isInteger(s.customInterval.count) || s.customInterval.count < 1 || s.customInterval.count > 1200)) throw new Error('Invalid custom interval')
  const raw = s.providerUrl.trim()
  const url = raw ? new URL(/^https?:\/\//i.test(raw) ? raw : 'https://' + raw) : null
  if (url?.username || url?.password) throw new Error('Invalid provider address')
  return {
    name: s.name, plan: s.plan, currency: s.currency, amount: s.amount, frequency: s.frequency,
    status: s.status, provider_url: url?.href ?? null,
    trial_end_date: s.trialEnd?.date ?? null, trial_end_time: s.trialEnd?.time ?? null,
    trial_end_timezone: s.trialEnd?.tz ?? null,
    next_charge_date: s.nextCharge?.date ?? null, next_charge_time: s.nextCharge?.time ?? null,
    next_charge_timezone: s.nextCharge?.tz ?? null,
    cutoff_date: s.cutoff?.date ?? null, cutoff_time: s.cutoff?.time ?? null,
    cutoff_timezone: s.cutoff?.tz ?? null,
    source: { ...s.source, payment: s.payment, customLogo: s.customLogo, history: s.history, customInterval: s.customInterval },
    language: s.language, lead_days: s.leadDays, send_time: s.sendTime, whatsapp_enabled: s.whatsapp,
  }
}

// Keep the parent row for the signed delivery log without counting a retired
// test as a customer's subscription. This only affects presentation.
export function isArchivedDeliveryTest(row: Row) {
  const source = row.source
  return row.status === 'cancelled' && source !== null && typeof source === 'object' &&
    !Array.isArray(source) && source.archivedDeliveryTest === true && typeof source.testMarker === 'string'
}

export async function readSubscriptions(owner: string) {
  const services: Service[] = []
  for (let start = 0; ; start += 100) {
    const { data } = await getSupabase().from('subscriptions').select()
      .eq('user_id', owner).order('id').range(start, start + 99).throwOnError()
    services.push(...data.filter(row => !isArchivedDeliveryTest(row)).map(decodeSubscription))
    if (data.length < 100) return services
  }
}

export async function writeSubscription(owner: string, s: Service, existing: boolean, expected?: Service) {
  const table = getSupabase().from('subscriptions')
  const values = encodeSubscription(s)
  if (expected) {
    const query=table.update(values).eq('user_id',owner).eq('id',s.id).eq('source',JSON.stringify(encodeSubscription(expected).source))
    const {data}=await query.select().single().throwOnError()
    return decodeSubscription(data)
  }
  const query = existing
    ? table.update(values).eq('user_id', owner).eq('id', s.id)
    : table.insert({ user_id: owner, ...values })
  const { data } = await query.select().single().throwOnError()
  return decodeSubscription(data)
}

export async function removeSubscription(owner: string, id: string) {
  await getSupabase().from('subscriptions').delete().eq('user_id', owner).eq('id', id)
    .select('id').single().throwOnError()
}
