import { test } from "node:test"
import assert from "node:assert/strict"
import { DEFAULT_WINDOW, DEMO_START } from "./clinic"
import { eligible, isRevocation } from "./consent"
import { autoMap, normalisePhone, parseCsv, parseDate, validate } from "./csv"
import { advance, book, checkWindow, commit, createCampaign, empty, launch, nextSendTime, receiveReply, recordConsent, RuleError, unsubscribe, type Ids, type State } from "./engine"
import { campaignFor, HEADERS } from "./seed"
import { lintEmail, lintSms } from "./templates"
import { DAY, HOUR, MIN, dateOnly, fromLocal, toLocal } from "./time"
import type { ConsentEntry, Contact, Ev } from "./types"

const mkIds = (): Ids => { let n = 0; return { id: (p) => `${p}${++n}`, token: () => `tok${++n}` } }
const csvIds = () => { let n = 0; return { contact: () => `k${++n}`, pet: () => `p${++n}`, consent: () => `c${++n}` } }
const WORDING = "I agree to get appointment reminders and offers by text. Reply STOP to opt out."

/** A tiny clinic: three clients, each with a pet due for rabies in 10 days. */
function world(): { s: State; log: Ev[]; ids: Ids; now: number } {
  const now = DEMO_START
  const due = now + 10 * DAY
  const contacts: Contact[] = [
    { id: "k1", first: "Ana", last: "Diaz", phone: "+15125550101", email: "ana@example.com", tz: "America/Chicago" },
    { id: "k2", first: "Ben", last: "Ford", phone: "+15125550102", email: "ben@example.com", tz: "America/Los_Angeles" },
    { id: "k3", first: "Cy", last: "Gale", phone: "+15125550103", tz: "America/Chicago" },
  ]
  const pets = contacts.map((c, i) => ({ id: `p${i + 1}`, contactId: c.id, name: ["Luna", "Milo", "Gus"][i], species: "dog" as const, lastVisit: now - 340 * DAY, due: { rabies: due } }))
  const consents: ConsentEntry[] = [
    { id: "c1", contactId: "k1", channel: "sms", status: "granted", basis: "express_written", source: "Check-in tablet form", wording: WORDING, at: now - 90 * DAY },
    { id: "c2", contactId: "k2", channel: "email", status: "granted", basis: "soft_opt_in", source: "Existing client", wording: "Existing client, offered an opt-out at collection.", at: now - 90 * DAY },
  ]
  const s = empty(), log: Ev[] = []
  commit(s, log, [{ t: "import_batch", at: now - DAY, batchId: "b1", file: "t.csv", contacts, pets, consents, rejected: [] }])
  return { s, log, ids: mkIds(), now }
}

test("CSV parser handles quotes, commas and newlines inside fields, CRLF and a BOM", () => {
  const rows = parseCsv('\uFEFFa,b,c\r\n"x, y","say ""hi""","line\nbreak"\r\n\r\n1,2,3')
  assert.deepEqual(rows, [["a", "b", "c"], ["x, y", 'say "hi"', "line\nbreak"], ["1", "2", "3"]])
})

test("column mapping finds common header spellings", () => {
  const m = autoMap(["Client First Name", "Surname", "Cell Phone", "E-mail", "Patient Name", "Species", "Last Seen"])
  assert.equal(m.first_name, 0); assert.equal(m.last_name, 1); assert.equal(m.phone, 2); assert.equal(m.email, 3); assert.equal(m.pet_name, 4); assert.equal(m.last_visit, 6)
  assert.equal(m.rabies_due, -1)
})

test("dates and phone numbers normalise, bad ones don't", () => {
  assert.equal(normalisePhone("(512) 555-0123"), "+15125550123")
  assert.equal(normalisePhone("1-512-555-0123"), "+15125550123")
  assert.equal(normalisePhone("555-0123"), null)
  assert.ok(parseDate("2027-02-28")); assert.ok(parseDate("2/28/2027"))
  assert.equal(parseDate("2027-02-30"), null); assert.equal(parseDate("13/45/2025"), null)
})

test("import validates every row, merges pets per client, lists rejects with reasons, and refuses consent without evidence", () => {
  const row = (o: Partial<Record<string, string>>) => HEADERS.map((h) => o[h] ?? "")
  const base = { first_name: "Ana", last_name: "Diaz", mobile: "(512) 555-0101", email: "ana@example.com", species: "Dog", last_visit: "2026-05-01", rabies_due: "2027-05-01" }
  const rows = [HEADERS,
    row({ ...base, pet_name: "Luna", sms_consent: "yes", sms_consent_date: "2026-05-01", sms_consent_source: "Tablet", sms_consent_wording: WORDING, email_consent: "opt_in", email_consent_date: "2026-05-01" }),
    row({ ...base, pet_name: "Pip", species: "cat" }),
    row({ ...base, first_name: "Real", mobile: "(512) 867-5309", pet_name: "Rex" }),
    row({ ...base, first_name: "Bo", mobile: "", email: "bo@gmail.com", pet_name: "Rex" }),
    row({ ...base, first_name: "Cy", mobile: "(512) 555-0103", email: "", pet_name: "Nib", species: "ferret" }),
    row({ ...base, first_name: "Di", mobile: "(512) 555-0104", email: "", pet_name: "Ace", sms_consent: "yes" }),
  ]
  const r = validate(rows, autoMap(HEADERS), { file: "t.csv", now: DEMO_START, ids: csvIds() })
  assert.equal(r.contacts.length, 2, "Ana once, Di once")
  assert.equal(r.pets.length, 3)
  assert.equal(r.pets[0].contactId, r.pets[1].contactId)
  assert.deepEqual(r.rejected.map((x) => x.row), [4, 5, 6])
  assert.match(r.rejected[0].reason, /fictional/)
  assert.match(r.rejected[1].reason, /example\.com/)
  assert.match(r.rejected[2].reason, /dog or cat/)
  assert.equal(r.consents.length, 2, "Ana's SMS and email; Di's bare 'yes' is not consent")
  assert.equal(r.warnings.length, 1)
  assert.equal(r.rows, 6)
})

test("import refuses to start until required columns are mapped", () => {
  const r = validate([["name", "phone"], ["Ana", "5125550101"]], autoMap(["name", "phone"]), { file: "t.csv", now: DEMO_START, ids: csvIds() })
  assert.equal(r.contacts.length, 0)
  assert.match(r.rejected[0].reason, /Map these columns/)
})

test("channel rules: SMS needs express written consent, email needs opt-in or soft opt-in, the latest line wins", () => {
  const c: Contact = { id: "k", first: "A", last: "B", phone: "+15125550111", email: "a@example.com", tz: "America/Chicago" }
  const e = (o: Partial<ConsentEntry>): ConsentEntry => ({ id: "x", contactId: "k", channel: "sms", status: "granted", basis: "express_written", source: "s", wording: "w", at: 1, ...o })
  assert.deepEqual(eligible(c, [], "sms"), { ok: false, reason: "no_consent" })
  assert.deepEqual(eligible(c, [e({})], "sms"), { ok: true })
  assert.deepEqual(eligible(c, [e({ basis: "opt_in" })], "sms"), { ok: false, reason: "no_consent" })
  assert.deepEqual(eligible(c, [e({}), e({ status: "revoked", basis: "revocation", at: 2 })], "sms"), { ok: false, reason: "revoked" })
  assert.deepEqual(eligible(c, [e({}), e({ status: "revoked", basis: "revocation", at: 2 }), e({ at: 3 })], "sms"), { ok: true })
  assert.deepEqual(eligible(c, [e({ channel: "email", basis: "soft_opt_in" })], "email"), { ok: true })
  assert.deepEqual(eligible({ ...c, phone: "+15128675309" }, [e({})], "sms"), { ok: false, reason: "invalid_number" })
  assert.deepEqual(eligible({ ...c, email: undefined }, [e({ channel: "email", basis: "opt_in" })], "email"), { ok: false, reason: "no_contact" })
})

test("opt-out wording is recognised; ordinary replies are not", () => {
  for (const t of ["STOP", "stop", "Stop.", "STOPALL", "unsubscribe", "Quit", "cancel", "End", "opt out", "Please stop texting me", "don't text me again", "Remove me from this list", "wrong number"]) assert.ok(isRevocation(t), t)
  for (const t of ["Thanks!", "Can we stop by Saturday?", "Will call tomorrow", "Is the end of the month ok?", "Cancel my 3pm and rebook please?"]) assert.ok(!isRevocation(t), t)
})

test("send windows run in the recipient's own timezone, skip Sundays and respect DST", () => {
  const w = DEFAULT_WINDOW
  const mon8 = fromLocal(2027, 3, 1, 8, 0)
  assert.equal(nextSendTime(mon8, "America/Chicago", w), fromLocal(2027, 3, 1, 10, 0))
  assert.equal(nextSendTime(mon8, "America/Los_Angeles", w), fromLocal(2027, 3, 1, 10, 0, "America/Los_Angeles"))
  assert.equal(nextSendTime(fromLocal(2027, 3, 1, 12, 7), "America/Chicago", w), fromLocal(2027, 3, 1, 12, 7))
  const sat = fromLocal(2027, 3, 6, 18, 30)
  assert.equal(nextSendTime(sat, "America/Chicago", w), fromLocal(2027, 3, 8, 10, 0), "Saturday evening waits for Monday")
  assert.equal(nextSendTime(sat, "America/Chicago", { ...w, sunday: true }), fromLocal(2027, 3, 7, 12, 0), "Sundays start at noon")
  const afterDst = nextSendTime(fromLocal(2027, 3, 15, 6, 0), "America/Chicago", w)
  assert.equal(new Date(afterDst).getUTCHours(), 15, "10am CDT is 15:00 UTC")
  assert.throws(() => checkWindow({ from: 8, to: 18, sunday: false }), RuleError)
  assert.throws(() => checkWindow({ from: 10, to: 21, sunday: false }), RuleError)
})

test("templates: texts need the clinic and STOP line; emails need unsubscribe and a postal address; no fake RE:", () => {
  assert.ok(lintSms("Hi {first_name}, book: {book_link}").some((i) => /\{stop\}/.test(i.text)))
  assert.ok(lintSms("{clinic}: hi {first_name} {stop}").every((i) => i.level !== "error"))
  assert.ok(lintSms("{clinic} {stop} {discount}").some((i) => /\{discount\}/.test(i.text)))
  const errs = lintEmail("RE: your pet", "Hi").filter((i) => i.level === "error").map((i) => i.text).join(" ")
  assert.match(errs, /deceptive/); assert.match(errs, /unsubscribe/); assert.match(errs, /postal address/)
})

test("launch: one message per reachable client, skips counted by reason, window in local time", () => {
  const { s, log, ids, now } = world()
  commit(s, log, createCampaign(s, campaignFor("c1", "rabies", "t"), now))
  commit(s, log, launch(s, "c1", now, ids))
  const c = s.campaigns.get("c1")!
  assert.equal(c.decisions.length, 3)
  const msgs = c.msgIds.map((id) => s.messages.get(id)!.msg)
  assert.deepEqual(msgs.map((m) => [m.contactId, m.channel]), [["k1", "sms"], ["k2", "email"]])
  assert.equal(c.decisions.find((d) => d.contactId === "k3")!.reason, "no_consent")
  assert.equal(toLocal(msgs[1].sendAt, "America/Los_Angeles").h, 10)
  assert.match(msgs[0].body, /Reply STOP to opt out/)
  assert.match(msgs[1].body, /Unsubscribe: \{origin\}\/u\//)
  assert.throws(() => launch(s, "c1", now, ids), /already launched/)
})

test("frequency cap and recall gap stop the same client being messaged again too soon", () => {
  const { s, log, ids, now } = world()
  commit(s, log, createCampaign(s, campaignFor("c1", "rabies", "a"), now))
  commit(s, log, launch(s, "c1", now, ids))
  advance(s, now + DAY, log)
  commit(s, log, createCampaign(s, { ...campaignFor("c2", "rabies", "b"), ruleId: "rabies-30" }, now + 2 * DAY))
  commit(s, log, launch(s, "c2", now + 2 * DAY, ids))
  assert.deepEqual(s.campaigns.get("c2")!.decisions.filter((d) => d.contactId !== "k3").map((d) => d.reason), ["already_reminded", "already_reminded"])
  commit(s, log, createCampaign(s, campaignFor("c3", "core", "c"), now + 2 * DAY))
  s.pets.get("p1")!.due.core = now - 5 * DAY
  commit(s, log, launch(s, "c3", now + 2 * DAY, ids))
  assert.equal(s.campaigns.get("c3")!.decisions[0].reason, "contacted_recently")
})

test("STOP takes effect at once: consent revoked in the ledger and queued texts cancelled before they send", () => {
  const { s, log, ids, now } = world()
  commit(s, log, createCampaign(s, campaignFor("c1", "rabies", "a"), now))
  commit(s, log, launch(s, "c1", now, ids))
  const evs = commit(s, log, receiveReply(s, "k1", "sms", "Stop", now + 5 * MIN, ids))
  assert.deepEqual(evs.map((e) => e.t), ["reply_received", "consent_recorded", "message_cancelled"])
  advance(s, now + DAY, log)
  const m = [...s.messages.values()].find((m) => m.msg.contactId === "k1")!
  assert.equal(m.status, "cancelled")
  assert.equal(s.ledger.at(-1)!.status, "revoked")
  assert.equal(s.ledger.at(-1)!.wording, "Stop")
})

test("consent is checked again at the moment of sending", () => {
  const { s, log, ids, now } = world()
  commit(s, log, createCampaign(s, campaignFor("c1", "rabies", "a"), now))
  commit(s, log, launch(s, "c1", now, ids))
  // Revoke behind the engine's back (as an import of a fresh ledger might): the send step still refuses.
  s.consents.get("k2")!.push({ id: "x", contactId: "k2", channel: "email", status: "revoked", basis: "revocation", source: "Phone call", wording: "Asked not to be emailed", at: now + MIN })
  advance(s, now + DAY, log)
  const m = [...s.messages.values()].find((m) => m.msg.contactId === "k2")!
  assert.equal(m.status, "cancelled"); assert.equal(m.cancelled, "consent_revoked")
})

test("email unsubscribe link revokes email at once and cancels queued email", () => {
  const { s, log, ids, now } = world()
  commit(s, log, createCampaign(s, campaignFor("c1", "rabies", "a"), now))
  commit(s, log, launch(s, "c1", now, ids))
  const m = [...s.messages.values()].find((m) => m.msg.channel === "email")!
  commit(s, log, unsubscribe(s, m.msg.token, now + MIN, ids))
  assert.equal(m.status, "cancelled")
  assert.deepEqual(unsubscribe(s, m.msg.token, now + 2 * MIN, ids), [], "a second click changes nothing")
  assert.throws(() => unsubscribe(s, "nope", now, ids), RuleError)
})

test("bookings count for a campaign only through its own link, within 30 days", () => {
  const { s, log, ids, now } = world()
  commit(s, log, createCampaign(s, campaignFor("c1", "rabies", "a"), now))
  commit(s, log, launch(s, "c1", now, ids))
  advance(s, now + DAY, log)
  const m = [...s.messages.values()].find((m) => m.msg.contactId === "k1")!
  const [b1] = book(s, { token: m.msg.token, petId: "p1", service: "exam_vaccines", when: now + 5 * DAY }, now + DAY, ids)
  assert.equal(b1.t === "booking_made" && b1.booking.campaignId, "c1")
  const [b2] = book(s, { token: m.msg.token, petId: "p1", service: "rabies", when: now + 40 * DAY }, now + 35 * DAY, ids)
  assert.equal(b2.t === "booking_made" && b2.booking.campaignId, undefined)
  assert.throws(() => book(s, { token: m.msg.token, petId: "p2", service: "rabies", when: now + 5 * DAY }, now + DAY, ids), /doesn't match/)
  commit(s, log, [b1])
  assert.ok(s.pets.get("p1")!.due.rabies! > now + 300 * DAY, "the booked visit rolls the due date forward")
})

test("staff-recorded consent needs the source and the exact wording", () => {
  const { s, ids, now } = world()
  assert.throws(() => recordConsent(s, { contactId: "k3", channel: "sms", status: "granted", basis: "express_written", source: "Desk", wording: "ok" }, now, ids), /exact wording/)
  assert.throws(() => recordConsent(s, { contactId: "k3", channel: "email", status: "granted", basis: "opt_in", source: "Desk", wording: WORDING }, now, ids), /no email/)
  assert.throws(() => recordConsent(s, { contactId: "k3", channel: "sms", status: "granted", basis: "opt_in", source: "Desk", wording: WORDING }, now, ids), /express written/)
  assert.equal(recordConsent(s, { contactId: "k3", channel: "sms", status: "granted", basis: "express_written", source: "Check-in tablet form", wording: WORDING }, now, ids).length, 1)
  void dateOnly; void HOUR
})
