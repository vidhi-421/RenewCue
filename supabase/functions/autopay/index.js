const env = key => Deno.env.get(key)
async function rpc(name, args = {}) {
  const key = env('SUPABASE_SERVICE_ROLE_KEY')
  const response = await fetch(env('SUPABASE_URL') + '/rest/v1/rpc/' + name, {
    method: 'POST', headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify(args), signal: AbortSignal.timeout(4000)
  })
  if (!response.ok) throw Error('RPC failed')
  if (name === 'claim_autopay') return response.json()
}

Deno.serve(async request => {
  const secret = env('WORKER_TOKEN')
  const status = code => new Response(null, {status: code})
  if (request.method !== 'POST' || !secret || secret.length < 32 ||
      request.headers.get('x-worker-token') !== secret) return status(403)
  if (env('WHATSAPP_ENABLED') !== 'true') return status(204)
  const version = env('GRAPH_VERSION'), sender = env('META_PHONE_NUMBER_ID')
  const access = env('META_ACCESS_TOKEN')
  if (!access || !/^v\d+\.\d+$/.test(version) || !/^\d+$/.test(sender)) return status(503)
  try {
    const templates = JSON.parse(env('META_TEMPLATES'))
    for (const reason of ['renewal','cutoff','trial']) {
      for (const lang of ['english','hinglish']) {
        const entry = templates[reason + '_' + lang]
        if (!entry?.name || !entry.code) return status(503)
      }
    }
    for (let i=0; i<2; i++) {
      const job = await rpc('claim_autopay')
      if (!job) break
      const {name,code} = templates[job.reason + '_' + job.lang]
      const when = [job.day,job.at_time,job.tz].filter(Boolean).join(' ')
      const parameters = [job.name,when].map(text => ({type:'text',text:text.replace(/\s+/g,' ').trim()}))
      const result = {token:job.lease,message_id:null,failure:'ambiguous',retryable:false}
      try {
        const response = await fetch('https://graph.facebook.com/' + version + '/' + sender + '/messages', {
          method:'POST', redirect:'error', signal:AbortSignal.timeout(8000),
          headers:{Authorization:'Bearer ' + access,'Content-Type':'application/json'},
          body:JSON.stringify({messaging_product:'whatsapp',to:job.phone.slice(1),type:'template',
            template:{name,language:{code},components:[{type:'body',parameters}]}})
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
