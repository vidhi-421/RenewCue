import type { LeadDays, Service } from './types'
export function proposedCueEdit(command:string,service:Service): {amount:number}|{leadDays:LeadDays}|undefined {
  const q=command.trim().toLowerCase()
  const price=/^(?:change|set) (?:my )?(.+?) price to (₹|inr|usd|gbp|eur)\s*(\d{1,7}(?:\.\d{1,2})?)$/.exec(q)
  if(price && price[1]===service.name.toLowerCase() && (price[2]==='₹'?'INR':price[2].toUpperCase())===service.currency && +price[3]>0)
    return {amount:+price[3]}
  const reminder=/^remind me (one|three|seven|1|3|7) days? before renewal$/.exec(q)
  if(reminder)return {leadDays:({one:1,three:3,seven:7}[reminder[1]]??Number(reminder[1])) as LeadDays}
}
