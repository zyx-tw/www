"use client"

import { useState } from "react"

import { cn } from "@/lib/utils"

/**
 * Screens of a project, one at a time. A click on the picture, or an arrow
 * key, shows the next; the dots over its bottom edge show which one it is
 * and jump to any.
 */
export default function ScreensViewer({
  screens,
}: {
  screens: { src: string; alt: string }[]
}) {
  const [index, setIndex] = useState(0)
  const screen = screens[index]!
  const many = screens.length > 1
  const go = (step: number) =>
    setIndex((at) => (at + step + screens.length) % screens.length)
  return (
    <div
      style={{ maxWidth: "calc((70dvh - 4rem) * 8 / 5)" }}
      className="relative mx-auto w-full in-data-maximized:h-full in-data-maximized:max-w-none!"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={screen.src}
        alt={screen.alt}
        role={many ? "button" : undefined}
        tabIndex={many ? 0 : undefined}
        aria-roledescription={many ? "next screen" : undefined}
        onClick={many ? () => go(1) : undefined}
        onKeyDown={
          many
            ? (event) => {
                const step = { ArrowRight: 1, ArrowLeft: -1, Enter: 1, " ": 1 }[
                  event.key
                ]
                if (!step) return
                event.preventDefault()
                go(step)
              }
            : undefined
        }
        className={cn(
          "block aspect-8/5 w-full bg-muted object-cover object-top outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset in-data-maximized:aspect-auto in-data-maximized:h-full in-data-maximized:object-contain",
          many && "cursor-pointer"
        )}
      />
      {many && (
        <div className="absolute inset-x-0 bottom-2 flex justify-center">
          {screens.map((item, at) => (
            <button
              key={item.src}
              type="button"
              aria-label={item.alt}
              aria-current={at === index ? "true" : undefined}
              onClick={() => setIndex(at)}
              className="group grid size-6 place-items-center pointer-coarse:size-10"
            >
              <span className="size-2 rounded-full! bg-foreground/25 ring-1 ring-background/70 group-aria-current:bg-foreground/75" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
