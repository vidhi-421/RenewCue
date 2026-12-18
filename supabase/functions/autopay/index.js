import { approvedKapsoTemplates, sendKapsoTemplate, kapsoRequest } from '../_shared/kapso.mjs'
const env = key => Deno.env.get(key)
async function rpc(name, args = {}) {
  const key = env('SUPABASE_SERVICE_ROLE_KEY')
  const response = await fetch(env('SUPABASE_URL') + '/rest/v1/rpc/' + name, {
    method: 'POST', headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify(args), signal: AbortSignal.timeout(4000)
  })
  if (!response.ok) throw Error('RPC failed')
  if (name === 'claim_autopay'||name==='claim_kapso') return response.json()
}

Deno.serve(async request => {
  const secret = env('WORKER_TOKEN')
  const status = code => new Response(null, {status: code})
  if (request.method !== 'POST' || !secret || secret.length < 32 ||
      request.headers.get('x-worker-token') !== secret) return status(403)
  const kapso=env('WHATSAPP_PROVIDER')==='kapso'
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
  if (env('WHATSAPP_ENABLED') !== 'true') return status(204)
  const recipient=env('KAPSO_TEST_RECIPIENT')
  if(!kapso || env('KAPSO_PRODUCTION_APPROVED')!=='false' || env('KAPSO_CONTROLLED_TEST')!=='true' ||
     env('KAPSO_BILLING_VERIFIED')!=='true' || !/^\+[1-9]\d{7,14}$/.test(recipient??'') ||
     !/^\d{5,25}$/.test(env('KAPSO_PRODUCTION_PHONE_NUMBER_ID')??'') || !env('KAPSO_WEBHOOK_SECRET'))return status(503)
  try {
    const templates = await approvedKapsoTemplates(env('KAPSO_API_KEY'),env('KAPSO_PRODUCTION_WABA_ID'))
    for (const reason of ['renewal','cutoff','trial']) {
      for (const lang of ['english','hinglish']) {
        const entry = templates[reason + '_' + lang]
        if (!entry?.name || !entry.code) return status(503)
      }
    }
    {
      const job = await rpc('claim_kapso',{recipient})
      if (!job) return status(204)
      if(job.phone!==recipient){
        await rpc('finish_autopay',{token:job.lease,message_id:null,failure:'recipient_not_allowlisted',retryable:false})
        return status(503)
      }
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
          result.retryable = response.status === 429 || [130429,131056].includes(data.error.code)
        }
      } catch { /* Unknown acceptance. Never resend blindly. */ }
      await rpc('finish_autopay',result)
    }
    return status(204)
  } catch { return status(503) }
})
