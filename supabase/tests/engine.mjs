import { PGlite } from '@electric-sql/pglite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite()
const a='11111111-1111-4111-8111-111111111111', b='22222222-2222-4222-8222-222222222222'
await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$select current_setting('test.uid')::uuid$$;
grant usage on schema auth to authenticated;
insert into auth.users values ('${a}'),('${b}');`)
await db.exec(fs.readFileSync('supabase/migrations/20261207000100_renewcue_foundation.sql','utf8'))
await db.exec(`set role authenticated; set test.uid='${a}';
insert into profiles(user_id,full_name,timezone) values ('${a}','A','Asia/Kolkata');
insert into subscriptions(user_id,name,plan,currency,status,source,send_time) values ('${a}','Test','paid','INR','active','{"kind":"manual"}','09:00')`)
const id=(await db.query('select id from subscriptions')).rows[0].id
await db.exec(`set test.uid='${b}'; insert into profiles(user_id,full_name,timezone) values ('${b}','B','UTC')`)
for(const sql of ['select * from subscriptions',"update subscriptions set name='bad' returning *",'delete from subscriptions returning *']) assert.equal((await db.query(sql)).rows.length,0)
await assert.rejects(db.exec('insert into reminder_deliveries default values'),{code:'42501'})
await db.exec('reset role')
await assert.rejects(db.exec(`insert into subscription_history(user_id,subscription_id,event_text) values ('${b}','${id}','X')`),{code:'23503'})
const tables=(await db.query("select tablename,rowsecurity from pg_tables where schemaname='public'")).rows
assert.equal(tables.length,10)
await db.exec('set role anon')
for(const t of tables){assert(t.rowsecurity);await assert.rejects(db.exec('select * from '+t.tablename),{code:'42501'})}
console.log('PASS migration, owner insert, isolation, composite FK, delivery denial, anonymous denial and RLS x10')
await db.exec('reset role')
await db.exec(fs.readFileSync('supabase/migrations/20261208000100_reminder_engine.sql','utf8'))
const one=async sql=>Object.values((await db.query(sql)).rows[0])[0]
await db.exec(`insert into user_preferences(user_id,language,lead_days,in_app_enabled,whatsapp_enabled) values ('${a}','english',3,true,true);
update subscriptions set cutoff_timezone='Asia/Kolkata',next_charge_timezone='Asia/Kolkata',next_charge_date=current_date+2,cutoff_date=current_date+1,whatsapp_enabled=true;
select renewcue_private.tick(); select renewcue_private.tick();`)
assert.equal(await one('select count(*)::int from notifications'),2)
assert.equal(await one('select claim_autopay()'),null)
assert.equal(await one("select bool_and(extract(hour from scheduled_at at time zone 'UTC')=3) from reminder_jobs"),true)
await db.exec(`insert into phone_verifications(user_id,phone_e164,verified_at,consented_at) values ('${a}','+12025550100',now(),now()); select renewcue_private.tick()`)
const claim=()=>one('select claim_autopay()')
const x=await claim()
await db.exec(`select finish_autopay('${x.lease}',null,'429',true); update reminder_jobs set retry_at=now() where retry_at is not null`)
const y=await claim()
assert.equal(x.job,y.job)
await db.exec(`select finish_autopay('${y.lease}','test',null,false);select finish_autopay('${y.lease}','test',null,false);update phone_verifications set consented_at=null;select renewcue_private.tick()`)
assert.equal(await claim(),null)
assert.equal(await one('select count(*)::int from reminder_deliveries'),4)
await db.exec('set role authenticated')
await assert.rejects(claim(),{code:'42501'})
assert.equal(await one('select count(*)::int from notifications'),0)
console.log('PASS scheduling, consent, dedup, isolation, retry and acceptance')
await db.close()

