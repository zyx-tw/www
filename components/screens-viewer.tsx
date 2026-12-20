"use client"

import { useState } from "react"

import { cn } from "@/lib/utils"
import { cornerLink } from "@/components/corners"

/**
 * Screens of a project, one at a time, with a number for each to switch;
 * and the live site, in a new tab, when it has one.
 */
export default function ScreensViewer({
  screens,
  site,
}: {
  screens: { src: string; alt: string }[]
  site?: string
}) {
  const [index, setIndex] = useState(0)
  const screen = screens[index]!
  return (
    <div
      style={{ maxWidth: "calc((70dvh - 6rem) * 8 / 5)" }}
      className="mx-auto flex w-full flex-col gap-3 in-data-maximized:h-full in-data-maximized:max-w-none!"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={screen.src}
        alt={screen.alt}
        className="aspect-8/5 w-full rounded-inner bg-muted object-cover object-top in-data-maximized:min-h-0 in-data-maximized:flex-1 in-data-maximized:object-contain"
      />
      <div className="flex items-center gap-5 text-caption">
        {screens.length > 1 &&
          screens.map((item, at) => (
            <button
              key={item.src}
              type="button"
              className={cornerLink}
              aria-current={at === index ? "page" : undefined}
              aria-label={item.alt}
              onClick={() => setIndex(at)}
            >
              {at + 1}
            </button>
          ))}
        {site && (
          <a
            href={site}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(cornerLink, "ml-auto")}
          >
            Visit
          </a>
        )}
      </div>
    </div>
  )
}
