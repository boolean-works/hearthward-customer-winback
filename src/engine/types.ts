export type Channel = "sms" | "email"
export type Species = "dog" | "cat"
export type DueKind = "rabies" | "core" | "wellness" | "dental"

export interface Contact {
  id: string
  first: string
  last: string
  /** E.164, e.g. +15125550123 */
  phone?: string
  email?: string
  /** IANA timezone the client lives in; send windows use it. */
  tz: string
  area?: string
}
export interface Pet { id: string; contactId: string; name: string; species: Species; lastVisit: number; due: Partial<Record<DueKind, number>> }

/** One line of the consent ledger. The latest line per contact and channel is what counts. */
export interface ConsentEntry {
  id: string
  contactId: string
  channel: Channel
  status: "granted" | "revoked"
  /** express_written: SMS marketing consent (TCPA). opt_in / soft_opt_in: email. revocation: STOP, unsubscribe or a request by other means. */
  basis: "express_written" | "opt_in" | "soft_opt_in" | "revocation"
  source: string
  /** The exact wording the client agreed to, or the words they used to revoke. */
  wording: string
  at: number
}

export interface Rule {
  id: string
  name: string
  /** due: a pet's due date falls between fromDays and toDays from today (negative = overdue). lapsed: no visit for this many months. */
  kind: "due" | "lapsed"
  due?: DueKind
  fromDays: number
  toDays: number
  lapsedMonths?: number
}

export interface Window { from: number; to: number; sunday: boolean }
export interface Campaign {
  id: string
  name: string
  ruleId: string
  species: "any" | Species
  channels: "sms_then_email" | "sms_only" | "email_only"
  sms: string
  emailSubject: string
  email: string
  window: Window
}

export type Decision = { contactId: string; petIds: string[]; channel: Channel | null; reason?: SkipReason; sendAt?: number }
export type SkipReason = "no_consent" | "revoked" | "no_contact" | "invalid_number" | "already_reminded" | "contacted_recently"

export interface Message { id: string; campaignId: string; contactId: string; channel: Channel; to: string; subject?: string; body: string; token: string; sendAt: number }
export interface Booking { id: string; contactId: string; petId: string; service: string; value: number; campaignId?: string; token?: string; when: number }
export interface Rejected { row: number; reason: string; raw: string }

export type Ev = { at: number } & (
  | { t: "import_batch"; batchId: string; file: string; contacts: Contact[]; pets: Pet[]; consents: ConsentEntry[]; rejected: Rejected[] }
  | { t: "consent_recorded"; entry: ConsentEntry }
  | { t: "rule_saved"; rule: Rule }
  | { t: "campaign_created"; campaign: Campaign }
  | { t: "campaign_launched"; campaignId: string; decisions: Decision[] }
  | { t: "message_queued"; msg: Message }
  | { t: "message_sent"; msgId: string }
  | { t: "message_cancelled"; msgId: string; reason: "consent_revoked" | "contacted_recently" }
  | { t: "reply_received"; contactId: string; channel: Channel; text: string; revokes: boolean; ack?: string }
  | { t: "link_clicked"; token: string }
  | { t: "booking_made"; booking: Booking }
)
export type EvOf<T extends Ev["t"]> = Extract<Ev, { t: T }>
