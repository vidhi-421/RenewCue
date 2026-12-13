const {PGlite}=await import(process.env.CUE_TEST_PGLITE || '@electric-sql/pglite')
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite()
const owner='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222'
try{
await db.exec("create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as $$select current_setting('test.owner')::uuid$$")
for(const file of ['20261207000100_renewcue_foundation','20261208000100_reminder_engine','20261209000100_gmail','20261212000100_gmail_scans','20261214000100_cuevoice_actions'])await db.exec(readFileSync('supabase/migrations/'+file+'.sql','utf8'))
await db.exec("insert into auth.users values('"+owner+"'),('"+other+"');set test.owner='"+owner+"';insert into profiles(user_id,full_name,timezone) values(auth.uid(),'Test','UTC');insert into gmail_private values(auth.uid(),'grant','{}');set role authenticated")
const prep=async payload=>(await db.query('select prepare_cuevoice_action($1::jsonb) a',[JSON.stringify(payload)])).rows[0].a.id
const run=async id=>(await db.query('select execute_cuevoice_action($1) r',[id])).rows[0].r
const create=await prep({action:'create',value:{name:'Fixture',amount:499,currency:'INR',frequency:'monthly',date:'2027-01-31',timezone:'UTC'}})
const results=await Promise.all([run(create),run(create)])
assert.deepEqual(results[0],results[1])
const id=results[0].subscription_id
for(const [action,value] of [['price',799],['cycle','yearly'],['renewal','2027-03-01'],['reminder',3],['gmail',true],['gmail',false]]){
 const confirmation=await prep({action,id,value});assert.deepEqual(await run(confirmation),await run(confirmation))
}
assert.equal((await db.query("select jsonb_array_length(source->'history') n from subscriptions")).rows[0].n,4)
const expired=await prep({action:'price',id,value:899})
await db.exec("reset role;update cuevoice_actions set expires_at=now()-interval '1 second' where id='"+expired+"';set role authenticated")
await assert.rejects(run(expired))
await assert.rejects(prep({action:'reminder',id,value:null}))
await db.exec("set test.owner='"+other+"'")
await assert.rejects(run(create))
await assert.rejects(prep({action:'price',id,value:1}))
assert.equal((await db.query('select count(*)::int n from cuevoice_actions')).rows[0].n,0)
console.log('PASS creation, updates, history, reminders, Gmail preferences, replay, expiry and ownership; concurrent submissions serialized by embedded database')
}finally{await db.close()}
