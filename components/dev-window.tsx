"use client"

import Link from "next/link"

import { cn } from "@/lib/utils"
import { column, page } from "@/lib/layout"
import type { WindowDescriptor, ZyxSkin } from "@/components/ui/window"
import { cornerLink } from "@/components/corners"
import { OpenWindow } from "@/components/site-windows"

/*
 * A design exploration for zyx-tw/ui#124, on www-dev only: the same three
 * windows in each take on a zyx.tw window frame. Not for production.
 */

export const WINDOW_TAKES: { take: string; skin: ZyxSkin; name: string }[] = [
  { take: "a", skin: "line", name: "Line" },
  { take: "b", skin: "band", name: "Band" },
  { take: "c", skin: "bracket", name: "Bracket" },
]

export function WindowDemo({
  take,
  windows,
}: {
  take: string
  windows: WindowDescriptor[]
}) {
  const current = WINDOW_TAKES.find((item) => item.take === take)!
  return (
    <main className={cn(column, page)}>
      <h1 className="text-headline">Window {take.toUpperCase()}</h1>
      <p className="mt-3 text-muted-foreground">{current.name}</p>
      <nav aria-label="Takes" className="mt-(--lead) flex gap-7">
        {WINDOW_TAKES.map((item) => (
          <Link
            key={item.take}
            href={`/dev/window/${item.take}`}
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
              open={{ ...open, skin: current.skin }}
              className="terminal-link underline decoration-muted-foreground/40 underline-offset-4"
            >
              {open.title}
            </OpenWindow>
          </li>
        ))}
      </ul>
    </main>
  )
}
