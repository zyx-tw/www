import type { WindowDescriptor } from "@/components/ui/window"
import { FACTS, SECTIONS } from "@/lib/resume"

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
  return ["paper", "pdf", "card"].flatMap((kind) => {
    const open = found.find((item) => item.kind === kind)
    return open ? [open] : []
  })
}
