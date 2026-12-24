"use client"

import { Button, Checkbox, Label, Select, Table, TableBody, TableCell, TableHead, TableHeadCell, TableRow, Textarea, TextInput } from "flowbite-react"
import { useState } from "react"
import { DEFAULT_WINDOW, DUE_LABEL } from "@/engine/clinic"
import { audience, campaignIssues, createCampaign, launch, plan, saveRule, type State } from "@/engine/engine"
import { campaignStats, SKIP_LABEL, usd } from "@/engine/stats"
import { DEFAULT_EMAIL, DEFAULT_SMS, DEFAULT_SUBJECT, LAPSED_EMAIL, LAPSED_SMS, render, type Issue } from "@/engine/templates"
import { dateLabel, whenLabel } from "@/engine/time"
import type { Campaign, DueKind, Rule } from "@/engine/types"
import { Loading, Notice, PageHead } from "@/components/ui"
import { useDemo, visitorIds, withOrigin } from "@/lib/demo"
import { plural, sendLabel } from "@/lib/format"

const CHANNELS: Record<Campaign["channels"], string> = { sms_then_email: "Text first, email if no text consent", sms_only: "Text only", email_only: "Email only" }
const HOURS = Array.from({ length: 12 }, (_, i) => 9 + i)
const hourLabel = (h: number) => `${h % 12 === 0 ? 12 : h % 12}${h >= 12 ? "pm" : "am"}`

function Issues({ list }: { list: Issue[] }) {
  if (!list.length) return <p className="mt-1 text-sm text-primary-800">Checks passed.</p>
  return (
    <ul className="mt-1 space-y-1 text-sm">
      {list.map((i, k) => <li key={k} className={i.level === "error" ? "text-red-800" : "text-marigold-ink"}><strong>{i.level === "error" ? "Fix: " : "Note: "}</strong>{i.text}</li>)}
    </ul>
  )
}

function Builder({ s, onDone }: { s: State; onDone: (id: string, msg: string) => void }) {
  const d = useDemo()
  const rules = [...s.rules.values()]
  const [c, setC] = useState<Campaign>(() => ({ id: "", name: "", ruleId: rules[0].id, species: "any", channels: "sms_then_email", sms: DEFAULT_SMS, emailSubject: DEFAULT_SUBJECT, email: DEFAULT_EMAIL, window: { ...DEFAULT_WINDOW } }))
  const [err, setErr] = useState("")
  const issues = campaignIssues(c)
  const rule = s.rules.get(c.ruleId)!
  const reach = audience(s, rule, c.species, d.now).length
  const set = (p: Partial<Campaign>) => setC((x) => ({ ...x, ...p }))
  const pickRule = (id: string) => {
    const r = s.rules.get(id)!
    const lapsed = r.kind === "lapsed"
    set({ ruleId: id, sms: lapsed ? LAPSED_SMS : DEFAULT_SMS, email: lapsed ? LAPSED_EMAIL : DEFAULT_EMAIL, emailSubject: lapsed ? "We'd love to see {pet_names} again" : DEFAULT_SUBJECT })
  }
  const submit = () => {
    const id = visitorIds.id("cmp")
    const r = d.act((st, now) => createCampaign(st, { ...c, id, name: c.name.trim() }, now))
    if (!r.ok) return setErr(r.error)
    onDone(id, `"${c.name.trim()}" is saved as a draft. Check the preview below, then launch.`)
  }
  return (
    <form className="card space-y-4 p-4" onSubmit={(e) => { e.preventDefault(); submit() }} aria-labelledby="new-h">
      <h2 id="new-h">New campaign</h2>
      {err && <Notice tone="error">{err}</Notice>}
      <div className="grid gap-4 md:grid-cols-2">
        <div><Label htmlFor="c-name">Name</Label><TextInput id="c-name" value={c.name} onChange={(e) => set({ name: e.target.value })} placeholder="Core vaccines · March" required maxLength={80} /></div>
        <div><Label htmlFor="c-rule">Recall rule</Label><Select id="c-rule" value={c.ruleId} onChange={(e) => pickRule(e.target.value)}>{rules.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select></div>
        <div><Label htmlFor="c-species">Pets</Label><Select id="c-species" value={c.species} onChange={(e) => set({ species: e.target.value as Campaign["species"] })}><option value="any">Dogs and cats</option><option value="dog">Dogs only</option><option value="cat">Cats only</option></Select></div>
        <div><Label htmlFor="c-ch">Channel</Label><Select id="c-ch" value={c.channels} onChange={(e) => set({ channels: e.target.value as Campaign["channels"] })}>{Object.entries(CHANNELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></div>
      </div>
      <fieldset>
        <legend className="mb-1 text-sm font-semibold">Send window, in each client&rsquo;s own timezone</legend>
        <div className="flex flex-wrap items-end gap-3">
          <div><Label htmlFor="c-from">From</Label><Select id="c-from" value={c.window.from} onChange={(e) => set({ window: { ...c.window, from: +e.target.value } })}>{HOURS.slice(0, -1).map((h) => <option key={h} value={h}>{hourLabel(h)}</option>)}</Select></div>
          <div><Label htmlFor="c-to">Until</Label><Select id="c-to" value={c.window.to} onChange={(e) => set({ window: { ...c.window, to: +e.target.value } })}>{HOURS.slice(1).map((h) => <option key={h} value={h}>{hourLabel(h)}</option>)}</Select></div>
          <div className="tap gap-2"><Checkbox id="c-sun" checked={c.window.sunday} onChange={(e) => set({ window: { ...c.window, sunday: e.target.checked } })} /><Label htmlFor="c-sun">Sundays too (from noon)</Label></div>
        </div>
        <p className="mt-1 text-sm text-muted">Hearthward keeps every window inside 9am to 8pm local time, stricter than the federal 8am to 9pm and the Texas 9am to 9pm.</p>
      </fieldset>
      {c.channels !== "email_only" && (
        <div><Label htmlFor="c-sms">Text message</Label><Textarea id="c-sms" rows={3} value={c.sms} onChange={(e) => set({ sms: e.target.value })} /><Issues list={issues.sms} /></div>
      )}
      {c.channels !== "sms_only" && (
        <div className="space-y-2">
          <div><Label htmlFor="c-subj">Email subject</Label><TextInput id="c-subj" value={c.emailSubject} onChange={(e) => set({ emailSubject: e.target.value })} /></div>
          <div><Label htmlFor="c-email">Email body</Label><Textarea id="c-email" rows={9} value={c.email} onChange={(e) => set({ email: e.target.value })} /><Issues list={issues.email} /></div>
        </div>
      )}
      <p className="text-sm text-muted">Placeholders: {"{clinic} {first_name} {pet_names} {due_list} {book_link} {phone} {stop}"}, and in email {"{ad_notice} {address} {unsubscribe}"}.</p>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={issues.errors.length > 0}>Save draft</Button>
        <span className="text-sm text-muted">{plural(reach, "client")} match this rule today.</span>
      </div>
    </form>
  )
}

function Rules({ s }: { s: State }) {
  const d = useDemo()
  const [r, setR] = useState<{ name: string; kind: Rule["kind"]; due: DueKind; fromDays: number; toDays: number; lapsedMonths: number }>({ name: "", kind: "due", due: "dental", fromDays: -30, toDays: 30, lapsedMonths: 12 })
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const add = () => {
    const rule: Rule = r.kind === "due" ? { id: visitorIds.id("rule"), name: r.name.trim(), kind: "due", due: r.due, fromDays: r.fromDays, toDays: r.toDays } : { id: visitorIds.id("rule"), name: r.name.trim(), kind: "lapsed", fromDays: 0, toDays: 0, lapsedMonths: r.lapsedMonths }
    const res = d.act((st, now) => saveRule(st, rule, now))
    setMsg(res.ok ? { ok: true, text: `Rule "${rule.name}" saved. It's in the campaign builder now.` } : { ok: false, text: res.error })
  }
  return (
    <section aria-labelledby="rules-h" className="space-y-3">
      <h2 id="rules-h">Recall rules and segments</h2>
      <p className="text-muted">Each rule is a segment worked out from due dates (or the last visit) as of the demo clock. Counts update as the clock moves and bookings roll due dates forward.</p>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Recall rule counts">
        <Table>
          <TableHead><TableRow><TableHeadCell>Rule</TableHeadCell><TableHeadCell>Clients</TableHeadCell><TableHeadCell>Pets</TableHeadCell></TableRow></TableHead>
          <TableBody className="divide-y divide-line">
            {[...s.rules.values()].map((rule) => {
              const a = audience(s, rule, "any", d.now)
              return <TableRow key={rule.id}><TableCell className="font-semibold text-ink">{rule.name}</TableCell><TableCell className="num">{a.length}</TableCell><TableCell className="num">{a.reduce((n, t) => n + t.pets.length, 0)}</TableCell></TableRow>
            })}
          </TableBody>
        </Table>
      </div>
      <form className="card space-y-3 p-4" onSubmit={(e) => { e.preventDefault(); add() }} aria-label="Add a recall rule">
        <h3>Add a rule</h3>
        {msg && <Notice tone={msg.ok ? "ok" : "error"}>{msg.text}</Notice>}
        <div className="grid gap-3 md:grid-cols-3">
          <div className="md:col-span-3"><Label htmlFor="r-name">Name</Label><TextInput id="r-name" value={r.name} onChange={(e) => setR({ ...r, name: e.target.value })} placeholder="Dental check due" required maxLength={80} /></div>
          <div><Label htmlFor="r-kind">Based on</Label><Select id="r-kind" value={r.kind} onChange={(e) => setR({ ...r, kind: e.target.value as Rule["kind"] })}><option value="due">A due date</option><option value="lapsed">Time since last visit</option></Select></div>
          {r.kind === "due" ? (
            <>
              <div><Label htmlFor="r-due">Due item</Label><Select id="r-due" value={r.due} onChange={(e) => setR({ ...r, due: e.target.value as DueKind })}>{Object.entries(DUE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></div>
              <div className="grid grid-cols-2 gap-2">
                <div><Label htmlFor="r-from">From day</Label><TextInput id="r-from" type="number" value={r.fromDays} onChange={(e) => setR({ ...r, fromDays: +e.target.value })} /></div>
                <div><Label htmlFor="r-to">To day</Label><TextInput id="r-to" type="number" value={r.toDays} onChange={(e) => setR({ ...r, toDays: +e.target.value })} /></div>
              </div>
            </>
          ) : (
            <div><Label htmlFor="r-months">Months without a visit</Label><TextInput id="r-months" type="number" min={6} value={r.lapsedMonths} onChange={(e) => setR({ ...r, lapsedMonths: +e.target.value })} /></div>
          )}
        </div>
        {r.kind === "due" && <p className="text-sm text-muted">Days count from today: negative means overdue, so &minus;30 to 30 is &ldquo;due within a month either side&rdquo;.</p>}
        <Button type="submit" color="light">Save rule</Button>
      </form>
    </section>
  )
}

function Detail({ s, id, onNote }: { s: State; id: string; onNote: (ok: boolean, text: string) => void }) {
  const d = useDemo()
  const [all, setAll] = useState(false)
  const c = s.campaigns.get(id)!
  const draft = c.launchedAt === undefined
  const { targets, decisions } = draft ? plan(s, id, d.now) : { targets: null, decisions: c.decisions }
  const sending = decisions.filter((x) => x.channel)
  const held: Record<string, number> = {}
  for (const x of decisions) if (x.reason) held[x.reason] = (held[x.reason] ?? 0) + 1
  const st = draft ? null : campaignStats(s, id)
  const rule = s.rules.get(c.campaign.ruleId)
  const sample = (ch: "sms" | "email") => {
    if (!targets) return null
    const i = decisions.findIndex((x) => x.channel === ch)
    if (i < 0) return null
    const t = targets[i], links = { book: "{origin}/book/(made at launch)", unsubscribe: "{origin}/u/(made at launch)" }
    return { who: `${t.contact.first} ${t.contact.last}`, subject: ch === "email" ? render(c.campaign.emailSubject, t.contact, t.pets, t.kinds, links) : undefined, body: render(ch === "sms" ? c.campaign.sms : c.campaign.email, t.contact, t.pets, t.kinds, links), at: sendLabel(decisions[i].sendAt!, t.contact.tz) }
  }
  const go = () => {
    const r = d.act((st, now, ids) => launch(st, id, now, ids))
    if (!r.ok) return onNote(false, r.error)
    const n = r.events.filter((e) => e.t === "message_queued").length
    onNote(true, `Launched. ${plural(n, "message")} queued for their send windows. Press Next send on the clock to send them.`)
  }
  const rows = all ? decisions : decisions.slice(0, 25)
  return (
    <section id="campaign-detail" aria-labelledby="detail-h" className="card scroll-mt-24 space-y-4 p-4">
      <div>
        <p className="kicker">{draft ? "Draft · preview" : `Launched ${whenLabel(c.launchedAt!)}`}</p>
        <h2 id="detail-h" tabIndex={-1}>{c.campaign.name}</h2>
        <p className="text-muted">{rule?.name} · {CHANNELS[c.campaign.channels]} · {hourLabel(c.campaign.window.from)} to {hourLabel(c.campaign.window.to)} local{c.campaign.window.sunday ? ", Sundays from noon" : ", not Sundays"}</p>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div><div className="stat">{decisions.length}</div><div className="text-sm font-semibold">in the segment</div></div>
        <div><div className="stat">{sending.length}</div><div className="text-sm font-semibold">{draft ? "would get a message" : "messages queued"}</div></div>
        <div><div className="stat">{decisions.length - sending.length}</div><div className="text-sm font-semibold">held back</div></div>
        {st ? <div><div className="stat">{st.bookings}</div><div className="text-sm font-semibold">booked · {usd(st.value)}</div></div> : <div><div className="stat">{sending.filter((x) => x.channel === "sms").length}</div><div className="text-sm font-semibold">by text</div></div>}
      </div>
      {Object.keys(held).length > 0 && (
        <div>
          <h3 className="mb-1">Held back, and why</h3>
          <ul className="flex flex-wrap gap-2">{Object.entries(held).map(([k, v]) => <li key={k} className="chip chip-no">{SKIP_LABEL[k as keyof typeof SKIP_LABEL]}: {v}</li>)}</ul>
        </div>
      )}
      {draft && (
        <div className="grid gap-3 md:grid-cols-2">
          {(["sms", "email"] as const).map((ch) => { const x = sample(ch); return x && (
            <div key={ch}>
              <h3 className="mb-1">{ch === "sms" ? "Text" : "Email"} as {x.who} will see it</h3>
              <p className="mb-1 text-sm text-muted">Goes {x.at}</p>
              {x.subject && <p className="text-sm"><strong>Subject:</strong> {x.subject}</p>}
              <div className={`bubble rounded-xl px-3.5 py-2.5 text-[0.93rem] ${ch === "sms" ? "bg-primary-50" : "border border-line bg-paper"}`}>{withOrigin(x.body)}</div>
            </div>
          ) })}
        </div>
      )}
      <div>
        <h3 className="mb-2">{draft ? "Who gets what" : "Decisions at launch"}</h3>
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Campaign decisions">
          <Table>
            <TableHead><TableRow><TableHeadCell>Client</TableHeadCell><TableHeadCell>Pets</TableHeadCell><TableHeadCell>Message</TableHeadCell></TableRow></TableHead>
            <TableBody className="divide-y divide-line">
              {rows.map((x) => {
                const ct = s.contacts.get(x.contactId)!
                return (
                  <TableRow key={x.contactId}>
                    <TableCell className="font-semibold text-ink">{ct.first} {ct.last}</TableCell>
                    <TableCell>{x.petIds.map((p) => { const pet = s.pets.get(p)!; const due = rule?.kind === "due" && rule.due ? pet.due[rule.due] : undefined; return `${pet.name}${due ? ` (due ${dateLabel(due)})` : ""}` }).join(", ")}</TableCell>
                    <TableCell>{x.channel ? <span>{x.channel === "sms" ? "Text" : "Email"}, {sendLabel(x.sendAt!, ct.tz)}</span> : <span className="chip chip-no">{SKIP_LABEL[x.reason!]}</span>}</TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
        {decisions.length > 25 && <Button color="light" size="sm" className="mt-2" onClick={() => setAll((a) => !a)}>{all ? "Show fewer" : `Show all ${decisions.length}`}</Button>}
      </div>
      {draft && (
        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
          <Button onClick={go} disabled={!sending.length}>Launch to {plural(sending.length, "client")}</Button>
          <span className="text-sm text-muted">The preview is frozen at launch. Consent is checked again as each message sends.</span>
        </div>
      )}
    </section>
  )
}

export function CampaignsClient() {
  const d = useDemo()
  const s = d.state
  const [sel, setSel] = useState<string | null>(null)
  const [building, setBuilding] = useState(false)
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)
  const ids = s ? [...s.order].reverse() : []
  const current = sel && s?.campaigns.has(sel) ? sel : ids.find((id) => s!.campaigns.get(id)!.launchedAt === undefined) ?? ids[0] ?? null
  return (
    <div className="wrap">
      <PageHead kicker="Campaigns" title="Preview every message before it goes.">
        <p>Pick a recall rule, write the text and email, and Hearthward shows exactly who gets which message and when, in their own timezone, and who is held back and why. Texts need a STOP line and emails need an unsubscribe link, an ad notice and a postal address, or the campaign won&rsquo;t save.</p>
      </PageHead>
      {!s ? <Loading /> : (
        <div className="space-y-8">
          {note && <Notice tone={note.ok ? "ok" : "error"}>{note.text}</Notice>}
          <section aria-labelledby="list-h" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="list-h">All campaigns</h2>
              <Button color={building ? "light" : "default"} onClick={() => setBuilding((b) => !b)}>{building ? "Close the builder" : "New campaign"}</Button>
            </div>
            {building && <Builder s={s} onDone={(id, msg) => { setSel(id); setBuilding(false); setNote({ ok: true, text: msg }) }} />}
            <div className="table-wrap" tabIndex={0} role="region" aria-label="Campaign list">
              <Table>
                <TableHead><TableRow><TableHeadCell>Campaign</TableHeadCell><TableHeadCell>Status</TableHeadCell><TableHeadCell>Sent</TableHeadCell><TableHeadCell>Booked</TableHeadCell><TableHeadCell><span className="sr-only">Open</span></TableHeadCell></TableRow></TableHead>
                <TableBody className="divide-y divide-line">
                  {ids.map((id) => {
                    const x = campaignStats(s, id)
                    return (
                      <TableRow key={id} className={id === current ? "bg-primary-50" : ""}>
                        <TableCell className="font-semibold text-ink">{x.name}</TableCell>
                        <TableCell>{x.launchedAt === undefined ? <span className="chip chip-demo">Draft</span> : x.queued ? `${x.queued} queued` : dateLabel(x.launchedAt)}</TableCell>
                        <TableCell className="num">{x.sent}</TableCell>
                        <TableCell className="num">{x.bookings}</TableCell>
                        <TableCell><Button size="xs" color="light" onClick={() => { setSel(id); requestAnimationFrame(() => { document.getElementById("campaign-detail")?.scrollIntoView({ block: "start" }); document.getElementById("detail-h")?.focus({ preventScroll: true }) }) }} aria-label={`Open ${x.name}`} aria-pressed={id === current}>Open</Button></TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          </section>
          {current && <Detail key={current} s={s} id={current} onNote={(ok, text) => setNote({ ok, text })} />}
          <Rules s={s} />
        </div>
      )}
    </div>
  )
}
