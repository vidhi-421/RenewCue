import assert from 'node:assert/strict'
import {forecast} from '../../src/lib/forecast.ts'
const service={id:'a',status:'active',payment:'recurring',amount:10,currency:'INR',frequency:'monthly',nextCharge:{date:'2028-01-31'}}
assert.deepEqual(forecast([service],'2028-01-31',90).charges.map(c=>c.date),['2028-01-31','2028-02-29','2028-03-31'])
assert.equal(forecast([{...service,frequency:'yearly',nextCharge:{date:'2028-02-29'}}],'2029-02-01',30).charges[0].date,'2029-02-28')
assert.equal(forecast([{...service,frequency:'quarterly'}],'2028-01-31',365).charges.length,4)
assert.equal(forecast([{...service,payment:'once'}],'2028-01-31',30).charges.length,0)
assert.equal(forecast([{...service,status:'cancelled'}],'2028-01-31',30).charges.length,0)
assert.equal(forecast([{...service,payment:'unknown'}],'2028-01-31',365).charges.length,1)
assert.deepEqual(forecast([service,{...service,id:'b',currency:'USD'}],'2028-01-31',7).totals,{INR:10,USD:10})
assert.equal(forecast([{...service,customInterval:{unit:'days',count:10}}],'2028-01-31',30).charges.length,3)
assert.equal(forecast([{...service,amount:null}],'2028-01-31',30).omitted.length,1)
assert.equal(forecast([{...service,nextCharge:{date:'2028-02-31'}}],'2028-01-31',90).omitted.length,1)
console.log('PASS forecasting calendar anchors, leap year, quarterly, exclusions, unknown recurrence, currencies, custom interval and missing evidence')
