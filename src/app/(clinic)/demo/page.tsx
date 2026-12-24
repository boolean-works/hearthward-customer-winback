import type { Metadata } from "next"
import { DemoClient } from "./demo-client"

export const metadata: Metadata = { title: "Demo clinic", description: "A fictional Austin vet clinic on a Monday morning: rabies reminders queued for 10am in each client's own timezone. Send them, reply STOP as a client, book through a link." }

export default function Page() {
  return <DemoClient />
}
