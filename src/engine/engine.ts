import { CLINIC, DEFAULT_RULES, ENVELOPE, FREQUENCY_DAYS, SERVICES } from "./clinic"
import { eligible, isRevocation } from "./consent"
import { lintEmail, lintSms, render } from "./templates"
import { DAY, MIN, daysBetween, fromLocal, toLocal } from "./time"
import type { Booking, Campaign, Channel, ConsentEntry, Contact, Decision, DueKind, Ev, EvOf, Message, Pet, Rejected, Rule, SkipReason, Window } from "./types"

export class RuleError extends Error {}

/** A contact reminded under the same recall rule in the last 21 days is not reminded again. */
export const RECALL_GAP_DAYS = 21
/** A booking counts for a campaign only through that message's own link, within 30 days of sending. */
export const ATTRIBUTION_DAYS = 30

export interface MsgState { msg: Message; status: "queued" | "sent" | "cancelled"; sentAt?: number; cancelled?: EvOf<"message_cancelled">["reason"]; clicks: number; firstClick?: number; bookingIds: string[] }
export interface CampaignState { campaign: Campaign; createdAt: number; launchedAt?: number; decisions: Decision[]; msgIds: string[] }
export interface Reply { contactId: string; channel: Channel; text: string; revokes: boolean; at: number; msgId?: string; ack?: string }
export interface Batch { batchId: string; file: string; at: number; contacts: number; pets: number; consents: number; rejected: Rejected[] }

export interface State {
  at: number
  contacts: Map<string, Contact>
  pets: Map<string, Pet>
  petsOf: Map<string, string[]>
  consents: Map<string, ConsentEntry[]>
  ledger: ConsentEntry[]
  rules: Map<string, Rule>
  campaigns: Map<string, CampaignState>
  order: string[]
  messages: Map<string, MsgState>
  msgsOf: Map<string, string[]>
  byToken: Map<string, string>
  bookings: Booking[]
  replies: Reply[]
  batches: Batch[]
}

export function empty(): State {
  return {
    at: 0, contacts: new Map(), pets: new Map(), petsOf: new Map(), consents: new Map(), ledger: [], rules: new Map(DEFAULT_RULES.map((r) => [r.id, r])),
    campaigns: new Map(), order: [], messages: new Map(), msgsOf: new Map(), byToken: new Map(), bookings: [], replies: [], batches: [],
  }
}

const push = <K, V>(m: Map<K, V[]>, k: K, v: V) => { const a = m.get(k); if (a) a.push(v); else m.set(k, [v]) }

const COVERS: Record<string, DueKind[]> = { wellness: ["wellness"], rabies: ["rabies"], core: ["core"], dental: ["dental"], exam_vaccines: ["wellness", "rabies", "core"] }

export function apply(s: State, e: Ev): State {
  s.at = Math.max(s.at, e.at)
  switch (e.t) {
    case "import_batch":
      for (const c of e.contacts) s.contacts.set(c.id, { ...c })
      for (const p of e.pets) { s.pets.set(p.id, { ...p, due: { ...p.due } }); push(s.petsOf, p.contactId, p.id) }
      for (const c of e.consents) { push(s.consents, c.contactId, c); s.ledger.push(c) }
      s.batches.push({ batchId: e.batchId, file: e.file, at: e.at, contacts: e.contacts.length, pets: e.pets.length, consents: e.consents.length, rejected: e.rejected })
      break
    case "consent_recorded": push(s.consents, e.entry.contactId, e.entry); s.ledger.push(e.entry); break
    case "rule_saved": s.rules.set(e.rule.id, e.rule); break
    case "campaign_created": s.campaigns.set(e.campaign.id, { campaign: e.campaign, createdAt: e.at, decisions: [], msgIds: [] }); s.order.push(e.campaign.id); break
    case "campaign_launched": { const c = s.campaigns.get(e.campaignId); if (c) { c.launchedAt = e.at; c.decisions = e.decisions } break }
    case "message_queued": {
      s.messages.set(e.msg.id, { msg: e.msg, status: "queued", clicks: 0, bookingIds: [] })
      push(s.msgsOf, e.msg.contactId, e.msg.id)
      s.byToken.set(e.msg.token, e.msg.id)
      s.campaigns.get(e.msg.campaignId)?.msgIds.push(e.msg.id)
      break
    }
    case "message_sent": { const m = s.messages.get(e.msgId); if (m) { m.status = "sent"; m.sentAt = e.at } break }
    case "message_cancelled": { const m = s.messages.get(e.msgId); if (m) { m.status = "cancelled"; m.cancelled = e.reason } break }
    case "reply_received": {
      const last = (s.msgsOf.get(e.contactId) ?? []).map((id) => s.messages.get(id)!).filter((m) => m.status === "sent" && m.msg.channel === e.channel).at(-1)
      s.replies.push({ contactId: e.contactId, channel: e.channel, text: e.text, revokes: e.revokes, at: e.at, msgId: last?.msg.id, ack: e.ack })
      break
    }
    case "link_clicked": { const m = s.messages.get(s.byToken.get(e.token) ?? ""); if (m) { m.clicks++; m.firstClick ??= e.at } break }
    case "booking_made": {
      s.bookings.push(e.booking)
      if (e.booking.token) s.messages.get(s.byToken.get(e.booking.token) ?? "")?.bookingIds.push(e.booking.id)
      const p = s.pets.get(e.booking.petId)
      if (p) {
        // Demo stand-in for the practice software: the booked visit rolls the covered due dates a year past the appointment.
        for (const k of COVERS[e.booking.service] ?? []) p.due[k] = e.booking.when + 365 * DAY
        p.lastVisit = Math.max(p.lastVisit, e.booking.when)
      }
      break
    }
  }
  return s
}

export const fold = (evs: Ev[]) => evs.reduce(apply, empty())
export function commit(s: State, log: Ev[], evs: Ev[]) { for (const e of evs) { apply(s, e); log.push(e) } return evs }

/* ------------------------------------------------------------------ send windows */

/** Sending hours for one local day, inside the 9am to 8pm envelope; Sundays start at noon if allowed at all. */
export function dayWindow(dow: number, w: Window): [number, number] | null {
  if (dow === 0 && !w.sunday) return null
  let from = Math.max(w.from, ENVELOPE.from)
  const to = Math.min(w.to, ENVELOPE.to)
  if (dow === 0) from = Math.max(from, 12)
  return from < to ? [from, to] : null
}

/** Earliest moment at or after `t` that falls inside the window in the recipient's own timezone. */
export function nextSendTime(t: number, tz: string, w: Window): number {
  const start = Math.ceil(t / MIN) * MIN
  const l0 = toLocal(start, tz)
  for (let i = 0; i < 8; i++) {
    const day = toLocal(fromLocal(l0.y, l0.m, l0.d + i, 12, 0, tz), tz)
    const win = dayWindow(day.dow, w)
    if (!win) continue
    const open = fromLocal(day.y, day.m, day.d, win[0], 0, tz)
    const close = fromLocal(day.y, day.m, day.d, win[1], 0, tz)
    if (start < open) return open
    if (start < close) return start
  }
  throw new RuleError("This window has no sending hours.")
}

export function checkWindow(w: Window) {
  if (w.from < ENVELOPE.from || w.to > ENVELOPE.to) throw new RuleError(`Sending hours must sit inside ${ENVELOPE.from}am to ${ENVELOPE.to - 12}pm, recipient's local time.`)
  if (w.from >= w.to) throw new RuleError("The window has to end after it starts.")
}

/* ------------------------------------------------------------------ audience */

export interface Target { contact: Contact; pets: Pet[]; kinds: DueKind[] | null }

const addMonths = (t: number, n: number) => { const l = toLocal(t); return fromLocal(l.y, l.m + n, l.d, l.h, l.min) }

export function audience(s: State, rule: Rule, species: Campaign["species"], now: number): Target[] {
  const out: Target[] = []
  for (const [cid, petIds] of s.petsOf) {
    const contact = s.contacts.get(cid)
    if (!contact) continue
    const pets = petIds.map((id) => s.pets.get(id)!).filter((p) => species === "any" || p.species === species)
    if (!pets.length) continue
    if (rule.kind === "due") {
      const hit = pets.filter((p) => {
        const d = p.due[rule.due!]
        if (d === undefined) return false
        const n = daysBetween(now, d)
        return n >= rule.fromDays && n <= rule.toDays
      })
      if (hit.length) out.push({ contact, pets: hit, kinds: [rule.due!] })
    } else {
      const cutoff = addMonths(now, -(rule.lapsedMonths ?? 18))
      if (Math.max(...pets.map((p) => p.lastVisit)) < cutoff) out.push({ contact, pets, kinds: null })
    }
  }
  return out.sort((a, b) => (a.contact.last + a.contact.first).localeCompare(b.contact.last + b.contact.first))
}

/* ------------------------------------------------------------------ decisions */

const msgsOf = (s: State, cid: string) => (s.msgsOf.get(cid) ?? []).map((id) => s.messages.get(id)!)
/** Latest message sent, or still queued, to a contact. */
export function lastContactAt(s: State, cid: string, except?: string) {
  let t = -Infinity
  for (const m of msgsOf(s, cid)) {
    if (m.msg.id === except || m.status === "cancelled") continue
    t = Math.max(t, m.status === "sent" ? m.sentAt! : m.msg.sendAt)
  }
  return t
}

const ORDER: Record<Campaign["channels"], Channel[]> = { sms_then_email: ["sms", "email"], sms_only: ["sms"], email_only: ["email"] }
const PRIORITY: SkipReason[] = ["revoked", "no_consent", "invalid_number", "no_contact"]

export function decide(s: State, campaign: Campaign, t: Target, now: number, demo = true): Decision {
  const base = { contactId: t.contact.id, petIds: t.pets.map((p) => p.id) }
  const reasons: SkipReason[] = []
  let channel: Channel | null = null
  for (const ch of ORDER[campaign.channels]) {
    const r = eligible(t.contact, s.consents.get(t.contact.id), ch, demo)
    if (r.ok) { channel = ch; break }
    reasons.push(r.reason)
  }
  if (!channel) return { ...base, channel: null, reason: PRIORITY.find((p) => reasons.includes(p)) ?? "no_contact" }
  const sameRule = msgsOf(s, t.contact.id).some((m) => m.status !== "cancelled" && s.campaigns.get(m.msg.campaignId)?.campaign.ruleId === campaign.ruleId && now - (m.sentAt ?? m.msg.sendAt) < RECALL_GAP_DAYS * DAY)
  if (sameRule) return { ...base, channel: null, reason: "already_reminded" }
  const sendAt = nextSendTime(now, t.contact.tz, campaign.window)
  if (sendAt - lastContactAt(s, t.contact.id) < FREQUENCY_DAYS * DAY) return { ...base, channel: null, reason: "contacted_recently" }
  return { ...base, channel, sendAt }
}

export function plan(s: State, campaignId: string, now: number, demo = true): { targets: Target[]; decisions: Decision[] } {
  const c = s.campaigns.get(campaignId)
  if (!c) throw new RuleError("No such campaign.")
  const rule = s.rules.get(c.campaign.ruleId)
  if (!rule) throw new RuleError("That campaign's rule no longer exists.")
  const targets = audience(s, rule, c.campaign.species, now)
  return { targets, decisions: targets.map((t) => decide(s, c.campaign, t, now, demo)) }
}

/* ------------------------------------------------------------------ commands */

export interface Ids { id: (prefix: string) => string; token: () => string }

export function campaignIssues(c: Campaign) {
  const sms = c.channels === "email_only" ? [] : lintSms(c.sms)
  const email = c.channels === "sms_only" ? [] : lintEmail(c.emailSubject, c.email)
  return { sms, email, errors: [...sms, ...email].filter((i) => i.level === "error") }
}

export function createCampaign(s: State, c: Campaign, at: number): Ev[] {
  if (!c.name.trim()) throw new RuleError("Give the campaign a name.")
  if (!s.rules.has(c.ruleId)) throw new RuleError("Pick a recall rule.")
  checkWindow(c.window)
  const { errors } = campaignIssues(c)
  if (errors.length) throw new RuleError(errors[0].text)
  return [{ t: "campaign_created", at, campaign: c }]
}

export function saveRule(s: State, r: Rule, at: number): Ev[] {
  if (!r.name.trim()) throw new RuleError("Name the rule.")
  if (r.kind === "due" && (!r.due || r.fromDays > r.toDays)) throw new RuleError("A due-date rule needs a due item and a from-day before its to-day.")
  if (r.kind === "lapsed" && !(r.lapsedMonths && r.lapsedMonths >= 6)) throw new RuleError("Lapsed means at least 6 months without a visit.")
  return [{ t: "rule_saved", at, rule: r }]
}

/** Launch: freeze the preview as decisions, then queue one message per reachable contact. */
export function launch(s: State, campaignId: string, now: number, ids: Ids, demo = true): Ev[] {
  const c = s.campaigns.get(campaignId)
  if (!c) throw new RuleError("No such campaign.")
  if (c.launchedAt !== undefined) throw new RuleError("This campaign has already launched.")
  const { errors } = campaignIssues(c.campaign)
  if (errors.length) throw new RuleError(errors[0].text)
  const { targets, decisions } = plan(s, campaignId, now, demo)
  const evs: Ev[] = [{ t: "campaign_launched", at: now, campaignId, decisions }]
  decisions.forEach((d, i) => {
    if (!d.channel || d.sendAt === undefined) return
    const t = targets[i], token = ids.token()
    const links = { book: `{origin}/book/${token}`, unsubscribe: `{origin}/u/${token}` }
    const body = d.channel === "sms" ? render(c.campaign.sms, t.contact, t.pets, t.kinds, links) : render(c.campaign.email, t.contact, t.pets, t.kinds, links)
    const msg: Message = {
      id: ids.id("m"), campaignId, contactId: t.contact.id, channel: d.channel, to: d.channel === "sms" ? t.contact.phone! : t.contact.email!,
      subject: d.channel === "email" ? render(c.campaign.emailSubject, t.contact, t.pets, t.kinds, links) : undefined, body, token, sendAt: d.sendAt,
    }
    evs.push({ t: "message_queued", at: now, msg })
  })
  return evs
}

export const queued = (s: State) => [...s.messages.values()].filter((m) => m.status === "queued").sort((a, b) => a.msg.sendAt - b.msg.sendAt || a.msg.id.localeCompare(b.msg.id))
export const nextAt = (s: State) => queued(s)[0]?.msg.sendAt ?? null

/** Move the clock: send every message that's due, re-checking consent at the moment of sending. */
export function advance(s: State, to: number, log: Ev[], demo = true): Ev[] {
  const out: Ev[] = []
  for (const m of queued(s)) {
    if (m.msg.sendAt > to) break
    const contact = s.contacts.get(m.msg.contactId)!
    const ok = eligible(contact, s.consents.get(contact.id), m.msg.channel, demo)
    const tooSoon = m.msg.sendAt - lastContactAt(s, contact.id, m.msg.id) < FREQUENCY_DAYS * DAY && msgsOf(s, contact.id).some((x) => x.status === "sent" && x.msg.id !== m.msg.id && m.msg.sendAt - x.sentAt! < FREQUENCY_DAYS * DAY)
    const ev: Ev = !ok.ok ? { t: "message_cancelled", at: m.msg.sendAt, msgId: m.msg.id, reason: "consent_revoked" }
      : tooSoon ? { t: "message_cancelled", at: m.msg.sendAt, msgId: m.msg.id, reason: "contacted_recently" }
      : { t: "message_sent", at: m.msg.sendAt, msgId: m.msg.id }
    out.push(...commit(s, log, [ev]))
  }
  return out
}

function revoke(s: State, contactId: string, channel: Channel, source: string, wording: string, at: number, ids: Ids): Ev[] {
  const entry: ConsentEntry = { id: ids.id("c"), contactId, channel, status: "revoked", basis: "revocation", source, wording, at }
  const evs: Ev[] = [{ t: "consent_recorded", at, entry }]
  for (const m of msgsOf(s, contactId)) if (m.status === "queued" && m.msg.channel === channel) evs.push({ t: "message_cancelled", at, msgId: m.msg.id, reason: "consent_revoked" })
  return evs
}

/** One confirmation text, sent straight away, with no marketing in it (allowed within five minutes: 47 CFR 64.1200(a)(12)). */
export const OPT_OUT_ACK = `${CLINIC.short}: You're unsubscribed and won't get more marketing texts from us. Reply START to rejoin.`

/** An inbound text. Opt-out wording revokes SMS consent at once and cancels anything still queued. */
export function receiveReply(s: State, contactId: string, channel: Channel, text: string, at: number, ids: Ids): Ev[] {
  if (!s.contacts.has(contactId)) throw new RuleError("Unknown contact.")
  if (!text.trim()) throw new RuleError("The reply is empty.")
  const revokes = isRevocation(text)
  const evs: Ev[] = [{ t: "reply_received", at, contactId, channel, text: text.trim().slice(0, 500), revokes, ...(revokes && channel === "sms" ? { ack: OPT_OUT_ACK } : {}) }]
  if (revokes) evs.push(...revoke(s, contactId, channel, channel === "sms" ? "Text reply" : "Email reply", text.trim().slice(0, 500), at, ids))
  return evs
}

export function unsubscribe(s: State, token: string, at: number, ids: Ids): Ev[] {
  const m = s.messages.get(s.byToken.get(token) ?? "")
  if (!m) throw new RuleError("That unsubscribe link isn't valid.")
  const last = (s.consents.get(m.msg.contactId) ?? []).filter((e) => e.channel === m.msg.channel).at(-1)
  if (last?.status === "revoked") return []
  const name = s.campaigns.get(m.msg.campaignId)?.campaign.name ?? "a campaign"
  return revoke(s, m.msg.contactId, m.msg.channel, `Unsubscribe link in "${name}"`, "One-click unsubscribe", at, ids)
}

export function clickLink(s: State, token: string, at: number): Ev[] {
  const m = s.messages.get(s.byToken.get(token) ?? "")
  if (!m) throw new RuleError("That booking link isn't valid.")
  if (m.status !== "sent") throw new RuleError("That message hasn't been sent.")
  return [{ t: "link_clicked", at, token }]
}

export function book(s: State, input: { token?: string; petId: string; service: string; when: number }, at: number, ids: Ids): Ev[] {
  const pet = s.pets.get(input.petId)
  if (!pet) throw new RuleError("Pick a pet.")
  const service = SERVICES.find((x) => x.id === input.service)
  if (!service) throw new RuleError("Pick a service.")
  if (input.when <= at) throw new RuleError("Pick a time in the future.")
  let campaignId: string | undefined
  if (input.token) {
    const m = s.messages.get(s.byToken.get(input.token) ?? "")
    if (!m || m.msg.contactId !== pet.contactId) throw new RuleError("That booking link doesn't match this pet.")
    if (m.status === "sent" && at - m.sentAt! <= ATTRIBUTION_DAYS * DAY) campaignId = m.msg.campaignId
  }
  const booking: Booking = { id: ids.id("b"), contactId: pet.contactId, petId: pet.id, service: service.id, value: service.price, campaignId, token: campaignId ? input.token : undefined, when: input.when }
  return [{ t: "booking_made", at, booking }]
}

/** A consent line entered by staff. SMS consent needs the wording the client agreed to and where it was given. */
export function recordConsent(s: State, e: Omit<ConsentEntry, "id" | "at">, at: number, ids: Ids): Ev[] {
  const c = s.contacts.get(e.contactId)
  if (!c) throw new RuleError("Unknown contact.")
  if (e.status === "revoked") return revoke(s, c.id, e.channel, e.source || "Recorded by staff", e.wording || "Asked not to be contacted", at, ids)
  if (e.channel === "sms") {
    if (!c.phone) throw new RuleError("This client has no mobile number.")
    if (e.basis !== "express_written") throw new RuleError("Marketing texts need prior express written consent.")
  } else {
    if (!c.email) throw new RuleError("This client has no email address.")
    if (e.basis !== "opt_in" && e.basis !== "soft_opt_in") throw new RuleError("Email needs an opt-in or a soft opt-in.")
  }
  if (e.source.trim().length < 4) throw new RuleError("Say where consent was given (form, page, desk).")
  if (e.wording.trim().length < 20) throw new RuleError("Record the exact wording the client agreed to.")
  return [{ t: "consent_recorded", at, entry: { ...e, id: ids.id("c"), at } }]
}
