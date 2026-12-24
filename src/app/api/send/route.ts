import { connection } from "next/server"
import { z } from "zod"
import { adapters, isAdmin, sendable, sendEmail, sendSms, verifiedRecipient } from "@/lib/adapters"
import { clientIp, overLimit } from "@/lib/rate-limit"

const Body = z.object({
  channel: z.enum(["sms", "email"]),
  to: z.string().min(3).max(200),
  subject: z.string().max(200).optional(),
  body: z.string().min(1).max(4000),
  unsubscribeUrl: z.url().optional(),
})

/**
 * Sends one real message through Twilio or Resend. Off unless the adapter's keys are set; even then it needs the admin
 * token, and the recipient must be on the verified list. The public demo never calls this.
 */
export async function POST(req: Request) {
  await connection()
  if (overLimit(`send:${clientIp(req)}`, 10)) return Response.json({ error: "Too many requests" }, { status: 429 })
  if (!isAdmin(req)) return Response.json({ error: "Admin token required" }, { status: 401 })
  const parsed = Body.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return Response.json({ error: "Bad request" }, { status: 400 })
  const b = parsed.data
  if (b.channel === "sms" ? !adapters.sms() : !adapters.email()) return Response.json({ error: `${b.channel} adapter is off` }, { status: 503 })
  if (!verifiedRecipient(b.to)) return Response.json({ error: "Recipient is not on the verified list" }, { status: 403 })
  const bad = sendable(b.channel, b.body, b.subject)
  if (bad) return Response.json({ error: bad }, { status: 422 })
  if (b.channel === "email" && (!b.subject || !b.unsubscribeUrl)) return Response.json({ error: "Email needs a subject and an unsubscribe URL" }, { status: 422 })
  try {
    const id = b.channel === "sms" ? await sendSms(b.to, b.body) : await sendEmail(b.to, b.subject!, b.body, b.unsubscribeUrl!)
    return Response.json({ ok: true, id })
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Send failed" }, { status: 502 })
  }
}
