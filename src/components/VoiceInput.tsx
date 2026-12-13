import { useEffect, useRef, useState } from 'react'
import { recordingWav } from '../lib/recordingWav'
import { IconMic } from './icons'
import { localizeCue } from '../lib/cueLanguage'
import { getSupabase } from '../lib/supabase'

async function voiceFailure(error:unknown){
  try{
    const response=(error as {context?:Response})?.context
    const data=response instanceof Response?await response.clone().json():null
    const messages:Record<string,string>={billing_confirmation_required:'The server has not enabled free-credit voice testing. A provider spending limit must be confirmed before activation.',credits_exhausted:'Gnani requires credits or payment. Voice stopped; no automatic retry or purchase was made.',provider_credentials:'Gnani rejected its configured credential.',quota_or_rate_limit:'Voice quota or provider rate limit reached. No automatic retry was made.',rate_limit:'Too many voice requests. Wait one minute.',unsupported_input:'Gnani rejected the audio format.',provider_not_configured:'Voice provider configuration is missing.'}
    if(data?.error && messages[data.error])return messages[data.error]
  }catch{}
  return 'Voice request failed. Your text remains available.'
}
export function VoiceInput({onTranscript,answer}:{onTranscript:(text:string)=>void;answer?:string}) {
  const [language, select] = useState('indic-auto')
  const [state, status] = useState('Ready')
  const rec = useRef<MediaRecorder|null>(null)
  const playback=useRef<HTMLAudioElement|null>(null)
  const audioUrl=useRef('')
  const playbackRequest=useRef(0)
  const [spokenLanguage,setSpokenLanguage]=useState('en-IN')
  function stopPlayback(){
    playbackRequest.current++
    playback.current?.pause()
    if(audioUrl.current)URL.revokeObjectURL(audioUrl.current)
    audioUrl.current=''
  }
  async function speak(){
    if(!answer)return
    stopPlayback()
    const request=playbackRequest.current
    status('Preparing speech…')
    try{
      const target=language==='indic-auto'?spokenLanguage:language
      let spoken=localizeCue(answer,target).slice(0,600)
      if(target==='hi-IN'){
        const translation=await getSupabase().functions.invoke('cuevoice',{body:{action:'translate',text:answer.slice(0,600),language:target}})
        if(translation.error)throw translation.error
        if(typeof translation.data?.text!=='string')throw Error('Translation unavailable')
        spoken=translation.data.text
      }
      if(!active.current || request!==playbackRequest.current)return
      const {data,error}=await getSupabase().functions.invoke('cuevoice',{body:{action:'speak',text:spoken,language:target}})
      if(!active.current || request!==playbackRequest.current)return
      if(error)throw error
      if(!(data instanceof Blob))throw Error()
      audioUrl.current=URL.createObjectURL(data)
      const player=new Audio(audioUrl.current)
      playback.current=player
      player.onerror=()=>{stopPlayback();status('Audio playback failed. Read the answer above.')}
      player.onended=()=>{stopPlayback();status('Ready')}
      await player.play()
      status('Speaking…')
    }catch(error){const message=await voiceFailure(error);if(active.current)status(message)}
  }
  const lastSpoken=useRef('')
  useEffect(()=>{if(answer && answer!==lastSpoken.current){lastSpoken.current=answer;void speak()}},[answer])
  const active = useRef(false)
  const timer = useRef<number>(0)
  useEffect(()=>{
    active.current=true
    return ()=>{
      active.current=false
      stopPlayback()
      clearTimeout(timer.current)
      if(rec.current){rec.current.onstop=null;rec.current.stream.getTracks().forEach(t=>t.stop())}
    }
  },[])
  async function start(){
    stopPlayback()
    status('Requesting microphone…')
    try{
      const {data}=await getSupabase().auth.getSession()
      if(!data.session)throw Error('Sign in to use the microphone.')
      if(!window.MediaRecorder)throw Error('Recording unavailable in this browser. Type your question.')
      const mime=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(value=>MediaRecorder.isTypeSupported(value))
      if(!mime)throw Error('Unsupported recording format')
      const stream=await navigator.mediaDevices.getUserMedia({audio:true})
      if(!active.current){stream.getTracks().forEach(t=>t.stop());return}
      const recorder=new MediaRecorder(stream,{mimeType:mime})
      rec.current=recorder
      const parts:Blob[]=[]
      recorder.ondataavailable=e=>parts.push(e.data)
      recorder.onstop=async()=>{
        clearTimeout(timer.current)
        stream.getTracks().forEach(t=>t.stop())
        if(!active.current)return
        status('Processing…')
        try{
          const form=new FormData()
          const recording=await recordingWav(new Blob(parts,{type:recorder.mimeType}))
          if(recording.size<100 || recording.size>1500000)throw Error('Invalid recording size')
          form.set('audio_file',recording,'command.wav')
          form.set('language_code',language)
          const {data,error}=await getSupabase().functions.invoke('cuevoice',{body:form})
          if(error)throw error
          if(typeof data?.text!=='string' || !data.text.trim())throw Error('No speech detected')
          if(active.current){setSpokenLanguage(data.language==="hi-IN"?"hi-IN":"en-IN");onTranscript(data.text);status('Review your transcript and send.')}
        }catch(error){const message=await voiceFailure(error);if(active.current)status(message)}
      }
      recorder.start()
      status('Listening…')
      timer.current=window.setTimeout(()=>{if(recorder.state==='recording')recorder.stop()},25000)
    }catch{rec.current?.stream.getTracks().forEach(t=>t.stop());if(active.current)status('Microphone unavailable. Sign in or type your question.')}
  }
  return <div className="space-y-4 text-sm">
    <label className="flex items-center justify-center gap-2 text-muted">Language <select className="max-w-full rounded-lg border border-purple-100 bg-white px-3 py-2 text-ink" value={language} onChange={e=>select(e.target.value)}>
      <option value="indic-auto">Auto · Hinglish</option><option value="en-IN">English</option><option value="hi-IN">हिन्दी</option></select></label>
    <div className="relative mx-auto flex size-48 items-center justify-center">
      <span aria-hidden className={`absolute size-44 rounded-full bg-[#EEE5FF] ${state==='Listening…'?'motion-safe:animate-pulse':''}`} />
      <span aria-hidden className={`absolute size-36 rounded-full bg-[#E2D3FC] ${state==='Listening…'?'motion-safe:animate-ping':''}`} style={{animationDuration:'2s'}} />
      <span aria-hidden className="absolute size-28 rounded-full bg-[#D3BEFA]" />
    <button type="button" aria-label={state==='Listening…'?'Stop recording':'Start microphone'} className="relative flex size-24 items-center justify-center rounded-full bg-primary text-white shadow-sm outline-offset-4 focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-60" disabled={['Processing…','Requesting microphone…','Preparing speech…'].includes(state)}
      onClick={()=>rec.current?.state==='recording'?rec.current.stop():void start()}>{state==='Listening…'?<span className="flex items-center gap-1" aria-hidden>{[12,24,36,24,12].map((h,i)=><span key={i} className="w-1 rounded bg-white motion-safe:animate-pulse" style={{height:h,animationDelay:i*100+'ms'}}/>)}</span>:<IconMic size={30}/>}</button>
    </div>
    <div className="text-center">
      <p className="mx-auto max-w-sm break-words rounded-xl bg-white/80 px-3 py-2 text-sm text-[#625B70]" role="status" aria-live="polite">{state==='Ready'?'Tap the microphone to begin':state}</p>
      <p className="mt-2 text-xs text-muted">English · हिन्दी · Hinglish · Up to 25 seconds</p>
      {state==='Listening…' && <button type="button" className="mt-2 rounded-lg border border-purple-200 px-3 py-2 text-primary" onClick={()=>{if(rec.current?.state==='recording')rec.current.stop()}}>Stop recording</button>}
      {answer && <button type="button" className="mt-2 rounded-lg px-3 py-2 text-primary hover:bg-purple-100" onClick={()=>['Speaking…','Preparing speech…'].includes(state)?(stopPlayback(),status('Ready')):void speak()}>{['Speaking…','Preparing speech…'].includes(state)?'Stop audio':'Replay response'}</button>}
    </div>
  </div>
}
