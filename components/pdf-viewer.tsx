"use client"

import { WindowAction, WindowFooter } from "@/components/ui/window"

/**
 * A PDF of this site in a window, as images of its pages (scripts/cv.ts
 * draws them), so it fits the window's width in every browser. The page
 * scrolls inside, at most about 70% of the viewport tall; the file itself
 * is a link away.
 */
export default function PdfViewer({
  src,
  label,
  pages,
}: {
  src: string
  label: string
  pages: { src: string; width: number; height: number }[]
}) {
  return (
    <div className="flex flex-col in-data-maximized:h-full">
      <div
        style={{ maxHeight: "calc(70dvh - 6rem)" }}
        className="flex flex-col gap-3 overflow-y-auto overscroll-contain rounded-inner in-data-maximized:max-h-none! in-data-maximized:min-h-0 in-data-maximized:flex-1"
      >
        {pages.map((page, index) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={page.src}
            src={page.src}
            width={page.width}
            height={page.height}
            alt={pages.length > 1 ? `${label}, page ${index + 1}` : label}
            className="h-auto w-full"
          />
        ))}
      </div>
      <WindowFooter>
        <WindowAction href={src} className="ml-auto">
          Open
        </WindowAction>
      </WindowFooter>
    </div>
  )
}
