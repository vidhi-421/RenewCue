export async function graph({version,access},path,body){
  if(!/^v\d+\.\d+$/.test(version)||!access) throw Error('Invalid configuration')
  return fetch('https://graph.facebook.com/'+version+'/'+path,{
    method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(8000),
    headers:{Authorization:'Bearer '+access,'Content-Type':'application/json'},
    body:body?JSON.stringify(body):undefined
  })
}
export function sendTemplate(config,to,template){
  if(!/^\d+$/.test(config.sender)) throw Error('Invalid sender')
  return graph(config,config.sender+'/messages',{messaging_product:'whatsapp',to,type:'template',template})
}
export async function validateSandbox(config){
  const {sender,waba,to}=config
  if(![sender,waba].every(x=>/^\d{5,25}$/.test(x))||!/^\+[1-9]\d{7,14}$/.test(to)) throw Error('Invalid input')
  const response=await graph(config,waba+'/phone_numbers?fields=id,account_mode')
  if(!response.ok) return false
  return (await response.json()).data?.some(x=>x.id===sender&&x.account_mode==='SANDBOX')===true
}
