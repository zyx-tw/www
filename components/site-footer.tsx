"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

import { BottomCorners, cornerLink, CornerTip } from "@/components/corners"
import { fillsViewport } from "@/components/site-header"
import { enterFooter } from "@/lib/layout"
import { PAGES } from "@/lib/site"

const LEGAL = PAGES.filter(
  ({ path }) => path === "/privacy" || path === "/terms"
)

/**
 * The bottom corners on every page: Privacy and Terms at the bottom left,
 * the copyright at the bottom right, in the header's link style, each with
 * a tip like the nav's. On a page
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
          {LEGAL.map(({ path, label, tip }) => (
            <CornerTip key={path} tip={tip}>
              <Link href={path} className={cornerLink}>
                {label}
              </Link>
            </CornerTip>
          ))}
        </>
      }
    />
  )
}
