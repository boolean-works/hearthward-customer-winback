import type { Metadata } from "next"
import { CampaignsClient } from "./campaigns-client"

export const metadata: Metadata = { title: "Campaigns", description: "Recall rules on due dates, segments, a message builder that checks for STOP lines and unsubscribe links, and a preview of exactly who gets what, when, before anything launches." }

export default function Page() {
  return <CampaignsClient />
}
