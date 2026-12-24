import type { Channel, ConsentEntry, Contact, SkipReason } from "./types"

/**
 * Who may be messaged on which channel. SMS needs recorded express written consent (TCPA, for marketing texts).
 * Email needs an opt-in or a soft opt-in (UK PECR style, stricter than US CAN-SPAM, which only requires an opt-out).
 * The latest ledger line for a contact and channel decides: a revocation beats any earlier consent.
 */
export function latest(entries: ConsentEntry[] | undefined, channel: Channel): ConsentEntry | undefined {
  let best: ConsentEntry | undefined
  for (const e of entries ?? []) if (e.channel === channel && (!best || e.at >= best.at)) best = e
  return best
}

/** Numbers reserved for fiction (555-0100 to 555-0199). The demo refuses anything else, so it can never text a real phone. */
export const isFictionalPhone = (e164: string) => /^\+1\d{3}55501\d{2}$/.test(e164)
export const isExampleEmail = (email: string) => /@(example\.(com|org|net)|[a-z0-9-]+\.(test|example))$/i.test(email)

export function eligible(contact: Contact, entries: ConsentEntry[] | undefined, channel: Channel, demo = true): { ok: true } | { ok: false; reason: SkipReason } {
  if (channel === "sms") {
    if (!contact.phone) return { ok: false, reason: "no_contact" }
    if (demo && !isFictionalPhone(contact.phone)) return { ok: false, reason: "invalid_number" }
  } else if (!contact.email) return { ok: false, reason: "no_contact" }
  const e = latest(entries, channel)
  if (!e) return { ok: false, reason: "no_consent" }
  if (e.status === "revoked") return { ok: false, reason: "revoked" }
  if (channel === "sms" && e.basis !== "express_written") return { ok: false, reason: "no_consent" }
  if (channel === "email" && e.basis !== "opt_in" && e.basis !== "soft_opt_in") return { ok: false, reason: "no_consent" }
  return { ok: true }
}

/**
 * Revocation by any reasonable means (FCC, 2024 order). The listed words on their own always count; phrases that
 * plainly ask to stop count too. Anything else is shown to staff rather than guessed at.
 */
const STOP_WORDS = ["stop", "stopall", "stop all", "quit", "end", "revoke", "opt out", "optout", "opt-out", "cancel", "unsubscribe"]
const STOP_PHRASES = ["stop texting", "stop sending", "stop messaging", "don't text", "dont text", "do not text", "no more texts", "no more messages", "remove me", "take me off", "unsubscribe", "opt me out", "leave me alone", "wrong number"]

export function isRevocation(text: string): boolean {
  const t = text.toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9' -]/g, " ").replace(/\s+/g, " ").trim()
  if (STOP_WORDS.includes(t)) return true
  return STOP_PHRASES.some((p) => t.includes(p))
}
