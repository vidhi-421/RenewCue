import assert from 'node:assert/strict'
let handler,db={},revoked=false,deleted=false
const uid='11111111-1111-4111-8111-111111111111'
const cfg={APP_ORIGIN:'https://example.invalid',SUPABASE_URL:'https://db.invalid',SUPABASE_SERVICE_ROLE_KEY:'fixture',GMAIL_CLIENT_ID:'fixture',GMAIL_CLIENT_SECRET:'fixture',GMAIL_KEY_BASE64:btoa('k'.repeat(32)),ACCOUNT_DELETION_ENABLED:'true'}
globalThis.Deno={env:{get:k=>cfg[k]},serve:f=>handler=f}
globalThis.fetch=async(url,opt)=>{
 const u=new URL(url)
 if(u.pathname==='/auth/v1/user')return Response.json({id:uid})
 if(u.pathname==='/auth/v1/admin/users/'+uid){assert(revoked);deleted=true;return Response.json({})}
 if(u.pathname==='/rest/v1/gmail_private'){
 const row=opt.body?JSON.parse(opt.body):null
 const kind=row?.kind||u.searchParams.get('kind').slice(3)
 if(row){assert.equal(row.owner_id,uid);db[kind]=row}
 else assert.equal(u.searchParams.get('owner_id'),'eq.'+uid)
 const reply=db[kind]?[db[kind]]:[]
 if(opt.method==='DELETE')delete db[kind]
 return Response.json(reply)
 }
 if(u.pathname==='/token')return Response.json({refresh_token:'sensitive-fixture',access_token:'fixture',expires_in:300})
 if(u.pathname==='/revoke'){revoked=true;return Response.json({})}
 if(u.pathname.endsWith('/messages'))return Response.json({messages:[{id:'aaa'}]})
 if(u.pathname.endsWith('/aaa'))return Response.json({id:'aaa',internalDate:'1700000000000',payload:{headers:[],parts:[{mimeType:'text/plain',body:{data:btoa('Monthly subscription USD 12\nprivate unrelated text')}}]}})
 throw Error()
}
await import('../functions/gmail/index.js')
const call=(body,origin=cfg.APP_ORIGIN)=>handler(new Request('https://local',{method:'POST',headers:{origin,authorization:'Bearer fixture'},body:JSON.stringify(body)}))
assert.equal((await call({},'https://evil.invalid')).status,403)
const start=await (await call({action:'start'})).json()
const finish={action:'finish',state:new URL(start.url).searchParams.get('state'),code:'fixture'}
assert.equal((await call(finish)).status,200)
assert(!JSON.stringify(db).includes('sensitive-fixture'))
assert.equal((await call(finish)).status,502)
const scan=await (await call({action:'scan'})).json()
assert.match(scan.messages[0].text,/USD 12/)
assert(!scan.messages[0].text.includes('private unrelated'))
await import('../functions/delete-account/index.js')
assert.equal((await call({target:'wrong',confirm:'DELETE MY ACCOUNT'})).status,403)
assert.equal((await call({target:uid,confirm:'DELETE MY ACCOUNT'})).status,204)
assert(deleted&&revoked&&!db.grant)
console.log('PASS Gmail callback replay, encrypted persistence, extraction, origin, deletion target and revocation fixtures')
