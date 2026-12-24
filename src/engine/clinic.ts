import { CLINIC_TZ, fromLocal } from "./time"
import type { DueKind, Rule, Window } from "./types"

/** Fictional sample business. Prices in USD. */
export const CLINIC = {
  name: "Cedar Wren Animal Hospital",
  short: "Cedar Wren",
  area: "Allandale",
  city: "Austin",
  state: "TX",
  tz: CLINIC_TZ,
  phone: "(512) 555-0100",
  email: "frontdesk@example.com",
  /** CAN-SPAM needs a valid postal address in every commercial email. The sample clinic has none, so the demo says so. */
  postal: "[Clinic postal address here: the sample clinic is fictional]",
}

export const DUE_LABEL: Record<DueKind, string> = { rabies: "rabies vaccine", core: "core vaccines", wellness: "annual wellness exam", dental: "dental check" }

/** Sample list prices. Results show booked value at these prices, not revenue. */
export const SERVICES = [
  { id: "wellness", label: "Wellness exam", price: 72 },
  { id: "rabies", label: "Rabies vaccine", price: 32 },
  { id: "core", label: "Core vaccines (DHPP / FVRCP)", price: 38 },
  { id: "dental", label: "Dental check", price: 65 },
  { id: "exam_vaccines", label: "Exam + vaccines", price: 142 },
] as const

export const DEFAULT_RULES: Rule[] = [
  { id: "rabies-30", name: "Rabies due in the next 30 days", kind: "due", due: "rabies", fromDays: 0, toDays: 30 },
  { id: "core-overdue", name: "Core vaccines overdue (up to 90 days)", kind: "due", due: "core", fromDays: -90, toDays: -1 },
  { id: "wellness-due", name: "Wellness exam due within 21 days or overdue", kind: "due", due: "wellness", fromDays: -60, toDays: 21 },
  { id: "lapsed-18", name: "We miss you: no visit in 18 months", kind: "lapsed", fromDays: 0, toDays: 0, lapsedMonths: 18 },
]

/**
 * Sending hours, in the recipient's local time. The federal rule (47 CFR 64.1200(c)(1)) allows 8am to 9pm; Texas
 * (Bus. & Com. Code 301.051) allows 9am to 9pm Monday to Saturday and noon to 9pm on Sunday. Hearthward keeps every
 * window inside 9am to 8pm, with Sundays off unless switched on, and then from noon.
 */
export const ENVELOPE = { from: 9, to: 20 }
export const DEFAULT_WINDOW: Window = { from: 10, to: 18, sunday: false }
/** One message per contact per week, across all campaigns. */
export const FREQUENCY_DAYS = 7

/** The demo clock starts here: Monday 1 March 2027, 8:00am in Austin. Eight weeks of sample history come before it. */
export const DEMO_START = fromLocal(2027, 3, 1, 8, 0)
