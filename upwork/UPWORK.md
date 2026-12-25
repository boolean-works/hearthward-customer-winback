# Hearthward: Upwork portfolio entry

## Project title (≤70)
Hearthward: Vet Clinic Reminder and Win-back Texts with Consent Ledger

## Your role (≤100)
Designed and built it end to end: CSV import, consent ledger, send rules, campaigns, results

## Project description (≤600)
Reminder and win-back campaigns for a vet clinic. Import the practice software's CSV, and Hearthward texts or emails each client when rabies, core vaccines or a wellness visit fall due, or after 18 months away. A client is only texted with written consent on the ledger, inside 10am to 6pm in their own timezone, and at most once a week. STOP revokes consent and cancels what's queued. Bookings count only through the message's own link within 30 days. Next.js 16, Flowbite React, Twilio and Resend adapters, 23 unit and 32 Playwright tests.

## Skills (5)
1. Next.js
2. TypeScript
3. Twilio
4. SMS Marketing
5. Automation

## Shorter description (≤300)
Vaccine reminder and win-back texts and emails for a vet clinic. It sends only with consent on record, at 10am in each client's own timezone, and at most once a week. STOP is honoured on the spot. Every booking is traced back to the message that earned it.

## Links
- Live: https://hearthward-customer-winback.vercel.app
- Code: https://github.com/boolean-works/hearthward-customer-winback

## Images (1600×1200, upload in this order)
1. `01-cover.png`: headline, the queued rabies reminders and the results
2. `02-preview.png`: the win-back preview, with who gets it and who is held back and why
3. `03-stop.png`: a client replies STOP and gets the confirmation; their queued text is cancelled
4. `04-ledger.png`: the consent ledger, with source, wording and date on every line
5. `05-import.png`: the CSV import rejecting bad rows with reasons
6. `06-mobile.png`: the outbox, the preview and the ledger on a phone
7. `07-results.png`: bookings through links, booked value at list price, messages sent, and how many were held back by consent or pacing

Note: Cedar Wren Animal Hospital is a fictional sample clinic, not a client. Its 600 clients and their pets are generated. The results come from a simulated history (scripted clients making seeded random choices) run through the real engine, and every page says so. Nothing is sent: messages go to an on-screen outbox.
