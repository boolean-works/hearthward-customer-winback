import { latest } from "./consent"
import type { State } from "./engine"
import type { Channel, SkipReason } from "./types"

export const SKIP_LABEL: Record<SkipReason, string> = {
  no_consent: "No consent on record",
  revoked: "Opted out",
  no_contact: "No mobile or email",
  invalid_number: "Not a fictional number (demo)",
  already_reminded: "Reminded for this in the last 21 days",
  contacted_recently: "Messaged in the last 7 days",
}

export interface CampaignStats {
  id: string; name: string; launchedAt?: number; audience: number; queued: number; sent: number; sms: number; email: number
  cancelled: number; skipped: Partial<Record<SkipReason, number>>; clicked: number; booked: number; bookings: number; value: number; optOuts: number
}

export function campaignStats(s: State, id: string): CampaignStats {
  const c = s.campaigns.get(id)!
  const msgs = c.msgIds.map((m) => s.messages.get(m)!)
  const skipped: Partial<Record<SkipReason, number>> = {}
  for (const d of c.decisions) if (d.reason) skipped[d.reason] = (skipped[d.reason] ?? 0) + 1
  const sent = msgs.filter((m) => m.status === "sent")
  const bookings = s.bookings.filter((b) => b.campaignId === id)
  const tokens = new Set(sent.map((m) => m.msg.id))
  const optOuts = s.replies.filter((r) => r.revokes && r.msgId && tokens.has(r.msgId)).length
    + s.ledger.filter((e) => e.status === "revoked" && e.source.startsWith("Unsubscribe link") && e.source.includes(`"${c.campaign.name}"`)).length
  return {
    id, name: c.campaign.name, launchedAt: c.launchedAt, audience: c.decisions.length, queued: msgs.filter((m) => m.status === "queued").length,
    sent: sent.length, sms: sent.filter((m) => m.msg.channel === "sms").length, email: sent.filter((m) => m.msg.channel === "email").length,
    cancelled: msgs.filter((m) => m.status === "cancelled").length, skipped, clicked: sent.filter((m) => m.clicks > 0).length,
    booked: new Set(bookings.map((b) => b.token)).size, bookings: bookings.length, value: bookings.reduce((a, b) => a + b.value, 0), optOuts,
  }
}

export interface Totals {
  campaigns: number; sent: number; sms: number; email: number; skipped: number; skipReasons: Partial<Record<SkipReason, number>>; cancelled: number
  clicked: number; bookings: number; value: number; optOuts: number; bookingRate: number; contacts: number; pets: number
  reachable: Record<Channel, number>; revoked: Record<Channel, number>
}

export function totals(s: State, from = -Infinity, to = Infinity): Totals {
  const ids = s.order.filter((id) => { const l = s.campaigns.get(id)!.launchedAt; return l !== undefined && l >= from && l < to })
  const per = ids.map((id) => campaignStats(s, id))
  const skipReasons: Partial<Record<SkipReason, number>> = {}
  for (const p of per) for (const [k, v] of Object.entries(p.skipped)) skipReasons[k as SkipReason] = (skipReasons[k as SkipReason] ?? 0) + v
  const sum = (f: (p: CampaignStats) => number) => per.reduce((a, p) => a + f(p), 0)
  const reachable = { sms: 0, email: 0 }, revoked = { sms: 0, email: 0 }
  for (const c of s.contacts.values()) for (const ch of ["sms", "email"] as const) {
    const e = latest(s.consents.get(c.id), ch)
    if (e?.status === "granted") reachable[ch]++
    if (e?.status === "revoked") revoked[ch]++
  }
  const sent = sum((p) => p.sent)
  return {
    campaigns: ids.length, sent, sms: sum((p) => p.sms), email: sum((p) => p.email), skipped: sum((p) => Object.values(p.skipped).reduce((a, b) => a + b, 0)), skipReasons,
    cancelled: sum((p) => p.cancelled), clicked: sum((p) => p.clicked), bookings: sum((p) => p.bookings), value: sum((p) => p.value), optOuts: sum((p) => p.optOuts),
    bookingRate: sent ? sum((p) => p.booked) / sent : 0, contacts: s.contacts.size, pets: s.pets.size, reachable, revoked,
  }
}

export const usd = (n: number) => `$${n.toLocaleString("en-US")}`
export const pct = (x: number, d = 0) => `${(x * 100).toFixed(d)}%`
