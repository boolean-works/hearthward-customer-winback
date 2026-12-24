import type { Metadata } from "next"
import { Suspense } from "react"
import { UnsubscribeClient } from "./unsubscribe-client"

export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false, follow: false } }

export function generateStaticParams() {
  return [{ token: "sample" }]
}

export default function Page() {
  return <Suspense fallback={<div className="wrap py-8">Loading&hellip;</div>}><UnsubscribeClient /></Suspense>
}
