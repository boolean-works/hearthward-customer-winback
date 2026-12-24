"use client"

import { createTheme, ThemeProvider } from "flowbite-react"
import type { ReactNode } from "react"

/** Flowbite's light theme with Hearthward's sizes: every button at least 44px tall. Colours come from --primary-* in globals.css. */
const theme = createTheme({
  button: { size: { xs: "h-11 px-3 text-sm", sm: "h-11 px-3.5 text-sm", md: "h-11 px-5 text-sm", lg: "h-12 px-5 text-base" } },
  badge: { root: { base: "flex h-fit w-fit items-center gap-1 font-semibold" } },
})

export function Providers({ children }: { children: ReactNode }) {
  return <ThemeProvider theme={theme}>{children}</ThemeProvider>
}
