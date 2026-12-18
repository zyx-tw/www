"use client"

import { usePathname } from "next/navigation"

import { BottomCorners } from "@/components/corners"
import { enterFooter } from "@/lib/layout"

import { MAP } from "@/lib/copy"

/**
 * The bottom corners: the copyright, and on the map a line in English on
 * what its notes are. Privacy and Terms are linked from About instead.
 */
export function SiteFooter() {
  const pathname = usePathname()
  const home = pathname === "/"

  return (
    <BottomCorners
      fade={!home}
      className={enterFooter}
      links={
        pathname === "/map" ? (
          <p lang="en" className="text-muted-foreground">
            {MAP.english}
          </p>
        ) : undefined
      }
    />
  )
}
