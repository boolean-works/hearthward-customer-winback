import { CLINIC, DUE_LABEL } from "./clinic"
import type { Channel, Contact, DueKind, Pet } from "./types"

export interface Issue { level: "error" | "warning"; text: string }

export const SMS_PLACEHOLDERS = ["{clinic}", "{first_name}", "{pet_names}", "{due_list}", "{book_link}", "{phone}", "{stop}"] as const
export const EMAIL_PLACEHOLDERS = ["{clinic}", "{first_name}", "{pet_names}", "{due_list}", "{book_link}", "{phone}", "{ad_notice}", "{unsubscribe}", "{address}"] as const

export const STOP_LINE = "Reply STOP to opt out."
export const AD_NOTICE = `This is a marketing email from ${CLINIC.name}.`

const listJoin = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`)

/** "Bella's rabies vaccine and Milo's annual wellness exam" */
export function dueList(pets: Pet[], kinds: DueKind[] | null) {
  return listJoin(pets.map((p) => {
    const ks = (kinds ?? (Object.keys(p.due) as DueKind[])).filter((k) => p.due[k] !== undefined)
    return ks.length ? `${p.name}'s ${listJoin(ks.map((k) => DUE_LABEL[k]))}` : `${p.name}'s check-up`
  }))
}

export function render(text: string, c: Pick<Contact, "first">, pets: Pet[], kinds: DueKind[] | null, links: { book: string; unsubscribe: string }) {
  return text
    .replaceAll("{clinic}", CLINIC.name)
    .replaceAll("{first_name}", c.first)
    .replaceAll("{pet_names}", listJoin(pets.map((p) => p.name)))
    .replaceAll("{due_list}", dueList(pets, kinds))
    .replaceAll("{book_link}", links.book)
    .replaceAll("{phone}", CLINIC.phone)
    .replaceAll("{stop}", STOP_LINE)
    .replaceAll("{unsubscribe}", `Unsubscribe: ${links.unsubscribe}`)
    .replaceAll("{address}", CLINIC.postal)
    .replaceAll("{ad_notice}", AD_NOTICE)
}

const has = (t: string, p: string) => t.includes(p)

export function lintSms(text: string): Issue[] {
  const out: Issue[] = []
  if (!has(text, "{clinic}")) out.push({ level: "error", text: "Texts must say who they're from: include {clinic}." })
  if (!has(text, "{stop}")) out.push({ level: "error", text: "Every text needs the opt-out line: include {stop}." })
  const unknown = new Set((text.match(/\{[a-z_]+\}/g) ?? []).filter((p) => !(SMS_PLACEHOLDERS as readonly string[]).includes(p)))
  for (const p of unknown) out.push({ level: "error", text: `${p} isn't a placeholder texts can use.` })
  const len = render(text, { first: "Alexandra" }, [{ id: "x", contactId: "x", name: "Biscuit", species: "dog", lastVisit: 0, due: { rabies: 1 } }], null, { book: "https://hw.example/b/abc123", unsubscribe: "" }).length
  if (len > 320) out.push({ level: "warning", text: `About ${len} characters: three or more SMS segments.` })
  return out
}

export function lintEmail(subject: string, body: string): Issue[] {
  const out: Issue[] = []
  if (!subject.trim()) out.push({ level: "error", text: "The email needs a subject line." })
  if (/^\s*(re|fw|fwd)\s*:/i.test(subject)) out.push({ level: "error", text: "\"RE:\" or \"FW:\" on a first message is a deceptive subject line under CAN-SPAM." })
  if (!has(body, "{clinic}")) out.push({ level: "error", text: "Say who the email is from: include {clinic}." })
  if (!has(body, "{unsubscribe}")) out.push({ level: "error", text: "Every email needs an unsubscribe link: include {unsubscribe}." })
  if (!has(body, "{address}")) out.push({ level: "error", text: "CAN-SPAM requires a valid postal address in commercial email: include {address}." })
  if (!has(body, "{ad_notice}")) out.push({ level: "error", text: "CAN-SPAM requires commercial email to say it's an advertisement: include {ad_notice}." })
  const unknown = new Set(((subject + body).match(/\{[a-z_]+\}/g) ?? []).filter((p) => !(EMAIL_PLACEHOLDERS as readonly string[]).includes(p)))
  for (const p of unknown) out.push({ level: "error", text: `${p} isn't a placeholder emails can use.` })
  return out
}

export const DEFAULT_SMS = "{clinic}: Hi {first_name}, it's time for {due_list}. Book a time that suits you: {book_link} Questions? Call {phone}. {stop}"
export const DEFAULT_SUBJECT = "Time for {pet_names}'s next visit"
export const DEFAULT_EMAIL = "Hi {first_name},\n\nA quick reminder from {clinic}: it's time for {due_list}.\n\nYou can book online here: {book_link}\nOr call us on {phone}.\n\nThanks,\nThe team at {clinic}\n\n{ad_notice}\n{address}\n{unsubscribe}"
export const LAPSED_SMS = "{clinic}: Hi {first_name}, it's been a while since we saw {pet_names}. If you'd like a check-up, you can book here: {book_link} {stop}"
export const LAPSED_EMAIL = "Hi {first_name},\n\nIt's been a while since we saw {pet_names} at {clinic}, and we'd be glad to see you again whenever suits.\n\nBook online: {book_link}\nOr call us on {phone}.\n\nThe team at {clinic}\n\n{ad_notice}\n{address}\n{unsubscribe}"

export const channelLabel = (c: Channel) => (c === "sms" ? "Text" : "Email")
