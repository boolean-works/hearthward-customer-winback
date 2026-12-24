"use client"

import { Button } from "flowbite-react"
import Link from "next/link"
import { useState } from "react"
import { queued } from "@/engine/engine"
import { whenLabel } from "@/engine/time"
import { MessageCard } from "@/components/message-card"
import { Loading, Notice, PageHead } from "@/components/ui"
import { useDemo } from "@/lib/demo"
import { describe } from "@/lib/describe"
import { phone, plural, sendLabel } from "@/lib/format"

export function DemoClient() {
  const d = useDemo()
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)
  const s = d.state
  const q = s ? queued(s) : []
  const sent = s ? [...s.messages.values()].filter((m) => m.status !== "queued").sort((a, b) => (b.sentAt ?? b.msg.sendAt) - (a.sentAt ?? a.msg.sendAt)).slice(0, 6) : []
  const log = s ? d.events.slice(-60).map((e) => ({ e, text: describe(s, e) })).filter((x) => x.text).slice(-12).reverse() : []

  return (
    <div className="wrap">
      <PageHead kicker="Demo clinic · Cedar Wren Animal Hospital" title="Monday morning. The rabies reminders are queued.">
        <ol className="list-decimal space-y-1 pl-5">
          <li>Press <strong>Next send</strong> on the clock. Reminders go out at 10am in each client&rsquo;s own timezone: 9am Austin time for a client in New York, noon for one in Los Angeles.</li>
          <li>Reply <strong>STOP</strong> as a client in the outbox. Their text consent is revoked in the <Link href="/consent">ledger</Link> straight away, and anything queued for them is cancelled.</li>
          <li>Open a booking link and book on the sandbox page. The booking is credited to the campaign on <Link href="/results">Results</Link>.</li>
          <li>Launch the drafted &ldquo;We miss you&rdquo; win-back on <Link href="/campaigns">Campaigns</Link>, after checking its preview.</li>
        </ol>
      </PageHead>
      {!s ? <Loading /> : (
        <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
          <div className="space-y-4">
            {note && <Notice tone={note.ok ? "ok" : "error"}>{note.text}</Notice>}
            <section aria-labelledby="outbox-h">
              <h2 id="outbox-h" className="mb-1">Outbox</h2>
              <p className="mb-3 text-muted">The latest messages. In the demo they stop here: nothing reaches a phone or inbox.</p>
              <div className="space-y-3">{sent.length ? sent.map((m) => <MessageCard key={m.msg.id} m={m} onNote={(ok, text) => setNote({ ok, text })} />) : <p className="card p-4">Nothing sent yet.</p>}</div>
            </section>
          </div>
          <div className="space-y-6">
            <section aria-labelledby="queue-h" className="card p-4">
              <h2 id="queue-h" className="mb-1">Queued</h2>
              <p className="mb-3 text-sm text-muted">{q.length ? `${plural(q.length, "message")} waiting for their send window. Consent is checked again at the moment each one goes.` : "Nothing queued. Launch a campaign to queue messages."}</p>
              <ul className="divide-y divide-line">
                {q.slice(0, 8).map((m) => {
                  const c = s.contacts.get(m.msg.contactId)!
                  return (
                    <li key={m.msg.id} className="py-2 text-[0.95rem]">
                      <strong>{c.first} {c.last}</strong> <span className="text-muted">· {m.msg.channel === "sms" ? `text to ${phone(c.phone)}` : "email"}</span>
                      <span className="block text-sm text-muted">{sendLabel(m.msg.sendAt, c.tz)}</span>
                    </li>
                  )
                })}
              </ul>
              {q.length > 8 && <p className="mt-2 text-sm text-muted">and {q.length - 8} more.</p>}
            </section>
            <section aria-labelledby="log-h" className="card p-4">
              <h2 id="log-h" className="mb-3">Activity</h2>
              <ol className="space-y-2.5">
                {log.map(({ e, text }, i) => (
                  <li key={i} className="text-[0.95rem]"><span className="mono block text-xs text-muted">{whenLabel(e.at)}</span>{text}</li>
                ))}
              </ol>
            </section>
            <section aria-labelledby="reset-h" className="card p-4">
              <h2 id="reset-h" className="mb-1 text-lg">Start over</h2>
              <p className="mb-3 text-sm text-muted">{d.visitorCount ? `You've added ${plural(d.visitorCount, "event")} on top of the sample history. They're saved in this browser only.` : "Your changes are saved in this browser only."}</p>
              <Button color="light" onClick={() => { d.reset(); setNote(null) }}>Reset the demo</Button>
            </section>
          </div>
        </div>
      )}
    </div>
  )
}
