import type { Service } from './types'

export type ForecastService = Service & { customInterval?: { unit: 'days' | 'months'; count: number } }
const day = 86400000
export function monthlyTotals(services: Service[], demo=false) {
  const totals=new Map<Service['currency'], number>()
  for(const s of services){
    if(s.status!=='active'||s.plan!=='paid'||s.amount==null||!Number.isFinite(s.amount)||s.amount<0)continue
    if(s.payment!=='recurring' && !(demo && !s.payment))continue
    const c=s.customInterval
    if(c && (!Number.isSafeInteger(c.count)||c.count<1))continue
    const factor=c?(c.unit==='days'?365.2425/12:1)/c.count:
      s.frequency?{weekly:52/12,monthly:1,quarterly:1/3,yearly:1/12}[s.frequency]:0
    if(factor)totals.set(s.currency,(totals.get(s.currency)??0)+s.amount*factor)
  }
  return totals
}
function date(value: string) {
  const time = Date.parse(value + 'T00:00:00Z')
  return Number.isFinite(time) && new Date(time).toISOString().slice(0,10) === value ? time : null
}
/** Calendar projection [start, start + days). Amounts remain in their own currencies.
 * The recorded next-charge date anchors every month calculation, avoiding February drift.
 */
export function forecast(services: ForecastService[], start: string, days: number) {
  const from = date(start)
  if (from === null || !Number.isInteger(days) || days < 1 || days > 366) throw Error('Invalid forecast window')
  const end = from + days * day
  const minor: Record<string, number> = {}
  const omitted: string[] = []
  const charges: { id: string; date: string; amount: number; currency: string }[] = []
  for (const s of services) {
    if (s.status !== 'active' || ['once','prepaid','coins'].includes(s.payment ?? '')) continue
    const anchor = s.nextCharge && date(s.nextCharge.date)
    if (anchor == null || s.amount == null || !Number.isFinite(s.amount) || s.amount < 0) { omitted.push(s.id); continue }
    const custom = s.customInterval
    if (custom && (!Number.isInteger(custom.count) || custom.count < 1 || !['days','months'].includes(custom.unit))) { omitted.push(s.id); continue }
    const months = custom?.unit === 'months' ? custom.count : custom ? 0 : ({monthly:1,quarterly:3,yearly:12} as Record<string,number>)[s.frequency ?? ''] ?? 0
    const stepDays = custom?.unit === 'days' ? custom.count : !custom && s.frequency === 'weekly' ? 7 : 0
    // Unconfirmed recurring payments and unknown cadence only contribute their stated next charge.
    const repeat = s.payment === 'recurring' && (months > 0 || stepDays > 0)
    const base = new Date(anchor)
    const amount = Math.round(s.amount * 100)
    let n = 0
    if (repeat && anchor < from) n = months ? Math.max(0, Math.floor(((new Date(from).getUTCFullYear()-base.getUTCFullYear())*12+new Date(from).getUTCMonth()-base.getUTCMonth())/months)-1) : Math.max(0,Math.floor((from-anchor)/(stepDays*day)))
    for (; ; n++) {
      let due = anchor + n * stepDays * day
      if (months) {
        const first = new Date(Date.UTC(base.getUTCFullYear(),base.getUTCMonth()+n*months,1))
        const last = new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate()
        due = Date.UTC(first.getUTCFullYear(),first.getUTCMonth(),Math.min(base.getUTCDate(),last))
      }
      if (!Number.isFinite(due) || due >= end) break
      if (due >= from) {
        minor[s.currency] = (minor[s.currency] ?? 0) + amount
        charges.push({id:s.id,date:new Date(due).toISOString().slice(0,10),amount:amount/100,currency:s.currency})
      }
      if (!repeat) break
    }
  }
  return {totals:Object.fromEntries(Object.entries(minor).map(([key,value])=>[key,value/100])),charges,omitted}
}
