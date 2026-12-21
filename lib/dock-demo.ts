import type { WindowDescriptor } from "@/components/ui/window"
import { FACTS, SECTIONS } from "@/lib/resume"

/**
 * The windows the dock pages open (zyx-tw/ui#120, www-dev only): every
 * window the resume opens, one of each kind first, then the rest.
 */
export function dockDemoWindows(): WindowDescriptor[] {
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
  const unique = found.filter(
    (open, index) => found.findIndex((o) => o.title === open.title) === index
  )
  const firsts = unique.filter(
    (open, index) => unique.findIndex((o) => o.kind === open.kind) === index
  )
  return [...firsts, ...unique.filter((open) => !firsts.includes(open))].slice(
    0,
    7
  )
}
