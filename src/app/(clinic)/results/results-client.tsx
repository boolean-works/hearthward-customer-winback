"use client"

import { Table, TableBody, TableCell, TableHead, TableHeadCell, TableRow } from "flowbite-react"
import { campaignStats, pct, SKIP_LABEL, totals, usd } from "@/engine/stats"
import { RATES } from "@/engine/seed"
import { dateLabel } from "@/engine/time"
import type { SkipReason } from "@/engine/types"
import { Loading, PageHead, Stat } from "@/components/ui"
import { useDemo } from "@/lib/demo"

const CONSENT: SkipReason[] = ["no_consent", "revoked", "no_contact", "invalid_number"]
const PACING: SkipReason[] = ["already_reminded", "contacted_recently"]

export function ResultsClient() {
  const d = useDemo()
  const s = d.state
  const t = s ? totals(s) : null
  const sum = (ks: SkipReason[]) => ks.reduce((n, k) => n + (t?.skipReasons[k] ?? 0), 0)
  const ids = s ? s.order.filter((id) => s.campaigns.get(id)!.launchedAt !== undefined).reverse() : []
  return (
    <div className="wrap">
      <PageHead kicker="Results" title="Bookings from clients who already trust you.">
        <p>A booking counts for a campaign only when it&rsquo;s made through that message&rsquo;s own link within 30 days. Phone bookings after a reminder aren&rsquo;t counted, so these numbers are a floor. Value is at the clinic&rsquo;s sample list prices, not revenue.</p>
      </PageHead>
      {!s || !t ? <Loading /> : (
        <div className="space-y-8">
          <p className="chip chip-demo whitespace-normal">Simulated sample data, plus anything you&rsquo;ve done in this browser</p>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat value={t.bookings} label="bookings through links" note={`From ${t.campaigns} campaigns`} />
            <Stat value={usd(t.value)} label="booked at list price" note="Not revenue: no-shows and extras aren't counted" />
            <Stat value={t.sent} label="messages sent" note={`${t.sms} texts, ${t.email} emails`} />
            <Stat value={pct(t.bookingRate, 1)} label="of messages led to a booking" note={`${t.clicked} booking links opened`} />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <section aria-labelledby="held-c" className="card p-4">
              <h2 id="held-c" className="mb-1 text-xl">Held back by consent: {sum(CONSENT)}</h2>
              <p className="mb-2 text-sm text-muted">Clients in a segment who got nothing, because nothing on file allowed it.</p>
              <ul className="space-y-1">{CONSENT.map((k) => <li key={k} className="flex justify-between gap-3"><span>{SKIP_LABEL[k]}</span><span className="num">{t.skipReasons[k] ?? 0}</span></li>)}</ul>
            </section>
            <section aria-labelledby="held-p" className="card p-4">
              <h2 id="held-p" className="mb-1 text-xl">Held back by pacing: {sum(PACING)}</h2>
              <p className="mb-2 text-sm text-muted">One reminder per rule every 21 days, and no more than one message a week to anyone.</p>
              <ul className="space-y-1">{PACING.map((k) => <li key={k} className="flex justify-between gap-3"><span>{SKIP_LABEL[k]}</span><span className="num">{t.skipReasons[k] ?? 0}</span></li>)}</ul>
              <p className="mt-3 border-t border-line pt-2"><strong>{t.optOuts}</strong> opt-outs came from these campaigns, each applied the moment it arrived; <strong>{t.cancelled}</strong> queued messages were cancelled before sending.</p>
            </section>
          </div>
          <section aria-labelledby="per-h" className="space-y-3">
            <h2 id="per-h">By campaign</h2>
            <div className="table-wrap" tabIndex={0} role="region" aria-label="Results by campaign">
              <Table>
                <TableHead><TableRow><TableHeadCell>Campaign</TableHeadCell><TableHeadCell>Sent</TableHeadCell><TableHeadCell>Held back</TableHeadCell><TableHeadCell>Opened link</TableHeadCell><TableHeadCell>Booked</TableHeadCell><TableHeadCell>Value</TableHeadCell><TableHeadCell>Opt-outs</TableHeadCell></TableRow></TableHead>
                <TableBody className="divide-y divide-line">
                  {ids.map((id) => {
                    const x = campaignStats(s, id)
                    return (
                      <TableRow key={id}>
                        <TableCell className="font-semibold text-ink">{x.name}<span className="block text-xs font-normal text-muted">{dateLabel(x.launchedAt!)}{x.queued ? ` · ${x.queued} still queued` : ""}</span></TableCell>
                        <TableCell className="num">{x.sent}</TableCell>
                        <TableCell className="num">{Object.values(x.skipped).reduce((a, b) => a + b, 0)}</TableCell>
                        <TableCell className="num">{x.clicked}</TableCell>
                        <TableCell className="num">{x.bookings}</TableCell>
                        <TableCell className="num">{usd(x.value)}</TableCell>
                        <TableCell className="num">{x.optOuts}</TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          </section>
          <section aria-labelledby="how-h" className="card p-4">
            <h2 id="how-h" className="mb-2 text-xl">How these numbers were made</h2>
            <p className="mb-2">The 600 clients, their pets and their consent were generated from a fixed seed and imported through the same CSV importer you can use on the Import page. Eight weeks of campaigns (rabies every Monday, core vaccines every other Wednesday, wellness monthly, one win-back) then ran through Hearthward&rsquo;s real engine: audience, consent checks, pacing, send windows and attribution are all the product&rsquo;s own code.</p>
            <p className="mb-2">What clients did next is a seeded random draw at these rates, which are assumptions, not measurements: a text&rsquo;s link is opened {pct(RATES.smsClick)} of the time and an email&rsquo;s {pct(RATES.emailClick)}; {pct(RATES.bookAfterClick)} of opened links lead to a booking; {pct(RATES.smsStop)} of texts get a STOP and {pct(RATES.emailUnsub, 1)} of emails an unsubscribe. So the booking numbers show how the product counts and credits bookings, not what a real clinic would see.</p>
            <p>The consent numbers are different: every one of the {t.sent} messages was checked against the ledger at the moment it went out, and a test replays the ledger on its own to prove none went without consent.</p>
          </section>
        </div>
      )}
    </div>
  )
}
