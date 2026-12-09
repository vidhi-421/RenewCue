import {validateSandbox,sendTemplate} from '../supabase/functions/_shared/whatsapp.mjs'
import {readFileSync} from 'node:fs'
try {
  const [mode,access,sender,waba,to]=JSON.parse(readFileSync(0,'utf8').replace(/^\uFEFF/,''))
  const config={diagnostic:true,version:'v24.0',access,sender,waba,to}
  if(mode==='Dummy'){
    if([access,sender,waba,to].join('|')!=='dummy-test|123456|654321|+12025550100') throw Error()
    console.log('Masked input encryption round trip passed. No network.')
  } else {
    if(process.env.WHATSAPP_ENABLED==='true'||!await validateSandbox(config)) throw Error()
    console.log('Meta authenticated. Sandbox sender matched the business account.')
    if(mode==='Send'){
      const response=await sendTemplate(config,to.slice(1),{name:'hello_world',language:{code:'en_US'}})
      const data=await response.json()
      if(!response.ok||!data.messages?.[0]?.id) throw Error()
      console.log('Meta returned a message ID. Delivery unconfirmed. Do not retry.')
    }
  }
} catch(e) {
  if(["Invalid sender","Invalid waba","Invalid to","Invalid configuration"].includes(e.message)) console.log(e.message)
  if(e.name==="TimeoutError"||e.name==="TypeError") console.log("Transport or response failure",["ENOTFOUND","ECONNRESET","ETIMEDOUT","UNABLE_TO_VERIFY_LEAF_SIGNATURE"].includes(e.cause?.code)?e.cause.code:"")
  console.error('Check failed or acceptance unknown. No automatic retry. Check token, permissions, IDs and sandbox mode.')
  process.exitCode=1
}
