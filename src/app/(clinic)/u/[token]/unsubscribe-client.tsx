"use client"

import { Button } from "flowbite-react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { useState } from "react"
import { CLINIC } from "@/engine/clinic"
import { latest } from "@/engine/consent"
import { unsubscribe } from "@/engine/engine"
import { whenLabel } from "@/engine/time"
import { Loading, Notice } from "@/components/ui"
import { useDemo } from "@/lib/demo"

/** One button, no login, no questions. Opening the page changes nothing, so mail scanners can't unsubscribe anyone by accident. */
export function UnsubscribeClient() {
  const { token } = useParams<{ token: string }>()
  const d = useDemo()
  const s = d.state
  const [msg, setMsg] = useState<string | null>(null)
  if (!s) return <div className="wrap py-8"><Loading /></div>
  const m = s.messages.get(s.byToken.get(token) ?? "")
  if (!m) return (
    <div className="wrap max-w-2xl py-8">
      <h1 className="mb-3">This unsubscribe link isn&rsquo;t in this browser&rsquo;s demo.</h1>
      <p className="mb-4 text-muted">Links are made when a campaign launches, and the demo keeps them in your browser. Open one from an email in the outbox.</p>
      <Button as={Link} href="/demo">Go to the demo clinic</Button>
    </div>
  )
  const c = s.contacts.get(m.msg.contactId)!
  const already = latest(s.consents.get(c.id), m.msg.channel)?.status === "revoked"
  const go = () => {
    const r = d.act((st, now, ids) => unsubscribe(st, token, now, ids))
    if (!r.ok) return setMsg(r.error)
    const n = r.events.filter((e) => e.t === "message_cancelled").length
    setMsg(`Done. ${c.email} is unsubscribed as of ${whenLabel(d.now)}, recorded in the consent ledger${n ? `, and ${n} queued email${n === 1 ? " was" : "s were"} cancelled` : ""}.`)
  }
  return (
    <div className="wrap max-w-2xl py-8">
      <p className="chip chip-demo mb-3">Demo: this changes the sample clinic in your browser only</p>
      <h1 className="mb-3">Unsubscribe from {CLINIC.name} emails</h1>
      {msg ? <Notice tone="ok">{msg} <Link href="/consent">See the ledger</Link>.</Notice> : already ? (
        <Notice tone="ok">{c.email} is already unsubscribed. No more marketing emails will be sent.</Notice>
      ) : (
        <div className="card space-y-3 p-4">
          <p>Stop marketing emails to <strong>{c.email}</strong>. It takes effect straight away.</p>
          <Button onClick={go}>Unsubscribe</Button>
          <p className="text-sm text-muted">In production, emails also carry List-Unsubscribe and List-Unsubscribe-Post headers, so mail apps can offer one-click unsubscribe (RFC 8058).</p>
        </div>
      )}
    </div>
  )
}
