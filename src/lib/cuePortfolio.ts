import { forecast, monthlyTotals } from './forecast'
import type { Service } from './types'
export function portfolioAnswer(query:string,services:Service[],selected:Service,today:string) {
  const q=query.toLowerCase()
  if(/spending every month|monthly spending|har mahine kitna|हर महीने कितना/.test(q)){
    const amounts=[...monthlyTotals(services)].map(([c,n])=>c+' '+n.toFixed(2))
    return {grounded:true,text:amounts.length?'Estimated monthly cost of confirmed recurring paid plans: '+amounts.join(', '):'No confirmed recurring paid amounts.'}
  }
  const week=/renewing this week|renewals this week|इस हफ्ते|is hafte/.test(q)
  if(week||/next subscription renew|next renewal/.test(q)){
    const rows=forecast(services.filter(s=>s.payment==='recurring'),today,week?7:365)
    const dates=rows.charges.sort((a,b)=>a.date.localeCompare(b.date)).slice(0,week?undefined:1)
    return {grounded:true,text:(week?'Next 7 days':'Next renewal within 365 days')+' · '+(dates.map(d=>services.find(s=>s.id===d.id)?.name+' '+d.date+' '+d.currency+' '+d.amount).join(', ')||'No confirmed charges')+(rows.omitted.length?' (incomplete records excluded)':'')}
  }
  const base=new Date(today+'T00:00:00Z')
  const next=new Date(Date.UTC(base.getUTCFullYear(),base.getUTCMonth()+1,1))
  const end=new Date(Date.UTC(base.getUTCFullYear(),base.getUTCMonth()+2,1))
  if(/expiring free trials|trial expiry|खत्म होने वाले ट्रायल/.test(q)){
    const limit=+base+30*86400000
    const trials=services.filter(s=>s.status==='active'&&s.plan==='trial'&&s.trialEnd&&Date.parse(s.trialEnd.date)>=+base&&Date.parse(s.trialEnd.date)<limit)
    return {grounded:true,text:trials.map(s=>s.name+' · '+s.trialEnd?.date).join('\n')||'No confirmed trial expirations in the next 30 days.'}
  }
  if(/becoming more expensive|increased in price|price increases|price decreases|decreased in price/.test(q)){
    const direction=q.includes('decreas')?'Decrease':'Increase'
    const increases=services.flatMap(s=>s.history.filter(h=>h.text.startsWith('Price changed from ')&&h.text.includes('· '+direction+' of')).map(h=>s.name+' · '+h.at+' · '+h.text))
    return {grounded:true,text:increases.join('\n')||'No recorded price '+direction.toLowerCase()+'s.'}
  }
  const budget=/^(?:monthly )?budget (inr|usd|eur|gbp|₹)\s*(\d{1,8}(?:\.\d{1,2})?)$/.exec(q)
  if(budget){
    const currency=budget[1]==='₹'?'INR':budget[1].toUpperCase()
    const f=forecast(services,next.toISOString().slice(0,10),(+end-+next)/86400000)
    const total=f.totals[currency]??0
    const gap=Math.max(0,Math.round((total-Number(budget[2]))*100)/100)
    const largest=f.charges.filter(c=>c.currency===currency).sort((a,b)=>b.amount-a.amount)[0]
    return {grounded:true,text:'Next month: '+currency+' '+total+'. '+(gap?'Over budget by '+currency+' '+gap+'. Review '+services.find(s=>s.id===largest?.id)?.name+' before renewal.':'Within the stated budget.')+(f.omitted.length?' Incomplete billing records excluded.':'')}
  }
  const nextMonth=/monthly subscription expenses|next month|अगले महीने|agle mahine/.test(q)
  const annual=/annual forecast|next year|अगले साल/.test(q)
  const upcoming=/financial briefing|upcoming payments|upcoming renewals|आगामी भुगतान/.test(q)
  const savings=q.includes('save by cancelling '+selected.name.toLowerCase())
  if(!nextMonth&&!annual&&!upcoming&&!savings)return
  const days=nextMonth?(+end-+next)/86400000:annual||savings?365:30
  const projection=forecast(savings?[selected]:services,nextMonth?next.toISOString().slice(0,10):today,days)
  const sums=Object.entries(projection.totals).map(([currency,n])=>currency+' '+n.toLocaleString('en-IN')).join(', ')
  const summary=upcoming?projection.charges.sort((a,b)=>a.date.localeCompare(b.date)).slice(0,10).map(c=>services.find(s=>s.id===c.id)?.name+' · '+c.date+' · '+c.currency+' '+c.amount).join('\n'):sums
  return {grounded:true,text:(savings?'Projected charges avoided over 365 days':nextMonth?'Next calendar month':annual?'365-day forecast':'Upcoming payments in 30 days')+' — '+(summary||'No confirmed charges')+(projection.omitted.length?' (incomplete billing details excluded)':'')}
}
