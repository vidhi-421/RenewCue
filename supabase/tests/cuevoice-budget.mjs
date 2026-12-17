import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {guardedCall,speechCost,synthesisCost,evonCost} from '../functions/cuevoice/budget.mjs'
assert.equal(evonCost(1000,100,400),15500)
assert.equal(evonCost(65536,600),950504)
assert.equal(evonCost(5,100,6),0)
const {PGlite}=await import(process.env.CUE_TEST_PGLITE || '@electric-sql/pglite')
const db=new PGlite()
try{
 await db.exec('create role anon;create role authenticated;create role service_role;')
 await db.exec(readFileSync('supabase/migrations/20261217000100_cuevoice_budget.sql','utf8'))
 const reserve=async (n,llm=false)=>(await db.query('select public.reserve_cuevoice($1,$2) as n',[n,llm])).rows[0].n
 assert.equal(await reserve(1),-1)
 await db.exec("set role authenticated")
 await assert.rejects(reserve(1),/permission denied/)
 await db.exec("reset role;update public.cuevoice_budget set expires_at=now()+interval '1 hour',remaining=200,request_cap=70,daily_cap=100,llm_daily_cap=30")
 assert.equal(await reserve(71),-1)
 assert.equal(await reserve(31,true),-1)
 assert.deepEqual(await Promise.all([reserve(60),reserve(60)]),[0,-1])
 assert.ok(await reserve(10)>0)
 await db.exec("update public.cuevoice_budget set last_call=null")
 assert.equal(await reserve(30,true),0)
 assert.equal(await reserve(1,true),-1)
 assert.equal(await reserve(11),-1)
 await db.exec("update public.cuevoice_budget set day_utc=current_date-1,last_call=null")
 assert.equal(await reserve(70),0)
 await db.exec("update public.cuevoice_budget set day_utc=current_date-1,last_call=null")
 assert.equal(await reserve(41),-1)
 await db.exec("update public.cuevoice_budget set expires_at=now()")
 assert.equal(await reserve(1),-1)
}finally{await db.close()}
assert.equal(synthesisCost('hello'),9000)
assert.equal(await speechCost(new Blob(['bad'])),0)
let calls=0,reservations=0
const waits=[]
globalThis.fetch=async()=>{reservations++;return Response.json(0)}
const limited=()=>{calls++;return Response.json({error_code:'RATE_LIMITED'},{status:429})}
assert.equal((await guardedCall(1,false,()=> 'fixture',limited,ms=>waits.push(ms))).status,429)
assert.deepEqual(waits,[1000,2000])
assert.equal(calls,3)
assert.equal(reservations,3)
assert.equal(await guardedCall(NaN,true,()=> 'fixture',limited),null)
globalThis.fetch=async()=>Response.json(-1)
assert.equal(await guardedCall(1,false,()=> 'fixture',limited),null)
assert.equal(calls,3)
console.log('PASS local budget, expiry, access, queued reservations, rate and retry limits')
