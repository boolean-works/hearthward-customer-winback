import { timeLabel, tzLabel, whenLabel } from "@/engine/time"
import { CLINIC } from "@/engine/clinic"

/** +15125550101 → (512) 555-0101 */
export const phone = (e164?: string) => (e164 && /^\+1\d{10}$/.test(e164) ? `(${e164.slice(2, 5)}) ${e164.slice(5, 8)}-${e164.slice(8)}` : e164 ?? "")
/** Clinic time, plus the recipient's own time when they live elsewhere. */
export const sendLabel = (t: number, tz: string) => (tz === CLINIC.tz ? whenLabel(t) : `${whenLabel(t)} Austin (${timeLabel(t, tz)} ${tzLabel(tz)})`)
export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`
