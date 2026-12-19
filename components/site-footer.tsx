"use client"

import { usePathname } from "next/navigation"

import { BottomCorners } from "@/components/corners"
import { enterFooter } from "@/lib/layout"

/**
 * The bottom corners: the copyright alone. Privacy and Terms are linked from
 * About instead. The home has none: its shell sits on the bottom line.
 */
export function SiteFooter() {
  const home = usePathname() === "/"

  if (home) return null
  return <BottomCorners fade className={enterFooter} />
}
