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
let nextDigits='',info={state:'paused',connected:false,renewal:true,trial:true,cutoff:true,lead:null,time:null}
const base={select(){return this},eq(key){return key==='state'?{...this,upcoming:true}:this},in(){return this},order(){return this},
 limit(){
   const row={id:'fixture',reason:'trial',state:'pending',scheduled_at:'2030-01-03T10:00:00Z',subscriptions:{name:'Example trial'}}
   if(!info.connected)return {data:[]}
   if(this.upcoming)return {data:[row]}
   return {data:[null,'delivered','failed'].map((delivery_status,i)=>({...row,id:'history'+i,state:'sent',delivery_status}))}
 }}
export function getSupabase(){return {from:()=>base,functions:{async invoke(name,{body}){
 if(body.action==='begin'){
   window.fixtureVerified=false
   nextDigits=body.phone.slice(-4)
   info={...info,pending:true}
   return {data:{state:'pending',ticket:'unique',link:'https://wa.me/12025550100?text=fixture'}}
 }
 if(body.action==='preferences')info={...info,trial:body.trial}
 if(body.action==='disconnect')info={...info,connected:false}
 if(info.pending && window.fixtureVerified)info={...info,pending:false,connected:true,confirmation:'unique',digits:nextDigits,times:{fixture:{zone:'Asia/Kolkata',custom:false}}}
 if(body.action==='schedule')return {data:{state:body.job==='fixture'&&body.when==='2030-01-02T11:00'?'saved':'invalid_time'}}
 if(window.fixtureMode==='ready')return {data:{...info,state:'ready',job:'fixture'}}
 if(window.fixtureMode==='active')return {data:{...info,state:'active',remaining:2}}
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
 for(const [width,country,phone,replacement] of [[360,'91','9999999999','9888888888'],[1280,'1','2025550100','2025550101']]){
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
   await page.getByLabel('Country code').selectOption(country)
   await page.getByLabel('WhatsApp number').fill(phone)
   await click('Connect WhatsApp')
   await page.getByText('Open WhatsApp',{exact:false}).waitFor()
   await page.evaluate(()=>{window.fixtureVerified=true})
   await click('Refresh status')
   await page.getByText('Connected · •••• '+phone.slice(-4)).waitFor()
   assert.equal(await overflow(),false)
   assert.equal(await page.getByRole('button',{name:'Test reminder'}).isDisabled(),true)
   for(const label of ['Scheduled · sending paused','Accepted · awaiting delivery','Delivered','Failed']){
     await page.getByText(label,{exact:true}).waitFor()
   }
   await page.evaluate(()=>{window.fixtureMode='ready'})
   await click('Refresh status')
   await page.getByText('Ready for test',{exact:true}).waitFor()
   await click('Test reminder')
   await page.getByText(/reminder for Example trial/).waitFor()
   await click('Cancel')
   await page.evaluate(()=>{window.fixtureMode='active'})
   await click('Refresh status')
   await page.getByText('Scheduled',{exact:true}).waitFor()
   await page.getByText(/Active · 2 attempts left/).waitFor()
   await page.evaluate(()=>{window.fixtureMode='paused'})
   await click('Refresh status')
   await page.getByText('Scheduled · sending paused',{exact:true}).waitFor()
   await click('Change date and time')
   await page.getByLabel(/Reminder date and time/).fill('2030-01-02T11:00')
   assert.equal(await overflow(),false)
   await click('Save time')
   await page.getByText(/Timing saved/).waitFor()
   await page.getByRole('switch',{name:'Trial expiry'}).click()
   await click('Save preferences')
   await page.getByText(/Preferences saved/).waitFor()
   await click('Edit number')
   await page.getByLabel('WhatsApp number').fill(replacement)
   await page.getByRole('checkbox').check()
   await click('Connect WhatsApp')
   await page.getByText('Open WhatsApp',{exact:false}).waitFor()
   await page.evaluate(()=>{window.fixtureVerified=true})
   await click('Refresh status')
   await page.getByText('Connected · •••• '+replacement.slice(-4)).waitFor()
   assert.equal(await page.getByRole('switch',{name:'Trial expiry'}).getAttribute('aria-checked'),'false')
   await click('Disconnect')
   await click('Confirm disconnect')
   await page.getByText('Disconnected',{exact:true}).waitFor()
   assert.deepEqual(errors,[])
   await page.close()
   console.log('PASS WhatsApp settings fixture',width)
 }
}finally{await browser?.close();await server.close()}
