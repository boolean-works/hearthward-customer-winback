import { fold } from "@/engine/engine"
import { seed, type Seed } from "@/engine/seed"
import { totals, type Totals } from "@/engine/stats"
import type { State } from "@/engine/engine"

/** The sample run and its totals, computed once per server instance (and at build for static pages). */
let cached: { sd: Seed; s: State; t: Totals } | null = null
export function sample() {
  if (!cached) {
    const sd = seed()
    const s = fold(sd.events)
    // Everything launched before the demo opens, the same set the Results page starts from.
    cached = { sd, s, t: totals(s) }
  }
  return cached
}
