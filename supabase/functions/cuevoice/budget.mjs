// Conservative estimates in micro-INR. Only accept the recorder's PCM16 mono WAV.
export async function speechCost(file){
  const v=new DataView(await file.slice(0,44).arrayBuffer())
  const size=file.size-44
  if(size<=0 || size>960000 || size%2 || v.byteLength!==44 ||
    v.getUint32(0)!==0x52494646 || v.getUint32(4,true)!==size+36 ||
    v.getUint32(8)!==0x57415645 || v.getUint32(12)!==0x666d7420 ||
    v.getUint32(16,true)!==16 || v.getUint16(20,true)!==1 || v.getUint16(22,true)!==1 ||
    v.getUint32(24,true)!==16000 || v.getUint32(28,true)!==32000 ||
    v.getUint16(32,true)!==2 || v.getUint16(34,true)!==16 ||
    v.getUint32(36)!==0x64617461 || v.getUint32(40,true)!==size)return 0
  return Math.ceil(Math.ceil(size/32000)*20000000/3600)
}
export const synthesisCost=text=>text.length*1800
// Micro-INR per token. Cached tokens are a subset of input, never assumed.
export function evonCost(input,output,cached=0){
  if(![input,output,cached].every(n=>Number.isSafeInteger(n)&&n>=0)
    ||cached>input||input>65536||output>600)return 0
  return (input-cached)*14+cached*4+output*55
}
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
export async function guardedCall(cost,llm,env,send,wait=sleep){
  const key=env('SUPABASE_SERVICE_ROLE_KEY')
  if(!key||!Number.isSafeInteger(cost)||cost<=0)return null
  for(let attempt=0;attempt<3;attempt++){
    for(let i=0;;i++){
      const r=await fetch(env('SUPABASE_URL')+'/rest/v1/rpc/reserve_cuevoice',{
        method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},
        body:JSON.stringify({p_cost:cost,p_llm:llm}),redirect:'error',signal:AbortSignal.timeout(4000)})
      if(!r.ok)return null
      const delay=await r.json()
      if(delay===0)break
      if(!Number.isInteger(delay)||delay<1||delay>1000||i>=2)return null
      await wait(delay+10)
    }
    // Never refund ambiguous failures. Each retry needs a fresh reservation.
    const response=await send()
    if(response.status!==429||attempt===2)return response
    const detail=await response.clone().json().catch(()=>null)
    if(detail?.error_code!=='RATE_LIMITED')return response
    await wait(1000*2**attempt)
  }
}
