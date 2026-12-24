import type { Metadata, Viewport } from "next"
import { DM_Mono, Literata, Mulish } from "next/font/google"
import { ThemeInit } from "../../.flowbite-react/init"
import { Footer, Header } from "@/components/chrome"
import { Providers } from "@/components/providers"
import { SITE } from "@/lib/site"
import "./globals.css"

const literata = Literata({ subsets: ["latin"], variable: "--font-literata", display: "swap", weight: ["600", "700"] })
const mulish = Mulish({ subsets: ["latin"], variable: "--font-mulish", display: "swap" })
const mono = DM_Mono({ subsets: ["latin"], variable: "--font-dm-mono", display: "swap", weight: ["400", "500"] })

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "Hearthward · Win back past clients, with consent on file", template: "%s · Hearthward" },
  description: "Recall reminders and \"we miss you\" campaigns for clinics and local services: CSV import with validation, a per-contact consent ledger, SMS only with written consent, send windows in each client's own timezone, and STOP that works the moment it arrives.",
  openGraph: { type: "website", siteName: "Hearthward", images: ["/og.png"] },
  icons: { icon: "/icon.svg" },
}

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#1b5746" }

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-US" className={`${literata.variable} ${mulish.variable} ${mono.variable}`}>
      <body>
        <ThemeInit />
        <a href="#main" className="skip">Skip to content</a>
        <Providers>
          <Header />
          <main id="main">{children}</main>
          <Footer />
        </Providers>
      </body>
    </html>
  )
}
