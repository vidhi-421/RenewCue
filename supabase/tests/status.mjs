import {PGlite} from '@electric-sql/pglite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite()
await db.exec("create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key,phone text,phone_confirmed_at timestamptz);create function auth.uid() returns uuid language sql as $$select null::uuid$$")
for(const f of ['20261207000100_renewcue_foundation.sql','20261208000100_reminder_engine.sql','20261208000300_whatsapp_status.sql']) await db.exec(fs.readFileSync('supabase/migrations/'+f,'utf8'))
await db.exec("select whatsapp_status('fixture','read',now());select whatsapp_status('fixture','sent',now());select whatsapp_status('fixture','read',now())")
assert.equal((await db.query('select count(*)::int n from renewcue_private.whatsapp_events')).rows[0].n,2)
await db.exec('set role authenticated')
await assert.rejects(db.exec("select whatsapp_status('x','read',now())"),{code:'42501'})
await assert.rejects(db.exec('select whatsapp_consent(true)'))
console.log('PASS migrations, replay dedup, status write denial and unauthenticated consent denial')
await db.close()
