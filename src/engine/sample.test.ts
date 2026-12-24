import { test } from "node:test"
import assert from "node:assert/strict"
import { ENVELOPE } from "./clinic"
import { fold } from "./engine"
import { seed } from "./seed"
import { totals } from "./stats"
import { toLocal } from "./time"
import type { ConsentEntry } from "./types"

const sd = seed()
const s = fold(sd.events)

test("the sample run is deterministic", () => {
  assert.equal(JSON.stringify(seed().events), JSON.stringify(sd.events))
})

test("audit: every message sent had valid consent for its channel at the moment it went out", () => {
  // Replay the ledger independently of the engine's own checks.
  const ledger = new Map<string, ConsentEntry[]>()
  for (const e of s.ledger) { const k = `${e.contactId}|${e.channel}`; ledger.set(k, [...(ledger.get(k) ?? []), e]) }
  let sent = 0
  for (const m of s.messages.values()) {
    if (m.status !== "sent") continue
    sent++
    const lines = (ledger.get(`${m.msg.contactId}|${m.msg.channel}`) ?? []).filter((e) => e.at <= m.sentAt!)
    const last = lines.at(-1)
    assert.ok(last && last.status === "granted", `${m.msg.id} sent without consent`)
    if (m.msg.channel === "sms") assert.equal(last.basis, "express_written")
    else assert.ok(last.basis === "opt_in" || last.basis === "soft_opt_in")
  }
  assert.ok(sent > 200)
})

test("audit: every message carries an opt-out and went out inside sending hours, recipient's local time", () => {
  for (const m of s.messages.values()) {
    if (m.status !== "sent") continue
    if (m.msg.channel === "sms") assert.match(m.msg.body, /Reply STOP to opt out/)
    else assert.match(m.msg.body, /Unsubscribe: /)
    const tz = s.contacts.get(m.msg.contactId)!.tz
    const l = toLocal(m.sentAt!, tz)
    assert.ok(l.h >= ENVELOPE.from && l.h < ENVELOPE.to, `${m.msg.id} at ${l.h}h ${tz}`)
    assert.notEqual(l.dow, 0)
  }
})

test("audit: no client got two messages within 7 days", () => {
  const by = new Map<string, number[]>()
  for (const m of s.messages.values()) if (m.status === "sent") by.set(m.msg.contactId, [...(by.get(m.msg.contactId) ?? []), m.sentAt!])
  for (const [k, ts] of by) { ts.sort((a, b) => a - b); for (let i = 1; i < ts.length; i++) assert.ok(ts[i] - ts[i - 1] >= 7 * 86_400_000, k) }
})

test("the export's broken rows are all listed, none dropped silently", () => {
  const b = s.batches[0]
  assert.equal(b.rejected.length, 7)
  assert.ok(b.rejected.every((r) => r.reason.length > 10))
  assert.equal(b.contacts, 600)
})

test("the sample run produces bookings, opt-outs and consent skips, and leaves a campaign queued for the demo", () => {
  const t = totals(s, -Infinity, sd.end - 3_600_000)
  assert.ok(t.bookings > 10 && t.value > 0)
  assert.ok(t.optOuts > 0)
  assert.ok((t.skipReasons.no_consent ?? 0) > 0)
  assert.ok([...s.messages.values()].some((m) => m.status === "queued"))
  assert.ok([...s.campaigns.values()].some((c) => c.launchedAt === undefined), "a drafted win-back waits for the visitor")
})
