"use client"

import { useEffect, useRef, useState } from "react"

import { cn } from "@/lib/utils"
import type { Shot } from "@/lib/projects"
import { useReducedMotion } from "@/hooks/use-reduced-motion"

/** Milliseconds a step stays up: long enough to read the picture. */
const STEP_MS = 5000

/**
 * A project's picture and its demo in one frame: the real thing, in up to 3
 * steps. While it is on screen it goes through them by itself; picking a
 * step holds it, and picking it again lets it go on, as in the drawings
 * (figure-diagram.tsx). Reduced motion never plays by itself. A project with
 * one picture shows it alone. The frame is 8:5, and 4:5 on a phone, where a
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
  const [held, setHeld] = useState(false)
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

  const playing = many && visible && !held && !reducedMotion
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
      <div className="relative aspect-4/5 w-full overflow-hidden rounded-control bg-muted sm:aspect-8/5">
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
          <ol className="mt-5 flex flex-wrap gap-x-5 gap-y-1">
            {shots.map(({ src, label }, index) => {
              const current = index === active
              return (
                <li key={src} className="flex">
                  <button
                    type="button"
                    aria-pressed={current && held}
                    aria-current={current ? "step" : undefined}
                    onClick={() => {
                      setHeld(!(current && held))
                      setActive(index)
                    }}
                    className={cn(
                      "-my-2.5 cursor-pointer py-2.5 uppercase outline-offset-4 focus-visible:outline-2",
                      "motion-safe:transition-colors motion-safe:duration-state",
                      current
                        ? "text-(--mark)"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {index + 1} {label}
                  </button>
                </li>
              )
            })}
          </ol>
          {/* Every step's line shares one cell, so the tallest sets the
              height and nothing below moves as the steps change. */}
          <div className="mt-3 grid max-w-2xl">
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
        </>
      )}
    </div>
  )
}
