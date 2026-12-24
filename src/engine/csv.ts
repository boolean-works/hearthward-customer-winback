import { isExampleEmail, isFictionalPhone } from "./consent"
import { CLINIC } from "./clinic"
import { dateOnly, TZ_SHORT } from "./time"
import type { ConsentEntry, Contact, DueKind, Pet, Rejected, Species } from "./types"

/**
 * CSV import: parse, map columns to fields, validate. One row per pet; rows for the same client are merged.
 * Rows that fail are listed with the reason, never dropped silently. The file is read in the browser and never
 * uploaded.
 */

/** RFC 4180: quoted fields, doubled quotes, commas and newlines inside quotes, CRLF or LF. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = [], field = "", q = false
  const src = text.replace(/^\uFEFF/, "")
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (q) {
      if (c === '"') { if (src[i + 1] === '"') { field += '"'; i++ } else q = false }
      else field += c
    } else if (c === '"' && field === "") q = true
    else if (c === ",") { row.push(field); field = "" }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++
      row.push(field); field = ""
      if (row.some((x) => x.trim() !== "")) rows.push(row)
      row = []
    } else field += c
  }
  row.push(field)
  if (row.some((x) => x.trim() !== "")) rows.push(row)
  return rows
}

export const FIELDS = [
  { key: "first_name", label: "First name", required: true, aliases: ["first", "firstname", "first name", "given name", "client first name", "owner first name"] },
  { key: "last_name", label: "Last name", required: true, aliases: ["last", "lastname", "last name", "surname", "family name", "client last name", "owner last name"] },
  { key: "phone", label: "Mobile", required: false, aliases: ["mobile", "cell", "phone", "phone number", "mobile phone", "cell phone"] },
  { key: "email", label: "Email", required: false, aliases: ["email", "e-mail", "email address"] },
  { key: "timezone", label: "Timezone", required: false, aliases: ["timezone", "time zone", "tz"] },
  { key: "pet_name", label: "Pet name", required: true, aliases: ["pet", "pet name", "patient", "patient name", "animal name"] },
  { key: "species", label: "Species", required: true, aliases: ["species", "animal", "type"] },
  { key: "last_visit", label: "Last visit", required: true, aliases: ["last visit", "last_visit", "last seen", "last appointment"] },
  { key: "rabies_due", label: "Rabies due", required: false, aliases: ["rabies due", "rabies_due", "rabies"] },
  { key: "core_due", label: "Core vaccines due", required: false, aliases: ["core due", "core_due", "dhpp due", "fvrcp due", "core vaccines due"] },
  { key: "wellness_due", label: "Wellness due", required: false, aliases: ["wellness due", "wellness_due", "exam due", "annual exam due"] },
  { key: "dental_due", label: "Dental due", required: false, aliases: ["dental due", "dental_due"] },
  { key: "sms_consent", label: "SMS consent (yes/no)", required: false, aliases: ["sms consent", "sms_consent", "text consent", "sms opt in"] },
  { key: "sms_consent_date", label: "SMS consent date", required: false, aliases: ["sms consent date", "sms_consent_date"] },
  { key: "sms_consent_source", label: "SMS consent source", required: false, aliases: ["sms consent source", "sms_consent_source"] },
  { key: "sms_consent_wording", label: "SMS consent wording", required: false, aliases: ["sms consent wording", "sms_consent_wording", "consent wording"] },
  { key: "email_consent", label: "Email consent (opt_in / soft_opt_in / none)", required: false, aliases: ["email consent", "email_consent"] },
  { key: "email_consent_date", label: "Email consent date", required: false, aliases: ["email consent date", "email_consent_date"] },
] as const
export type FieldKey = (typeof FIELDS)[number]["key"]
export type Mapping = Record<FieldKey, number>

const norm = (h: string) => h.toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim()

export function autoMap(headers: string[]): Mapping {
  const n = headers.map(norm)
  const out = {} as Mapping
  for (const f of FIELDS) {
    const names = [f.key, ...f.aliases].map(norm)
    out[f.key] = n.findIndex((h) => names.includes(h))
  }
  return out
}

export function normalisePhone(raw: string): string | null {
  const d = raw.replace(/\D/g, "")
  if (d.length === 10) return `+1${d}`
  if (d.length === 11 && d.startsWith("1")) return `+${d}`
  return null
}

/** YYYY-MM-DD or M/D/YYYY. */
export function parseDate(raw: string): number | null {
  const s = raw.trim()
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)
  if (m) return valid(+m[1], +m[2], +m[3])
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (m) return valid(+m[3], +m[1], +m[2])
  return null
}
function valid(y: number, mo: number, d: number) {
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 1990 || y > 2100) return null
  const dt = new Date(Date.UTC(y, mo - 1, d))
  if (dt.getUTCMonth() !== mo - 1) return null
  return dateOnly(y, mo, d)
}

export interface ImportResult { contacts: Contact[]; pets: Pet[]; consents: ConsentEntry[]; rejected: Rejected[]; warnings: string[]; rows: number }
export interface Ids { contact: () => string; pet: () => string; consent: () => string }

const SPECIES: Record<string, Species> = { dog: "dog", canine: "dog", k9: "dog", cat: "cat", feline: "cat" }

export function validate(rows: string[][], map: Mapping, opts: { file: string; now: number; ids: Ids; demo?: boolean; existing?: Contact[] }): ImportResult {
  const demo = opts.demo ?? true
  const out: ImportResult = { contacts: [], pets: [], consents: [], rejected: [], warnings: [], rows: rows.length - 1 }
  const missing = FIELDS.filter((f) => f.required && map[f.key] < 0).map((f) => f.label)
  if (missing.length) {
    out.rejected.push({ row: 1, reason: `Map these columns first: ${missing.join(", ")}.`, raw: rows[0]?.join(",") ?? "" })
    return out
  }
  const key = (c: Pick<Contact, "first" | "last" | "phone" | "email">) => `${c.first.toLowerCase()}|${c.last.toLowerCase()}|${c.phone ?? c.email ?? ""}`
  const seen = new Map<string, Contact>()
  for (const c of opts.existing ?? []) seen.set(key(c), c)
  const get = (r: string[], k: FieldKey) => (map[k] >= 0 ? (r[map[k]] ?? "").trim() : "")
  let smsNoEvidence = 0, emailNoDate = 0

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i], rowNo = i + 1, raw = r.join(",")
    const reject = (reason: string) => out.rejected.push({ row: rowNo, reason, raw })
    const first = get(r, "first_name"), last = get(r, "last_name")
    if (!first || !last) { reject("First and last name are required."); continue }
    let phone: string | undefined
    const rawPhone = get(r, "phone")
    if (rawPhone) {
      const p = normalisePhone(rawPhone)
      if (!p) { reject(`"${rawPhone}" isn't a 10-digit US number.`); continue }
      if (demo && !isFictionalPhone(p)) { reject(`"${rawPhone}" isn't in the fictional 555-0100 to 555-0199 range. The demo only accepts those, so it can't reach a real phone.`); continue }
      phone = p
    }
    const email = get(r, "email") || undefined
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { reject(`"${email}" isn't an email address.`); continue }
    if (email && demo && !isExampleEmail(email)) { reject(`"${email}" isn't an example.com address. The demo only accepts those.`); continue }
    if (!phone && !email) { reject("No mobile or email, so this client can't be contacted."); continue }
    const tzRaw = get(r, "timezone")
    if (tzRaw && !TZ_SHORT[tzRaw]) { reject(`"${tzRaw}" isn't a US timezone Hearthward knows (use e.g. America/Chicago).`); continue }
    const petName = get(r, "pet_name")
    if (!petName) { reject("Pet name is missing."); continue }
    const species = SPECIES[get(r, "species").toLowerCase()]
    if (!species) { reject(`Species "${get(r, "species")}" should be dog or cat.`); continue }
    const lastVisit = parseDate(get(r, "last_visit"))
    if (lastVisit === null) { reject(`Last visit "${get(r, "last_visit")}" isn't a date (use YYYY-MM-DD or MM/DD/YYYY).`); continue }
    const due: Partial<Record<DueKind, number>> = {}
    let bad = ""
    for (const [k, f] of [["rabies", "rabies_due"], ["core", "core_due"], ["wellness", "wellness_due"], ["dental", "dental_due"]] as const) {
      const v = get(r, f)
      if (!v) continue
      const d = parseDate(v)
      if (d === null) { bad = `${f.replace("_", " ")} "${v}" isn't a date.`; break }
      due[k] = d
    }
    if (bad) { reject(bad); continue }

    let c = seen.get(key({ first, last, phone, email }))
    const isNew = !c
    if (!c) {
      c = { id: opts.ids.contact(), first, last, phone, email, tz: tzRaw || CLINIC.tz }
      seen.set(key(c), c)
      out.contacts.push(c)
    }
    out.pets.push({ id: opts.ids.pet(), contactId: c.id, name: petName, species, lastVisit, due })

    if (isNew) {
      const sms = get(r, "sms_consent").toLowerCase()
      if (["yes", "y", "true", "1"].includes(sms)) {
        const at = parseDate(get(r, "sms_consent_date")), wording = get(r, "sms_consent_wording")
        if (at !== null && wording && phone) {
          out.consents.push({ id: opts.ids.consent(), contactId: c.id, channel: "sms", status: "granted", basis: "express_written", source: `${get(r, "sms_consent_source") || "Imported record"} (via ${opts.file})`, wording, at })
        } else smsNoEvidence++
      }
      const em = get(r, "email_consent").toLowerCase()
      if ((em === "opt_in" || em === "soft_opt_in") && email) {
        const at = parseDate(get(r, "email_consent_date"))
        if (at !== null) out.consents.push({ id: opts.ids.consent(), contactId: c.id, channel: "email", status: "granted", basis: em, source: `Imported record (via ${opts.file})`, wording: em === "opt_in" ? "Ticked: email me reminders and news from the clinic." : "Existing client, given the chance to opt out when details were collected and in every email.", at })
        else emailNoDate++
      }
    }
  }
  if (smsNoEvidence) out.warnings.push(`${smsNoEvidence} client${smsNoEvidence === 1 ? "" : "s"} marked as SMS-consented without a date and the wording they agreed to. Hearthward didn't record that as consent, so they won't get texts until consent is captured properly.`)
  if (emailNoDate) out.warnings.push(`${emailNoDate} email consent${emailNoDate === 1 ? "" : "s"} had no date, so ${emailNoDate === 1 ? "it wasn't" : "they weren't"} recorded.`)
  return out
}
