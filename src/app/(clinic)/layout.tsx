import type { ReactNode } from "react"
import { ClockStrip } from "@/components/clock-strip"
import { DemoProvider } from "@/lib/demo"

export default function ClinicLayout({ children }: { children: ReactNode }) {
  return (
    <DemoProvider>
      <div className="sample-bar">
        <p className="wrap py-2 text-[0.95rem]">
          <strong>Sample clinic.</strong> Cedar Wren Animal Hospital in Allandale, Austin is fictional, and so are its 600 clients and their pets. Messages go to an on-screen outbox, and the booking page is a sandbox: nothing is sent and no appointment is made.
        </p>
      </div>
      <ClockStrip />
      {children}
    </DemoProvider>
  )
}
