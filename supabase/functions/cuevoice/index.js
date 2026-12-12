const env = name => Deno.env.get(name)
const base = 'https://api.vachana.ai'
const languages = ['indic-auto','hi-IN','en-IN']
const intents = ['upcoming','forecast','trial','price','savings','cancel_guidance','unknown']

Deno.serve(async req => {
  const origin = req.headers.get('origin')
  const headers = {'Access-Control-Allow-Origin':origin || '', 'Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info','Vary':'Origin','Cache-Control':'no-store'}
  const reply = (body,status=200) => Response.json(body,{status,headers})
  if (!origin || ![env('APP_ORIGIN'),env('GMAIL_APP_ORIGIN')].includes(origin)) return reply({},403)
  if (req.method==='OPTIONS') return new Response(null,{headers})
  if (req.method!=='POST') return reply({},405)
  try {
    const authorization=req.headers.get('Authorization')
    if (!authorization?.startsWith('Bearer ')) return reply({},401)
    const user=await fetch(env('SUPABASE_URL')+'/auth/v1/user',{headers:{Authorization:authorization,apikey:env('SUPABASE_ANON_KEY')},signal:AbortSignal.timeout(5000)})
    if (!user.ok) return reply({},401)
    const key=env('GNANI_API_KEY')
    if (!key || env('CUEVOICE_FREE_USAGE_VERIFIED')!=='true') return reply({error:'Voice processing is unavailable. Use text.'},503)
    const providerHeaders={'X-API-Key-ID':key}
    let path,body
    if (req.headers.get('content-type')?.includes('multipart/form-data')) {
      const form=await req.formData()
      const file=form.get('audio_file'), language=form.get('language_code')
      if (!(file instanceof File) || !file.size || file.size>1500000 || !languages.includes(language)) return reply({},400)
      const audio=new FormData()
      audio.set('audio_file',file,'command.webm')
      audio.set('language_code',language)
      audio.set('model','prisma-v3.0')
      path='/stt/v3';body=audio
    } else {
      const data=await req.json()
      if(typeof data.text!=='string'||!data.text.trim()||data.text.length>600) return reply({},400)
      providerHeaders['Content-Type']='application/json'
      if(data.action==='intent'){
        path='/v1/chat/completions'
        body=JSON.stringify({model:'evon-v3.5',messages:[{role:'system',content:'Classify this user question. Return exactly one label: '+intents.join(', ')},{role:'user',content:data.text}],max_tokens:24})
      }else if(data.action==='speak' && languages.slice(1).includes(data.language)){
        path='/api/v1/tts/inference'
        body=JSON.stringify({text:data.text,model:'timbre-v3.0',voice:'Shivani',language:data.language,audio_config:{encoding:'linear_pcm',container:'wav',sample_rate:48000}})
      }else return reply({},400)
    }
    const response=await fetch(base+path,{method:'POST',headers:providerHeaders,body,redirect:'error',signal:AbortSignal.timeout(20000)})
    if(!response.ok)return reply({error:'Voice provider unavailable'},502)
    if(path.endsWith('inference'))return new Response(response.body,{headers:{...headers,'Content-Type':'application/octet-stream'}})
    const data=await response.json()
    if(path==='/stt/v3')return reply({text:String(data.transcript??'').slice(0,600),language:data.detected_language_code})
    const intent=data.choices?.[0]?.message?.content?.trim()
    return reply({intent:intents.includes(intent)?intent:'unknown'})
  }catch{return reply({error:'Voice request failed'},502)}
})
