import { connection } from "next/server"
import { isRevocation } from "@/engine/consent"
import { twilioToken } from "@/lib/adapters"
import { clientIp, overLimit } from "@/lib/rate-limit"
import { validTwilio } from "@/lib/twilio"

/**
 * Twilio's inbound-message webhook. Checks the signature, then recognises opt-out wording. The demo has no database,
 * so a real deployment must write the revocation to its own ledger here (marked unverified in the README). The reply
 * is empty TwiML: Twilio's own opt-out handling sends the confirmation for the standard keywords.
 */
export async function POST(req: Request) {
  await connection()
  if (overLimit(`inbound:${clientIp(req)}`, 60)) return new Response("Too many requests", { status: 429 })
  const token = twilioToken()
  if (!token) return new Response("Inbound adapter is off", { status: 503 })
  const form = await req.formData().catch(() => null)
  if (!form) return new Response("Bad request", { status: 400 })
  const params: Record<string, string> = {}
  for (const [k, v] of form) if (typeof v === "string") params[k] = v
  const url = process.env.HEARTHWARD_INBOUND_URL?.trim() || req.url
  if (!validTwilio(token, url, params, req.headers.get("x-twilio-signature"))) return new Response("Bad signature", { status: 403 })
  const revokes = isRevocation(params.Body ?? "")
  return new Response("<?xml version=\"1.0\" encoding=\"UTF-8\"?><Response></Response>", { headers: { "Content-Type": "text/xml", "X-Hearthward-Revokes": String(revokes) } })
}
