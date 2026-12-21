"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

import {
  cornerLink,
  CornerLabel,
  CornerTip,
  TopCorners,
  useColumnUnderCorners,
} from "@/components/corners"
import { useWindowDock } from "@/components/ui/window"
import { EdgeDock, GlyphDock, takeOf } from "@/components/dev-dock"
import { enter } from "@/lib/layout"

import { ALL_PAGES, PAGES, WORK_ENABLED } from "@/lib/site"

const NAV = PAGES.filter((page) => page.nav)

/**
 * The steps from the home page to `pathname`: the page it belongs to, then
 * each step under it that has a name (`names` maps the path under the page
 * to a name): a project, a system, or a system and its note.
 */
function trailOf(pathname: string, names: Record<string, string>) {
  // A project's page keeps its own step while Work is off; the Work step
  // goes, since its link would only lead home.
  const page = ALL_PAGES.find(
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
  const first =
    WORK_ENABLED || page.path !== "/project"
      ? [{ label: page.label, href: page.path }]
      : []
  return [...first, ...steps].map((step, index, all) =>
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

export function SiteHeader({
  projectNames,
}: {
  /** Each project's name by slug, for the last step of its page's trail. */
  projectNames: Record<string, string>
}) {
  const pathname = usePathname()
  const fills = fillsViewport(pathname)
  const under = useColumnUnderCorners(!fills, pathname)
  const dock = useWindowDock()
  // www-dev only: /dev/dock-b and -c try other docks (dev-dock.tsx).
  const take = takeOf(pathname)

  return (
    <>
      {take === "b" && <GlyphDock />}
      {take === "c" && <EdgeDock />}
      <TopCorners
        home="/"
        label="zyx, home"
        trail={trailOf(pathname, projectNames)}
        // Fixed everywhere. Where the page's text can scroll under them, the
        // corners sit on a solid band of the page color, so it never shows
        // through; where the column clears them, the header is clear.
        className={enter}
        scrolls={!fills && under}
        // One label needs no MENU to fold behind.
        foldNav={NAV.length > 1}
        // On a phone a minimized window waits in MENU.
        dock={take === "b" || take === "c" ? null : dock}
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
    </>
  )
}
