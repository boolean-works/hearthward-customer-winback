# Hearthward: past-client win-back

Recall reminders and "we miss you" campaigns for clinics and local services, sent only to people who said yes. Texts go only with signed written consent, and email only with an opt-in or soft opt-in. Every message waits for its send window in the client's own timezone, and a STOP reply takes effect the moment it arrives. Bookings come back through each message's own link, so you can see which campaign earned them.

**Live demo:** https://hearthward-customer-winback.vercel.app

![Hearthward: campaign preview and outbox](screenshots/cover.png)

> **Sample content.**
> - Cedar Wren Animal Hospital in Allandale, Austin is fictional, and so are its 600 clients and their pets.
> - Every phone number is in the 555-0100 to 555-0199 range reserved for fiction, and every email address is @example.com.
> - The results come from a simulated run through the real engine, and the page says so. They are not client results.

## Who it's for and what it gets them

**Who:** vet clinics, dentists, physios, salons and auto shops. Any business whose easiest bookings come from people who've been in before.

**What it gets them:** bookings from past clients, without the legal risk of texting people who never agreed to it.

**The sample run** (eight weeks, 600 generated clients):
- 362 messages sent: 150 texts and 212 emails.
- 38 bookings through reminder links, worth $3,622 at the sample clinic's list prices.
- 133 would-be messages held back because there was no consent on file or the client had opted out.
- 7 opt-outs, each applied the moment it arrived.

The consent and pacing numbers come from the product's own rules. The bookings depend on assumed response rates (see [How the numbers were made](#how-the-numbers-were-made)). Treat them as a worked example of how bookings are counted and credited, not as a forecast.

## Try it

1. Open [the demo clinic](https://hearthward-customer-winback.vercel.app/demo). It's 8am on Monday 1 March 2027, and 19 rabies reminders are queued.
2. Press **Next send**. Each reminder waits for 10am in its client's own timezone:
   - New York goes first (9am in Austin).
   - Austin's batch goes at 10am.
   - Denver follows at 11am, then Los Angeles at noon.
3. In the outbox, press **Reply STOP** as a client. Three things happen straight away:
   - their text consent is revoked in the [consent ledger](https://hearthward-customer-winback.vercel.app/consent);
   - any texts still queued for them are cancelled;
   - one confirmation text goes back.
4. Open a booking link and book on the sandbox page. The booking is credited to its campaign on [Results](https://hearthward-customer-winback.vercel.app/results).
5. On [Campaigns](https://hearthward-customer-winback.vercel.app/campaigns), check the preview of the drafted "We miss you" win-back, then launch it.
6. On [Import](https://hearthward-customer-winback.vercel.app/import), load the sample CSV. It has 18 rows (6 broken on purpose), and its headers don't match Hearthward's field names.

Everything runs in the browser and is saved in localStorage. **Reset the demo** on the demo page puts it back.

## How it works

- **Import**
  - Parses CSV to RFC 4180: quotes, embedded commas and newlines, CRLF line endings and a BOM.
  - Matches columns automatically from common header names. You can override any match.
  - Validates names, US 10-digit phone numbers, emails, timezones, species and dates.
  - Merges rows that belong to the same client.
  - Lists every rejected row with its reason, before and after import.
  - Doesn't treat a bare "yes" in an SMS-consent column (no date, no wording) as consent, and says how many it skipped.
- **Recall rules and segments**
  - A rule is either a due-date window (rabies due in the next 30 days, core vaccines up to 90 days overdue) or time since the last visit (18 months).
  - Each rule is a live segment as of the demo clock.
  - A booked visit moves the due dates it covers forward a year.
- **Consent ledger**
  - One line per consent or opt-out: channel, status, basis, source, timestamp and the exact wording.
  - Lines are never edited. The newest line for a contact and channel decides.
- **Channel rules**
  - SMS needs `express_written` consent and a mobile number.
  - Email needs `opt_in` or `soft_opt_in` and an address.
  - A campaign can be text first with email as fallback, text only, or email only.
  - Consent is checked at launch and again at the moment each message sends.
- **Pacing**
  - No client gets more than one message every 7 days, across all campaigns.
  - The same rule won't remind anyone twice within 21 days.
  - Skipped clients are counted by reason.
- **Send windows**
  - Each campaign has a window, by default 10am to 6pm with no Sundays.
  - Windows always stay inside 9am to 8pm in the recipient's own timezone.
  - If Sundays are on, sending starts at noon.
  - Daylight saving time is handled through `Intl`.
- **Campaign preview**
  - Lists who gets a text, who gets an email, each send time in the client's timezone, and who is held back and why.
  - Shows a rendered sample of each message.
  - Launching freezes these decisions.
- **Opt-outs**
  - These replies revoke text consent at once and cancel queued texts:
    - stop, quit, end, revoke, opt out, cancel and unsubscribe;
    - plain requests like "please stop texting me".
  - One confirmation text goes back, with no marketing in it.
  - Other replies are logged for staff, not guessed at.
  - Email unsubscribe links work in one click and never expire. Opening the page changes nothing, so link scanners can't unsubscribe anyone.
- **Results**
  - A booking counts for a campaign only if it was made through that message's own link within 30 days of sending, so phone bookings aren't claimed.
  - Value is at list price, not revenue.

The engine is an event log. `fold(events)` rebuilds the state, and each command either returns new events or throws a `RuleError`. The browser demo stores the visitor's events on top of the seeded history.

## Run it

```bash
pnpm install
pnpm dev                  # http://localhost:3000
pnpm typecheck && pnpm lint
pnpm test:unit
pnpm build && pnpm test:e2e
BASE_URL=https://hearthward-customer-winback.vercel.app pnpm test:e2e   # against the live site
BASE_URL=https://hearthward-customer-winback.vercel.app pnpm shots      # screenshots and Upwork images
```

**Stack**
- Next.js 16 (App Router, Cache Components) with React 19
- TypeScript (strict) and zod
- Tailwind CSS v4 with **Flowbite React** 0.12
- Playwright with axe-core
- pnpm, deployed on Vercel

## Environment variables

The demo needs none.

| Variable | What it turns on |
|---|---|
| `HEARTHWARD_ADMIN_TOKEN` | Required, as a Bearer token, by `/api/send`: the only route that can reach a real person |
| `HEARTHWARD_VERIFIED_RECIPIENTS` | Comma-separated numbers and emails allowed to receive messages. Nothing else can |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, plus `TWILIO_FROM` or `TWILIO_MESSAGING_SERVICE_SID` | Texts through `/api/send` |
| `TWILIO_AUTH_TOKEN` (on its own) | The inbound webhook `/api/twilio/inbound` and its signature check |
| `HEARTHWARD_INBOUND_URL` | The exact public URL Twilio calls, if it differs from the request URL behind a proxy |
| `RESEND_API_KEY`, `HEARTHWARD_EMAIL_FROM` | Email through `/api/send`, with `List-Unsubscribe` and `List-Unsubscribe-Post` headers (RFC 8058) |

`/api/health` reports which adapters are on. It returns only true or false, never a value.

## Adapters

| Adapter | Status |
|---|---|
| Twilio SMS (`/api/send`) | Built, **unverified**: not tested against a live account. Needs a Twilio account and, for US traffic, A2P 10DLC brand and campaign registration |
| Twilio inbound webhook (`/api/twilio/inbound`) | Built, **unverified** against live Twilio traffic. The signature check is unit-tested against Twilio's documented example, and the expected value was confirmed with the official `twilio` package. It recognises opt-out wording, but the demo has no database, so a deployment must write the revocation to its own ledger |
| Resend email (`/api/send`) | Built, **unverified**: not tested against a live account |
| Booking system | Not built. The demo's booking page is a sandbox |
| Database | Not built. The demo keeps state in the browser |

## Guardrails

- **No message without consent.**
  - Consent is checked at launch and again at send.
  - A test replays the ledger independently and proves that none of the 362 sample messages went out without consent for its channel at that moment.
- **Every message has an opt-out.**
  - Texts must contain the clinic's name and "Reply STOP to opt out."
  - Emails must contain the advertisement notice, a postal address and the unsubscribe link, and can't open with a fake "RE:" or "FW:".
  - Campaigns that fail these checks won't save, and `/api/send` refuses message bodies without them.
- **Fictional contacts only.** In the demo, the importer and the engine refuse any phone number outside 555-0100 to 555-0199 and any email address not at example.com.
- **Public endpoints are rate-limited**, in memory, per instance.
- **Real sends need the admin token and a recipient on the verified list.**
- **The sample clinic has no real postal address.** Its emails show a labelled placeholder. A real clinic must put its own address in.

## US and UK rules (notes, not legal advice)

All sources were checked on 24 December 2026. They are listed with links on [How it works](https://hearthward-customer-winback.vercel.app/how-it-works).

### TCPA (47 CFR 64.1200)

- Marketing texts sent with automated technology need prior express written consent. That means a signed agreement (e-signatures count) that authorises the messages and says consent isn't a condition of purchase.
- Vets aren't HIPAA covered entities, so the health-care exemption doesn't apply. A reminder that a vaccine is due also encourages a purchase. For both reasons, Hearthward treats recall and win-back texts as marketing.
- The one-to-one consent rule was vacated (*Insurance Marketing Coalition v. FCC*, 11th Cir. 2025).
- Solicitations are allowed only between 8am and 9pm at the recipient's location.
- The do-not-call exemption for existing customers only covers purchases made in the previous 18 months. Hearthward needs written consent for every text anyway.

### FCC revocation rules (FCC 26-67, in force since 25 November 2026)

- Senders may designate the reply words stop, quit, end, revoke, opt out, cancel and unsubscribe, and must say so in each message.
- Opting out of a marketing text revokes consent for all marketing from that sender.
- Opt-outs must be honoured within ten business days at most. Hearthward applies them at once.
- A confirmation text within five minutes is allowed.

### Texas

- Business & Commerce Code 301.051 allows calls from 9am to 9pm Monday to Saturday and from noon to 9pm on Sunday.
  - Whether these hours cover texts is unsettled. Hearthward's 9am to 8pm envelope fits either way.
- SB 140 made texts count as telephone solicitation under chapter 302 from 1 September 2025.
  - Registration doesn't apply to a business soliciting its current or former customers under the same name for two years or more.
  - The state has said that consent-based text marketing is exempt.

### CAN-SPAM

- Commercial email needs an advertisement notice, a valid postal address and a working opt-out.
- Opt-outs must be honoured within ten business days, and the opt-out must keep working for 30 days.
- Recall and win-back emails are commercial. Confirmations of a booked appointment are transactional.

### UK PECR (for UK clinics)

- The soft opt-in covers existing customers for similar services, as long as they were offered an opt-out when their details were collected and in every message. It covers texts as well as email.
- Since 5 February 2026, under the Data (Use and Access) Act 2025, PECR fines can reach £17.5m or 4% of global turnover.
- The ICO became the Information Commission on 30 September 2026.

## Limits

- The demo works in one browser only: no database, no login, no shared state and no booking-system integration.
- The inbound STOP webhook only validates and classifies. A deployment needs a database to keep the revocation.
- US public holidays aren't excluded from send windows.
- The importer accepts US numbers only, and in the demo only the fictional range.
- The sample bookings come from assumed response rates. They show how bookings are counted, not what a real clinic would see.

## How the numbers were made

1. 597 clients and their pets are generated from a fixed seed. Three more are written in by hand: clients who moved to New York, Denver and Los Angeles.
2. All 600 are written out as a practice-software CSV export, with seven broken rows added.
3. The export goes through the real importer, which rejects those seven rows and gives a reason for each.
4. Eight weeks of campaigns then run through the real engine:
   - rabies reminders every Monday;
   - core vaccines every other Wednesday;
   - wellness exams monthly;
   - one win-back in January.

What clients do next is a seeded random draw at these assumed rates (`RATES` in `src/engine/seed.ts`):
- the link is opened for 30% of texts and 15% of emails;
- 55% of opened links lead to a booking;
- 3% of texts get a STOP and 1.2% of emails an unsubscribe;
- 3% of texts get an ordinary reply.

## Testing

### Unit tests: 23 passing

Run with `pnpm test:unit` (node:test via tsx). They cover:

- **Import**
  - CSV parsing and column matching
  - date and phone normalisation
  - validation: rejects with reasons, merged pets, consent without evidence refused
- **Consent and opt-outs**
  - channel rules, and the newest ledger line winning
  - opt-out wording, including replies that aren't opt-outs
  - staff-recorded consent needing a source and wording
- **Sending**
  - send windows in other timezones, on Sundays and across DST
  - template checks
  - launch decisions
  - the frequency cap and the recall gap
  - STOP cancelling queued texts
  - consent re-checked at the moment of sending
  - one-click unsubscribe
  - bookings credited only through the message's own link within 30 days
- **Adapters**
  - the Twilio signature check
- **The whole sample run**
  - it is deterministic
  - audit: every message had consent at the moment it was sent
  - audit: every message had an opt-out and went inside local sending hours
  - audit: no client was messaged twice within 7 days

### Playwright: 32 passing locally and 32 passing live

Run with `pnpm test:e2e`, on desktop and Pixel 7. Each public page loads, fits at mobile width, has 44px tap targets and passes axe-core (WCAG 2.2 AA plus structural rules). The flows tested are:

- reminders sending at 10am local time
- a STOP reply revoking consent and getting a confirmation
- previewing and launching the win-back
- the builder refusing a text without the STOP line
- a booking credited to its campaign
- one-click email unsubscribe
- the sample CSV import
- the API guards

Run against the live site with `BASE_URL=https://hearthward-customer-winback.vercel.app pnpm test:e2e`. On 24 December 2026 the first two live runs each had one failure:

- Vercel's CDN timed out serving a script and a font file to one of nine parallel browsers.
- One mobile run stalled while the separately loaded sample-data script was fetched.

Two changes fixed this. The sample data now ships with the page instead of loading separately, and live runs use 4 browsers instead of 9. The third live run passed 32 of 32.

### Lighthouse (mobile, live site, 24 December 2026)

| Page | Performance | Accessibility | Best practices | SEO |
| --- | --- | --- | --- | --- |
| / | 100 | 100 | 100 | 100 |
| /demo | 98 | 100 | 100 | 100 |
| /campaigns | 99 | 100 | 100 | 100 |
| /clients | 98 | 100 | 100 | 100 |
| /consent | 97 | 100 | 100 | 100 |
| /import | 98 | 100 | 100 | 100 |
| /results | 98 | 100 | 100 | 100 |
| /how-it-works | 100 | 100 | 100 | 100 |

Lighthouse 13.7.0, mobile emulation with default throttling. LCP was 1.0 s on every page and CLS was 0.

## Name check

"Homeward" was the working name, but it is taken in this space. Homeward, Inc. is an Austin company with a live software trademark, and there are Homeward pet adoption centres. **Hearthward** has no clash in the same market. A consumer home-maintenance app at hearthward.co uses the name, which is a different market.

---

Hearthward is a Boolean Works product · [booleanworks.com](https://booleanworks.com)
