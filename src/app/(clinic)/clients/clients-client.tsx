"use client"

import { Button, Label, Select, Table, TableBody, TableCell, TableHead, TableHeadCell, TableRow, Textarea, TextInput } from "flowbite-react"
import { useState } from "react"
import { DUE_LABEL } from "@/engine/clinic"
import { latest } from "@/engine/consent"
import { SMS_WORDING } from "@/engine/corpus"
import { audience, recordConsent, type State } from "@/engine/engine"
import { dateLabel, stampLabel, tzLabel, whenLabel } from "@/engine/time"
import type { Channel, ConsentEntry, DueKind } from "@/engine/types"
import { ConsentChip, Loading, Notice, PageHead } from "@/components/ui"
import { useDemo } from "@/lib/demo"
import { phone, plural } from "@/lib/format"

const PAGE = 20

function ConsentForm({ s, id }: { s: State; id: string }) {
  const d = useDemo()
  const c = s.contacts.get(id)!
  const [f, setF] = useState<{ channel: Channel; status: "granted" | "revoked"; basis: ConsentEntry["basis"]; source: string; wording: string }>({ channel: c.phone ? "sms" : "email", status: "granted", basis: c.phone ? "express_written" : "opt_in", source: "Check-in tablet form (e-signature)", wording: c.phone ? SMS_WORDING : "Ticked: email me reminders and news from Cedar Wren Animal Hospital." })
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const pick = (p: Partial<typeof f>) => {
    const n = { ...f, ...p }
    if (p.status === "revoked") Object.assign(n, { basis: "revocation", source: "Phone call to the front desk", wording: "Please don't contact me again." })
    else if (p.channel || p.status === "granted") Object.assign(n, n.channel === "sms" ? { basis: "express_written", source: "Check-in tablet form (e-signature)", wording: SMS_WORDING } : { basis: "opt_in", source: "Check-in tablet form", wording: "Ticked: email me reminders and news from Cedar Wren Animal Hospital." })
    setF(n)
  }
  const save = () => {
    const r = d.act((st, now, ids) => recordConsent(st, { contactId: id, ...f }, now, ids))
    setMsg(r.ok ? { ok: true, text: f.status === "revoked" ? `Opt-out recorded. ${r.events.filter((e) => e.t === "message_cancelled").length} queued message(s) cancelled.` : "Consent recorded in the ledger with its source and wording." } : { ok: false, text: r.error })
  }
  return (
    <form className="space-y-3 border-t border-line pt-4" onSubmit={(e) => { e.preventDefault(); save() }} aria-label={`Record consent for ${c.first} ${c.last}`}>
      <h3>Record consent or an opt-out</h3>
      {msg && <Notice tone={msg.ok ? "ok" : "error"}>{msg.text}</Notice>}
      <div className="grid gap-3 sm:grid-cols-3">
        <div><Label htmlFor="cf-ch">Channel</Label><Select id="cf-ch" value={f.channel} onChange={(e) => pick({ channel: e.target.value as Channel })}><option value="sms">Text</option><option value="email">Email</option></Select></div>
        <div><Label htmlFor="cf-st">Record</Label><Select id="cf-st" value={f.status} onChange={(e) => pick({ status: e.target.value as "granted" | "revoked" })}><option value="granted">Consent given</option><option value="revoked">Opt-out</option></Select></div>
        {f.status === "granted" && (
          <div><Label htmlFor="cf-basis">Basis</Label><Select id="cf-basis" value={f.basis} onChange={(e) => setF({ ...f, basis: e.target.value as ConsentEntry["basis"] })}>
            {f.channel === "sms" ? <option value="express_written">Written consent (signed)</option> : <><option value="opt_in">Opt-in</option><option value="soft_opt_in">Soft opt-in (existing client)</option></>}
          </Select></div>
        )}
      </div>
      <div><Label htmlFor="cf-src">Where it was given</Label><TextInput id="cf-src" value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })} maxLength={120} /></div>
      <div><Label htmlFor="cf-words">{f.status === "revoked" ? "What they said" : "Exact wording they agreed to"}</Label><Textarea id="cf-words" rows={3} value={f.wording} onChange={(e) => setF({ ...f, wording: e.target.value })} maxLength={600} /></div>
      <Button type="submit" color="light">Save to the ledger</Button>
    </form>
  )
}

function ClientDetail({ s, id }: { s: State; id: string }) {
  const c = s.contacts.get(id)!
  const pets = (s.petsOf.get(id) ?? []).map((p) => s.pets.get(p)!)
  const lines = (s.consents.get(id) ?? []).slice().sort((a, b) => b.at - a.at)
  const msgs = (s.msgsOf.get(id) ?? []).map((m) => s.messages.get(m)!).reverse()
  return (
    <section id="client-detail" aria-labelledby="client-h" className="card scroll-mt-24 space-y-4 p-4">
      <div>
        <h2 id="client-h" tabIndex={-1}>{c.first} {c.last}</h2>
        <p className="text-muted">{c.phone ? phone(c.phone) : "No mobile"} · {c.email ?? "No email"} · {tzLabel(c.tz)} time</p>
        <div className="mt-2 flex flex-wrap gap-2"><ConsentChip s={s} contactId={id} channel="sms" /><ConsentChip s={s} contactId={id} channel="email" /></div>
      </div>
      <div>
        <h3 className="mb-1">Pets</h3>
        <ul className="space-y-1.5">
          {pets.map((p) => (
            <li key={p.id}><strong>{p.name}</strong> <span className="text-muted">({p.species}, last visit {dateLabel(p.lastVisit)})</span>
              <span className="block text-sm text-muted">{(Object.entries(p.due) as [DueKind, number][]).map(([k, t]) => `${DUE_LABEL[k]} due ${dateLabel(t)}`).join(" · ") || "Nothing due on file"}</span>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <h3 className="mb-1">Consent history</h3>
        {lines.length ? (
          <ol className="space-y-2">{lines.map((e) => (
            <li key={e.id} className="text-sm"><span className={`chip ${e.status === "revoked" ? "chip-stop" : "chip-ok"}`}>{e.channel === "sms" ? "Text" : "Email"}: {e.status === "revoked" ? "opted out" : e.basis.replaceAll("_", " ")}</span> <span className="text-muted">{stampLabel(e.at)} · {e.source}</span><span className="block italic text-muted">&ldquo;{e.wording}&rdquo;</span></li>
          ))}</ol>
        ) : <p className="text-sm text-muted">No consent on record, so Hearthward won&rsquo;t message this client.</p>}
      </div>
      <div>
        <h3 className="mb-1">Messages</h3>
        {msgs.length ? <ul className="space-y-1 text-sm">{msgs.map((m) => <li key={m.msg.id}>{m.msg.channel === "sms" ? "Text" : "Email"} · {s.campaigns.get(m.msg.campaignId)?.campaign.name} · {m.status === "sent" ? `sent ${whenLabel(m.sentAt!)}` : m.status === "queued" ? `queued for ${whenLabel(m.msg.sendAt)}` : "cancelled"}{m.bookingIds.length ? " · booked" : m.clicks ? " · opened link" : ""}</li>)}</ul> : <p className="text-sm text-muted">None yet.</p>}
      </div>
      <ConsentForm key={id} s={s} id={id} />
    </section>
  )
}

export function ClientsClient() {
  const d = useDemo()
  const s = d.state
  const [q, setQ] = useState("")
  const [seg, setSeg] = useState("all")
  const [cons, setCons] = useState("any")
  const [page, setPage] = useState(0)
  const [sel, setSel] = useState<string | null>(null)
  let list = s ? [...s.contacts.values()] : []
  if (s && seg !== "all") { const r = s.rules.get(seg); const ids = new Set(r ? audience(s, r, "any", d.now).map((t) => t.contact.id) : []); list = list.filter((c) => ids.has(c.id)) }
  if (s && cons !== "any") list = list.filter((c) => {
    const sms = latest(s.consents.get(c.id), "sms"), em = latest(s.consents.get(c.id), "email")
    if (cons === "sms") return sms?.status === "granted"
    if (cons === "email") return em?.status === "granted"
    if (cons === "none") return !sms && !em
    return sms?.status === "revoked" || em?.status === "revoked"
  })
  const needle = q.trim().toLowerCase()
  if (s && needle) list = list.filter((c) => `${c.first} ${c.last} ${c.email ?? ""} ${c.phone ?? ""} ${(s.petsOf.get(c.id) ?? []).map((p) => s.pets.get(p)!.name).join(" ")}`.toLowerCase().includes(needle))
  list.sort((a, b) => (a.last + a.first).localeCompare(b.last + b.first))
  const pages = Math.max(1, Math.ceil(list.length / PAGE))
  const pg = Math.min(page, pages - 1)
  const shown = list.slice(pg * PAGE, pg * PAGE + PAGE)
  return (
    <div className="wrap">
      <PageHead kicker="Clients" title="Who's due, and who said yes.">
        <p>Every client, their pets&rsquo; due dates and their consent on each channel. Filter by a recall rule to see a segment, or by consent to see who can be reached.</p>
      </PageHead>
      {!s ? <Loading /> : (
        <div className="space-y-6">
          <div className="grid gap-3 md:grid-cols-3">
            <div><Label htmlFor="f-q">Search</Label><TextInput id="f-q" type="search" value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} placeholder="Name, pet, phone or email" /></div>
            <div><Label htmlFor="f-seg">Segment</Label><Select id="f-seg" value={seg} onChange={(e) => { setSeg(e.target.value); setPage(0) }}><option value="all">All clients</option>{[...s.rules.values()].map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select></div>
            <div><Label htmlFor="f-cons">Consent</Label><Select id="f-cons" value={cons} onChange={(e) => { setCons(e.target.value); setPage(0) }}><option value="any">Any</option><option value="sms">Can text</option><option value="email">Can email</option><option value="none">No consent at all</option><option value="out">Opted out of something</option></Select></div>
          </div>
          <p className="text-muted" aria-live="polite">{plural(list.length, "client")}{list.length > PAGE ? `, page ${pg + 1} of ${pages}` : ""}.</p>
          <div className="table-wrap" tabIndex={0} role="region" aria-label="Client list">
            <Table>
              <TableHead><TableRow><TableHeadCell>Client</TableHeadCell><TableHeadCell>Pets</TableHeadCell><TableHeadCell>Consent</TableHeadCell><TableHeadCell><span className="sr-only">Open</span></TableHeadCell></TableRow></TableHead>
              <TableBody className="divide-y divide-line">
                {shown.map((c) => (
                  <TableRow key={c.id} className={c.id === sel ? "bg-primary-50" : ""}>
                    <TableCell className="font-semibold text-ink">{c.first} {c.last}{c.tz !== "America/Chicago" && <span className="block text-xs font-normal text-muted">{tzLabel(c.tz)} time</span>}</TableCell>
                    <TableCell>{(s.petsOf.get(c.id) ?? []).map((p) => s.pets.get(p)!.name).join(", ")}</TableCell>
                    <TableCell><div className="flex flex-wrap gap-1"><ConsentChip s={s} contactId={c.id} channel="sms" /><ConsentChip s={s} contactId={c.id} channel="email" /></div></TableCell>
                    <TableCell><Button size="xs" color="light" onClick={() => { setSel(c.id); requestAnimationFrame(() => { document.getElementById("client-detail")?.scrollIntoView({ block: "start" }); document.getElementById("client-h")?.focus({ preventScroll: true }) }) }} aria-label={`Open ${c.first} ${c.last}`} aria-pressed={c.id === sel}>Open</Button></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {pages > 1 && (
            <nav className="flex items-center gap-2" aria-label="Client list pages">
              <Button color="light" size="sm" disabled={pg === 0} onClick={() => setPage(pg - 1)}>Previous</Button>
              <span className="text-sm text-muted">Page {pg + 1} of {pages}</span>
              <Button color="light" size="sm" disabled={pg >= pages - 1} onClick={() => setPage(pg + 1)}>Next</Button>
            </nav>
          )}
          {sel && s.contacts.has(sel) && <ClientDetail s={s} id={sel} />}
        </div>
      )}
    </div>
  )
}
