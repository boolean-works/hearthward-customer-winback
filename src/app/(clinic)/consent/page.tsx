import type { Metadata } from "next"
import { ConsentClient } from "./consent-client"

export const metadata: Metadata = { title: "Consent ledger", description: "Every consent and opt-out, per contact and channel: where it was given, when, and the exact wording. The latest line decides who can be messaged." }

export default function Page() {
  return <ConsentClient />
}
