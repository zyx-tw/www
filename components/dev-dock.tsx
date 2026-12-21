"use client"

import * as React from "react"
import Link from "next/link"

import { cn } from "@/lib/utils"
import { column, page } from "@/lib/layout"
import {
  useWindowDock,
  useWindows,
  type WindowDescriptor,
} from "@/components/ui/window"
import { cornerLink } from "@/components/corners"
import { OpenWindow } from "@/components/site-windows"

/*
 * A design exploration for zyx-tw/ui#120, on www-dev only: the same windows
 * and the same minimize, parked in three kinds of dock. A is the text dock in
 * MENU (corners.tsx); B and C live here. Not for production.
 */

export type DockTake = "a" | "b" | "c"

export const TAKES: { take: DockTake; name: string }[] = [
  { take: "a", name: "Text" },
  { take: "b", name: "Glyphs" },
  { take: "c", name: "Tabs" },
]

/** The take a path asks for: /dev/dock-b is B. */
export function takeOf(pathname: string): DockTake | null {
  const match = /^\/dev\/dock-([abc])(\/|$)/.exec(pathname)
  return match ? (match[1] as DockTake) : null
}

/** A few words of a title, for a tab. */
function short(title: string) {
  const head = title.split(/[:,(]/)[0]!.trim()
  return head.length > 18 ? `${head.slice(0, 17)}…` : head
}

/** A line drawing of a window's kind, in the corners' 1.5px stroke. */
function Glyph({ kind, className }: { kind: string; className?: string }) {
  const common = {
    viewBox: "0 0 20 20",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.5,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    className: cn("size-5", className),
  }
  switch (kind) {
    case "paper":
    case "pdf":
      // A page with a folded corner and lines of text.
      return (
        <svg {...common}>
          <path d="M5 2.5h7l3 3v12H5z" />
          <path d="M12 2.5v3h3M7.5 9h5M7.5 11.5h5M7.5 14h3" />
        </svg>
      )
    case "image":
      // A frame with a hill and the sun.
      return (
        <svg {...common}>
          <rect x="2.5" y="4" width="15" height="12" rx="1" />
          <path d="M3 14l4.5-4.5 3.5 3.5 2-2 4 4" />
          <circle cx="13.5" cy="7.5" r="1.25" />
        </svg>
      )
    case "card":
      // A laminated card with a stripe and a seal.
      return (
        <svg {...common}>
          <rect x="2.5" y="4.5" width="15" height="11" rx="1.5" />
          <path d="M5 8h6M5 10.5h4" />
          <circle cx="14" cy="11.5" r="1.75" />
        </svg>
      )
    case "board":
      // A chip on a board, pins out each side.
      return (
        <svg {...common}>
          <rect x="6" y="6" width="8" height="8" rx="0.5" />
          <path d="M8 6V3.5M12 6V3.5M8 16.5V14M12 16.5V14M6 8H3.5M6 12H3.5M16.5 8H14M16.5 12H14" />
        </svg>
      )
    case "screens":
    case "project":
    case "web":
      // A screen on a stand.
      return (
        <svg {...common}>
          <rect x="2.5" y="3.5" width="15" height="10" rx="1" />
          <path d="M7.5 17h5M10 13.5V17" />
        </svg>
      )
    default:
      // Any other window: a window frame with its bar.
      return (
        <svg {...common}>
          <rect x="2.5" y="3.5" width="15" height="13" rx="1.5" />
          <path d="M2.5 7h15" />
        </svg>
      )
  }
}

/**
 * Keeps an element 16px left of the top right corner, on its line: set
 * on the element itself, since the corner's width changes with the page.
 */
function useBesideCorner(ref: React.RefObject<HTMLElement | null>) {
  React.useLayoutEffect(() => {
    const element = ref.current
    const corner = document.querySelector<HTMLElement>(
      '[data-slot="corner-band"] .corner-right'
    )
    if (!element || !corner) return
    const place = () => {
      const left = corner.getBoundingClientRect().left
      element.style.right = `${document.documentElement.clientWidth - left + 16}px`
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(corner)
    observer.observe(document.documentElement)
    return () => observer.disconnect()
  })
}

/**
 * B: each parked window is a line glyph of its kind, in the top right
 * corner just left of the nav, where it flew to. A tap brings it back.
 */
export function GlyphDock() {
  const dock = useWindowDock()
  const ref = React.useRef<HTMLDivElement>(null)
  useBesideCorner(ref)
  if (!dock) return null
  return (
    <div
      ref={ref}
      data-dock-target=""
      className="fixed top-(--gutter) z-50 flex h-6.5 items-center gap-3 text-muted-foreground"
    >
      {dock.items.map((item) => (
        <button
          key={item.id}
          type="button"
          data-dock-target={item.id}
          title={item.title}
          onClick={() => dock.restore(item.id)}
          className="relative grid place-items-center outline-offset-4 transition-colors after:absolute after:-inset-2.5 hover:text-foreground focus-visible:outline-2 motion-safe:animate-in motion-safe:duration-overlay motion-safe:zoom-in-50 motion-safe:fade-in"
        >
          <Glyph kind={item.kind} />
          <span className="sr-only">Restore {item.title}</span>
        </button>
      ))}
    </div>
  )
}

/**
 * C: each parked window is an index tab standing up from the bottom edge,
 * its glyph and a few words of its title. A tap, or a drag up, brings it
 * back.
 */
export function EdgeDock() {
  const dock = useWindowDock()
  const start = React.useRef<{ id: string; y: number } | null>(null)
  if (!dock) return null
  return (
    <div
      data-dock-target=""
      className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex min-h-px items-end justify-center gap-1 px-(--gutter)"
    >
      {dock.items.map((item) => (
        <button
          key={item.id}
          type="button"
          data-dock-target={item.id}
          title={item.title}
          onPointerDown={(event) => {
            start.current = { id: item.id, y: event.clientY }
          }}
          onPointerMove={(event) => {
            const from = start.current
            if (from?.id === item.id && from.y - event.clientY > 24) {
              start.current = null
              dock.restore(item.id)
            }
          }}
          onClick={() => {
            start.current = null
            dock.restore(item.id)
          }}
          className="pointer-events-auto flex max-w-36 min-w-0 translate-y-3.5 touch-none items-center gap-1.5 rounded-control bg-muted px-3 pt-2 pb-5.5 text-caption text-muted-foreground uppercase transition-colors hover:text-foreground motion-safe:animate-in motion-safe:duration-overlay motion-safe:fade-in motion-safe:slide-in-from-bottom-4"
        >
          <Glyph kind={item.kind} className="size-4 shrink-0" />
          {/* A phone fits a word or two for two tabs; past that, glyphs. */}
          <span
            className={cn(
              "truncate",
              dock.items.length > 2 && "max-sm:sr-only"
            )}
          >
            {short(item.title)}
          </span>
          <span className="sr-only">, restore</span>
        </button>
      ))}
    </div>
  )
}

/** The demo page: the same windows on every take, and a way to park five. */
export function DockDemo({
  take,
  windows,
}: {
  take: DockTake
  windows: WindowDescriptor[]
}) {
  const manager = useWindows()
  const name = TAKES.find((item) => item.take === take)!.name
  return (
    <main className={cn(column, page)}>
      <h1 className="text-headline">Dock {take.toUpperCase()}</h1>
      <p className="mt-3 text-muted-foreground">{name}</p>
      <nav aria-label="Takes" className="mt-(--lead) flex gap-7">
        {TAKES.map((item) => (
          <Link
            key={item.take}
            href={`/dev/dock-${item.take}`}
            aria-current={item.take === take ? "page" : undefined}
            className={cornerLink}
          >
            {item.take.toUpperCase()} {item.name}
          </Link>
        ))}
      </nav>
      <ul className="mt-(--block) flex flex-col gap-y-(--row)">
        {windows.map((open) => (
          <li key={open.title} className="flex gap-x-5">
            <span className="w-16 shrink-0 text-muted-foreground">
              {open.kind}
            </span>
            <OpenWindow
              open={open}
              className="terminal-link underline decoration-muted-foreground/40 underline-offset-4"
            >
              {open.title}
            </OpenWindow>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() =>
          windows.slice(0, 5).forEach((open) => manager.park(open))
        }
        // A has no dock on a wide screen: Minimize rolls the window up there.
        className={cn(cornerLink, "mt-(--lead)", take === "a" && "sm:hidden")}
      >
        Park 5
      </button>
    </main>
  )
}
