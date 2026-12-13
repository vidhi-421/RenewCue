const scope='https://www.googleapis.com/auth/gmail.readonly'
const encode=bytes=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
export async function authorization(config) {
 const verifier=encode(crypto.getRandomValues(new Uint8Array(32)))
 const state=encode(crypto.getRandomValues(new Uint8Array(32)))
 const challenge=encode(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))))
 const url=new URL('https://accounts.google.com/o/oauth2/v2/auth')
 url.search=new URLSearchParams({client_id:config.clientId,redirect_uri:config.redirectUri,response_type:'code',scope,access_type:'offline',prompt:'consent',state,code_challenge:challenge,code_challenge_method:'S256'}).toString()
 return {url:url.href,state,verifier,expiresAt:Date.now()+600000}
}
export async function tokenRequest(config,grant,fetcher=fetch) {
 const response=await fetcher('https://oauth2.googleapis.com/token',{method:'POST',redirect:'error',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:config.clientId,client_secret:config.clientSecret,...grant}),signal:AbortSignal.timeout(10000)})
 if(!response.ok) throw Error('Google authorization failed; reconnect your mailbox.')
 const data=await response.json()
 if(typeof data.access_token!=='string'||!Number.isFinite(data.expires_in)) throw Error('Invalid token response')
 return data
}
export async function exchange(config,record,input,fetcher=fetch) {
 if(!record || record.expiresAt<=Date.now() || input.state!==record.state || !input.code || input.error) throw Error('Invalid or expired OAuth callback')
 return tokenRequest(config,{grant_type:'authorization_code',code:input.code,code_verifier:record.verifier,redirect_uri:config.redirectUri},fetcher)
}
export const refresh=(config,token,fetcher=fetch)=>tokenRequest(config,{grant_type:'refresh_token',refresh_token:token},fetcher)
export async function seal(value,keyBytes,owner) {
 const key=await crypto.subtle.importKey('raw',keyBytes,'AES-GCM',false,['encrypt'])
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode(owner)},key,new TextEncoder().encode(JSON.stringify(value)))
 return {iv:Array.from(iv),data:Array.from(new Uint8Array(encrypted))}
}
export async function unseal(value,keyBytes,owner) {
 const key=await crypto.subtle.importKey('raw',keyBytes,'AES-GCM',false,['decrypt'])
 const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(value.iv),additionalData:new TextEncoder().encode(owner)},key,new Uint8Array(value.data))
 return JSON.parse(new TextDecoder().decode(bytes))
}
export class InvalidGmailPage extends Error {}

export async function listMessages(token,pageToken,fetcher=fetch,after) {
 const url=new URL('https://gmail.googleapis.com/gmail/v1/users/me/messages')
 url.search=new URLSearchParams({maxResults:'10',q:(after ? 'after:'+after : 'newer_than:90d')+' {subscription renewal autopay invoice receipt "free trial" "recurring payment" "price change" "price increase" "price decrease" "price decreased" "price decreasing" "membership cancelled" "membership canceled" "cancellation confirmed" "will not renew"}',...(pageToken?{pageToken}:{})}).toString()
 const response=await fetcher(url,{headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(10000)})
 if(pageToken && response.status===400) throw new InvalidGmailPage('Page rejected')
 if(!response.ok) throw Error('Gmail sync failed')
 return response.json()
}
