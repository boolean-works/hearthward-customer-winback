"use client"

import { Navbar, NavbarBrand, NavbarCollapse, NavbarLink, NavbarToggle } from "flowbite-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Suspense } from "react"
import { BrandMark } from "./brand"

const NAV = [
  { href: "/demo", label: "Demo clinic" },
  { href: "/campaigns", label: "Campaigns" },
  { href: "/clients", label: "Clients" },
  { href: "/consent", label: "Consent ledger" },
  { href: "/import", label: "Import" },
  { href: "/results", label: "Results" },
  { href: "/how-it-works", label: "How it works" },
]

const collapse = { base: "w-full lg:block lg:w-auto", list: "mt-3 flex flex-col lg:mt-0 lg:flex-row lg:gap-1 lg:text-[0.94rem] font-semibold" }
const link = {
  base: "flex min-h-11 items-center rounded-lg px-3",
  active: { on: "bg-primary-50 text-primary-800 lg:bg-primary-50", off: "text-ink hover:bg-primary-50 hover:text-primary-800" },
}

function Links({ current }: { current?: string }) {
  return NAV.map((n) => (
    <NavbarLink key={n.href} as={Link} href={n.href} active={current === n.href} aria-current={current === n.href ? "page" : undefined} theme={link} applyTheme={{ base: "replace", active: { on: "replace", off: "replace" } }}>
      {n.label}
    </NavbarLink>
  ))
}
function CurrentLinks() {
  const path = usePathname()
  return <Links current={path} />
}

/** The highlighted link needs the path, which is only known per request, so it sits in its own Suspense boundary. */
export function Header() {
  return (
    <header className="border-b border-line bg-white">
      <Navbar fluid className="wrap bg-white px-[1.1rem] py-2 sm:px-[1.1rem]" theme={{ root: { inner: { base: "mx-auto flex flex-wrap items-center justify-between" } } }}>
        <NavbarBrand as={Link} href="/" aria-label="Hearthward home" className="min-h-11 gap-2.5">
          <BrandMark />
          <span className="serif text-[1.3rem] font-semibold text-ink">Hearthward</span>
        </NavbarBrand>
        <NavbarToggle className="min-h-11 min-w-11 justify-center text-ink lg:hidden" theme={{ base: "inline-flex items-center rounded-lg p-2 text-sm hover:bg-primary-50 focus:outline-none focus:ring-2 focus:ring-primary-200" }} applyTheme={{ base: "replace" }} barIcon={MenuIcon} />
        <NavbarCollapse theme={collapse} applyTheme={{ base: "replace", list: "replace" }}>
          <Suspense fallback={<Links />}><CurrentLinks /></Suspense>
        </NavbarCollapse>
      </Navbar>
    </header>
  )
}

function MenuIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true" {...props}>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  )
}

export function Footer() {
  return (
    <footer className="site-foot mt-14 border-t border-line bg-white">
      <div className="wrap py-7 text-[0.95rem] text-muted">
        <p className="mb-1.5">Hearthward is a Boolean Works product · <a href="https://booleanworks.com">booleanworks.com</a></p>
        <p>Business details shown are sample content. Cedar Wren Animal Hospital, its clients and their pets are fictional, and every phone number and email address is from a range reserved for fiction.</p>
      </div>
    </footer>
  )
}
