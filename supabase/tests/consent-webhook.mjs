import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHmac } from 'node:crypto'
import { PGlite } from '@electric-sql/pglite'

const db = new PGlite()
const user = '11111111-1111-4111-8111-111111111111'
const one = async sql => Object.values((await db.query(sql)).rows[0])[0]
try {
  await db.exec(`create role authenticated; create role service_role; create role anon;
    create schema auth; create table auth.users(id uuid primary key,phone text,phone_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql as $$select '${user}'::uuid$$;
    insert into auth.users values ('${user}','12025550100',null);`)
  for (const file of ['20261207000100_renewcue_foundation','20261208000100_reminder_engine','20261208000300_whatsapp_status']) {
    await db.exec(readFileSync('supabase/migrations/'+file+'.sql','utf8'))
  }
  await db.exec(`insert into profiles(user_id,full_name,timezone) values('${user}','Fixture','Asia/Kolkata');
    insert into user_preferences(user_id,language,lead_days,whatsapp_enabled) values('${user}','english',3,true);
    insert into subscriptions(user_id,name,plan,currency,status,source,send_time,whatsapp_enabled,next_charge_date,next_charge_timezone)
      values('${user}','Fixture','paid','INR','active','{"kind":"manual"}','09:00',true,current_date+2,'Asia/Kolkata');
    set role authenticated`)
  await assert.rejects(db.exec('select whatsapp_consent(true)'),/Verified phone required/)
  await db.exec('reset role; update auth.users set phone_confirmed_at=now(); select renewcue_private.tick()')
  assert.equal(await one('select count(*)::int from reminder_jobs'),0)
  await db.exec('set role authenticated; select whatsapp_consent(true); reset role; select renewcue_private.tick()')
  assert.equal(await one("select count(*)::int from reminder_jobs where state='pending'"),1)
  await db.exec('set role authenticated; select whatsapp_consent(false); reset role')
  assert.equal(await one('select state from reminder_jobs'),'cancelled')
  assert.equal(await one('select whatsapp_enabled from user_preferences'),false)
  assert.equal(await one('select consented_at from phone_verifications'),null)

  let handler
  const env={META_APP_SECRET:'fixture',META_WABA_ID:'fixture',META_PHONE_NUMBER_ID:'sender',SUPABASE_URL:'https://invalid.example'}
  globalThis.Deno={env:{get:key=>env[key]},serve:fn=>{handler=fn}}
  await import('../functions/whatsapp-webhook/index.js')
  const original=globalThis.fetch
  globalThis.fetch=async(url,opts)=>{
    assert.equal(url,env.SUPABASE_URL+'/rest/v1/rpc/whatsapp_status')
    const {mid,status_value,event_time}=JSON.parse(opts.body)
    await db.query('select whatsapp_status($1,$2,$3)',[mid,status_value,event_time])
    return new Response(null,{status:204})
  }
  try {
    for(const kapso of [false,true]){
    if(kapso) Object.assign(env,{WHATSAPP_PROVIDER:'kapso',KAPSO_WEBHOOK_SECRET:'fixture',KAPSO_PRODUCTION_WABA_ID:'fixture',KAPSO_PRODUCTION_PHONE_NUMBER_ID:'sender'})
    for(const status of ['sent','failed','delivered','read','sent','read']){
      const body=JSON.stringify({object:'whatsapp_business_account',entry:[{id:'fixture',changes:[{value:{metadata:{phone_number_id:'sender'},statuses:[{id:'fixture-id',status,timestamp:'1700000000'}]}}]}]})
      const signature='sha256='+createHmac('sha256','fixture').update(body).digest('hex')
      const headers=kapso?{'x-webhook-signature':signature.slice(7)}:{'x-hub-signature-256':signature}
      const response=await handler(new Request('https://invalid.example/',{method:'POST',body,headers}))
      assert.equal(response.status,200)
      assert.equal(await one(`select count(*)::int from renewcue_private.whatsapp_events where status='${status}'`),1)
    }
    }
  } finally {globalThis.fetch=original}
  assert.equal(await one('select count(*)::int from renewcue_private.whatsapp_events'),4)
  await db.exec("update reminder_jobs set provider_id='fixture-id'")
  assert.equal(await one('select delivery_status from reminder_jobs'),'read')
  console.log('PASS local consent, opt-out, signed fixture replay and out-of-order status persistence. No provider calls.')
} finally {await db.close()}
