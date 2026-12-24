"use client"

import { Button, Label, Radio, Select } from "flowbite-react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { CLINIC, SERVICES } from "@/engine/clinic"
import { book, clickLink } from "@/engine/engine"
import { addLocalDays, dayStart, fromLocal, toLocal, whenLabel } from "@/engine/time"
import { Loading, Notice } from "@/components/ui"
import { useDemo } from "@/lib/demo"

const SERVICE_FOR: Record<string, string> = { "rabies-30": "exam_vaccines", "core-overdue": "core", "wellness-due": "wellness", "lapsed-18": "exam_vaccines" }

/** Sandbox slots: the next six days the clinic is open, three times a day. */
function slots(now: number) {
  const out: number[] = []
  let day = addLocalDays(dayStart(now), 1)
  while (out.length < 18) {
    const l = toLocal(day)
    if (l.dow !== 0) for (const h of [9, 13, 16]) out.push(fromLocal(l.y, l.m, l.d, h, h === 13 ? 30 : 0))
    day = addLocalDays(day, 1)
  }
  return out
}

export function BookClient() {
  const { token } = useParams<{ token: string }>()
  const d = useDemo()
  const s = d.state
  const m = s ? s.messages.get(s.byToken.get(token) ?? "") : undefined
  const clicked = useRef(false)
  const [pet, setPet] = useState("")
  const [service, setService] = useState("")
  const [slot, setSlot] = useState<number | null>(null)
  const [done, setDone] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => {
    if (!s || !m || m.status !== "sent" || clicked.current) return
    clicked.current = true
    d.act((st, now) => clickLink(st, token, now))
  }, [s, m, d, token])

  if (!s) return <div className="wrap py-8"><Loading /></div>
  if (!m) return (
    <div className="wrap max-w-2xl py-8">
      <h1 className="mb-3">This booking link isn&rsquo;t in this browser&rsquo;s demo.</h1>
      <p className="mb-4 text-muted">Booking links are made when a campaign launches, and the demo keeps them in your browser. Open one from the outbox on the demo page.</p>
      <Button as={Link} href="/demo">Go to the demo clinic</Button>
    </div>
  )
  const c = s.contacts.get(m.msg.contactId)!
  const camp = s.campaigns.get(m.msg.campaignId)!
  const pets = (s.petsOf.get(c.id) ?? []).map((p) => s.pets.get(p)!)
  const petId = pet || camp.decisions.find((x) => x.contactId === c.id)?.petIds[0] || pets[0]?.id
  const svc = service || SERVICE_FOR[camp.campaign.ruleId] || "wellness"
  const options = slots(d.now)
  const confirm = () => {
    if (slot === null) return setDone({ ok: false, text: "Pick a time." })
    const r = d.act((st, now, ids) => book(st, { token, petId, service: svc, when: slot }, now, ids))
    if (!r.ok) return setDone({ ok: false, text: r.error })
    const b = r.events[0]
    const credited = b.t === "booking_made" && b.booking.campaignId
    setDone({ ok: true, text: `Booked (sandbox): ${s.pets.get(petId)?.name}, ${whenLabel(slot)}. ${credited ? `Credited to "${camp.campaign.name}" on the Results page.` : "This link is more than 30 days old, so the booking isn't credited to the campaign."}` })
  }
  return (
    <div className="wrap max-w-2xl py-8">
      <p className="chip chip-demo mb-3">Sandbox booking page: no appointment is made</p>
      <h1 className="mb-2">Book a visit at {CLINIC.name}</h1>
      <p className="mb-5 text-muted">Hi {c.first}. This is the page the reminder&rsquo;s link opens. A real clinic would connect its own booking system here; the demo records the booking and credits it to the campaign that sent the link.</p>
      {done && <div className="mb-4"><Notice tone={done.ok ? "ok" : "error"}>{done.text}{done.ok && <> <Link href="/results">See Results</Link>.</>}</Notice></div>}
      {!done?.ok && (
        <form className="card space-y-4 p-4" onSubmit={(e) => { e.preventDefault(); confirm() }}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><Label htmlFor="b-pet">Pet</Label><Select id="b-pet" value={petId} onChange={(e) => setPet(e.target.value)}>{pets.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></div>
            <div><Label htmlFor="b-svc">Visit</Label><Select id="b-svc" value={svc} onChange={(e) => setService(e.target.value)}>{SERVICES.map((x) => <option key={x.id} value={x.id}>{x.label} (${x.price})</option>)}</Select></div>
          </div>
          <fieldset>
            <legend className="mb-2 font-semibold">Time</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {options.map((t) => (
                <label key={t} className={`tap gap-2 rounded-lg border px-3 ${slot === t ? "border-primary-600 bg-primary-50" : "border-line bg-white"}`}>
                  <Radio name="slot" value={t} checked={slot === t} onChange={() => setSlot(t)} />
                  <span className="text-[0.95rem]">{whenLabel(t)}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <Button type="submit">Confirm booking</Button>
          <p className="text-sm text-muted">Times are the clinic&rsquo;s, in Austin. Slots start tomorrow.</p>
        </form>
      )}
    </div>
  )
}
