import { approvedKapsoTemplates, sendKapsoTemplate, kapsoRequest } from '../_shared/kapso.mjs'
const env = key => Deno.env.get(key)
async function rpc(name, args = {}) {
  const key = env('SUPABASE_SERVICE_ROLE_KEY')
  const response = await fetch(env('SUPABASE_URL') + '/rest/v1/rpc/' + name, {
    method: 'POST', headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    redirect:'error', body: JSON.stringify(args), signal: AbortSignal.timeout(4000)
  })
  if (!response.ok) throw Error('RPC failed')
  if (name === 'manual_kapso_test' || name === 'automatic_kapso') return response.json()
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
  const recipient=env('KAPSO_TEST_RECIPIENT')
  const configured=kapso && /^\+[1-9]\d{7,14}$/.test(recipient??'') &&
    /^\d{5,25}$/.test(env('KAPSO_PRODUCTION_PHONE_NUMBER_ID')??'') &&
    env('KAPSO_API_KEY') && env('KAPSO_PRODUCTION_WABA_ID') && env('KAPSO_WEBHOOK_SECRET')
  const automatic=configured && env('KAPSO_BILLING_VERIFIED')==='true' &&
    env('WHATSAPP_ENABLED')==='true' && env('KAPSO_PRODUCTION_APPROVED')==='true' &&
    env('KAPSO_CONTROLLED_TEST')==='false'
  if(origin && [env('APP_ORIGIN'),env('GMAIL_APP_ORIGIN')].includes(origin)){
    const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info',
      'Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store','Vary':'Origin'}
    const reply=(state,code=200,job)=>Response.json({state,job},{status:code,headers})
    if(request.method==='OPTIONS')return reply('preflight')
    const auth=request.headers.get('authorization')
    if(request.method!=='POST'||!auth?.startsWith('Bearer '))return reply('unauthorized',401)
    try{
      const session=await fetch(env('SUPABASE_URL')+'/auth/v1/user',{
        headers:{apikey:env('SUPABASE_SERVICE_ROLE_KEY'),Authorization:auth},redirect:'error',signal:AbortSignal.timeout(5000)})
      if(!session.ok)return reply('unauthorized',401)
      const {id}=await session.json()
      const input=await request.json()
      const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i
      if(!uuid.test(id)||!['status','send'].includes(input.action)||
        (input.action==='send'&&!uuid.test(input.job)))return reply('invalid',400)
      if(env('KAPSO_BILLING_VERIFIED')!=='true')return reply('billing')
      if(automatic && input.action==='status'){
        const info=await rpc('automatic_kapso',{account_id:id,recipient,take_job:false})
        return info ? Response.json({state:'active',remaining:info.remaining,expires:info.expires},{headers}) : reply('paused')
      }
      if(!configured||env('WHATSAPP_ENABLED')!=='false'||env('KAPSO_PRODUCTION_APPROVED')!=='false'||
        env('KAPSO_CONTROLLED_TEST')!=='true')return reply('locked')
      const args={account_id:id,recipient,requested_job:null}
      const preview=await rpc('manual_kapso_test',args)
      if(!preview?.job)return reply('locked')
      if(input.action==='status')return reply('ready',200,preview.job)
      if(input.job!==preview.job)return reply('locked')
      const templates=await approvedKapsoTemplates(env('KAPSO_API_KEY'),env('KAPSO_PRODUCTION_WABA_ID'))
      const job=await rpc('manual_kapso_test',{...args,requested_job:input.job})
      if(!job)return reply('locked')
      if(job.phone!==recipient||job.job!==input.job) return reply('unknown',503)
      const result=await deliver(job,templates)
      return reply(result.message_id?'accepted':result.failure==='ambiguous'?'unknown':'failed')
    }catch{return reply('unknown',503)}
  }
  if (request.method !== 'POST' || !secret || secret.length < 32 ||
      request.headers.get('x-worker-token') !== secret) return status(403)
  // Worker-only read-only diagnostics. Never claim a job on this path.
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
  // No manual job is ever consumed by a scheduler call.
  if(automatic){
    try{
      const args={account_id:null,recipient,take_job:false}
      const preview=await rpc('automatic_kapso',args)
      if(!preview?.due)return status(204)
      const templates=await approvedKapsoTemplates(env('KAPSO_API_KEY'),env('KAPSO_PRODUCTION_WABA_ID'))
      const job=await rpc('automatic_kapso',{...args,take_job:true})
      if(!job)return status(204)
      if(job.phone!==recipient)return status(503)
      await deliver(job,templates)
    }catch{return status(503)}
  }
  return status(204)
})
