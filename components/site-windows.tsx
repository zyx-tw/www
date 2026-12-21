"use client"

import { lazy } from "react"

import { cn } from "@/lib/utils"

import {
  ImageViewer,
  WebViewer,
  WindowProvider,
  useWindows,
  type WindowDescriptor,
  type WindowViewers,
} from "@/components/ui/window"

/**
 * The site's window kinds. A window opens from a descriptor (plain data, see
 * lib/windows.ts) and stays open while the reader moves between pages; a
 * reload closes it. The heavy viewers load on their first open. Every
 * window wears the Aqua skin.
 */
const VIEWERS: WindowViewers = {
  image: ImageViewer,
  web: WebViewer,
  card: lazy(() => import("@/components/card-window")),
  board: lazy(() => import("@/components/board-window")),
  screens: lazy(() => import("@/components/screens-viewer")),
  pdf: lazy(() => import("@/components/pdf-viewer")),
  paper: lazy(() => import("@/components/paper-viewer")),
  project: lazy(() => import("@/components/project-window")),
}

export function SiteWindows({ children }: { children: React.ReactNode }) {
  return (
    <WindowProvider viewers={VIEWERS} skin="aqua">
      {children}
    </WindowProvider>
  )
}

/** A text button that opens `open` in a window, or brings it to the front. */
export function OpenWindow({
  open,
  className,
  children,
}: {
  open: WindowDescriptor
  className?: string
  children: React.ReactNode
}) {
  const windows = useWindows()
  return (
    <button
      type="button"
      // A button centers its lines; this one runs as text, so a title that
      // wraps on a phone keeps to the start like the lines around it.
      className={cn("text-start", className)}
      aria-haspopup="dialog"
      onClick={(event) => windows.open(open, event.currentTarget)}
    >
      {children}
    </button>
  )
}
