"use client"

import { Button, Label, Select, Table, TableBody, TableCell, TableHead, TableHeadCell, TableRow } from "flowbite-react"
import { useState } from "react"
import { totals } from "@/engine/stats"
import { stampLabel } from "@/engine/time"
import type { ConsentEntry } from "@/engine/types"
import { Loading, PageHead, Stat } from "@/components/ui"
import { useDemo } from "@/lib/demo"
import { plural } from "@/lib/format"

const PAGE = 25
const what = (e: ConsentEntry) => `${e.channel === "sms" ? "Text" : "Email"}: ${e.status === "revoked" ? "opt-out" : e.basis === "express_written" ? "written consent" : e.basis.replaceAll("_", "-")}`

export function ConsentClient() {
  const d = useDemo()
  const s = d.state
  const [ch, setCh] = useState("all")
  const [st, setSt] = useState("all")
  const [page, setPage] = useState(0)
  const t = s ? totals(s) : null
  let lines = s ? [...s.ledger].sort((a, b) => b.at - a.at) : []
  if (ch !== "all") lines = lines.filter((e) => e.channel === ch)
  if (st !== "all") lines = lines.filter((e) => e.status === st)
  const pages = Math.max(1, Math.ceil(lines.length / PAGE))
  const pg = Math.min(page, pages - 1)
  return (
    <div className="wrap">
      <PageHead kicker="Consent ledger" title="Every yes and every stop, with the words used.">
        <p>One line per consent or opt-out: the client, the channel, where it happened, when, and the exact wording. Lines are never edited or deleted; the newest line for a client and channel is the one that counts. Texts need signed written consent. Email needs an opt-in or a soft opt-in.</p>
      </PageHead>
      {!s || !t ? <Loading /> : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat value={t.reachable.sms} label="can be texted" note="Written consent on file" />
            <Stat value={t.reachable.email} label="can be emailed" note="Opt-in or soft opt-in" />
            <Stat value={t.revoked.sms + t.revoked.email} label="opt-outs in force" note={`${t.revoked.sms} text, ${t.revoked.email} email`} />
            <Stat value={s.ledger.length} label="ledger lines" note={`${t.contacts} clients`} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2 md:max-w-xl">
            <div><Label htmlFor="l-ch">Channel</Label><Select id="l-ch" value={ch} onChange={(e) => { setCh(e.target.value); setPage(0) }}><option value="all">Text and email</option><option value="sms">Text</option><option value="email">Email</option></Select></div>
            <div><Label htmlFor="l-st">Type</Label><Select id="l-st" value={st} onChange={(e) => { setSt(e.target.value); setPage(0) }}><option value="all">Consents and opt-outs</option><option value="granted">Consents</option><option value="revoked">Opt-outs</option></Select></div>
          </div>
          <p className="text-muted" aria-live="polite">{plural(lines.length, "line")}, newest first.</p>
          <ol className="space-y-2 md:hidden" aria-label="Consent ledger lines">
            {lines.slice(pg * PAGE, pg * PAGE + PAGE).map((e) => {
              const c = s.contacts.get(e.contactId)
              return (
                <li key={e.id} className="card p-3">
                  <div className="flex flex-wrap items-center gap-2"><strong>{c ? `${c.first} ${c.last}` : e.contactId}</strong><span className={`chip ${e.status === "revoked" ? "chip-stop" : "chip-ok"}`}>{what(e)}</span></div>
                  <p className="mono mt-1 text-xs text-muted">{stampLabel(e.at)}</p>
                  <p className="mt-1 text-sm">{e.source}</p>
                  <p className="text-sm italic text-muted">&ldquo;{e.wording}&rdquo;</p>
                </li>
              )
            })}
          </ol>
          <div className="table-wrap hidden md:block" tabIndex={0} role="region" aria-label="Consent ledger table">
            <Table>
              <TableHead><TableRow><TableHeadCell>When</TableHeadCell><TableHeadCell>Client</TableHeadCell><TableHeadCell>What</TableHeadCell><TableHeadCell>Where, and the wording</TableHeadCell></TableRow></TableHead>
              <TableBody className="divide-y divide-line">
                {lines.slice(pg * PAGE, pg * PAGE + PAGE).map((e) => {
                  const c = s.contacts.get(e.contactId)
                  return (
                    <TableRow key={e.id}>
                      <TableCell className="mono whitespace-nowrap text-xs">{stampLabel(e.at)}</TableCell>
                      <TableCell className="font-semibold text-ink">{c ? `${c.first} ${c.last}` : e.contactId}</TableCell>
                      <TableCell><span className={`chip ${e.status === "revoked" ? "chip-stop" : "chip-ok"}`}>{what(e)}</span></TableCell>
                      <TableCell className="min-w-[16rem]">{e.source}<span className="block text-sm italic text-muted">&ldquo;{e.wording}&rdquo;</span></TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
          {pages > 1 && (
            <nav className="flex items-center gap-2" aria-label="Ledger pages">
              <Button color="light" size="sm" disabled={pg === 0} onClick={() => setPage(pg - 1)}>Newer</Button>
              <span className="text-sm text-muted">Page {pg + 1} of {pages}</span>
              <Button color="light" size="sm" disabled={pg >= pages - 1} onClick={() => setPage(pg + 1)}>Older</Button>
            </nav>
          )}
        </div>
      )}
    </div>
  )
}
