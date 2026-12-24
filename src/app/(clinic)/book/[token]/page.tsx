import type { Metadata } from "next"
import { Suspense } from "react"
import { BookClient } from "./book-client"

export const metadata: Metadata = { title: "Book a visit (sandbox)", robots: { index: false, follow: false } }

/** Tokens live in the visitor's browser, so one placeholder is prerendered and the page reads the real token client-side. */
export function generateStaticParams() {
  return [{ token: "sample" }]
}

export default function Page() {
  return <Suspense fallback={<div className="wrap py-8">Loading&hellip;</div>}><BookClient /></Suspense>
}
