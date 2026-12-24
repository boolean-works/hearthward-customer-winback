"use client"

import { Button, TextInput } from "flowbite-react"
import Link from "next/link"
import { useState } from "react"
import { receiveReply, type MsgState } from "@/engine/engine"
import { whenLabel } from "@/engine/time"
import { useDemo, withOrigin } from "@/lib/demo"
import { phone, sendLabel } from "@/lib/format"

/** One message in the outbox, with the client's replies and the actions a visitor can take as that client. */
export function MessageCard({ m, onNote }: { m: MsgState; onNote: (ok: boolean, text: string) => void }) {
  const d = useDemo()
  const [reply, setReply] = useState("")
  const s = d.state!
  const c = s.contacts.get(m.msg.contactId)!
  const sms = m.msg.channel === "sms"
  const replies = s.replies.filter((r) => r.msgId === m.msg.id)
  const camp = s.campaigns.get(m.msg.campaignId)?.campaign.name

  const send = (text: string) => {
    const r = d.act((st, now, ids) => receiveReply(st, c.id, "sms", text, now, ids))
    if (!r.ok) return onNote(false, r.error)
    setReply("")
    const rev = r.events.some((e) => e.t === "consent_recorded")
    const cancelled = r.events.filter((e) => e.t === "message_cancelled").length
    onNote(true, rev ? `"${text}" is an opt-out. ${c.first}'s text consent is revoked in the ledger as of now${cancelled ? `, and ${cancelled} queued text${cancelled === 1 ? " was" : "s were"} cancelled` : ""}. One confirmation text went back.` : `Reply logged. "${text}" isn't an opt-out, so ${c.first} stays subscribed and staff see it in the activity log.`)
  }

  return (
    <article className="card p-4" aria-label={`${sms ? "Text" : "Email"} to ${c.first} ${c.last}`}>
      <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className={`chip ${sms ? "chip-ok" : "chip-demo"}`}>{sms ? "Text" : "Email"}</span>
        <strong className="text-[0.98rem]">{c.first} {c.last}</strong>
        <span className="mono text-muted">{sms ? phone(c.phone) : c.email}</span>
      </div>
      <p className="mb-2 text-sm text-muted">
        {m.status === "sent" ? `Sent ${sendLabel(m.sentAt!, c.tz)}` : m.status === "queued" ? `Queued for ${sendLabel(m.msg.sendAt, c.tz)}` : `Cancelled before sending: ${m.cancelled === "consent_revoked" ? "consent withdrawn" : "messaged in the last 7 days"}`}
        {camp && <> · {camp}</>}
      </p>
      {m.msg.subject && <p className="mb-1 text-sm"><strong>Subject:</strong> {m.msg.subject}</p>}
      <div className={`bubble rounded-xl px-3.5 py-2.5 text-[0.95rem] ${sms ? "bg-primary-50" : "border border-line bg-paper"}`}>{withOrigin(m.msg.body)}</div>
      {replies.map((r, i) => (
        <div key={i} className="mt-2 space-y-2">
          <div className="ml-auto w-fit max-w-[85%] rounded-xl bg-[#ece7de] px-3.5 py-2 text-[0.95rem]"><span className="sr-only">Reply from {c.first}: </span>{r.text}<span className="block text-xs text-muted">{whenLabel(r.at)}{r.revokes && " · opt-out applied"}</span></div>
          {r.ack && <div className="bubble w-fit max-w-[85%] rounded-xl bg-primary-50 px-3.5 py-2 text-[0.95rem]"><span className="sr-only">Confirmation: </span>{r.ack}</div>}
        </div>
      ))}
      {m.status === "sent" && (
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <Button as={Link} href={`/book/${m.msg.token}`} color="default" size="sm">Open booking link</Button>
          {!sms && <Button as={Link} href={`/u/${m.msg.token}`} color="light" size="sm">Unsubscribe link</Button>}
          {sms && (
            <form className="flex flex-1 flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (reply.trim()) send(reply.trim()) }}>
              <Button type="button" color="light" size="sm" onClick={() => send("STOP")}>Reply STOP</Button>
              <label className="sr-only" htmlFor={`reply-${m.msg.id}`}>Reply as {c.first}</label>
              <TextInput id={`reply-${m.msg.id}`} className="min-w-[10rem] flex-1" placeholder={`Reply as ${c.first}…`} value={reply} onChange={(e) => setReply(e.target.value)} maxLength={300} />
              <Button type="submit" color="light" size="sm" disabled={!reply.trim()}>Send reply</Button>
            </form>
          )}
        </div>
      )}
    </article>
  )
}
