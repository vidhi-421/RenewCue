import {serverpodOrigin} from '../_shared/origins.mjs'
import {disconnect} from '../_shared/mail-store.mjs'
const env = key => Deno.env.get(key)
Deno.serve(async request => {
  const origin = request.headers.get('origin')
  const allowed = origin === serverpodOrigin ? serverpodOrigin : env('APP_ORIGIN')
  const headers = {'Access-Control-Allow-Origin': allowed ?? '', 'Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info', 'Access-Control-Allow-Methods':'POST,OPTIONS', 'Vary':'Origin'}
  const reply = status => new Response(null,{status,headers})
  if (origin && origin !== allowed) return reply(403)
  if (request.method === 'OPTIONS') return reply(204)
  if (request.method !== 'POST') return reply(405)
  const disposableId = env('ACCOUNT_DELETION_TEST_USER_ID')
  if (!disposableId && env('ACCOUNT_DELETION_ENABLED') !== 'true') return reply(503)
  const authorization = request.headers.get('authorization')
  if (!authorization?.startsWith('Bearer ')) return reply(401)
  try {
    const body = await request.json()
    if (body.confirm !== 'DELETE MY ACCOUNT') return reply(400)
    const key = env('SUPABASE_SERVICE_ROLE_KEY')
    const url = env('SUPABASE_URL') + '/auth/v1'
    const auth = await fetch(url+'/user',{headers:{apikey:key,Authorization:authorization},redirect:"error",signal:AbortSignal.timeout(5000)})
    if (!auth.ok) return reply(401)
    const user = await auth.json()
    if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(user.id??'')) return reply(401)
    // The target always comes from Auth, never from request parameters.
    if (body.target !== user.id || (disposableId && disposableId !== user.id)) return reply(403)
    await disconnect(user.id)
    const deleted = await fetch(url+'/admin/users/'+user.id,{method:'DELETE',headers:{apikey:key,Authorization:'Bearer '+key},redirect:"error",signal:AbortSignal.timeout(10000)})
    return reply(deleted.ok ? 204 : 502)
  } catch { return reply(503) }
})
