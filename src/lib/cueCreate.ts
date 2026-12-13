import type { Currency, Frequency, Service } from './types'

export function validBillingDate(value:string) {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false
  const time=Date.parse(value+'T00:00:00Z')
  return Number.isFinite(time)&&new Date(time).toISOString().slice(0,10)===value
}

export function billingDetails(text:string){
  const match=/^(INR|USD|GBP|EUR|₹)\s*(\d{1,7}(?:\.\d{1,2})?)\s+(weekly|monthly|quarterly|yearly)\s+(?:on\s+)?(\d{4}-\d{2}-\d{2})$/i.exec(text.trim())
  if(!match || Number(match[2])<=0 || !validBillingDate(match[4]))return
  return {currency:(match[1]==='₹'?'INR':match[1].toUpperCase()) as Currency,amount:Number(match[2]),frequency:match[3].toLowerCase() as Frequency,date:match[4]}
}

export function newVoiceService(name:string,details:NonNullable<ReturnType<typeof billingDetails>>,zone:string):Service{
  return {id:crypto.randomUUID(),name,amount:details.amount,currency:details.currency,frequency:details.frequency,
    plan:'paid',payment:'recurring',status:'active',nextCharge:{date:details.date,time:null,tz:zone},cutoff:null,
    trialEnd:null,providerUrl:'',source:{kind:'manual',importKey:'cuevoice:'+name.trim().normalize('NFKC').toLowerCase()},
    sendTime:'09:00',leadDays:null,language:null,whatsapp:false,history:[]}
}
export type BillingDraft = Partial<NonNullable<ReturnType<typeof billingDetails>>>
export function collectBilling(text:string,prior:BillingDraft={}):BillingDraft {
  const result={...prior}
  const full=billingDetails(text)
  if(full)return full
  const normalized=text.trim().replace(/[०-९]/g,c=>String(c.charCodeAt(0)-2406))
  const price=/^(?:(INR|USD|EUR|GBP|₹)\s*)?(\d{1,7}(?:\.\d{1,2})?)\s*(rupees|रुपये|रुपए|rupaye)?$/i.exec(normalized)
  if(price && Number(price[2])>0){
    result.amount=Number(price[2])
    if(price[1]||price[3])result.currency=(price[3]||price[1]==='₹'?'INR':price[1].toUpperCase()) as Currency
  }
  const cycles:Record<string,Frequency>={monthly:'monthly',मासिक:'monthly','हर महीने':'monthly',mahine:'monthly',yearly:'yearly',annual:'yearly',सालाना:'yearly',weekly:'weekly',साप्ताहिक:'weekly',quarterly:'quarterly',तिमाही:'quarterly'}
  if(cycles[normalized.toLowerCase()])result.frequency=cycles[normalized.toLowerCase()]
  if(validBillingDate(normalized))result.date=normalized
  if(['INR','USD','EUR','GBP'].includes(normalized.toUpperCase()))result.currency=normalized.toUpperCase() as Currency
  return result
}
export function missingBilling(value:BillingDraft){
  if(value.amount==null)return 'What is the subscription amount?'
  if(!value.currency)return 'Which currency: INR, USD, EUR or GBP?'
  if(!value.frequency)return 'Is billing weekly, monthly, quarterly or yearly?'
  if(!value.date)return 'What is the next charge date? Use YYYY-MM-DD.'
  return ''
}
