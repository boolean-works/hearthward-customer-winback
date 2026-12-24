import { CLINIC } from "@/engine/clinic"
import type { State } from "@/engine/engine"
import type { Ev } from "@/engine/types"

const name = (s: State, id: string) => { const c = s.contacts.get(id); return c ? `${c.first} ${c.last}` : "A client" }

/** One plain sentence per event, for the activity log. */
export function describe(s: State, e: Ev): string | null {
  switch (e.t) {
    case "import_batch": return `Imported ${e.file}: ${e.contacts.length} clients, ${e.pets.length} pets, ${e.consents.length} consent records; ${e.rejected.length} rows rejected with reasons.`
    case "consent_recorded": return e.entry.status === "revoked" ? `${name(s, e.entry.contactId)} opted out of ${e.entry.channel === "sms" ? "texts" : "email"} (${e.entry.source}). Recorded in the ledger.` : `${name(s, e.entry.contactId)} gave ${e.entry.channel === "sms" ? "written consent to texts" : "email consent"} (${e.entry.source}).`
    case "rule_saved": return `Recall rule saved: ${e.rule.name}.`
    case "campaign_created": return `Campaign drafted: ${e.campaign.name}.`
    case "campaign_launched": { const n = e.decisions.filter((d) => d.channel).length; return `${s.campaigns.get(e.campaignId)?.campaign.name ?? "Campaign"} launched: ${n} message${n === 1 ? "" : "s"} queued, ${e.decisions.length - n} held back.` }
    case "message_queued": return null
    case "message_sent": { const m = s.messages.get(e.msgId); return m ? `${m.msg.channel === "sms" ? "Text" : "Email"} sent to ${name(s, m.msg.contactId)}.` : null }
    case "message_cancelled": { const m = s.messages.get(e.msgId); return m ? `${m.msg.channel === "sms" ? "Text" : "Email"} to ${name(s, m.msg.contactId)} cancelled before sending: ${e.reason === "consent_revoked" ? "consent withdrawn" : "messaged in the last 7 days"}.` : null }
    case "reply_received": return `${name(s, e.contactId)} replied "${e.text}"${e.revokes ? `: an opt-out, applied at once. ${CLINIC.short} sent one confirmation text.` : "."}`
    case "link_clicked": { const m = s.messages.get(s.byToken.get(e.token) ?? ""); return m ? `${name(s, m.msg.contactId)} opened the booking link.` : null }
    case "booking_made": { const p = s.pets.get(e.booking.petId); return `${name(s, e.booking.contactId)} booked ${p?.name ?? "a visit"}${e.booking.campaignId ? ` through ${s.campaigns.get(e.booking.campaignId)?.campaign.name ?? "a campaign"}` : ""}.` }
  }
}
