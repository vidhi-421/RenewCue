import {PGlite} from '@electric-sql/pglite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite()
await db.exec("create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key,phone text,phone_confirmed_at timestamptz);create function auth.uid() returns uuid language sql as $$select null::uuid$$")
for(const f of ['20261207000100_renewcue_foundation.sql','20261208000100_reminder_engine.sql','20261208000300_whatsapp_status.sql']) await db.exec(fs.readFileSync('supabase/migrations/'+f,'utf8'))
await db.exec(fs.readFileSync('supabase/migrations/20261218000100_optional_whatsapp.sql','utf8'))
const uid='11111111-1111-4111-8111-111111111111'
await db.exec(fs.readFileSync('supabase/migrations/20261220000100_manual_kapso_test.sql','utf8'))
await db.exec(fs.readFileSync('supabase/migrations/20261221000100_kapso_automation.sql','utf8'))
const auto=async (take=false,owner=null,recipient='+15555550123')=>
  (await db.query("select automatic_kapso($1,$2,$3) as j",[owner,recipient,take])).rows[0].j
const manual=async(job=null,owner=uid)=>(await db.query("select manual_kapso_test($1,'+15555550123',$2) as j",[owner,job])).rows[0].j
await db.exec(`insert into auth.users values ('${uid}','15555550123',now());
insert into profiles(user_id,full_name,timezone) values ('${uid}','Fixture','UTC');
insert into user_preferences(user_id,language,lead_days) values ('${uid}','english',1) on conflict do nothing;
insert into phone_verifications(user_id,phone_e164,verified_at,consented_at) values ('${uid}','+15555550123',now(),now());
insert into subscriptions(user_id,name,plan,currency,amount,frequency,status,source,next_charge_date,next_charge_timezone,send_time,whatsapp_enabled) values ('${uid}','Test','paid','INR',100,'monthly','active','{"kind":"manual","payment":"recurring"}',current_date+1,'UTC','00:00',true);
update subscriptions set amount=120;
select renewcue_private.tick();select renewcue_private.tick();`)
assert.equal((await db.query("select count(*)::int n from reminder_jobs where reason='renewal' and channel='whatsapp'")).rows[0].n,1)
const claim=async recipient=>(await db.query("select claim_kapso($1) as j",[recipient])).rows[0].j
assert.equal(await claim(null),null)
await assert.rejects(db.exec('update renewcue_private.send_allowance set remaining=1'))
await db.exec(`update renewcue_private.send_allowance set owner_id='${uid}',phone='+15555550123',remaining=1;
 create or replace function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
 set role authenticated; set test.uid='22222222-2222-4222-8222-222222222222'`)
await assert.rejects(db.exec('select whatsapp_consent(true)'),/Recipient not authorized/)
await db.exec(`set test.uid='${uid}'; select whatsapp_consent(true); reset test.uid; reset role`)
await assert.rejects(db.exec('update renewcue_private.send_allowance set remaining=2'))
assert.equal(await claim(null),null)
assert.equal(await claim('+15555550124'),null)
assert.equal(await manual(null,'22222222-2222-4222-8222-222222222222'),null)
const preview=await manual()
assert.ok(preview.job)
assert.equal(await manual(uid),null)
const test=await manual(preview.job)
assert.equal(test.reason,'renewal')
await db.query("select finish_autopay($1,'test-confirmation',null,false)",[test.lease])
assert.equal(await manual(preview.job),null)
for (const [reason,field] of [['trial','trial_end'],['cutoff','cutoff']]){
  await db.exec(`update subscriptions set plan='trial',${field}_date=current_date+1,${field}_timezone='UTC';
    select renewcue_private.tick();select renewcue_private.tick()`)
  assert.equal(await claim('+15555550123'),null)
  await db.exec('update renewcue_private.send_allowance set remaining=1')
  assert.equal((await manual((await manual()).job)).reason,reason)
}
assert.equal((await db.query("select count(*)::int n from reminder_jobs where channel='whatsapp'")).rows[0].n,3)
assert.equal(await auto(),null)
await db.query("update renewcue_private.send_allowance set test_job=$1,auto_remaining=3,auto_until=now()+interval '1 day'",[preview.job])
assert.equal(await auto(true),null)
await db.exec("select whatsapp_status('test-confirmation','sent',now())")
assert.equal(await auto(),null)
await db.exec("select whatsapp_status('test-confirmation','delivered',now())")
assert.equal(await auto(false,'22222222-2222-4222-8222-222222222222'),null)
assert.equal(await auto(true,null,'+15555550124'),null)
assert.equal((await auto(false,uid)).due,false)
await db.exec(`insert into subscriptions(user_id,name,plan,currency,amount,frequency,status,source,next_charge_date,next_charge_timezone,trial_end_date,trial_end_timezone,cutoff_date,cutoff_timezone,send_time,whatsapp_enabled)
  values ('${uid}','Another','trial','INR',100,'monthly','active','{"kind":"manual","payment":"recurring"}',current_date+1,'UTC',current_date+1,'UTC',current_date+1,'UTC','00:00',true);
  select renewcue_private.tick();select renewcue_private.tick()`)
assert.equal((await auto()).due,true)
assert.equal((await auto()).remaining,3)
const reasons=new Set()
for(let i=0;i<3;i++)reasons.add((await auto(true)).reason)
assert.deepEqual(reasons,new Set(['trial','renewal','cutoff']))
assert.equal(await auto(true),null)
await db.exec("update renewcue_private.send_allowance set auto_remaining=1,auto_until=now()-interval '1 minute'")
assert.equal(await auto(),null)
await db.exec("update phone_verifications set consented_at=null")
assert.equal((await db.query("select auto_remaining from renewcue_private.send_allowance")).rows[0].auto_remaining,0)
await db.exec("update renewcue_private.send_allowance set remaining=1; update phone_verifications set consented_at=null")
assert.equal((await db.query("select remaining from renewcue_private.send_allowance")).rows[0].remaining,0)
assert.equal((await db.query("select whatsapp_enabled from subscriptions")).rows[0].whatsapp_enabled,false)
await db.exec("select whatsapp_status('fixture','read',now());select whatsapp_status('fixture','sent',now());select whatsapp_status('fixture','read',now())")
assert.equal((await db.query("select count(*)::int n from renewcue_private.whatsapp_events where message_id='fixture'")).rows[0].n,2)
await db.exec('set role authenticated')
await assert.rejects(manual(),{code:'42501'})
await assert.rejects(auto(true),{code:'42501'})
await assert.rejects(db.exec('select claim_kapso(null)'),{code:'42501'})
await assert.rejects(db.exec("select whatsapp_status('x','read',now())"),{code:'42501'})
await assert.rejects(db.exec('select whatsapp_consent(true)'))
console.log('PASS migrations, replay dedup, status write denial and unauthenticated consent denial')
await db.close()
