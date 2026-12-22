import { isAppOrigin } from '../_shared/origins.mjs'
import { businessPhone, challengeDigest, approvedKapsoTemplates, sendKapsoTemplate, kapsoRequest } from '../_shared/kapso.mjs'
const env = key => Deno.env.get(key)
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i
async function rpc(name, args = {}) {
  const key = env('SUPABASE_SERVICE_ROLE_KEY')
  const response = await fetch(env('SUPABASE_URL') + '/rest/v1/rpc/' + name, {
    method: 'POST', headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    redirect:'error', body: JSON.stringify(args), signal: AbortSignal.timeout(4000)
  })
  if (!response.ok) throw Error('RPC failed')
  if (name !== 'finish_autopay') return response.json()
}

async function deliver(job,templates) {
  const {name,code} = templates[job.reason + '_' + job.lang]
  const when = [job.day,job.at_time,job.tz].filter(Boolean).join(' ')
  const parameters = [job.name,when].map(text => ({type:'text',text:text.replace(/\s+/g,' ').trim()}))
  const result = {token:job.lease,message_id:null,failure:'ambiguous',retryable:false}
  try {
    const response = await sendKapsoTemplate(env('KAPSO_API_KEY'),env('KAPSO_PRODUCTION_PHONE_NUMBER_ID'),job.phone.slice(1),{
      name,language:{code},components:[{type:'body',parameters}]
    })
    const data = await response.json()
    if (response.ok && data.messages?.[0]?.id) {
      result.message_id = data.messages[0].id
      result.failure = null
    } else if (!response.ok && Number.isInteger(data.error?.code)) {
      result.failure = 'meta_' + data.error.code
      result.retryable = false
    }
  } catch { /* Unknown acceptance. Never resend blindly. */ }
  await rpc('finish_autopay',result)
  return result
}

Deno.serve(async request => {
  const secret = env('WORKER_TOKEN')
  const status = code => new Response(null, {status: code})
  const origin=request.headers.get('origin')
  const kapso=env('WHATSAPP_PROVIDER')==='kapso'
  const key=env('KAPSO_API_KEY'), waba=env('KAPSO_PRODUCTION_WABA_ID'), sender=env('KAPSO_PRODUCTION_PHONE_NUMBER_ID')
  const configured=kapso && key && /^\d{5,25}$/.test(waba??'') && /^\d{5,25}$/.test(sender??'') && env('KAPSO_WEBHOOK_SECRET')
  const prepaid=configured && env('KAPSO_BILLING_VERIFIED')==='true' && env('KAPSO_PREPAID_ONLY')==='true'
  const automatic=prepaid && env('WHATSAPP_ENABLED')==='true' && env('KAPSO_PRODUCTION_APPROVED')==='true' &&
    env('KAPSO_CONTROLLED_TEST')==='false'
  const manual=prepaid && env('WHATSAPP_ENABLED')==='false' && env('KAPSO_PRODUCTION_APPROVED')==='false' &&
    env('KAPSO_CONTROLLED_TEST')==='true'
  async function processDue(account_id,requested_job){
    const args={account_id,requested_job,reserve:false}
    if(!(await rpc('wa_claim',args))?.due)return 'locked'
    const templates=await approvedKapsoTemplates(key,waba)
    const job=await rpc('wa_claim',{...args,reserve:true})
    if(!job)return 'locked'
    if(requested_job && job.job!==requested_job)throw Error('Mismatched job')
    const result=await deliver(job,templates)
    return result.message_id?'accepted':result.failure==='ambiguous'?'unknown':'failed'
  }
  if(isAppOrigin(origin, env)){
    const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info',
      'Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store','Vary':'Origin'}
    const reply=(state,code=200,details={})=>Response.json({...details,state},{status:code,headers})
    if(request.method==='OPTIONS')return reply('preflight')
    const auth=request.headers.get('authorization')
    if(request.method!=='POST'||!auth?.startsWith('Bearer '))return reply('unauthorized',401)
    try{
      const session=await fetch(env('SUPABASE_URL')+'/auth/v1/user',{
        headers:{apikey:env('SUPABASE_SERVICE_ROLE_KEY'),Authorization:auth},redirect:'error',signal:AbortSignal.timeout(5000)})
      if(!session.ok)return reply('unauthorized',401)
      const {id}=await session.json()
      const input=await request.json().catch(()=>null)
      if(!uuid.test(id)||!['status','send','begin','disconnect','cancel','preferences','schedule'].includes(input?.action))return reply('invalid',400)
      const manage=(payload={})=>rpc('wa_control',{account_id:id,operation:input.action,payload})
      if(input.action==='schedule'){
        if(!uuid.test(input.job)||(input.when!==null&&!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(input.when)))return reply('invalid',400)
        const result=await manage({job:input.job,when:input.when})
        return reply(result.error??result.state)
      }
      if(input.action==='begin'){
        if(!configured)return reply('unavailable')
        if(input.consent!==true||typeof input.phone!=='string'||!/^\+[1-9]\d{7,14}$/.test(input.phone)||
          (input.phone.startsWith('+91')&&!/^\+91[6-9]\d{9}$/.test(input.phone)))return reply('invalid',400)
        const code=crypto.randomUUID().replaceAll('-','')
        const info=await manage({phone:input.phone,consent:true,digest:await challengeDigest(code)})
        if(info?.state!=='pending')return reply('cooldown')
        try{
          const number=await businessPhone(key,waba,sender)
          return reply('pending',200,{ticket:info.ticket,link:'https://wa.me/'+number+'?text='+encodeURIComponent('Connect my WhatsApp to RenewCue: '+code)})
        }catch{
          await rpc('wa_control',{account_id:id,operation:'cancel',payload:{}})
          return reply('unavailable')
        }
      }
      if(input.action==='send'){
        if(!manual)return reply('locked')
        if(!uuid.test(input.job))return reply('invalid',400)
        return reply(await processDue(id,input.job))
      }
      let prefs={}
      if(input.action==='preferences'){
        const {renewal,trial,cutoff,lead,time}=input
        if(![renewal,trial,cutoff].every(x=>typeof x==='boolean')||![null,1,3,7].includes(lead)||
          (time!==null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)))return reply('invalid',400)
        prefs={renewal,trial,cutoff,lead,time}
      }
      const info=await manage(prefs)
      const active=info.connected && automatic && info.mode==='automatic'
      const ready=info.connected && manual && info.mode==='test' && info.job
      return reply(active?'active':ready?'ready':'paused',200,{...info,job:ready||null})
    }catch{return reply('unknown',503)}
  }
  if (request.method !== 'POST' || !secret || secret.length < 32 ||
      request.headers.get('x-worker-token') !== secret) return status(403)
  // Explicit operator confirmation for one pinned, prepaid test. A Cron tick
  // carries neither this header nor a job. Never take a phone from the caller.
  if(request.headers.has('x-controlled-test')){
    const pin=env('KAPSO_TEST_JOB_SHA256')
    if(origin || !manual || request.headers.get('x-controlled-test')!=='once' ||
       !/^[a-f0-9]{64}$/.test(pin??''))return status(403)
    const input=await request.json().catch(()=>null)
    if(typeof input?.owner!=='string'||typeof input?.job!=='string'||
       !uuid.test(input.owner)||!uuid.test(input.job)||
       await challengeDigest(input.owner+':'+input.job)!==pin)return status(403)
    try{
      const state=await processDue(input.owner,input.job)
      return Response.json({state},{headers:{'Cache-Control':'no-store'}})
    }catch{return status(503)}
  }
  // Worker-only read-only diagnostics. Never claim a job on this path.
  if (request.headers.has('x-number-check')) {
    try {return status(configured && await businessPhone(key,waba,sender)?204:503)}
    catch {return status(503)}
  }
  if (request.headers.has('x-template-check')) {
    if (!kapso || env('WHATSAPP_ENABLED') !== 'false') return status(403)
    try {
      const key=env('KAPSO_API_KEY'), waba=env('KAPSO_PRODUCTION_WABA_ID')
      const response=await kapsoRequest(key,waba+'/message_templates?limit=100')
      if (!response.ok) return Response.json({providerStatus:response.status})
      const {data}=await response.json()
      return Response.json(data.filter(t=>['renewal_reminder','cutoff_reminder','trial_reminder'].includes(t.name))
        .map(({name,status,category,language,components})=>({name,status,category,language,
          body:components?.find(c=>c.type==='BODY')?.text})),{headers:{'Cache-Control':'no-store'}})
    } catch { return status(503) }
  }
  if(automatic){
    try{await processDue(null,null)}catch{return status(503)}
  }
  return status(204)
})
