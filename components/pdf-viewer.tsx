"use client"

import { cn } from "@/lib/utils"
import { cornerLink } from "@/components/corners"

/**
 * A PDF of this site in a frame, as tall as a page. A phone's browser may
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
    <div
      style={{ maxWidth: "calc((70dvh - 6rem) * 4 / 3)" }}
      className="mx-auto flex w-full flex-col gap-3 in-data-maximized:h-full in-data-maximized:max-w-none!"
    >
      <iframe
        src={src}
        title={label}
        className="aspect-4/3 w-full rounded-inner bg-muted in-data-maximized:aspect-auto in-data-maximized:min-h-0 in-data-maximized:flex-1"
      />
      <a
        href={src}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(cornerLink, "self-end text-caption")}
      >
        Open
      </a>
    </div>
  )
}
