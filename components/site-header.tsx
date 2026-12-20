"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"

import {
  cornerLink,
  CornerLabel,
  CornerTip,
  TopCorners,
} from "@/components/corners"
import { enter } from "@/lib/layout"

import { PAGES } from "@/lib/site"

const NAV = PAGES.filter((page) => page.nav)

/**
 * The steps from the home page to `pathname`: the page it belongs to, then
 * each step under it that has a name (`names` maps the path under the page
 * to a name): a project, a system, or a system and its note.
 */
function trailOf(pathname: string, names: Record<string, string>) {
  const page = PAGES.find(
    ({ path }) =>
      path !== "/" && (pathname === path || pathname.startsWith(`${path}/`))
  )
  if (!page) return []
  const parts = pathname.slice(page.path.length + 1).split("/")
  const steps = parts.flatMap((_, index) => {
    const under = parts.slice(0, index + 1).join("/")
    const label = names[under]
    return label ? [{ label, href: `${page.path}/${under}` }] : []
  })
  return [{ label: page.label, href: page.path }, ...steps].map(
    (step, index, all) =>
      index === all.length - 1 ? { label: step.label } : step
  )
}

/**
 * The home, Work and the map's chart (/map, /map/<system>) fill the viewport
 * and do not scroll; every other page does.
 */
export function fillsViewport(pathname: string) {
  return (
    pathname === "/" ||
    pathname === "/project" ||
    /^\/map(\/[^/]+)?$/.test(pathname)
  )
}

/**
 * Whether text can pass under the top corners: true while the page's column
 * (its <main>, less its padding) reaches across a top corner's words. On a
 * wide screen the column sits between the corners and the header needs no
 * band; on a narrower one it runs under them. Measured, not a breakpoint,
 * because the corners' width changes with the page's trail.
 */
export function useColumnUnderCorners(active: boolean, pathname: string) {
  const [under, setUnder] = useState(true)
  useEffect(() => {
    if (!active) return
    const measure = () => {
      const header = document.querySelector('header[data-slot="corner-band"]')
      const main = document.querySelector("main")
      if (!header || !main) return
      const box = main.getBoundingClientRect()
      const style = getComputedStyle(main)
      const left = box.left + parseFloat(style.paddingLeft)
      const right = box.right - parseFloat(style.paddingRight)
      const range = document.createRange()
      setUnder(
        Array.from(header.children).some((corner) => {
          range.selectNodeContents(corner)
          const words = range.getBoundingClientRect()
          return words.width > 0 && words.left < right && words.right > left
        })
      )
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(document.documentElement)
    void document.fonts.ready.then(measure)
    return () => observer.disconnect()
  }, [active, pathname])
  return under
}

export function SiteHeader({
  projectNames,
}: {
  /** Each project's name by slug, for the last step of its page's trail. */
  projectNames: Record<string, string>
}) {
  const pathname = usePathname()
  const fills = fillsViewport(pathname)
  const under = useColumnUnderCorners(!fills, pathname)

  return (
    <TopCorners
      home="/"
      label="zyx, home"
      trail={trailOf(pathname, projectNames)}
      // Fixed everywhere. Where the page's text can scroll under them, the
      // corners sit on a solid band of the page color, so it never shows
      // through; where the column clears them, the header is clear.
      className={enter}
      scrolls={!fills && under}
      foldNav
      // Every page, the home too, shows the nav; on a phone it folds behind
      // MENU.
      nav={
        <nav aria-label="Main">
          <ul className="flex gap-7">
            {NAV.map(({ path, label, tip }, index) => {
              const current =
                pathname === path || pathname.startsWith(`${path}/`)
              return (
                <li key={path} className="flex">
                  <CornerTip tip={tip}>
                    <Link
                      href={path}
                      aria-current={current ? "page" : undefined}
                      className={cornerLink}
                    >
                      <CornerLabel current={current}>{label}</CornerLabel>
                    </Link>
                  </CornerTip>
                  {/* The last label's closing bracket hangs past its text:
                      this keeps its room, so the bracket ends on the gutter
                      line with the copyright below and no label moves when
                      the page changes. The folded menu has no need of it. */}
                  {index === NAV.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="invisible max-sm:hidden"
                    >
                      ]
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
        </nav>
      }
    />
  )
}
