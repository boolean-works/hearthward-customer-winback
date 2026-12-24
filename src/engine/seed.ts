import { CLINIC, DEMO_START } from "./clinic"
import { CATS, DOGS, FIRST, LAST, OK_REPLIES, SMS_SOURCES, SMS_WORDING, STOP_REPLIES } from "./corpus"
import { autoMap, parseCsv, validate } from "./csv"
import { advance, book, clickLink, commit, createCampaign, empty, launch, receiveReply, recordConsent, RuleError, unsubscribe, type Ids, type State } from "./engine"
import { DEFAULT_EMAIL, DEFAULT_SMS, DEFAULT_SUBJECT, LAPSED_EMAIL, LAPSED_SMS } from "./templates"
import { DAY, HOUR, MIN, addLocalDays, dateKey, dayStart, fromLocal, toLocal } from "./time"
import type { Campaign, Ev } from "./types"

/**
 * Sample history: a generated practice-software export goes through the real CSV importer, then eight weeks of recall
 * campaigns run through the real engine. Whether a client clicks, books, replies or opts out is a seeded random draw
 * with the rates below, not data from real clients.
 */
export const RATES = { smsClick: 0.3, emailClick: 0.15, bookAfterClick: 0.55, smsStop: 0.03, smsReply: 0.03, emailUnsub: 0.012 }
export const HISTORY_START = fromLocal(2027, 1, 4, 7, 0)
export const EXPORT_FILE = "cedar-wren-export-2027-01-04.csv"

function rng(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

export const HEADERS = ["first_name", "last_name", "mobile", "email", "timezone", "pet_name", "species", "last_visit", "rabies_due", "core_due", "wellness_due", "dental_due", "sms_consent", "sms_consent_date", "sms_consent_source", "sms_consent_wording", "email_consent", "email_consent_date"]
const q = (v: string) => (/[",\n]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v)
const iso = (t: number) => dateKey(toLocal(t))
const us = (t: number) => { const l = toLocal(t); return `${l.m}/${l.d}/${l.y}` }

/** The clinic's export on 4 January 2027: 600 clients (597 generated, plus three written in), one row per pet, with a handful of broken rows. */
export function exportCsv(r: () => number, clients = 597): string {
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)]
  const rows: string[][] = []
  const emails = new Set<string>()
  // 555-0100 to 555-0199 is reserved for fiction in every area code. Texas area codes, 99 numbers each (0100 is the
  // clinic's own line), and the 936 block's top end is left free for the visitor's sample import.
  const areas = ["512", "737", "254", "830", "979", "361", "936"]
  const moved = ["America/Denver", "America/Los_Angeles", "America/New_York", "America/Phoenix"]
  for (let i = 0; i < clients; i++) {
    const first = FIRST[(i * 7) % FIRST.length], last = LAST[(i * 11 + Math.floor(i / FIRST.length)) % LAST.length]
    const phone = r() < 0.93 ? `(${areas[Math.floor(i / 99)]}) 555-01${String(1 + (i % 99)).padStart(2, "0")}` : ""
    let email = r() < 0.88 || !phone ? `${first}.${last}`.toLowerCase() : ""
    if (email) { let n = 2, e = email; while (emails.has(e)) e = `${email}${n++}`; emails.add(e); email = `${e}@example.com` }
    const tz = r() < 0.05 ? pick(moved) : ""
    const lapsed = r() < 0.12
    const smsYes = phone && r() < 0.58, smsNoEvidence = phone && !smsYes && r() < 0.03
    const em = email ? (r() < 0.38 ? "opt_in" : r() < 0.65 ? "soft_opt_in" : "") : ""
    const consentAt = HISTORY_START - Math.floor((30 + r() * 900) * DAY)
    const pets = r() < 0.7 ? 1 : r() < 0.8 ? 2 : 3
    for (let k = 0; k < pets; k++) {
      const dog = r() < 0.6
      const name = dog ? pick(DOGS) : pick(CATS)
      const visit = lapsed ? HISTORY_START - Math.floor((550 + r() * 500) * DAY) : HISTORY_START - Math.floor((25 + r() * 370) * DAY)
      const three = r() < 0.4
      const wellness = visit + 365 * DAY
      const rabies = visit + (three ? 3 * 365 : 365) * DAY - Math.floor(r() * 20) * DAY
      const core = visit + (r() < 0.35 ? 3 * 365 : 365) * DAY + Math.floor(r() * 25) * DAY
      const dental = r() < 0.3 ? visit + Math.floor((300 + r() * 200) * DAY) : 0
      const date = r() < 0.5 ? iso : us
      rows.push([first, last, phone, email, tz, name, dog ? "Dog" : "Cat", date(visit), date(rabies), date(core), date(wellness), dental ? date(dental) : "",
        smsYes || smsNoEvidence ? "yes" : "no", smsYes ? iso(consentAt) : "", smsYes ? pick(SMS_SOURCES) : "", smsYes ? SMS_WORDING : "", em, em ? iso(consentAt) : ""])
    }
  }
  // Three clients who moved away but kept the clinic, due for rabies the week the demo opens, so the demo morning
  // shows each reminder waiting for its recipient's own 10am.
  const W = SMS_WORDING, src = "Online booking form (e-signature)"
  rows.push(
    ["Marisol", "Quintana", "(936) 555-0170", "marisol.quintana@example.com", "America/New_York", "Pepper", "Dog", "2026-03-27", "2027-03-27", "2027-09-27", "2027-03-27", "", "yes", "2025-03-27", src, W, "soft_opt_in", "2025-03-27"],
    ["Declan", "Ashby", "(936) 555-0171", "declan.ashby@example.com", "America/Denver", "Clementine", "Cat", "2026-03-29", "2027-03-29", "2027-10-02", "2027-03-29", "", "yes", "2025-03-29", src, W, "", ""],
    ["Priyanka", "Rao", "(936) 555-0172", "priyanka.rao@example.com", "America/Los_Angeles", "Biscuit", "Dog", "2026-03-30", "2027-03-30", "2027-09-30", "2027-03-30", "", "no", "", "", "", "opt_in", "2025-03-30"],
  )
  // Rows a real export tends to have wrong. The importer has to reject each one with a reason.
  const bad: string[][] = [
    ["Harper", "Quill", "(936) 555-01", "harper.quill@example.com", "", "Bramble", "Dog", "2026-06-02", "2027-06-02", "2027-06-02", "2027-06-02", "", "no", "", "", "", "", ""],
    ["Elliot", "Marsh", "(936) 555-0191", "elliot.marsh@example.com", "", "Clover", "Rabbit", "2026-03-11", "", "", "2027-03-11", "", "no", "", "", "", "opt_in", "2025-02-01"],
    ["Rita", "Vale", "(936) 555-0192", "", "", "Domino", "Cat", "13/45/2025", "", "", "", "", "no", "", "", "", "", ""],
    ["Wade", "Ingram", "(936) 555-0193", "wade.ingram@example.com", "", "", "Dog", "2026-08-19", "2027-08-19", "", "2027-08-19", "", "no", "", "", "", "", ""],
    ["Maria", "Solis", "", "maria.solis@", "", "Tango", "Dog", "2026-05-05", "2027-05-05", "", "2027-05-05", "", "no", "", "", "", "opt_in", "2024-11-02"],
    ["Ken", "Pham", "(936) 555-0194", "ken.pham@example.com", "Central", "Mittens", "Cat", "2026-09-30", "", "2027-09-30", "2027-09-30", "", "yes", "2025-09-30", "Check-in tablet form", SMS_WORDING, "", ""],
    ["Dana", "Royce", "", "", "", "Buddy", "Dog", "2026-02-14", "2027-02-14", "", "2027-02-14", "", "no", "", "", "", "", ""],
  ]
  for (const [i, b] of bad.entries()) rows.splice(40 + i * 110, 0, b)
  return [HEADERS, ...rows].map((r) => r.map(q).join(",")).join("\r\n")
}

export interface Seed { events: Ev[]; start: number; end: number }
type Action = { at: number; run: () => Ev[] }

export function campaignFor(id: string, kind: "rabies" | "core" | "wellness" | "lapsed", label: string): Campaign {
  const window = { from: 10, to: 18, sunday: false }
  if (kind === "lapsed") return { id, name: `We miss you · ${label}`, ruleId: "lapsed-18", species: "any", channels: "sms_then_email", sms: LAPSED_SMS, emailSubject: "We'd love to see {pet_names} again", email: LAPSED_EMAIL, window }
  const rule = kind === "rabies" ? "rabies-30" : kind === "core" ? "core-overdue" : "wellness-due"
  const name = kind === "rabies" ? "Rabies due" : kind === "core" ? "Core vaccines overdue" : "Wellness exams"
  return { id, name: `${name} · ${label}`, ruleId: rule, species: "any", channels: kind === "wellness" ? "email_only" : "sms_then_email", sms: DEFAULT_SMS, emailSubject: DEFAULT_SUBJECT, email: DEFAULT_EMAIL, window }
}

const SERVICE_FOR: Record<string, string> = { "rabies-30": "exam_vaccines", "core-overdue": "core", "wellness-due": "wellness", "lapsed-18": "exam_vaccines" }

export function seed(end = DEMO_START): Seed {
  const r = rng(20270104)
  const s: State = empty()
  const log: Ev[] = []
  const queue: Action[] = []
  const add = (a: Action) => { const i = queue.findIndex((x) => x.at > a.at); if (i < 0) queue.push(a); else queue.splice(i, 0, a) }
  const safe = (f: () => Ev[]) => { try { return f() } catch (e) { if (e instanceof RuleError) return []; throw e } }
  let n = 0
  const ids: Ids = { id: (p) => `${p}${++n}`, token: () => Math.floor(r() * 36 ** 8).toString(36).padStart(8, "0") }

  // 1. Import the export through the real CSV path.
  const rows = parseCsv(exportCsv(r))
  const res = validate(rows, autoMap(rows[0]), { file: EXPORT_FILE, now: HISTORY_START, ids: { contact: () => ids.id("k"), pet: () => ids.id("p"), consent: () => ids.id("c") } })
  commit(s, log, [{ t: "import_batch", at: HISTORY_START, batchId: "b-export", file: EXPORT_FILE, contacts: res.contacts, pets: res.pets, consents: res.consents, rejected: res.rejected }])

  // 2. The recall calendar: rabies every Monday, core vaccines every other Wednesday, wellness monthly, one win-back.
  const at = (d: number, h: number, m: number) => { const l = toLocal(addLocalDays(dayStart(HISTORY_START), d)); return fromLocal(l.y, l.m, l.d, h, m) }
  const label = (t: number) => { const l = toLocal(t); return `${["Jan", "Feb", "Mar"][l.m - 1]} ${l.d}` }
  const plan: [number, "rabies" | "core" | "wellness" | "lapsed"][] = []
  for (let w = 0; w < 8; w++) { plan.push([w * 7, "rabies"]); if (w % 2 === 0) plan.push([w * 7 + 2, "core"]) }
  plan.push([1, "wellness"], [29, "wellness"], [15, "lapsed"])
  for (const [d, kind] of plan) {
    const t = at(d, 7, 45)
    const id = `cmp-${kind}-${iso(t)}`
    const name = kind === "lapsed" || kind === "wellness" ? ["January", "February", "March"][toLocal(t).m - 1] : label(t)
    add({ at: t, run: () => { commit(s, log, safe(() => createCampaign(s, campaignFor(id, kind, name), t - 5 * MIN))); return safe(() => launch(s, id, t, ids)) } })
  }
  // The demo opens with Monday's rabies reminders queued for 10am, and a win-back drafted but not launched.
  add({ at: end - 10 * MIN, run: () => { const id = "cmp-rabies-2027-03-01"; commit(s, log, safe(() => createCampaign(s, campaignFor(id, "rabies", "Mar 1"), end - 15 * MIN))); return safe(() => launch(s, id, end - 10 * MIN, ids)) } })
  add({ at: end - 5 * MIN, run: () => safe(() => createCampaign(s, campaignFor("cmp-lapsed-2027-03", "lapsed", "March"), end - 5 * MIN)) })

  // 3. Client behaviour after each message goes out.
  const seen = new Set<string>()
  const slot = (from: number) => {
    let t = addLocalDays(dayStart(from), 2 + Math.floor(r() * 10))
    while (toLocal(t).dow === 0) t = addLocalDays(t, 1)
    const l = toLocal(t)
    return fromLocal(l.y, l.m, l.d, 9 + Math.floor(r() * 8), r() < 0.5 ? 0 : 30)
  }
  const react = () => {
    for (const m of s.messages.values()) {
      if (m.status !== "sent" || seen.has(m.msg.id)) continue
      seen.add(m.msg.id)
      const sent = m.sentAt!, x = r(), sms = m.msg.channel === "sms"
      const c = s.campaigns.get(m.msg.campaignId)!
      const d = c.decisions.find((d) => d.contactId === m.msg.contactId)!
      if (sms && x < RATES.smsStop) { const t = sent + Math.floor((2 + r() * 90) * MIN); add({ at: t, run: () => safe(() => receiveReply(s, m.msg.contactId, "sms", STOP_REPLIES[Math.floor(r() * STOP_REPLIES.length)], t, ids)) }); continue }
      if (sms && x < RATES.smsStop + RATES.smsReply) { const t = sent + Math.floor((5 + r() * 240) * MIN); add({ at: t, run: () => safe(() => receiveReply(s, m.msg.contactId, "sms", OK_REPLIES[Math.floor(r() * OK_REPLIES.length)], t, ids)) }); continue }
      if (!sms && x < RATES.emailUnsub) { const t = sent + Math.floor((10 + r() * 600) * MIN); add({ at: t, run: () => safe(() => unsubscribe(s, m.msg.token, t, ids)) }); continue }
      if (r() >= (sms ? RATES.smsClick : RATES.emailClick)) continue
      const click = sent + Math.floor(Math.min(-Math.log(1 - r()) * 2.5 * HOUR, 40 * HOUR)) + 2 * MIN
      add({ at: click, run: () => safe(() => clickLink(s, m.msg.token, click)) })
      if (r() >= RATES.bookAfterClick) continue
      const t = click + Math.floor((1 + r() * 6) * MIN)
      d.petIds.forEach((petId, i) => {
        if (i > 0 && r() < 0.5) return
        add({ at: t + i * MIN, run: () => {
          const when = slot(t)
          const evs = safe(() => book(s, { token: m.msg.token, petId, service: SERVICE_FOR[c.campaign.ruleId] ?? "wellness", when }, t + i * MIN, ids))
          // At the visit, some clients without text consent sign up on the check-in tablet.
          const contact = s.contacts.get(m.msg.contactId)!
          const smsNow = (s.consents.get(contact.id) ?? []).filter((e) => e.channel === "sms").at(-1)
          if (contact.phone && !smsNow && r() < 0.35) add({ at: when, run: () => safe(() => recordConsent(s, { contactId: contact.id, channel: "sms", status: "granted", basis: "express_written", source: "Check-in tablet form (e-signature)", wording: SMS_WORDING }, when, ids)) })
          return evs
        } })
      })
    }
  }

  while (queue.length) {
    const a = queue.shift()!
    if (a.at >= end) continue
    advance(s, a.at, log); react()
    commit(s, log, a.run())
    react()
  }
  advance(s, end, log)
  return { events: log, start: HISTORY_START, end }
}

export const SAMPLE_CLINIC = CLINIC
