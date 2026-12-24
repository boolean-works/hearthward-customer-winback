import type { Metadata } from "next"
import { ResultsClient } from "./results-client"

export const metadata: Metadata = { title: "Results", description: "Bookings credited to each campaign through its own link, booked value at list price, messages sent, and every message held back by consent or pacing rules. Simulated sample data, labelled as such." }

export default function Page() {
  return <ResultsClient />
}
