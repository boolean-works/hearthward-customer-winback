"use client"

import { Button } from "flowbite-react"
import Link from "next/link"
import type { ReactNode } from "react"

/** A Flowbite button that is a Next link, usable from server components. */
export function LinkButton({ href, size, color, children }: { href: string; size?: "sm" | "md" | "lg"; color?: "default" | "light"; children: ReactNode }) {
  return <Button as={Link} href={href} size={size} color={color}>{children}</Button>
}
