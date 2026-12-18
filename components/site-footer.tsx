"use client"

import { usePathname } from "next/navigation"

import { BottomCorners } from "@/components/corners"
import { enterFooter } from "@/lib/layout"

/**
 * The bottom corners: the copyright alone. Privacy and Terms are linked from
 * About instead.
 */
export function SiteFooter() {
  const home = usePathname() === "/"

  return <BottomCorners fade={!home} className={enterFooter} />
}
