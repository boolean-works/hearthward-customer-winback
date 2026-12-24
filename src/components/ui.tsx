"use client"

import { Spinner } from "flowbite-react"
import type { ReactNode } from "react"
import { latest } from "@/engine/consent"
import type { State } from "@/engine/engine"
import type { Channel } from "@/engine/types"
import { useDemo } from "@/lib/demo"

export function PageHead({ kicker, title, children }: { kicker: string; title: string; children?: ReactNode }) {
  return (
    <div className="pb-4 pt-7">
      <p className="kicker mb-2">{kicker}</p>
      <h1 className="mb-3">{title}</h1>
      {children && <div className="max-w-[72ch] text-[1.03rem] text-muted">{children}</div>}
    </div>
  )
}

/** Shown while the sample clinic builds in the browser, or if it couldn't. */
export function Loading() {
  const d = useDemo()
  if (d.failed) return <p role="alert" className="card p-4">The sample clinic couldn&rsquo;t load. Refresh the page to try again.</p>
  return <p className="card flex items-center gap-3 p-4" role="status"><Spinner size="sm" aria-hidden /> Loading the sample clinic&hellip;</p>
}

export function ConsentChip({ s, contactId, channel }: { s: State; contactId: string; channel: Channel }) {
  const e = latest(s.consents.get(contactId), channel)
  const label = channel === "sms" ? "SMS" : "Email"
  if (!e) return <span className="chip chip-no">{label}: no consent</span>
  if (e.status === "revoked") return <span className="chip chip-stop">{label}: opted out</span>
  const basis = e.basis === "express_written" ? "written" : e.basis === "opt_in" ? "opt-in" : "soft opt-in"
  return <span className="chip chip-ok">{label}: {basis}</span>
}

export function Stat({ value, label, note }: { value: ReactNode; label: string; note?: string }) {
  return (
    <div className="card p-4">
      <div className="stat">{value}</div>
      <div className="mt-1 font-semibold">{label}</div>
      {note && <div className="mt-1 text-sm text-muted">{note}</div>}
    </div>
  )
}

export function Notice({ tone, children }: { tone: "ok" | "error" | "info"; children: ReactNode }) {
  const cls = tone === "ok" ? "border-primary-300 bg-primary-50 text-primary-900" : tone === "error" ? "border-red-300 bg-red-50 text-red-900" : "border-[#f1d29b] bg-marigold-soft text-[#4d3305]"
  return <div role={tone === "error" ? "alert" : "status"} className={`rounded-lg border px-4 py-3 ${cls}`}>{children}</div>
}
