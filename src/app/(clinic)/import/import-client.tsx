"use client"

import { Button, FileInput, Label, Select, Table, TableBody, TableCell, TableHead, TableHeadCell, TableRow } from "flowbite-react"
import Link from "next/link"
import { useState } from "react"
import { autoMap, FIELDS, parseCsv, validate, type Mapping } from "@/engine/csv"
import { whenLabel } from "@/engine/time"
import { Loading, Notice, PageHead } from "@/components/ui"
import { useDemo, visitorIds } from "@/lib/demo"
import { plural } from "@/lib/format"

const MAX_BYTES = 2_000_000, MAX_ROWS = 5000
const ids = () => ({ contact: () => visitorIds.id("k"), pet: () => visitorIds.id("p"), consent: () => visitorIds.id("c") })

export function ImportClient() {
  const d = useDemo()
  const s = d.state
  const [file, setFile] = useState<{ name: string; rows: string[][] } | null>(null)
  const [map, setMap] = useState<Mapping | null>(null)
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)

  const load = (name: string, text: string) => {
    const rows = parseCsv(text)
    if (rows.length < 2) return setNote({ ok: false, text: "That file has no data rows." })
    if (rows.length > MAX_ROWS + 1) return setNote({ ok: false, text: `The demo takes up to ${MAX_ROWS.toLocaleString()} rows at a time.` })
    setFile({ name, rows }); setMap(autoMap(rows[0])); setNote(null)
  }
  const pick = async (f: File | undefined) => {
    if (!f) return
    if (f.size > MAX_BYTES) return setNote({ ok: false, text: "The demo takes files up to 2 MB." })
    load(f.name, await f.text())
  }
  const sample = async () => {
    const r = await fetch("/sample-clients.csv")
    if (!r.ok) return setNote({ ok: false, text: "The sample file didn't load. Try again." })
    load("sample-clients.csv", await r.text())
  }
  const check = s && file && map ? validate(file.rows, map, { file: file.name, now: d.now, ids: ids(), existing: [...s.contacts.values()] }) : null
  const go = () => {
    if (!file || !map) return
    const r = d.act((st, now) => {
      const res = validate(file.rows, map, { file: file.name, now, ids: ids(), existing: [...st.contacts.values()] })
      return [{ t: "import_batch", at: now, batchId: visitorIds.id("batch"), file: file.name, contacts: res.contacts, pets: res.pets, consents: res.consents, rejected: res.rejected }]
    })
    if (!r.ok) return setNote({ ok: false, text: r.error })
    setNote({ ok: true, text: `Imported ${file.name}: ${plural(check?.contacts.length ?? 0, "new client")}, ${plural(check?.pets.length ?? 0, "pet")}, ${plural(check?.consents.length ?? 0, "consent record")}. ${check?.rejected.length ? `${plural(check.rejected.length, "row")} stayed out, listed below with reasons.` : ""}` })
    setFile(null); setMap(null)
  }
  const headers = file?.rows[0] ?? []
  const first = file?.rows[1] ?? []

  return (
    <div className="wrap">
      <PageHead kicker="Import" title="Bring in past clients from any export.">
        <p>Load a CSV from your practice software, match its columns to Hearthward&rsquo;s fields, and see every row that fails, with the reason, before anything is imported. The file is read in this browser and never uploaded. In the demo, only fictional numbers (555-0100 to 555-0199) and example.com addresses get through.</p>
      </PageHead>
      {!s ? <Loading /> : (
        <div className="space-y-6">
          {note && <Notice tone={note.ok ? "ok" : "error"}>{note.text}{note.ok && <> <Link href="/clients">See the clients</Link>.</>}</Notice>}
          <section aria-labelledby="step1" className="card space-y-3 p-4">
            <h2 id="step1">1. Choose a file</h2>
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-[16rem] flex-1"><Label htmlFor="csv">CSV file</Label><FileInput id="csv" accept=".csv,text/csv" onChange={(e) => pick(e.target.files?.[0])} /></div>
              <Button color="light" onClick={sample}>Use the sample file</Button>
            </div>
            <p className="text-sm text-muted">The <a href="/sample-clients.csv">sample file</a> has 18 rows for new clients, six of them broken on purpose, and headers that don&rsquo;t match Hearthward&rsquo;s names.</p>
          </section>
          {file && map && check && (
            <>
              <section aria-labelledby="step2" className="card space-y-3 p-4">
                <h2 id="step2">2. Match the columns</h2>
                <p className="text-sm text-muted">Matched automatically where the header was recognised. Fields marked * are required.</p>
                <div className="table-wrap" tabIndex={0} role="region" aria-label="Column mapping">
                  <Table>
                    <TableHead><TableRow><TableHeadCell>Hearthward field</TableHeadCell><TableHeadCell>Column in {file.name}</TableHeadCell><TableHeadCell>First row</TableHeadCell></TableRow></TableHead>
                    <TableBody className="divide-y divide-line">
                      {FIELDS.map((f) => (
                        <TableRow key={f.key}>
                          <TableCell className="font-semibold text-ink"><label htmlFor={`map-${f.key}`}>{f.label}{f.required && " *"}</label></TableCell>
                          <TableCell className="min-w-[12rem]"><Select id={`map-${f.key}`} value={map[f.key]} onChange={(e) => setMap({ ...map, [f.key]: +e.target.value })}><option value={-1}>Not in this file</option>{headers.map((h, i) => <option key={i} value={i}>{h}</option>)}</Select></TableCell>
                          <TableCell className="max-w-[16rem] truncate text-sm">{map[f.key] >= 0 ? first[map[f.key]] : ""}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </section>
              <section aria-labelledby="step3" className="card space-y-3 p-4">
                <h2 id="step3">3. Check, then import</h2>
                <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  <li><div className="stat">{check.rows}</div><div className="text-sm font-semibold">rows</div></li>
                  <li><div className="stat">{check.contacts.length}</div><div className="text-sm font-semibold">new clients</div></li>
                  <li><div className="stat">{check.pets.length}</div><div className="text-sm font-semibold">pets</div></li>
                  <li><div className="stat">{check.rejected.length}</div><div className="text-sm font-semibold">rows rejected</div></li>
                </ul>
                {check.warnings.map((w, i) => <Notice key={i} tone="info">{w}</Notice>)}
                {check.rejected.length > 0 && (
                  <div className="table-wrap" tabIndex={0} role="region" aria-label="Rejected rows">
                    <Table>
                      <TableHead><TableRow><TableHeadCell>Row</TableHeadCell><TableHeadCell>Why it stays out</TableHeadCell></TableRow></TableHead>
                      <TableBody className="divide-y divide-line">{check.rejected.map((r) => <TableRow key={r.row}><TableCell className="num">{r.row}</TableCell><TableCell>{r.reason}</TableCell></TableRow>)}</TableBody>
                    </Table>
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-3">
                  <Button onClick={go} disabled={!check.pets.length}>Import {plural(check.pets.length, "pet")}</Button>
                  <span className="text-sm text-muted">Rejected rows stay listed on this page after import, so they can be fixed at the source.</span>
                </div>
              </section>
            </>
          )}
          <section aria-labelledby="past" className="space-y-3">
            <h2 id="past">Past imports</h2>
            {[...s.batches].reverse().map((b) => (
              <details key={b.batchId} className="card p-4">
                <summary className="tap cursor-pointer font-semibold">{b.file} · {whenLabel(b.at)} · {b.contacts} clients, {b.pets} pets, {b.consents} consent records, {b.rejected.length} rejected</summary>
                {b.rejected.length ? <ul className="mt-2 space-y-1 text-sm">{b.rejected.map((r) => <li key={r.row}><strong>Row {r.row}:</strong> {r.reason}</li>)}</ul> : <p className="mt-2 text-sm text-muted">No rows rejected.</p>}
              </details>
            ))}
          </section>
        </div>
      )}
    </div>
  )
}
