"use client"

import { usePathname } from "next/navigation"

import { enter } from "@/lib/layout"
import { cn } from "@/lib/utils"

const LINK =
  "terminal-link underline decoration-muted-foreground/40 underline-offset-4"

/**
 * The end of every page but the home: Privacy and Terms on the left, the
 * copyright on the right, one line of small text 12px above the bottom. It
 * sits in the page and scrolls with it: nothing is fixed over the content,
 * so nothing shows through behind Safari's toolbar. The home has none: its
 * shell sits on the bottom line.
 */
export function SiteFooter() {
  const home = usePathname() === "/"
  if (home) return null

  // A prerendered page keeps the year it was built in.
  const year = new Date().getFullYear()
  return (
    <footer
      className={cn(
        "relative mt-auto flex justify-between gap-x-5 px-(--gutter) pb-(--gutter) text-caption text-muted-foreground",
        enter
      )}
    >
      <p className="flex gap-x-5">
        <a href="/privacy" className={LINK}>
          Privacy
        </a>
        <a href="/terms" className={LINK}>
          Terms
        </a>
      </p>
      <p className="tabular-nums" suppressHydrationWarning>
        © {year}
      </p>
    </footer>
  )
}
