"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

import {
  BottomCorners,
  cornerLink,
  CornerTip,
  useColumnUnderCorners,
} from "@/components/corners"
import { FilmPause } from "@/components/film-pause"
import { fillsViewport } from "@/components/site-header"
import { enterFooter } from "@/lib/layout"
import { PAGES } from "@/lib/site"

const LEGAL = PAGES.filter(
  ({ path }) => path === "/privacy" || path === "/terms"
)

/**
 * The bottom corners on every page: Privacy, Terms and the film's pause at
 * the bottom left,
 * the copyright at the bottom right, in the header's link style, each with
 * a tip like the nav's. They follow the header: where the column clears
 * the corners (wide screens) or the page fills the viewport, they stay
 * fixed and clear in the corners, and the page's bottom padding keeps its
 * last line above them; where the column runs under the corners (phones),
 * they are the page's last line, so nothing fixed sits over the content
 * behind Safari's toolbar.
 */
export function SiteFooter() {
  const pathname = usePathname()
  const fills = fillsViewport(pathname)
  const under = useColumnUnderCorners(!fills, pathname)
  return (
    <BottomCorners
      scrolls={!fills && under}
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
          <FilmPause />
        </>
      }
    />
  )
}
