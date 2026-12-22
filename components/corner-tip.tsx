"use client"

import * as React from "react"

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "./ui/tooltip"

import { cn } from "../lib/utils"

export type At = "top-left" | "top-right" | "bottom-left" | "bottom-right"

const CornerContext = React.createContext<At>("top-left")

/** True inside a folded menu (CornerMenu), whose items show no tips. */
const FoldedContext = React.createContext(false)

/**
 * Tells the tips in a corner which corner they sit in, and opens them at
 * once: an app without a TooltipProvider of its own would otherwise wait
 * Base UI's 600 ms.
 */
export function CornerScope({
  at,
  children,
}: {
  at: At
  children: React.ReactNode
}) {
  return (
    <CornerContext.Provider value={at}>
      <TooltipProvider>{children}</TooltipProvider>
    </CornerContext.Provider>
  )
}

/**
 * A bubble on hover, and on keyboard focus of a link or button, with what the
 * item's label leaves out. It opens toward the page, below the top corners and
 * above the bottom ones, lined up with the item's outer edge, so it never runs
 * off the viewport. `children` is the item itself: one element that takes the
 * trigger's ref and props. A component that sets its own onClick before
 * spreading its props goes inside a span, or the trigger's onClick replaces
 * it. Without a `tip` the item renders as it is.
 */
export function CornerTip({
  tip,
  children,
}: {
  tip?: React.ReactNode
  children: React.ReactElement
}) {
  const at = React.useContext(CornerContext)
  const folded = React.useContext(FoldedContext)
  const [dark, setDark] = React.useState(false)

  if (folded || tip == null || tip === "") return children

  return (
    <Tooltip
      onOpenChange={(open, { trigger }) => {
        // The bubble is portalled to <body>, outside a corner's own scheme,
        // such as the dark corners over the www.zyx.tw home's 3D stage in
        // the light theme, so it copies a scheme set below <html>. The site's
        // own theme it inherits, and follows when that changes while open.
        if (open) setDark(trigger?.closest(".dark:not(html)") != null)
      }}
    >
      <TooltipTrigger render={children} />
      <TooltipContent
        side={at.startsWith("top") ? "bottom" : "top"}
        align={at.endsWith("left") ? "start" : "end"}
        // flex, not the stock inline-flex: in a line box the bubble would sit
        // on the page's line height and land a few px low.
        className={cn("flex", dark && "dark")}
      >
        {tip}
      </TooltipContent>
    </Tooltip>
  )
}

/**
 * Windows parked in MENU on a phone: what `useWindowDock()` from the window
 * component returns. Corners only read it, so a site without windows needs
 * no window code.
 */
export interface CornerDock {
  items: { id: string; title: string }[]
  restore: (id: string) => void
  close: (id: string) => void
}

/**
 * The page nav folded behind a MENU link, for a phone without room for it
 * beside the breadcrumb. It opens a panel under the top right corner with the
 * nav's links in a column, and closes on a pick, a tap outside or Escape.
 * The links show no tips there: the open panel already says where each goes.
 * With `dock` it is also where minimized windows wait: MENU counts them,
 * `MENU 1`, and lists them under the nav, a pick bringing one back.
 */
export function CornerMenu({
  label = "Menu",
  linkClassName,
  className,
  dock,
  children,
}: {
  label?: string
  /** The corner link style, so MENU looks like the links it hides. */
  linkClassName?: string
  className?: string
  dock?: CornerDock | null
  children: React.ReactNode
}) {
  const docked = dock?.items ?? []
  const [open, setOpen] = React.useState(false)
  const root = React.useRef<HTMLDivElement>(null)
  const id = React.useId()

  React.useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false)
    }
    document.addEventListener("pointerdown", away)
    document.addEventListener("keydown", key)
    return () => {
      document.removeEventListener("pointerdown", away)
      document.removeEventListener("keydown", key)
    }
  }, [open])

  return (
    <div ref={root} className={cn("relative flex", className)}>
      <button
        type="button"
        data-slot="corner-menu"
        data-dock={dock ? "" : undefined}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
        className={linkClassName}
      >
        {label}
        {docked.length > 0 && (
          <>
            {" "}
            {docked.length}
            <span className="sr-only"> minimized</span>
          </>
        )}
      </button>
      <div
        id={id}
        hidden={!open}
        // A pick inside closes the panel; the link still navigates. Capture,
        // so a link that stops its click still closes it.
        onClickCapture={(e) => {
          if ((e.target as HTMLElement).closest("a")) setOpen(false)
        }}
        // The same room, about 21px, from the ink to the frame on all four
        // sides, measured on the drawn glyphs: the brackets join the line
        // here (no hanging, and no room for the hidden ones), so the panel
        // is as wide as the widest row as drawn. A bracket stands about 2px
        // taller than the capitals, so the first or last row gets 2px more
        // when it holds the current page, and the left side is 2px less for
        // the room "[" leaves inside its cell.
        className="absolute top-full right-0 mt-3 w-max max-w-2xs rounded-control border border-border bg-background/95 pt-1.5 pr-5 pb-1.25 pl-4.5 shadow-window backdrop-blur-md [&_[data-slot=corner-bracket]]:static [&_[data-slot=corner-bracket].invisible]:hidden [&_li]:py-2 [&_li:first-child:has([data-slot=corner-bracket]:not(.invisible))]:pt-2.75 [&_ul]:flex-col [&_ul]:items-end [&_ul]:gap-0 [&:not(:has([aria-label=Minimized]))_li:last-child:has([data-slot=corner-bracket]:not(.invisible))]:pb-2.5"
      >
        <FoldedContext.Provider value={true}>{children}</FoldedContext.Provider>
        {docked.length > 0 && (
          // A hairline, then each docked window by its title, Close before
          // it so the titles keep the nav's right edge.
          <ul
            aria-label="Minimized"
            className="mt-2 flex flex-col items-end border-t border-border pt-2"
          >
            {docked.map((item) => (
              <li key={item.id} className="flex max-w-full items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false)
                    dock?.close(item.id)
                  }}
                  // 2px more on the left: "×" leaves less room in its cell
                  // than "[", so a widest row here keeps the panel's room.
                  className={cn(linkClassName, "ml-0.5 shrink-0")}
                >
                  <span aria-hidden="true">×</span>
                  <span className="sr-only">Close {item.title}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false)
                    dock?.restore(item.id)
                  }}
                  className={cn(linkClassName, "min-w-0 truncate")}
                >
                  {item.title}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

/**
 * Whether a page's text can pass under the corners: true while the column
 * (the page's <main>, less its padding) reaches across the words of a corner,
 * top or bottom. A wide screen leaves the column between the corners, so they stay
 * clear overlays and the page scrolls under them; a narrow one runs it under
 * them, so the top corners need their band and the bottom ones close the
 * page. Pass the result as `scrolls` to TopCorners and BottomCorners. It is
 * measured, not a breakpoint, because a corner's width changes with its
 * trail. `key` (the pathname) measures again when the page changes; `active`
 * false (a page that fills the viewport) skips it. True until measured.
 */
export function useColumnUnderCorners(active = true, key?: unknown) {
  const [under, setUnder] = React.useState(true)
  React.useEffect(() => {
    if (!active) return
    const measure = () => {
      const header = document.querySelector('header[data-slot="corner-band"]')
      const footer = document.querySelector("footer[data-screensaver-hide]")
      const main = document.querySelector("main")
      if (!header || !main) return
      const box = main.getBoundingClientRect()
      const style = getComputedStyle(main)
      const left = box.left + parseFloat(style.paddingLeft)
      const right = box.right - parseFloat(style.paddingRight)
      const range = document.createRange()
      setUnder(
        [...header.children, ...(footer?.children ?? [])].some((corner) => {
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
  }, [active, key])
  return under
}
