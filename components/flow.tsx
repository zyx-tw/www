"use client"

import { useEffect, useRef, useState } from "react"

import { cn } from "@/lib/utils"
import type { Flow, FlowNode } from "@/lib/projects"

import styles from "./flow.module.css"

const COLUMNS = ["", "sm:grid-cols-1", "sm:grid-cols-2", "sm:grid-cols-3"]
const TURNS = [
  "",
  styles.turn1,
  styles.turn2,
  styles.turn3,
  styles.turn4,
  styles.turn5,
]

/** A piece of line, and the light that passes over it on its turn. */
function Line({ turn, className }: { turn: number; className: string }) {
  return (
    <span className={cn("absolute bg-foreground/60", className)}>
      <span
        className={cn("absolute inset-0 bg-mark", styles.light, TURNS[turn])}
      />
    </span>
  )
}

/** One centered stem, broken by the line that says how the two talk. */
function Stem({ via, turn }: { via?: string; turn: number }) {
  if (!via)
    return (
      <span className="relative mx-auto h-6 w-px">
        <Line turn={turn} className="inset-0" />
      </span>
    )
  return (
    <>
      <span className="relative mx-auto h-4 w-px">
        <Line turn={turn} className="inset-0" />
      </span>
      <span className="px-4 py-1 text-center text-body text-balance text-muted-foreground">
        {via}
      </span>
      <span className="relative mx-auto h-4 w-px">
        <Line turn={turn} className="inset-0" />
      </span>
    </>
  )
}

/**
 * One stem split over a row of boxes, or a row gathered into one stem. It is
 * laid out on the boxes' own columns and gap, so each line meets the middle
 * of its box. On a phone a row is one box, and the stem alone reaches it.
 */
function Branch({
  count,
  turn,
  gather = false,
}: {
  count: number
  turn: number
  gather?: boolean
}) {
  return (
    <span className={cn("hidden gap-x-4 sm:grid", COLUMNS[count])}>
      {Array.from({ length: count }, (_, index) => (
        <span key={index} className="relative h-4">
          <Line turn={turn} className="inset-y-0 left-1/2 w-px" />
          {index > 0 && (
            <Line
              turn={turn}
              className={cn(
                "right-1/2 -left-2 h-px",
                gather ? "bottom-0" : "top-0"
              )}
            />
          )}
          {index < count - 1 && (
            <Line
              turn={turn}
              className={cn(
                "-right-2 left-1/2 h-px",
                gather ? "bottom-0" : "top-0"
              )}
            />
          )}
        </span>
      ))}
    </span>
  )
}

function Box({ name, text }: FlowNode) {
  return (
    <span className="flex flex-col items-center justify-center p-4 text-center text-balance max-sm:not-first:border-t max-sm:not-first:border-foreground/60 sm:rounded-control sm:border sm:border-foreground/60">
      <span className="font-medium text-foreground">{name}</span>
      <span className="text-body text-muted-foreground">{text}</span>
    </span>
  )
}

/**
 * How a project works, drawn from data (`how.flow` in lib/projects.json):
 * rows of boxes from the top down, up to 3 in a row, as wide as the picture
 * above it. On a phone the boxes of one row stack into one. A light runs down
 * the lines once each time the drawing comes into view.
 */
export function FlowFigure({
  flow,
  className,
}: {
  flow: Flow
  className?: string
}) {
  const rootRef = useRef<HTMLDivElement>(null)
  const [lit, setLit] = useState(false)
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const observer = new IntersectionObserver(
      ([entry]) => setLit(Boolean(entry?.isIntersecting)),
      { threshold: 0.6 }
    )
    observer.observe(root)
    return () => observer.disconnect()
  }, [])
  return (
    <div
      ref={rootRef}
      data-lit={lit || undefined}
      role="img"
      aria-label={flow.alt}
      data-slot="flow"
      className={cn("flex w-full flex-col", styles.flow, className)}
    >
      {flow.rows.map(({ via, boxes }, row) => {
        const above = flow.rows[row - 1]?.boxes.length ?? 0
        return (
          <span key={row} className="contents">
            {row > 0 && (
              <>
                {above > 1 && <Branch count={above} turn={row - 1} gather />}
                <Stem via={via} turn={row - 1} />
                {boxes.length > 1 && (
                  <Branch count={boxes.length} turn={row - 1} />
                )}
              </>
            )}
            <span
              className={cn(
                "grid max-sm:rounded-control max-sm:border max-sm:border-foreground/60 sm:gap-x-4",
                COLUMNS[boxes.length]
              )}
            >
              {boxes.map((box) => (
                <Box key={box.name} {...box} />
              ))}
            </span>
          </span>
        )
      })}
    </div>
  )
}
