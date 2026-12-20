"use client"

import { WebViewer, WindowAction, WindowFooter } from "@/components/ui/window"

/**
 * A PDF of this site in a window, fit to its width. A phone's browser may
 * draw only the first page in a frame, so the whole file is a link away.
 */
export default function PdfViewer({
  src,
  label,
}: {
  src: string
  label: string
}) {
  return (
    <div className="flex flex-col in-data-maximized:h-full">
      <WebViewer src={src} title={label} />
      <WindowFooter>
        <WindowAction href={src} className="ml-auto">
          Open
        </WindowAction>
      </WindowFooter>
    </div>
  )
}
