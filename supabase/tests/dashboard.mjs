import assert from 'node:assert/strict'
import {createServer} from 'vite'
const vite=await createServer({configFile:false,server:{middlewareMode:true,hmr:false},optimizeDeps:{noDiscovery:true}})
try{
 const {localToMs,msToLocal}=await vite.ssrLoadModule('/src/lib/dates.ts')
 const {reminderFor,sendTimeFor}=await vite.ssrLoadModule('/src/lib/reminders.ts')
 const zone='America/New_York'
 assert.equal(localToMs('2027-07-01','09:00',zone),Date.parse('2027-07-01T13:00Z'))
 assert.equal(msToLocal(Date.parse('2027-07-01T04:00Z'),zone).date,'2027-07-01')
 const s={status:'active',plan:'paid',payment:'recurring',nextCharge:{date:'2027-03-14',time:'09:00',tz:zone},leadDays:1}
 const settings={timezone:zone,channels:{inApp:true,whatsapp:false}}
 assert.equal(sendTimeFor(s,1,settings).ms,Date.parse('2027-03-13T14:00Z'))
 assert.deepEqual(reminderFor(s,settings).channels,['In-app'])
 assert.equal(reminderFor({...s,payment:'once'},settings).state,'noChannel')
 assert.equal(reminderFor({...s,status:'cancelled'},settings).state,'cancelled')
 console.log('PASS in-app scheduling, exclusions and daylight saving')
}finally{await vite.close()}
