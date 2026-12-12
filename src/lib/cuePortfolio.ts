import { forecast } from './forecast'
import type { Service } from './types'
export function portfolioAnswer(query:string,services:Service[],selected:Service,today:string) {
  const q=query.toLowerCase()
  const base=new Date(today+'T00:00:00Z')
  const next=new Date(Date.UTC(base.getUTCFullYear(),base.getUTCMonth()+1,1))
  const end=new Date(Date.UTC(base.getUTCFullYear(),base.getUTCMonth()+2,1))
  if(/expiring free trials|trial expiry|खत्म होने वाले ट्रायल/.test(q)){
    const limit=+base+30*86400000
    const trials=services.filter(s=>s.status==='active'&&s.plan==='trial'&&s.trialEnd&&Date.parse(s.trialEnd.date)>=+base&&Date.parse(s.trialEnd.date)<limit)
    return {grounded:true,text:trials.map(s=>s.name+' · '+s.trialEnd?.date).join('\n')||'No confirmed trial expirations in the next 30 days.'}
  }
  if(/increased in price|price increases/.test(q)){
    const increases=services.flatMap(s=>s.history.filter(h=>h.text.startsWith('Price changed from ')&&h.text.includes('· Increase of')).map(h=>s.name+' · '+h.at+' · '+h.text))
    return {grounded:true,text:increases.join('\n')||'No recorded price increases.'}
  }
  const nextMonth=/next month|अगले महीने|agle mahine/.test(q)
  const annual=/annual forecast|next year|अगले साल/.test(q)
  const upcoming=/upcoming payments|upcoming renewals|आगामी भुगतान/.test(q)
  const savings=q.includes('save by cancelling '+selected.name.toLowerCase())
  if(!nextMonth&&!annual&&!upcoming&&!savings)return
  const days=nextMonth?(+end-+next)/86400000:annual||savings?365:30
  const projection=forecast(savings?[selected]:services,nextMonth?next.toISOString().slice(0,10):today,days)
  const sums=Object.entries(projection.totals).map(([currency,n])=>currency+' '+n.toLocaleString('en-IN')).join(', ')
  const summary=upcoming?projection.charges.sort((a,b)=>a.date.localeCompare(b.date)).slice(0,10).map(c=>services.find(s=>s.id===c.id)?.name+' · '+c.date+' · '+c.currency+' '+c.amount).join('\n'):sums
  return {grounded:true,text:(savings?'Projected charges avoided over 365 days':nextMonth?'Next calendar month':annual?'365-day forecast':'Upcoming payments in 30 days')+' — '+(summary||'No confirmed charges')+(projection.omitted.length?' (incomplete billing details excluded)':'')}
}
