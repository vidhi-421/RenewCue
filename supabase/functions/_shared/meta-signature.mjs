/** Verify Meta's SHA-256 signature over the untouched request bytes. */
export async function verifyMetaSignature(secret, signature, bytes) {
  if (!secret || !/^sha256=[a-f0-9]{64}$/.test(signature ?? '')) return false
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret),
    {name:'HMAC',hash:'SHA-256'}, false, ['verify'])
  const hex = signature.slice(7)
  const mac = Uint8Array.from(hex.match(/../g), x => parseInt(x,16))
  return crypto.subtle.verify('HMAC',key,mac,bytes)
}
