import assert from 'node:assert/strict'
import {canonicalCommand} from '../functions/cuevoice/actions.mjs'
const {PGlite}=await import(process.env.CUE_TEST_PGLITE || '@electric-sql/pglite')
import {readFileSync} from 'node:fs'
assert.equal(canonicalCommand({action:'cycle',name:'Netflix',frequency:'monthly'}),'set my Netflix billing cycle to monthly')
for(const payload of [{action:'delete'},{action:'price',amount:-1},{action:'enable',owner:'other'},{action:'renewal',name:'Test',date:'2027-02-30'}])assert.equal(canonicalCommand(payload),null)
const db=new PGlite()
const owner='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222'
try{
 await db.exec("create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as $$select current_setting('test.owner')::uuid$$")
 for(const migration of ['20261207000100_renewcue_foundation','20261209000100_gmail'])await db.exec(readFileSync('supabase/migrations/'+migration+'.sql','utf8'))
 await db.exec("insert into auth.users values ('"+owner+"'),('"+other+"');set role authenticated;set test.owner='"+owner+"'")
 await db.query("insert into profiles(user_id,full_name,timezone) values($1,'Test','UTC')",[owner])
 const insert="insert into subscriptions(user_id,name,plan,currency,status,source,send_time,amount,frequency) values($1,'Netflix','paid','INR','active','{\"kind\":\"manual\",\"importKey\":\"cuevoice:netflix\"}','09:00',499,'monthly')"
 await db.query(insert,[owner])
 await db.exec("update subscriptions set amount=799,lead_days=3")
 assert.deepEqual((await db.query("select amount::int,lead_days from subscriptions")).rows,[{amount:799,lead_days:3}])
 await assert.rejects(db.query(insert,[owner]),{code:'23505'})
 await db.exec("set test.owner='"+other+"'")
 assert.equal((await db.query("update subscriptions set amount=1 returning id")).rows.length,0)
 await assert.rejects(db.query(insert,[owner]),{code:'42501'})
 console.log('PASS isolated creation, price and reminder persistence, duplicate creation and owner isolation')
}finally{await db.close()}
