"use client"

import { nextAt, queued } from "@/engine/engine"
import { DAY, HOUR, timeLabel, tzLabel, whenLabel } from "@/engine/time"
import { useDemo } from "@/lib/demo"

/** The demo clock, on every clinic page. Time only moves when the visitor presses a button. */
export function ClockStrip() {
  const d = useDemo()
  const s = d.state
  const at = s ? nextAt(s) : null
  const next = s && at !== null ? queued(s)[0] : null
  const who = next && s ? s.contacts.get(next.msg.contactId) : null
  return (
    <section aria-label="Demo clock" className="clock">
      <div className="wrap inner">
        <span className="flex items-center gap-2">
          <span className="label">DEMO CLOCK<span className="hidden sm:inline"> · AUSTIN</span></span>
          <span className="time" data-testid="clock">{whenLabel(d.now)}</span>
        </span>
        <span className="flex flex-wrap gap-2">
          <button type="button" onClick={() => d.moveTo(d.now + HOUR)} disabled={!d.ready}>+1 hour</button>
          <button type="button" onClick={() => d.moveTo(d.now + DAY)} disabled={!d.ready}>+1 day</button>
          <button type="button" onClick={() => at !== null && d.moveTo(Math.max(at, d.now + 60_000))} disabled={!d.ready || at === null}>Next send</button>
        </span>
        {next && who && at !== null && (
          <span className="next">
            Next: {next.msg.channel === "sms" ? "text" : "email"} to {who.first} {who.last}, {whenLabel(at)}
            {who.tz !== "America/Chicago" && ` (${timeLabel(at, who.tz)} ${tzLabel(who.tz)})`}
          </span>
        )}
      </div>
    </section>
  )
}
