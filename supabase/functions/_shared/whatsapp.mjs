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
  for(const [field,value] of Object.entries({sender,waba,to})){
    if(!(field==='to'?/^\+[1-9]\d{7,14}$/:/^\d{5,25}$/).test(value)) throw Error('Invalid '+field)
  }
  const response=await graph(config,waba+'/phone_numbers?fields=id,account_mode')
  const data=await response.json()
  const match=data.data?.find(x=>x.id===sender)
  if(config.diagnostic) console.log('HTTP',response.status,'Meta code',Number.isInteger(data.error?.code)?data.error.code:'none',!response.ok?'request rejected':!match?(data.data?.length===1 && data.data[0].account_mode==='LIVE' && !data.paging?.next?'saved sender differs; only registered sender is LIVE':'sender absent'):!match.account_mode?'account_mode missing':match.account_mode==='SANDBOX'?'sandbox':match.account_mode==='LIVE'?'LIVE sender blocked':'non-sandbox')
  return response.ok && match?.account_mode==='SANDBOX'
}

// Local test harness only. Evidence must be recorded from the official Meta
// dashboard by the operator, independently of the API's account_mode field.
export function matchesTestEvidence(config,evidence,now=Date.now()){
  return !!evidence && evidence.sender===config.sender && evidence.waba===config.waba &&
    evidence.recipient===config.to && evidence.source==='Meta API Setup dashboard' &&
    evidence.testNumber===true && evidence.recipientVerified===true &&
    Number.isFinite(evidence.verifiedAt) && evidence.verifiedAt<=now &&
    now-evidence.verifiedAt<15*60*1000
}
export async function validateTestTarget(config,evidence){
  if(!matchesTestEvidence(config,evidence)) return false
  for(const value of [config.sender,config.waba]) if(!/^\d{5,25}$/.test(value)) return false
  if(!/^\+[1-9]\d{7,14}$/.test(config.to)) return false
  const response=await graph(config,config.waba+'/phone_numbers?fields=id,account_mode')
  const data=await response.json()
  return response.ok && data.data?.some(phone=>phone.id===config.sender)===true
}
