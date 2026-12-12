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
