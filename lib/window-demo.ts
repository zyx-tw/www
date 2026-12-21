import type { WindowDescriptor, ZyxSkin } from "@/components/ui/window"
import { FACTS, isMe, SECTIONS, type Entry } from "@/lib/resume"
import { paperWindow } from "@/lib/windows"

/**
 * The windows the window pages open (zyx-tw/ui#124, www-dev only): the first
 * paper, PDF and certificate card the resume opens.
 */
export function demoWindows(): WindowDescriptor[] {
  const found: WindowDescriptor[] = []
  const walk = (value: unknown) => {
    if (!value || typeof value !== "object") return
    if (Array.isArray(value)) return value.forEach(walk)
    const open = (value as { open?: WindowDescriptor }).open
    if (open && typeof open.kind === "string") found.push(open)
    Object.values(value).forEach(walk)
  }
  walk(FACTS)
  walk(SECTIONS)
  // A paper's window is made on the Info page from its entry, as there.
  const paper = SECTIONS.flatMap((section) => section.entries).find(
    (entry: Entry) =>
      entry.abstract && entry.authors && entry.href && entry.proceedings
  )
  if (paper)
    found.push(
      paperWindow({
        title: paper.what,
        authors: paper.authors!,
        mine: paper.authors!.flatMap((author, at) =>
          isMe(author) ? [at] : []
        ),
        venue: [
          paper.proceedings,
          paper.when,
          paper.pages && `pp. ${paper.pages}`,
        ]
          .filter(Boolean)
          .join(", "),
        abstract: paper.abstract!,
        href: paper.href!,
      })
    )
  return ["paper", "pdf", "card"].flatMap((kind) => {
    const open = found.find((item) => item.kind === kind)
    return open ? [open] : []
  })
}

/** The takes on a zyx.tw window frame, one page each: /dev/window/a. */
export const WINDOW_TAKES: { take: string; skin: ZyxSkin; name: string }[] = [
  { take: "a", skin: "line", name: "Line" },
  { take: "b", skin: "band", name: "Band" },
  { take: "c", skin: "bracket", name: "Bracket" },
]
