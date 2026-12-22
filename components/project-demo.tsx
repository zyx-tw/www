"use client"

import { useEffect, useRef, useState } from "react"
import { Pause, Play } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import type { Shot } from "@/lib/projects"
import { useReducedMotion } from "@/hooks/use-reduced-motion"

/** Milliseconds a step stays up: long enough to read the picture. */
const STEP_MS = 5000

/**
 * A project's picture and its demo in one frame: the real thing, in up to 3
 * steps. While it is on screen it goes through them by itself, until a
 * reader picks one or pauses it. Reduced motion never plays by itself. A project with one
 * picture shows it alone. The frame is 2:1, and 10:11 on a phone, where a
 * picture taken at a phone's width keeps its text readable. The pictures cut
 * from one to the next: a fade would lay one screen's text over another's.
 */
export function ProjectDemo({
  shots,
  className,
}: {
  shots: Shot[]
  className?: string
}) {
  const rootRef = useRef<HTMLDivElement>(null)
  const reducedMotion = useReducedMotion()
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)
  const [visible, setVisible] = useState(false)
  const many = shots.length > 1

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(Boolean(entry?.isIntersecting)),
      { threshold: 0.5 }
    )
    observer.observe(root)
    return () => observer.disconnect()
  }, [])

  const playing = many && visible && !paused && !reducedMotion
  useEffect(() => {
    if (!playing) return
    const id = setInterval(
      () => setActive((step) => (step + 1) % shots.length),
      STEP_MS
    )
    return () => clearInterval(id)
  }, [playing, shots.length])

  return (
    <div ref={rootRef} data-slot="project-demo" className={className}>
      <div className="relative aspect-10/11 w-full overflow-hidden rounded-control bg-muted sm:aspect-2/1">
        {shots.map(({ src, phone, alt }, index) => (
          <picture key={src} aria-hidden={index !== active}>
            <source media="(width < 40rem)" srcSet={phone} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={alt}
              fetchPriority={index === 0 ? "high" : "low"}
              className={cn(
                "absolute inset-0 size-full object-cover",
                index !== active && "invisible"
              )}
            />
          </picture>
        ))}
      </div>
      {many && (
        <>
          <ol className="mt-(--lead) flex flex-wrap gap-2">
            {shots.map(({ src, label }, index) => {
              const current = index === active
              return (
                <li key={src}>
                  <Button
                    variant={current ? "default" : "outline"}
                    aria-current={current ? "step" : undefined}
                    className="h-11 focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background **:data-[slot=frame-edges]:opacity-60"
                    onClick={() => {
                      setPaused(true)
                      setActive(index)
                    }}
                  >
                    {index + 1} {label}
                  </Button>
                </li>
              )
            })}
          </ol>
          {/* Every step's line shares one cell, so the tallest sets the
              height and nothing below moves as the steps change. */}
          <div className="mt-(--row) flex items-start gap-x-5">
            <div className="grid min-w-0 flex-1">
              {shots.map(({ src, text }, index) => (
                <p
                  key={src}
                  aria-hidden={index !== active}
                  className={cn(
                    "col-start-1 row-start-1 text-pretty",
                    index !== active && "invisible"
                  )}
                >
                  {text}
                </p>
              ))}
            </div>
            {!reducedMotion && (
              // One line high, so the button's 44px never sets the row's height.
              <span className="flex h-(--text-leading) items-center">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={paused ? "Play the steps" : "Pause the steps"}
                  className="size-11 text-foreground focus-visible:ring-3 focus-visible:ring-ring"
                  onClick={() => setPaused(!paused)}
                >
                  {paused ? (
                    <Play aria-hidden="true" />
                  ) : (
                    <Pause aria-hidden="true" />
                  )}
                </Button>
              </span>
            )}
          </div>
        </>
      )}
    </div>
  )
}
