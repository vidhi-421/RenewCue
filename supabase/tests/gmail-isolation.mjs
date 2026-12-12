import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {PGlite} from "@electric-sql/pglite"
const db=new PGlite()
const id="11111111-1111-4111-8111-111111111111"
const other="22222222-2222-4222-8222-222222222222"
const one=async sql=>(await db.query(sql)).rows[0]
try {
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
 create schema auth;create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql as $$select '${id}'::uuid$$;
 insert into auth.users values ('${id}'),('${other}');`)
 for(const name of ["20261207000100_renewcue_foundation","20261208000100_reminder_engine","20261209000100_gmail","20261212000100_gmail_scans"])
   await db.exec(readFileSync("supabase/migrations/"+name+".sql","utf8"))
 await db.exec(`insert into profiles(user_id,full_name,timezone) values('${id}','Test','Asia/Kolkata'),('${other}','Other','UTC');
 insert into user_preferences(user_id,language,lead_days,in_app_enabled) values('${id}','english',3,true);
 insert into subscriptions(user_id,name,plan,currency,status,source,send_time,trial_end_date,trial_end_timezone,next_charge_date,next_charge_timezone,cutoff_date,cutoff_timezone)
 values('${id}','Test','trial','INR','active','{"kind":"manual","importKey":"gmail:abc"}','09:00',current_date+2,'Asia/Kolkata',current_date+2,'Asia/Kolkata',current_date+2,'Asia/Kolkata');
 select renewcue_private.tick();select renewcue_private.tick();set role authenticated;`)
 assert.equal((await one("select count(*)::int n from notifications")).n,3)
 await assert.rejects(db.exec("select * from gmail_scans"),{code:"42501"})
 await assert.rejects(db.exec("select claim_gmail_scan()"),{code:"42501"})
 await db.exec("reset role;set role service_role")
 assert.equal((await one("select claim_gmail_scan() as job")).job,null)
 await assert.rejects(db.exec(`insert into gmail_scans(owner_id) values('${id}')`),{code:"23503"})
 await db.exec(`insert into gmail_private values('${id}','grant','{}'); insert into gmail_scans(owner_id) values('${id}')`)
 const job=(await one("select claim_gmail_scan() as job")).job
 assert.equal(job.owner_id,id)
 assert.equal((await one("select claim_gmail_scan() as job")).job,null)
 await db.exec(`update gmail_private set encrypted='{"changed":true}';`)
 assert.equal((await one("select count(*)::int n from gmail_scans")).n,0)
 await db.exec(`insert into gmail_scans(owner_id) values('${id}'); reset role`)
 let handler, revoked=false
 const env={APP_ORIGIN:"https://example.invalid",ACCOUNT_DELETION_ENABLED:"true",GMAIL_KEY_BASE64:btoa("k".repeat(32)),SUPABASE_URL:"https://fixture.invalid",SUPABASE_SERVICE_ROLE_KEY:"fixture"}
 globalThis.Deno={env:{get:k=>env[k]},serve:f=>handler=f}
 const {seal}=await import("../functions/_shared/gmail.mjs")
 const grant=await seal("fixture",new TextEncoder().encode("k".repeat(32)),id)
 await db.query("update gmail_private set encrypted=$1",[JSON.stringify(grant)])
 await db.exec(`insert into gmail_scans(owner_id) values('${id}')`)
 globalThis.fetch=async(url,opts)=>{
   const u=new URL(url)
   if(u.pathname==="/auth/v1/user")return Response.json({id})
   if(u.pathname==="/revoke"){revoked=true;return Response.json({})}
   if(u.pathname==="/rest/v1/gmail_private"){
     assert.equal(u.searchParams.get("owner_id"),"eq."+id)
     const kind=u.searchParams.get("kind").slice(3)
     const q=opts.method==="DELETE"?"delete from gmail_private where owner_id=$1 and kind=$2 returning encrypted":"select encrypted from gmail_private where owner_id=$1 and kind=$2"
     return Response.json((await db.query(q,[id,kind])).rows)
   }
   assert.equal(u.pathname,"/auth/v1/admin/users/"+id)
   assert.equal(opts.method,"DELETE")
   assert(revoked)
   await db.query("delete from auth.users where id=$1",[id])
   return Response.json({})
 }
 await import("../functions/delete-account/index.js")
 const res=await handler(new Request("https://fixture.invalid",{method:"POST",headers:{authorization:"Bearer fixture"},body:JSON.stringify({confirm:"DELETE MY ACCOUNT",target:id})}))
 assert.equal(res.status,204)
 for(const table of ["gmail_scans","gmail_private","subscriptions","user_preferences","notifications","reminder_jobs","reminder_deliveries"])
   assert.equal((await one("select count(*)::int n from "+table)).n,0,table)
 assert.deepEqual((await db.query("select user_id from profiles")).rows,[{user_id:other}])
 console.log("PASS isolated SQL consent, lease, owner cleanup via deletion handler with fixture Auth/Google, three unique notifications")
}finally{await db.close()}
