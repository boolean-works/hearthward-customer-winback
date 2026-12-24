/**
 * Wall-clock time in any IANA timezone. Recipients can live outside the clinic's timezone, and every send window is
 * worked out in the recipient's own local time. Offsets (and DST) come from Intl, cached by minute per timezone.
 */
export const CLINIC_TZ = "America/Chicago"

export interface Local { y: number; m: number; d: number; h: number; min: number; dow: number }

const DOW: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }
const fmts = new Map<string, Intl.DateTimeFormat>()
const fmt = (tz: string) => {
  let f = fmts.get(tz)
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", weekday: "short" })
    fmts.set(tz, f)
  }
  return f
}
const localCache = new Map<string, Local>()
const instantCache = new Map<string, number>()

export function toLocal(date: Date | number, tz = CLINIC_TZ): Local {
  const minute = Math.floor(+date / 60_000)
  const key = `${tz}|${minute}`
  const hit = localCache.get(key)
  if (hit) return { ...hit }
  const p = Object.fromEntries(fmt(tz).formatToParts(new Date(minute * 60_000)).map((x) => [x.type, x.value]))
  const l = { y: +p.year, m: +p.month, d: +p.day, h: +p.hour % 24, min: +p.minute, dow: DOW[p.weekday] }
  if (localCache.size > 80_000) localCache.clear()
  localCache.set(key, l)
  return { ...l }
}

function offsetMs(t: number, tz: string) {
  const l = toLocal(t, tz)
  return Date.UTC(l.y, l.m - 1, l.d, l.h, l.min) - Math.floor(t / 60_000) * 60_000
}

/** Wall-clock time in `tz` → instant. */
export function fromLocal(y: number, m: number, d: number, h = 0, min = 0, tz = CLINIC_TZ): number {
  const guess = Date.UTC(y, m - 1, d, h, min)
  const key = `${tz}|${guess}`
  const hit = instantCache.get(key)
  if (hit !== undefined) return hit
  let t = guess - offsetMs(guess, tz)
  const again = guess - offsetMs(t, tz)
  if (again !== t) t = again
  if (instantCache.size > 80_000) instantCache.clear()
  instantCache.set(key, t)
  return t
}

export const HOUR = 3_600_000
export const MIN = 60_000
export const DAY = 86_400_000

export const dateKey = (l: Pick<Local, "y" | "m" | "d">) => `${l.y}-${String(l.m).padStart(2, "0")}-${String(l.d).padStart(2, "0")}`
export const dayStart = (t: number, tz = CLINIC_TZ) => { const l = toLocal(t, tz); return fromLocal(l.y, l.m, l.d, 0, 0, tz) }
export const addLocalDays = (t: number, n: number, tz = CLINIC_TZ) => { const l = toLocal(t, tz); return fromLocal(l.y, l.m, l.d + n, l.h, l.min, tz) }
/** Calendar date (noon in the clinic's timezone) for "due" dates, so they never slip a day across DST. */
export const dateOnly = (y: number, m: number, d: number) => fromLocal(y, m, d, 12, 0)
export const daysBetween = (a: number, b: number) => Math.round((dayStart(b) - dayStart(a)) / DAY)

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

export function timeLabel(t: number, tz = CLINIC_TZ) {
  const l = toLocal(t, tz)
  const h = l.h % 12 === 0 ? 12 : l.h % 12
  return `${h}:${String(l.min).padStart(2, "0")}${l.h >= 12 ? "pm" : "am"}`
}
/** "Tue Feb 2" */
export const dayLabel = (t: number, tz = CLINIC_TZ) => { const l = toLocal(t, tz); return `${DAYS[l.dow]} ${MONTHS[l.m - 1]} ${l.d}` }
/** "Feb 2, 2027" */
export const dateLabel = (t: number, tz = CLINIC_TZ) => { const l = toLocal(t, tz); return `${MONTHS[l.m - 1]} ${l.d}, ${l.y}` }
/** "Feb 2, 2027, 10:30am" */
export const stampLabel = (t: number, tz = CLINIC_TZ) => `${dateLabel(t, tz)}, ${timeLabel(t, tz)}`
/** "Tue Feb 2, 10:30am" */
export const whenLabel = (t: number, tz = CLINIC_TZ) => `${dayLabel(t, tz)}, ${timeLabel(t, tz)}`
export const TZ_SHORT: Record<string, string> = { "America/Chicago": "Central", "America/New_York": "Eastern", "America/Denver": "Mountain", "America/Phoenix": "Arizona", "America/Los_Angeles": "Pacific" }
export const tzLabel = (tz: string) => TZ_SHORT[tz] ?? tz
