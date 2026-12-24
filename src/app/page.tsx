import { LinkButton } from "@/components/link-button"
import type { Metadata } from "next"
import Link from "next/link"
import { CLINIC } from "@/engine/clinic"
import { RATES } from "@/engine/seed"
import { pct, usd } from "@/engine/stats"
import { sample } from "@/lib/sample"

export const metadata: Metadata = { alternates: { canonical: "/" } }

const FEATURES = [
  { h: "Import past clients from any export", p: "Map the CSV's columns to Hearthward's fields. Every row that fails is listed with its reason; nothing is dropped quietly. The file is read in the browser." },
  { h: "Recall rules on due dates", p: "Rabies due in 30 days, core vaccines overdue, no visit in 18 months. Each rule is a live segment, recalculated as dates pass and bookings come in." },
  { h: "A consent ledger per client", p: "Channel, source, time and the exact wording for every consent and every opt-out. The newest line decides, and lines are never edited." },
  { h: "Channel rules that can't be skipped", p: "Texts only with signed written consent. Email only with an opt-in or soft opt-in. Consent is checked at launch and again the moment each message sends." },
  { h: "Send windows in the client's own time", p: "10am in Austin is 9am in Denver. Every message waits for its recipient's local window, inside 9am to 8pm, Sundays off by default." },
  { h: "STOP that works on arrival", p: "A STOP reply or an unsubscribe click revokes consent at once, cancels anything still queued, and sends one plain confirmation." },
]

export default function Home() {
  const { t } = sample()
  const held = (t.skipReasons.no_consent ?? 0) + (t.skipReasons.revoked ?? 0)
  return (
    <>
      <section className="border-b border-line bg-white">
        <div className="wrap grid gap-10 py-12 lg:grid-cols-[1.25fr_1fr] lg:py-16">
          <div>
            <p className="kicker mb-3">Past-client win-back · for clinics and local services</p>
            <h1 className="mb-4">Bring past clients back, with consent on file for every message.</h1>
            <p className="mb-6 max-w-[60ch] text-[1.1rem] text-muted">Hearthward sends recall reminders and &ldquo;we miss you&rdquo; campaigns to people who already know you, and only to people who said yes. Bookings come back through each message&rsquo;s own link, so you can see which campaign earned them.</p>
            <div className="flex flex-wrap gap-3">
              <LinkButton href="/demo" size="lg">Open the demo clinic</LinkButton>
              <LinkButton href="/how-it-works" size="lg" color="light">How it works</LinkButton>
            </div>
          </div>
          <div className="card self-start bg-paper p-5">
            <p className="kicker mb-3">Eight-week sample run · {CLINIC.name}</p>
            <dl className="grid grid-cols-2 gap-4">
              <div><dt className="text-sm font-semibold">Bookings through reminder links</dt><dd className="stat">{t.bookings}</dd></div>
              <div><dt className="text-sm font-semibold">Booked at list price</dt><dd className="stat">{usd(t.value)}</dd></div>
              <div><dt className="text-sm font-semibold">Messages sent</dt><dd className="stat">{t.sent}</dd></div>
              <div><dt className="text-sm font-semibold">Held back: no consent, or opted out</dt><dd className="stat">{held}</dd></div>
            </dl>
            <p className="mt-4 text-sm text-muted">Measured by running Hearthward&rsquo;s engine over 600 sample clients for eight weeks. Consent checks, pacing and attribution are real code; whether a client opens a link or books is a seeded random draw ({pct(RATES.smsClick)} of texts opened, {pct(RATES.bookAfterClick)} of those booked), so treat the bookings as a worked example, not a forecast. <Link href="/results">Full method</Link>.</p>
          </div>
        </div>
      </section>
      <section className="wrap py-12">
        <h2 className="mb-6">What it does</h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => <div key={f.h} className="card p-5"><h3 className="mb-2">{f.h}</h3><p className="text-muted">{f.p}</p></div>)}
        </div>
      </section>
      <section className="wrap pb-4">
        <div className="card grid gap-6 p-6 md:grid-cols-2">
          <div>
            <h2 className="mb-3">Built around the rules</h2>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>TCPA: written consent for marketing texts, opt-out words in every text, a confirmation within five minutes.</li>
              <li>Texas: sending hours that fit both the federal and Texas windows.</li>
              <li>CAN-SPAM: ad notice, postal address and an unsubscribe in every email.</li>
              <li>UK PECR notes for clinics on the other side of the Atlantic.</li>
            </ul>
            <p className="mt-3 text-sm text-muted">Sources checked 24 December 2026, listed on <Link href="/how-it-works">How it works</Link>. This is product design, not legal advice.</p>
          </div>
          <div>
            <h2 className="mb-3">What&rsquo;s real here</h2>
            <p className="mb-2">The engine, the importer, the consent checks and the tests are the product. The clinic, its clients and their pets are fictional, every number is from a range reserved for fiction, and nothing in the demo sends a real message or books a real appointment.</p>
            <p className="text-muted">Twilio and Resend adapters exist for a real deployment and switch on only with their own keys; they haven&rsquo;t been tested against live accounts.</p>
          </div>
        </div>
      </section>
    </>
  )
}
