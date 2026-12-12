import { identifyBrand } from './brands'
import { priceChange } from './priceChange'
import { parseEmail } from './parser'
import { TODAY } from './dates'
import type { Service } from './types'

export type Evidence = {id:string; domain?:string|null; text:string; date:string; received?:number}
export function cancellationNotice(m:Evidence) {
  const text=m.text.split('\n').slice(2).join('\n')
  return !!verifiedProvider(m) && /\b(?:your (?:subscription|membership) (?:has been |is |was )?cancelled|your (?:membership|subscription) will not renew|cancellation confirmed|(?:subscription|membership) cancelled)\b/i.test(text.replace(/canceled/gi,'cancelled')) &&
    !/\b(?:if|unless|would|could|may be|not cancelled|failed|request received|pending)\b/i.test(text)
}
export function verifiedProvider(m: Evidence) {
  if (!m.domain) return
  const display = m.text.split('\n')[0].replace(/^From:\s*/i,'').replace(/<[^>]*>/g,'').replace(/["']/g,'').trim()
  return identifyBrand(display, m.domain)
}

export function proposedPrice(m:Evidence, services:Service[]) {
  const provider=verifiedProvider(m)
  if (!provider || !m.received || m.received > Date.now()+300000 || Date.now()-m.received > 30*86400000) return
  const matches=services.filter(s=>s.status==='active' && identifyBrand(s.name)?.id===provider.id)
  if(matches.length!==1) return
  const s=matches[0]
  if(s.plan!=='paid'||s.payment!=='recurring'||s.customInterval||!s.frequency||s.amount==null) return
  const text=m.text.split('\n').slice(2).join('\n')
  if(/\b(?:offer|discount|upgrade|downgrade|save|trial|optional|tax|may|could|if you|up to)\b/i.test(text)) return
  const changes=[...text.matchAll(/\b(?:price|fee|subscription cost)(?: will| is| has)? (?:change|increase|decrease|changing|increasing|decreasing|changed|increased|decreased) from (INR|USD|EUR|GBP|₹|€|£)\s*(\d+(?:\.\d{1,2})?) to (INR|USD|EUR|GBP|₹|€|£)\s*(\d+(?:\.\d{1,2})?)(?=\s|[.!](?:\s|$)|$)/gi)]
  if(changes.length!==1) return
  const [,a,old,b,next]=changes[0]
  const currencies: Record<string,string> = {'₹':'INR','€':'EUR','£':'GBP'}
  const currency = currencies[a] ?? a.toUpperCase()
  const cycles=['weekly','monthly','quarterly','yearly'].filter(c=>new RegExp('\\b'+c+'\\b|per '+c.slice(0,-2)+'\\b','i').test(text))
  if(cycles.length!==1||cycles[0]!==s.frequency||currency!==(currencies[b] ?? b.toUpperCase())||currency!==s.currency||Number(old)!==s.amount||Number(next)<=0) return
  const change=priceChange(s,{...s,amount:Number(next)})
  if ((/\bincreas/i.test(changes[0][0]) && Number(next)<Number(old)) ||
      (/\bdecreas/i.test(changes[0][0]) && Number(next)>Number(old))) return
  if(!change || s.history.some(event=>event.id==='gmail:'+m.id)) return
  return {service:s,amount:Number(next),change}
}

export function proposedRenewal(m: Evidence, services: Service[]) {
  const provider = verifiedProvider(m)
  if (!provider || !m.received || m.received > Date.now()+300000 || Date.now()-m.received > 30*86400000) return
  const matches = services.filter(s => s.status==='active' && identifyBrand(s.name)?.id===provider.id)
  const s=matches[0]
  if (matches.length!==1 || s.plan!=='paid' || s.payment!=='recurring' ||
      s.history.some(h=>h.id==='gmail:'+m.id)) return
  const body=m.text.split('\n').slice(2).join('\n')
  if (/cancel|will not renew|trial|failed|declined|offer|refund|price change|\bif\b/i.test(body) ||
      !/renews|renewal date|next (?:billing|payment|charge)/i.test(body)) return
  const parsed=parseEmail('Subscription\n'+body,[],[],true)
  if(parsed.kind!=='parsed') return
  const {chargeChoices,frequency,amount,currency}=parsed.review
  const date=chargeChoices[0]?.date
  if(chargeChoices.length!==1 || date<TODAY || (s.nextCharge && date<=s.nextCharge.date) ||
     (frequency && frequency!==s.frequency) || (amount!=null && (amount!==s.amount || currency!==s.currency))) return
  return {service:s,date}
}
