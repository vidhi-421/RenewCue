// Exact origins only. Never allow a wildcard across other Serverpod tenants.
export const serverpodOrigin = 'https://renewcue.serverpod.space'

export function isAppOrigin(origin, env) {
  return Boolean(origin) && [serverpodOrigin, env('APP_ORIGIN'), env('GMAIL_APP_ORIGIN')].includes(origin)
}
