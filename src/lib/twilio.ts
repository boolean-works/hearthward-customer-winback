import { createHmac, timingSafeEqual } from "node:crypto"

/**
 * Twilio signs each webhook: HMAC-SHA1 of the full URL followed by every POST parameter (name then value, sorted by
 * name), keyed with the account's auth token, base64-encoded, sent as X-Twilio-Signature.
 */
export function twilioSignature(authToken: string, url: string, params: Record<string, string>) {
  const data = url + Object.keys(params).sort().map((k) => k + params[k]).join("")
  return createHmac("sha1", authToken).update(data, "utf8").digest("base64")
}

export function validTwilio(authToken: string, url: string, params: Record<string, string>, signature: string | null) {
  if (!authToken || !signature) return false
  const want = Buffer.from(twilioSignature(authToken, url, params))
  const got = Buffer.from(signature)
  return want.length === got.length && timingSafeEqual(want, got)
}
