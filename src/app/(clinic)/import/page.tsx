import type { Metadata } from "next"
import { ImportClient } from "./import-client"

export const metadata: Metadata = { title: "Import", description: "Import past clients and pets from a CSV export: map the columns, see every rejected row with its reason, and import only what passes. The file is read in your browser and never uploaded." }

export default function Page() {
  return <ImportClient />
}
