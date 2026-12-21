import {PGlite} from '@electric-sql/pglite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite()
await db.exec("create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key,phone text,phone_confirmed_at timestamptz);create function auth.uid() returns uuid language sql as $$select null::uuid$$")
for(const f of ['20261207000100_renewcue_foundation.sql','20261208000100_reminder_engine.sql','20261208000300_whatsapp_status.sql']) await db.exec(fs.readFileSync('supabase/migrations/'+f,'utf8'))
await db.exec(fs.readFileSync('supabase/migrations/20261218000100_optional_whatsapp.sql','utf8'))
const uid='11111111-1111-4111-8111-111111111111'
const manual=async(job=null,owner=uid)=>(await db.query("select manual_kapso_test($1,'+15555550123',$2) as j",[owner,job])).rows[0].j
await db.exec(fs.readFileSync('supabase/migrations/20261220000100_manual_kapso_test.sql','utf8'))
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
await db.exec(fs.readFileSync('supabase/migrations/20261221000100_kapso_automation.sql','utf8'))
await db.exec(fs.readFileSync('supabase/migrations/20261222000100_whatsapp_number_change.sql','utf8'))
await db.exec(fs.readFileSync('supabase/migrations/20261223000100_whatsapp_confirmation.sql','utf8'))
const second='22222222-2222-4222-8222-222222222222'
const n1='+15555550123',n2='+919999999999'
const admin=async (owner,operation='status',payload={})=>(await db.query('select wa_control($1,$2,$3) j',[owner,operation,JSON.stringify(payload)])).rows[0].j
const connect=(owner,phone,digest)=>admin(owner,'begin',{phone,digest,consent:true})
const inbound=async(phone,hash=null)=>(await db.query('select wa_receive($1,$2) result',[phone,hash])).rows[0].result
const take=async(owner=null,job=null,reserve=true)=>(await db.query('select wa_claim($1,$2,$3) j',[owner,job,reserve])).rows[0].j
const h='a'.repeat(64),h2='b'.repeat(64)
await db.exec(`insert into auth.users(id) values ('${second}');
insert into profiles(user_id,full_name,timezone) values ('${second}','Other','Asia/Kolkata');
insert into user_preferences(user_id,language,lead_days) values ('${second}','english',1) on conflict do nothing;`)
assert.equal((await admin(uid)).connected,false)
await db.exec('begin')
const issued=await connect(second,n1,h2)
assert.equal(await inbound(n2,h2),'sender_mismatch')
assert.equal((await admin(second)).issue,'sender_mismatch')
assert.equal((await admin(second)).pending,true)
assert.equal(await inbound(n1,h2),'connected')
assert.equal((await admin(second)).confirmation,issued.ticket)
assert.equal((await admin(second)).connected,true)
assert.equal(await inbound(n1,h2),'unknown_or_replayed')
assert.equal((await admin(uid)).connected,false)
assert.equal((await db.query("select count(*)::int n from subscriptions where user_id=$1",[second])).rows[0].n,0)
await db.exec('rollback')
await assert.rejects(connect(second,'bad',h))
await assert.rejects(admin(second,'begin',{phone:n2,digest:h}))
await connect(uid,n1,h)
await inbound(n2,h)
assert.equal((await admin(uid)).connected,false)
await inbound(n1,h)
assert.equal((await admin(uid)).connected,true)
await connect(second,n1,h2)
assert.equal(await inbound(n1,h2),'already_linked')
assert.equal((await admin(second)).issue,'already_linked')
assert.equal((await admin(second)).connected,false)
await connect(second,n2,h2)
await db.exec("update renewcue_private.wa_challenges set issued=now()-interval '11 minutes'")
assert.equal(await inbound(n2,h2),'expired')
assert.equal((await admin(second)).connected,false)
await connect(second,n2,h2)
await inbound(n2,h2)
assert.equal((await admin(second)).connected,true)
await db.exec(`insert into subscriptions(user_id,name,plan,currency,amount,frequency,status,source,next_charge_date,next_charge_timezone,trial_end_date,trial_end_timezone,cutoff_date,cutoff_timezone,send_time,whatsapp_enabled)
  select user_id,'Fixture','trial','INR',100,'monthly','active','{"kind":"manual","payment":"recurring"}',current_date+1,timezone,current_date+1,timezone,current_date+1,timezone,'00:00',true from profiles;
  select renewcue_private.tick();select renewcue_private.tick()`)
assert.equal(await take(),null)
const prefs={renewal:true,trial:false,cutoff:true,lead:3,time:'08:15'}
await admin(second,'preferences',prefs)
await db.exec('select renewcue_private.tick()')
const jobs=async()=>(await db.query("select id,reason,to_char(scheduled_at at time zone 'Asia/Kolkata','HH24:MI') as localtime from reminder_jobs where user_id=$1 and channel='whatsapp' and state='pending'",[second])).rows
assert.equal((await jobs()).length,2)
assert.equal((await jobs())[0].localtime,'08:15')
await db.exec('begin')
const selected=(await jobs())[0]
assert.equal((await admin(second)).times[selected.id].zone,'Asia/Kolkata')
const when=(await db.query(`select to_char((now()+interval '2 minutes') at time zone 'Asia/Kolkata','YYYY-MM-DD"T"HH24:MI') val`)).rows[0].val
assert.equal((await admin(uid,'schedule',{job:selected.id,when})).error,'changed')
assert.equal((await admin(second,'schedule',{job:selected.id,when:'2099-01-01T00:00'})).error,'invalid_time')
assert.equal((await admin(second,'schedule',{job:selected.id,when})).state,'saved')
await db.exec('select renewcue_private.tick();select renewcue_private.tick()')
const updated=(await jobs()).find(r=>r.reason===selected.reason)
assert.equal(updated.localtime,when.slice(-5))
assert.equal((await admin(second)).times[updated.id].custom,true)
assert.equal((await admin(second,'schedule',{job:updated.id,when:null})).state,'saved')
await db.exec('rollback')
await db.exec(`update renewcue_private.wa_pool set remaining=5,micro_usd=10000,expires=now()+interval '1 day';
 insert into renewcue_private.wa_funds select user_id,phone_e164,verified_at,1,1400,1400,now()+interval '1 day','test',null from phone_verifications`)
const id=(await admin(second)).job
assert.ok(id)
assert.equal(await take(uid,id),null)
assert.equal(await take(),null)
assert.equal((await take(second,id,false)).due,true)
const item=await take(second,id)
assert.equal(item.phone,n2)
assert.equal(await take(second,id),null)
await db.query("select finish_autopay($1,'message-2',null,false)",[item.lease])
await db.exec("select whatsapp_status('message-2','delivered',now()); select whatsapp_status('message-2','sent',now())")
assert.equal((await db.query('select delivery_status from reminder_jobs where id=$1',[id])).rows[0].delivery_status,'delivered')
await db.exec(`update renewcue_private.wa_funds set mode='automatic',remaining=3,micro_usd=4200 where user_id='${uid}';
 update renewcue_private.wa_pool set micro_usd=1399`)
assert.equal(await take(),null)
await db.exec('update renewcue_private.wa_pool set micro_usd=4200')
const reasons=new Set()
for(let i=0;i<3;i++){const j=await take();assert.equal(j.phone,n1);reasons.add(j.reason)}
assert.deepEqual(reasons,new Set(['renewal','trial','cutoff']))
assert.equal(await take(),null)
// Both accounts have attempted real jobs in the local database. Only the
// destination approved for the new rate region may inherit the unused balance.
const changed='+919888888888', otherRegion='+447911123456'
await db.exec(`update renewcue_private.wa_funds set mode='automatic',remaining=2,micro_usd=2800,
  transfer_prefix='+91' where user_id='${second}';
  update renewcue_private.wa_pool set remaining=2,micro_usd=2800`)
await connect(second,changed,h2)
await inbound(n1,h2)
assert.equal((await admin(second)).digits,n2.slice(-4))
await inbound(changed,h2)
assert.equal((await admin(second)).trial,false)
assert.equal((await admin(second)).remaining,2)
await inbound(n2)
assert.equal((await admin(second)).connected,true)
await db.exec('select renewcue_private.tick()')
const redirected=await take()
assert.equal(redirected.phone,changed)
assert.equal((await admin(second)).remaining,1)
assert.equal(await take(),null)
await connect(second,otherRegion,h2)
await inbound(otherRegion,h2)
assert.equal((await admin(second)).digits,otherRegion.slice(-4))
assert.equal((await admin(second)).remaining,null)
assert.equal((await db.query('select remaining from renewcue_private.wa_pool')).rows[0].remaining,1)
await inbound(otherRegion)
await inbound(n2,h2)
assert.equal((await admin(second)).connected,false)
assert.equal((await admin(uid)).connected,true)
await connect(second,'+447911123456',h2)
await inbound('+447911123456',h2)
assert.equal((await admin(second)).digits,'3456')
// A valid ownership change cannot move manual, expired or underfunded units.
for(const [mode,expires,balance,destination] of [
  ['test','1 hour',1400,'+447911123457'],
  ['automatic','-1 hour',1400,'+447911123458'],
  ['automatic','1 hour',1399,'+447911123459']
]){
  await db.query(`insert into renewcue_private.wa_funds
    select user_id,phone_e164,verified_at,1,$1,1400,now()+$2::interval,$3,
      case when $3='automatic' then '+44' end from phone_verifications where user_id=$4`,
    [balance,expires,mode,second])
  await connect(second,destination,h2)
  await inbound(destination,h2)
  assert.equal((await admin(second)).digits,destination.slice(-4))
  assert.equal((await db.query('select count(*)::int n from renewcue_private.wa_funds where user_id=$1',[second])).rows[0].n,0)
}
await admin(second,'disconnect')
assert.equal((await admin(second)).digits,null)
await assert.rejects(admin(second,'preferences',prefs),/Not connected/)
await db.exec('set role authenticated')
await assert.rejects(admin(uid),{code:'42501'})
await assert.rejects(inbound(n1,h),{code:'42501'})
await assert.rejects(take(),{code:'42501'})
await assert.rejects(db.exec('select * from renewcue_private.wa_funds'),{code:'42501'})
await assert.rejects(db.exec('select whatsapp_consent(true)'))
await assert.rejects(db.exec("select whatsapp_status('x','read',now())"),{code:'42501'})
console.log('PASS inbound ownership, expiry, two users, scheduling, all three reasons, recipient isolation, budgets, STOP, disconnect, receipt ordering and role denial')
await db.close()
