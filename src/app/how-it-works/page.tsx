import type { Metadata } from "next"
import Link from "next/link"
import { ENVELOPE, FREQUENCY_DAYS } from "@/engine/clinic"
import { ATTRIBUTION_DAYS, RECALL_GAP_DAYS } from "@/engine/engine"
import { SOURCES } from "@/content/sources"
import { CHECKED } from "@/lib/site"

export const metadata: Metadata = { title: "How it works", description: "The consent, channel, timing and opt-out rules Hearthward enforces, the laws behind them with sources, the adapters for a real deployment, and the limits." }

export default function Page() {
  return (
    <div className="wrap prose-hw max-w-4xl py-8">
      <p className="kicker mb-2">How it works</p>
      <h1 className="mb-4">The rules Hearthward won&rsquo;t break</h1>
      <p className="mb-8 text-[1.05rem] text-muted">Every rule below is enforced in the engine and covered by tests. Sources were checked on {CHECKED}. This is how the product is designed, not legal advice; a clinic should confirm its own position with its lawyer.</p>

      <section className="mb-8 space-y-3">
        <h2>1. Consent decides the channel</h2>
        <ul className="list-disc space-y-1.5 pl-5">
          <li><strong>Texts</strong> go only to clients with signed, written consent on file (an e-signature counts). The wording has to authorise marketing texts sent with automated technology and say consent isn&rsquo;t a condition of buying anything. Recall reminders encourage a purchase, and vets aren&rsquo;t covered by the TCPA&rsquo;s health-care exemption, so Hearthward treats every recall and win-back text as marketing.</li>
          <li><strong>Email</strong> goes only to clients with an opt-in or a soft opt-in on file. US law (CAN-SPAM) only requires an opt-out, but Hearthward holds email to the UK standard so the same ledger works on both sides of the Atlantic.</li>
          <li>A bare &ldquo;yes&rdquo; in an import, with no date or wording, is not recorded as consent. The importer says how many it skipped.</li>
          <li>Consent is checked when a campaign launches and again at the moment each message sends.</li>
        </ul>
      </section>

      <section className="mb-8 space-y-3">
        <h2>2. Opt-outs work the moment they arrive</h2>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>The reply words stop, quit, end, revoke, opt out, cancel and unsubscribe (and plain requests like &ldquo;please stop texting me&rdquo;) revoke text consent at once, cancel any queued texts, and send one confirmation with no marketing in it. The law allows up to ten business days; Hearthward applies them immediately.</li>
          <li>Every text ends with &ldquo;Reply STOP to opt out.&rdquo; Every email carries an unsubscribe link that works with one click and never expires.</li>
          <li>Replies that aren&rsquo;t opt-outs (&ldquo;Can we stop by Saturday?&rdquo;) are logged for staff, not guessed at.</li>
        </ul>
      </section>

      <section className="mb-8 space-y-3">
        <h2>3. Timing and pacing</h2>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Messages wait for the recipient&rsquo;s own local window, never outside {ENVELOPE.from}am to {ENVELOPE.to - 12}pm. That sits inside the federal 8am to 9pm and the Texas 9am to 9pm (noon on Sundays). Sundays are off unless a campaign switches them on, and then sending starts at noon.</li>
          <li>No client gets more than one message every {FREQUENCY_DAYS} days, across all campaigns, and the same recall rule won&rsquo;t remind anyone twice within {RECALL_GAP_DAYS} days.</li>
          <li>Clients lapsed more than 18 months fall outside the do-not-call exemption for existing customers. Hearthward needs written consent for every text anyway, so the win-back rule doesn&rsquo;t depend on that exemption.</li>
        </ul>
      </section>

      <section className="mb-8 space-y-3">
        <h2>4. Templates are checked before they save</h2>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Texts must name the clinic and include the STOP line.</li>
          <li>Emails must include the advertisement notice, a postal address and the unsubscribe link, and can&rsquo;t open with a fake &ldquo;RE:&rdquo; or &ldquo;FW:&rdquo;. The sample clinic is fictional, so its postal address shows as a labelled placeholder.</li>
          <li>Every campaign shows a full preview first: who gets a text, who gets an email, when in their timezone, and who is held back and why.</li>
        </ul>
      </section>

      <section className="mb-8 space-y-3">
        <h2>5. Results you can trace</h2>
        <p>Each message carries its own booking link. A booking counts for a campaign only through that link and within {ATTRIBUTION_DAYS} days of sending, so results are a floor: phone bookings after a reminder aren&rsquo;t claimed. The demo&rsquo;s booking page is a sandbox; a real clinic would connect its booking system there.</p>
      </section>

      <section className="mb-8 space-y-3">
        <h2>6. For a real deployment</h2>
        <ul className="list-disc space-y-1.5 pl-5">
          <li><strong>Twilio</strong> for texts and <strong>Resend</strong> for email, each switched on only by its own keys. Sending needs an admin token, and only numbers and addresses on a verified list can receive anything. Not yet tested against live accounts.</li>
          <li>An inbound text webhook that checks Twilio&rsquo;s signature and recognises opt-out words. The demo has no database, so a deployment has to store the result in its own ledger.</li>
          <li>US texting also needs A2P 10DLC brand and campaign registration with the carriers before any volume goes out.</li>
        </ul>
      </section>

      <section className="mb-8 space-y-3">
        <h2>Limits</h2>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>The demo keeps everything in your browser. There&rsquo;s no shared database, no login and no booking-system integration.</li>
          <li>The sample bookings come from assumed response rates; see <Link href="/results">Results</Link> for the method.</li>
          <li>US public holidays aren&rsquo;t excluded from send windows yet.</li>
        </ul>
      </section>

      <section className="space-y-4" aria-labelledby="sources-h">
        <h2 id="sources-h">Sources</h2>
        <ol className="space-y-4">
          {SOURCES.map((s) => (
            <li key={s.id} className="card p-4">
              <a href={s.url} className="font-semibold">{s.title}</a>
              <p className="mt-1">{s.says}</p>
              {s.note && <p className="mt-1 text-sm text-muted">{s.note}</p>}
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
