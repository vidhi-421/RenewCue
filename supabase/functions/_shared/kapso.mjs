const base='https://api.kapso.ai/meta/whatsapp/v24.0'
export async function kapsoRequest(key,path,body){
  if(!key || !/^\d+\/(messages|message_templates)(\?|$)/.test(path))throw Error('Invalid Kapso configuration')
  return fetch(base+'/'+path,{method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(8000),
    headers:{'X-API-Key':key,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined})
}
export async function approvedKapsoTemplates(key,waba){
  const response=await kapsoRequest(key,waba+'/message_templates?limit=100')
  if(!response.ok)throw Error('Template lookup failed')
  const data=await response.json()
  const templates={}
  for(const reason of ['renewal','cutoff','trial','price']){
    const name=reason+'_reminder'
    const template=data.data?.find(t=>t.name===name&&t.language==='en'&&t.status==='APPROVED'&&t.category==='UTILITY')
    const body=template?.components?.find(c=>c.type==='BODY')?.text
    const parameters=typeof body==='string'?[...new Set(body.match(/\{\{\d+\}\}/g)??[])].sort():[]
    if(JSON.stringify(parameters)!==JSON.stringify(['{{1}}','{{2}}']))throw Error('Template requires approval and two body variables')
    if(template.components?.some(c=>c.type!=='BODY'&&JSON.stringify(c).includes('{{')))throw Error('Unsupported template variables')
    for(const language of ['english','hinglish'])templates[reason+'_'+language]={name,code:'en'}
  }
  return templates
}
export function sendKapsoTemplate(key,sender,to,template){
  if(!/^\d{5,25}$/.test(sender)||!/^\d{8,15}$/.test(to))throw Error('Invalid sender or recipient')
  return kapsoRequest(key,sender+'/messages',{messaging_product:'whatsapp',to,type:'template',template})
}
