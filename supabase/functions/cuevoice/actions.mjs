const name = v => typeof v==='string' && /^[\p{L}\p{M}\p{N} .+&'-]{1,70}$/u.test(v) && v.trim()===v
const money = v => typeof v==='number' && Number.isFinite(v) && v>0 && v<=9999999 && Math.abs(v*100-Math.round(v*100))<0.000001
const currency = v => ['INR','USD','EUR','GBP'].includes(v)
const frequency = v => ['weekly','monthly','quarterly','yearly'].includes(v)
const date = v => typeof v==='string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().startsWith(v+'T')
const actions={
  add:[{name},a=>'add my '+a.name+' subscription'],
  details:[{currency,amount:money,frequency,date},a=>a.currency+' '+a.amount+' '+a.frequency+' on '+a.date],
  price:[{name,currency,amount:money},a=>'set my '+a.name+' price to '+a.currency+' '+a.amount],
  cycle:[{name,frequency},a=>'set my '+a.name+' billing cycle to '+a.frequency],
  renewal:[{name,date},a=>'set my '+a.name+' renewal date to '+a.date],
  reminder:[{days:v=>[1,3,7].includes(v)},a=>'remind me '+a.days+' days before renewal'],
  budget:[{currency,amount:money},a=>'budget '+a.currency+' '+a.amount],
  savings:[{name},a=>'how much can I save by cancelling '+a.name],
  guidance:[{name},a=>'help me cancel '+a.name],
}
const reads={scan:'scan my gmail',enable:'enable hourly gmail scanning',disable:'disable hourly gmail scanning',upcoming:'upcoming payments',annual:'annual forecast',monthly:'next month',trial:'expiring free trials',increases:'price increases',decreases:'price decreases',briefing:'financial briefing'}
export const instructions='Interpret English, Hindi or Hinglish. Return only a JSON object with action and the exact named fields. Use unknown for ambiguous or missing details. Never supply unstated names, dates, currencies or amounts. Use an ISO date only for an explicit calendar date. Available schemas: '+Object.entries(actions).map(([action,[fields]])=>[action,...Object.keys(fields)].join(' ')).join('; ')+'. No-field actions: '+Object.keys(reads).join(', ')+'. details is a response giving billing details.'
export function canonicalCommand(value){
  if(!value || typeof value!=='object'||Array.isArray(value)||typeof value.action!=='string')return null
  if(Object.hasOwn(reads,value.action))return Object.keys(value).length===1?reads[value.action]:null
  if(!Object.hasOwn(actions,value.action))return null
  const [fields,render]=actions[value.action]
  if(Object.keys(value).length!==Object.keys(fields).length+1 || !Object.entries(fields).every(([key,valid])=>valid(value[key])))return null
  return render(value)
}
