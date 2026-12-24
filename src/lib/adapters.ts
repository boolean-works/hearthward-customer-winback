import { lintEmail, lintSms } from "@/engine/templates"

/**
 * Outside services. Each one turns on only when its own environment variables are set, and none has been tested
 * against a live account (marked unverified in the README). The public demo never calls them.
 */
const env = (k: string) => process.env[k]?.trim() || ""

export const adapters = {
  sms: () => !!(env("TWILIO_ACCOUNT_SID") && env("TWILIO_AUTH_TOKEN") && (env("TWILIO_FROM") || env("TWILIO_MESSAGING_SERVICE_SID"))),
  inbound: () => !!env("TWILIO_AUTH_TOKEN"),
  email: () => !!(env("RESEND_API_KEY") && env("HEARTHWARD_EMAIL_FROM")),
}
export const status = () => Object.fromEntries(Object.entries(adapters).map(([k, f]) => [k, f()]))
export const twilioToken = () => env("TWILIO_AUTH_TOKEN")

/** The admin token guards every route that could reach a real person. Compared in constant time. */
export function isAdmin(req: Request) {
  const want = env("HEARTHWARD_ADMIN_TOKEN")
  const got = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? ""
  if (!want || got.length !== want.length) return false
  let diff = 0
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ got.charCodeAt(i)
  return diff === 0
}

/** Only numbers and addresses listed in HEARTHWARD_VERIFIED_RECIPIENTS can receive anything. */
export function verifiedRecipient(to: string) {
  const norm = (x: string) => x.toLowerCase().replace(/[\s()-]/g, "")
  return env("HEARTHWARD_VERIFIED_RECIPIENTS").split(",").map(norm).filter(Boolean).includes(norm(to))
}

/** The same checks the campaign builder runs, applied to the rendered text: no STOP line, no send. */
export function sendable(channel: "sms" | "email", body: string, subject = "") {
  if (channel === "sms") return /Reply STOP to opt out/i.test(body) ? null : "Texts must include the STOP line."
  if (!/unsubscribe/i.test(body)) return "Emails must include an unsubscribe link."
  if (/^\s*(re|fw|fwd)\s*:/i.test(subject)) return "Deceptive subject line."
  return null
}
export { lintEmail, lintSms }

export async function sendSms(to: string, body: string) {
  const sid = env("TWILIO_ACCOUNT_SID")
  const form = new URLSearchParams({ To: to, Body: body })
  if (env("TWILIO_MESSAGING_SERVICE_SID")) form.set("MessagingServiceSid", env("TWILIO_MESSAGING_SERVICE_SID"))
  else form.set("From", env("TWILIO_FROM"))
  const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
    method: "POST",
    headers: { Authorization: `Basic ${btoa(`${sid}:${env("TWILIO_AUTH_TOKEN")}`)}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: form,
  })
  if (!r.ok) throw new Error(`Twilio ${r.status}`)
  return ((await r.json()) as { sid?: string }).sid ?? "sent"
}

/** List-Unsubscribe plus List-Unsubscribe-Post gives mail apps one-click unsubscribe (RFC 8058). */
export async function sendEmail(to: string, subject: string, text: string, unsubscribeUrl: string) {
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env("RESEND_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env("HEARTHWARD_EMAIL_FROM"), to: [to], subject, text, headers: { "List-Unsubscribe": `<${unsubscribeUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } }),
  })
  if (!r.ok) throw new Error(`Resend ${r.status}`)
  return ((await r.json()) as { id?: string }).id ?? "sent"
}
