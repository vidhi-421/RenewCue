// Isolated component exercise. No real Auth, phone connection or provider traffic.
import {createServer} from 'vite'
import tailwind from '@tailwindcss/vite'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const fixture=`
import React from 'react'
import {createRoot} from 'react-dom/client'
import {PhonePreferences} from '/src/components/PhonePreferences.tsx'
import '/src/index.css'
createRoot(document.getElementById('root')).render(<PhonePreferences/>)
`
const db=`
let info={state:'paused',connected:false,renewal:true,trial:true,cutoff:true,lead:null,time:null}
const base={select(){return this},eq(){return this},in(){return this},order(){return this},limit(){return {data:[]}}}
export function getSupabase(){return {from:()=>base,functions:{async invoke(name,{body}){
 if(body.action==='begin'){
   info={...info,pending:true}
   return {data:{state:'pending',ticket:'unique',link:'https://wa.me/12025550100?text=fixture'}}
 }
 if(body.action==='preferences')info={...info,trial:body.trial}
 if(body.action==='disconnect')info={...info,connected:false}
 if(info.pending && window.fixtureVerified)info={...info,pending:false,connected:true,confirmation:'unique',digits:'0100'}
 return {data:{...info}}
}}}}
`
const server=await createServer({configFile:false,server:{host:'127.0.0.1',port:0,hmr:false},
  optimizeDeps:{noDiscovery:true,include:['react','react-dom/client','react/jsx-runtime','react/jsx-dev-runtime']},
  define:{'import.meta.env.VITE_WHATSAPP_READY':'"true"'},
  plugins:[tailwind(),{name:'isolated-channel',enforce:'pre',
    resolveId(id){if(id==='/channel.jsx')return '/channel.jsx'},
    load(id){
      if(id==='/channel.jsx')return fixture
      if(id.endsWith('/src/store.tsx'))return 'export function useStore(){return {services:[],settings:{channels:{}},updateSettings(){},turnOffWhatsApp(){}}}'
      if(id.endsWith('/src/lib/supabase.ts'))return db
    },
    configureServer(server){server.middlewares.use((req,res,next)=>{
      if(req.url!=='/channel')return next()
      res.setHeader('Content-Type','text/html')
      res.end('<!doctype html><meta name="viewport" content="width=device-width"><div id="root"></div><script type="module" src="/channel.jsx"></script>')
    })}
  }]})
let browser
try{
 await server.listen()
 browser=await chromium.launch({headless:true})
 for(const width of [360,1280]){
   const page=await browser.newPage({viewport:{width,height:850}})
   page.setDefaultTimeout(8000)
   await page.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:')?r.continue():r.abort())
   const errors=[]
   page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
   const click=name=>page.getByRole('button',{name,exact:true}).click()
   await page.goto(server.resolvedUrls.local[0]+'channel',{timeout:45000})
   const overflow=()=>page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)
   assert.equal(await page.getByLabel('Country code').inputValue(),'91')
   assert.equal(await overflow(),false)
   await page.getByLabel('WhatsApp number').fill('123')
   await page.getByRole('checkbox').check()
   await click('Connect WhatsApp')
   await page.getByText(/10-digit/).waitFor()
   await page.getByLabel('WhatsApp number').fill('9999999999')
   await click('Connect WhatsApp')
   await page.getByText('Open WhatsApp',{exact:false}).waitFor()
   await page.evaluate(()=>{window.fixtureVerified=true})
   await click('Refresh status')
   await page.getByText(/Connected ·/).waitFor()
   assert.equal(await overflow(),false)
   assert.equal(await page.getByRole('button',{name:'Test reminder'}).isDisabled(),true)
   await page.getByRole('switch',{name:'Trial expiry'}).click()
   await click('Save preferences')
   await page.getByText(/Preferences saved/).waitFor()
   await click('Edit number')
   await click('Cancel')
   await click('Disconnect')
   await click('Confirm disconnect')
   await page.getByText('Disconnected',{exact:true}).waitFor()
   assert.deepEqual(errors,[])
   await page.close()
   console.log('PASS WhatsApp settings fixture',width)
 }
}finally{await browser?.close();await server.close()}
