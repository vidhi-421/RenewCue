import assert from 'node:assert/strict'

const url = 'https://renewcue.serverpod.space'
const settings = { APP_ORIGIN: 'https://previous.invalid', GMAIL_APP_ORIGIN: 'http://localhost:8443' }
let handle
globalThis.Deno = { env: { get: key => settings[key] }, serve: fn => { handle = fn } }
globalThis.fetch = async () => { throw new Error('Unauthenticated requests must not contact a provider') }
for (const fn of ['gmail', 'autopay', 'cuevoice', 'delete-account']) {
  await import('../functions/' + fn + '/index.js')
  const call = (origin, method = 'OPTIONS') => handle(new Request('https://edge.invalid/', { method, headers: { origin } }))
  for (const origin of [url, settings.APP_ORIGIN]) {
    const preflight = await call(origin)
    assert.ok(preflight.ok, fn)
    assert.equal(preflight.headers.get('access-control-allow-origin'), origin)
  }
  for (const origin of [url + '.invalid', 'https://another.serverpod.space', 'http://renewcue.serverpod.space']) {
    const denied = await call(origin)
    assert.notEqual(denied.headers.get('access-control-allow-origin'), origin)
    assert.notEqual(denied.headers.get('access-control-allow-origin'), '*')
  }
  assert.equal((await call(url, 'POST')).status, fn === 'delete-account' ? 503 : 401)
}
console.log('PASS exact Serverpod origin, existing origin, tenant isolation and auth gates')
