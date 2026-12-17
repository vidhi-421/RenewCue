import assert from 'node:assert/strict'
import {speechCost} from '../functions/cuevoice/budget.mjs'
import {createServer} from 'vite'
const vite=await createServer({configFile:false,server:{middlewareMode:true,hmr:false},optimizeDeps:{noDiscovery:true}})
let closed=false
globalThis.AudioContext=class{async decodeAudioData(){return {length:3,duration:3/16000,sampleRate:16000,numberOfChannels:1,getChannelData:()=>new Float32Array([-1,0,1])}}async close(){closed=true}}
try{
 const {recordingWav}=await vite.ssrLoadModule('/src/lib/recordingWav.ts')
 const wav=await recordingWav(new Blob(['fixture']))
 assert.equal(await speechCost(wav),5556)
 const bytes=await wav.arrayBuffer(),view=new DataView(bytes)
 assert.equal(new TextDecoder().decode(bytes.slice(0,4)),'RIFF')
 assert.equal(view.getUint32(24,true),16000)
 assert.equal(view.getInt16(44,true),-32768)
 assert.equal(view.getInt16(48,true),32767)
 assert.equal(wav.type,'audio/wav');assert(closed)
 console.log('PASS local PCM WAV encoding, sample values and audio context cleanup')
}finally{await vite.close()}
