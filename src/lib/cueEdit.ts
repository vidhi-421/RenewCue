import { validBillingDate } from './cueCreate'
import type { Frequency, LeadDays, Service } from './types'
export function proposedCueEdit(command:string,service:Service): {amount:number}|{leadDays:LeadDays}|{frequency:Frequency;customInterval:undefined}|{nextCharge:NonNullable<Service["nextCharge"]>}|undefined {
  const q=command.trim().toLowerCase()
  const price=/^(?:change|set) (?:my )?(.+?) price to (₹|inr|usd|gbp|eur)\s*(\d{1,7}(?:\.\d{1,2})?)$/.exec(q)
  if(price && price[1]===service.name.toLowerCase() && (price[2]==='₹'?'INR':price[2].toUpperCase())===service.currency && +price[3]>0)
    return {amount:+price[3]}
  const cycle=/^(?:set|change) (?:my )?(.+?) billing cycle to (weekly|monthly|quarterly|yearly)$/.exec(q)
  if(cycle && cycle[1]===service.name.toLowerCase())return {frequency:cycle[2] as Frequency,customInterval:undefined}
  const renewal=/^(?:set|change) (?:my )?(.+?) renewal date to (\d{4}-\d{2}-\d{2})$/.exec(q)
  if(renewal && renewal[1]===service.name.toLowerCase() && validBillingDate(renewal[2]) && service.nextCharge)
    return {nextCharge:{...service.nextCharge,date:renewal[2]}}
  const reminder=/^remind me (one|three|seven|1|3|7) days? before renewal$/.exec(q)
  if(reminder)return {leadDays:({one:1,three:3,seven:7}[reminder[1]]??Number(reminder[1])) as LeadDays}
}
