import type { Metadata } from "next"
import { ClientsClient } from "./clients-client"

export const metadata: Metadata = { title: "Clients", description: "600 fictional clients and their pets: due dates, segments, consent per channel, and every message they've been sent. Record consent with its exact wording, or an opt-out by phone." }

export default function Page() {
  return <ClientsClient />
}
