"use client"

import { cn } from "@/lib/utils"
import { WindowAction, WindowFooter } from "@/components/ui/window"

/**
 * A paper in a window, under its title in the window's bar: who wrote it,
 * where it appeared and what it says.
 */
export default function PaperViewer({
  authors,
  mine,
  venue,
  abstract,
  href,
}: {
  authors: string[]
  mine: number[]
  venue: string
  abstract: string
  href: string
}) {
  return (
    <article className="flex flex-col in-data-maximized:overflow-y-auto">
      <div className="flex flex-col gap-y-(--row) p-3">
        <p className="text-muted-foreground">
          {authors.map((author, index) => (
            <span key={author}>
              {index > 0 && ", "}
              <span
                className={cn(
                  "whitespace-nowrap",
                  mine.includes(index) && "font-medium text-foreground"
                )}
              >
                {author}
              </span>
            </span>
          ))}
        </p>
        <p className="text-muted-foreground">{venue}</p>
        <p className="text-pretty">{abstract}</p>
      </div>
      <WindowFooter>
        <WindowAction href={href} className="ml-auto">
          IEEE Xplore
        </WindowAction>
      </WindowFooter>
    </article>
  )
}
