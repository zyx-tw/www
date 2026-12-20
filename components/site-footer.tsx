"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

import { BottomCorners, cornerLink } from "@/components/corners"
import { fillsViewport } from "@/components/site-header"
import { enterFooter } from "@/lib/layout"

/**
 * The bottom corners on every page: Privacy and Terms at the bottom left,
 * the copyright at the bottom right, in the header's link style. On a page
 * that scrolls they are its last line, so nothing fixed sits over the
 * content behind Safari's toolbar; on a page that fills the viewport they
 * stay fixed in the corners.
 */
export function SiteFooter() {
  const fills = fillsViewport(usePathname())
  return (
    <BottomCorners
      scrolls={!fills}
      className={enterFooter}
      links={
        <>
          <Link href="/privacy" className={cornerLink}>
            Privacy
          </Link>
          <Link href="/terms" className={cornerLink}>
            Terms
          </Link>
        </>
      }
    />
  )
}
