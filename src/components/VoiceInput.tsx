import { useEffect, useRef, useState } from 'react'
import { localizeCue } from '../lib/cueLanguage'
import { getSupabase } from '../lib/supabase'

export function VoiceInput({onTranscript,answer}:{onTranscript:(text:string)=>void;answer?:string}) {
  const [language, select] = useState('indic-auto')
  const [state, status] = useState('Ready')
  const rec = useRef<MediaRecorder|null>(null)
  const playback=useRef<HTMLAudioElement|null>(null)
  const audioUrl=useRef('')
  const [spokenLanguage,setSpokenLanguage]=useState('en-IN')
  function stopPlayback(){
    playback.current?.pause()
    if(audioUrl.current)URL.revokeObjectURL(audioUrl.current)
    audioUrl.current=''
  }
  async function speak(){
    if(!answer)return
    stopPlayback()
    status('Preparing speech…')
    try{
      const target=language==='indic-auto'?spokenLanguage:language
      const {data,error}=await getSupabase().functions.invoke('cuevoice',{body:{action:'speak',text:localizeCue(answer,target).slice(0,600),language:target}})
      if(!active.current)return
      if(error || !(data instanceof Blob))throw Error()
      audioUrl.current=URL.createObjectURL(data)
      const player=new Audio(audioUrl.current)
      playback.current=player
      player.onended=()=>{stopPlayback();status('Ready')}
      await player.play()
      status('Speaking…')
    }catch{if(active.current)status('Speech unavailable. Read the answer above.')}
  }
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
    status('Requesting microphone…')
    try{
      const {data}=await getSupabase().auth.getSession()
      if(!data.session)throw Error('Sign in to use the microphone.')
      if(!window.MediaRecorder || !MediaRecorder.isTypeSupported('audio/webm;codecs=opus'))throw Error('Recording unavailable in this browser. Type your question.')
      const stream=await navigator.mediaDevices.getUserMedia({audio:true})
      if(!active.current){stream.getTracks().forEach(t=>t.stop());return}
      const recorder=new MediaRecorder(stream,{mimeType:'audio/webm;codecs=opus'})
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
          form.set('audio_file',new Blob(parts,{type:'audio/webm'}),'command.webm')
          form.set('language_code',language)
          const {data,error}=await getSupabase().functions.invoke('cuevoice',{body:form})
          if(error || !data?.text)throw Error()
          if(active.current){setSpokenLanguage(data.language==="hi-IN"?"hi-IN":"en-IN");onTranscript(data.text);status('Review your transcript and send.')}
        }catch{if(active.current)status('Transcription unavailable. Type your question.')}
      }
      recorder.start()
      status('Listening…')
      timer.current=window.setTimeout(()=>{if(recorder.state==='recording')recorder.stop()},25000)
    }catch{rec.current?.stream.getTracks().forEach(t=>t.stop());if(active.current)status('Microphone unavailable. Sign in or type your question.')}
  }
  return <div className="mb-2 space-y-1 text-sm">
    <label>Speech language <select value={language} onChange={e=>select(e.target.value)}>
      <option value="indic-auto">Auto · Hinglish</option><option value="en-IN">English</option><option value="hi-IN">हिन्दी</option></select></label>
    <p>Record up to 25 seconds. Gnani AI processes your audio.</p>
    <button type="button" className="rounded-lg bg-primary px-3 py-2 text-white" disabled={['Processing…','Requesting microphone…'].includes(state)}
      onClick={()=>rec.current?.state==='recording'?rec.current.stop():void start()}>{state==='Listening…'?'Stop recording':'Record question'}</button>
    {answer && <button type="button" className="ml-2 text-primary" onClick={()=>state==='Speaking…'?(stopPlayback(),status('Ready')):void speak()}>{state==='Speaking…'?'Mute':'Read answer with Gnani'}</button>}
    <span className="ml-2" role="status">{state}</span>
  </div>
}
