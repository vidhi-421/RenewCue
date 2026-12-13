export async function recordingWav(recording:Blob){
  const context=new AudioContext({sampleRate:16000})
  try{
    const audio=await context.decodeAudioData(await recording.arrayBuffer())
    if(!audio.length||audio.duration>30)throw Error('Record a clip shorter than 30 seconds.')
    const data=new ArrayBuffer(44+audio.length*2),view=new DataView(data)
    const text=(at:number,value:string)=>{for(let i=0;i<value.length;i++)view.setUint8(at+i,value.charCodeAt(i))}
    text(0,'RIFF');view.setUint32(4,36+audio.length*2,true);text(8,'WAVE');text(12,'fmt ')
    view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true)
    view.setUint32(24,audio.sampleRate,true);view.setUint32(28,audio.sampleRate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true)
    text(36,'data');view.setUint32(40,audio.length*2,true)
    const channels=Array.from({length:audio.numberOfChannels},(_,i)=>audio.getChannelData(i))
    for(let i=0;i<audio.length;i++){
      const sample=Math.max(-1,Math.min(1,channels.reduce((sum,c)=>sum+c[i],0)/channels.length))
      view.setInt16(44+i*2,Math.round(sample*(sample<0?32768:32767)),true)
    }
    return new Blob([data],{type:'audio/wav'})
  }finally{await context.close()}
}
