import {PGlite} from '@electric-sql/pglite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite()
await db.exec("create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as $$select null::uuid$$")
await db.exec(fs.readFileSync('supabase/migrations/20261207000100_renewcue_foundation.sql','utf8'))
const owner='11111111-1111-4111-8111-111111111111'
await db.exec(`insert into auth.users values('${owner}');insert into profiles(user_id,full_name,timezone) values('${owner}','Fixture','Asia/Kolkata');insert into user_preferences(user_id,language,lead_days,email_enabled,in_app_enabled) values('${owner}','english',1,true,true)`)
await db.exec(fs.readFileSync('supabase/migrations/20261209000100_gmail.sql','utf8'))
assert.deepEqual((await db.query('select email_enabled,in_app_enabled from user_preferences')).rows[0],{email_enabled:true,in_app_enabled:true})
const insert=`insert into subscriptions(user_id,name,plan,currency,status,source,send_time) values('${owner}','Fixture','paid','INR','active','{"kind":"manual","importKey":"fixture-message"}','09:00')`
await db.exec(insert)
await assert.rejects(db.exec(insert),{code:'23505'})
await db.exec('set role authenticated')
await assert.rejects(db.exec('select * from gmail_private'),{code:'42501'})
await db.exec('reset role')
await db.exec(`insert into gmail_private values('${owner}','grant','{}');delete from auth.users where id='${owner}'`)
assert.equal((await db.query('select count(*)::int n from gmail_private')).rows[0].n,0)
console.log('PASS Gmail migration, preference preservation, duplicate rejection, credential denial and owner-delete cascade')
await db.close()
