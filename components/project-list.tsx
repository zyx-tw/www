"use client"

import Link from "next/link"
import { useEffect, useRef, useSyncExternalStore } from "react"

import { cn } from "@/lib/utils"
import { enterRow } from "@/lib/layout"

import { useShowcase } from "@/components/showcase"
import { projectPath } from "@/lib/projects"

// The lg breakpoint, where the list becomes the column beside the picture.
const WIDE = "(min-width: 64rem)"

function subscribeWide(onChange: () => void) {
  const query = window.matchMedia(WIDE)
  query.addEventListener("change", onChange)
  return () => query.removeEventListener("change", onChange)
}

/**
 * One row per project. The project on stage is marked, as the map
 * marks the name pointed at. A row opens the project's own page
 * (/project/<slug>), which links out.
 *
 * Below lg the picture (project-object.tsx) sits above the list and each row adds its purpose in
 * muted text on the right, wrapping below the name when both do not fit;
 * phones show the names alone. Hovering a row or focusing its link from the
 * keyboard puts that project on stage.
 *
 * From lg the list is the left column beside the picture, which has the
 * purpose under it, so the rows are names alone; the purpose stays for
 * screen readers. There the list is a wheel: the page's pointer stays at the
 * middle of the screen (app/project/page.tsx), the first row starts on it,
 * and scrolling brings each row to it in turn. The list is its own scroller,
 * between the header and the footer, and the page does not scroll. The row
 * on the pointer is the one on stage; the cursor picks nothing. Half the
 * list's height, less half a row, before the first row and after the last
 * lets both reach the pointer.
 */
export function ProjectList({ className }: { className?: string }) {
  const { projects, active, engage, release, point } = useShowcase()
  const listRef = useRef<HTMLUListElement>(null)
  const scrollerRef = useRef<HTMLElement>(null)
  const wide = useSyncExternalStore(
    subscribeWide,
    () => window.matchMedia(WIDE).matches,
    () => false
  )

  useEffect(() => {
    const list = listRef.current
    const scroller = scrollerRef.current
    if (!wide || !list || !scroller) return
    const rows = Array.from(list.children) as HTMLElement[]
    // The row on stage is the one nearest the middle line, read from the
    // scroll position on every frame that scrolls. (An observer on a
    // zero-height middle line missed rows in Safari's momentum scrolling,
    // and the mark stayed on a row that had moved away.)
    const middleOf = () =>
      scroller.getBoundingClientRect().top + scroller.clientHeight / 2
    const nearest = () => {
      const middle = middleOf()
      let best = 0
      let bestOff = Infinity
      rows.forEach((row, index) => {
        const box = row.getBoundingClientRect()
        const off = Math.abs(box.top + box.height / 2 - middle)
        if (off < bestOff) {
          best = index
          bestOff = off
        }
      })
      return { index: best, off: bestOff }
    }
    let frame = 0
    const onScroll = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => point(nearest().index))
    }
    // Where the scroll stops off a row (a fling that snapping missed), the
    // nearest row comes to the middle.
    let idle = 0
    const onStop = () => {
      window.clearTimeout(idle)
      idle = window.setTimeout(() => {
        const { index, off } = nearest()
        if (off > 1)
          rows[index]?.scrollIntoView({ block: "center", behavior: "smooth" })
      }, 160)
    }
    scroller.addEventListener("scroll", onScroll, { passive: true })
    scroller.addEventListener("scroll", onStop, { passive: true })
    point(nearest().index)

    // The page does not scroll, so the wheel anywhere on it, and the keys
    // that would scroll a page, turn the list instead.
    const onWheel = (event: WheelEvent) => {
      if (scroller.contains(event.target as Node)) return
      scroller.scrollBy({ top: event.deltaY })
    }
    const STEP: Record<string, number> = {
      ArrowDown: 1,
      ArrowUp: -1,
      PageDown: 5,
      PageUp: -5,
      " ": 5,
      Home: -rows.length,
      End: rows.length,
    }
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      )
        return
      if (target.closest("input, textarea, select, [contenteditable]")) return
      const step = STEP[event.key]
      if (step === undefined) return
      event.preventDefault()
      const middle =
        scroller.getBoundingClientRect().top + scroller.clientHeight / 2
      const current = rows.findIndex((row) => {
        const box = row.getBoundingClientRect()
        return box.top <= middle && box.bottom > middle
      })
      const next = Math.min(
        Math.max(
          current + (event.shiftKey && event.key === " " ? -step : step),
          0
        ),
        rows.length - 1
      )
      rows[next]?.scrollIntoView({ block: "center" })
    }
    document.addEventListener("wheel", onWheel, { passive: true })
    document.addEventListener("keydown", onKey)
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(idle)
      scroller.removeEventListener("scroll", onScroll)
      scroller.removeEventListener("scroll", onStop)
      document.removeEventListener("wheel", onWheel)
      document.removeEventListener("keydown", onKey)
      point(null)
    }
  }, [wide, point])

  return (
    <section
      ref={scrollerRef}
      aria-labelledby="projects-heading"
      // From lg the list scrolls inside itself and stops with one row on
      // the middle line; the page around it does not scroll.
      className={cn(
        "lg:snap-y lg:snap-mandatory lg:[scrollbar-width:none] lg:overflow-y-auto",
        className
      )}
    >
      <h2 id="projects-heading" className="sr-only">
        Projects
      </h2>
      <div aria-hidden className="hidden lg:block lg:h-1/2" />
      <ul
        ref={listRef}
        className="flex flex-col gap-y-(--row) lg:-mt-4.5 lg:gap-y-0"
      >
        {projects.map((project, index) => (
          <li
            key={project.slug}
            data-active={index === active ? "" : undefined}
            // A lone item on a wrapped line starts at the left edge, so
            // space-between is what moves the purpose between the two places.
            // From lg the 12 px between rows is padding instead of a gap, so
            // the rows touch and each one snaps to the screen's middle.
            className={cn(
              "group relative flex flex-wrap justify-between gap-x-5 lg:snap-center lg:py-1.5",
              enterRow(2 + index)
            )}
            onPointerEnter={(event) => {
              if (!wide && event.pointerType === "mouse") engage(index)
            }}
            onPointerLeave={(event) => {
              if (!wide && event.pointerType === "mouse") release(index)
            }}
          >
            {/* The link stretches over the whole row, and on phones over
                half the gap on each side, so a tap between rows still lands
                on one (40 px per row instead of 24). */}
            <Link
              href={projectPath(project)}
              className="terminal-link group-data-active:bg-(--mark)/20 group-data-active:text-(--mark) after:absolute after:inset-0 max-sm:text-muted-foreground max-sm:after:-inset-y-2"
              onFocus={(event) => {
                if (!event.currentTarget.matches(":focus-visible")) return
                // From lg the keyboard moves the wheel: the focused row
                // comes to the pointer.
                if (wide) {
                  event.currentTarget.scrollIntoView({ block: "center" })
                } else {
                  engage(index)
                }
              }}
              onBlur={() => release(index)}
            >
              {project.name}
            </Link>
            <span className="text-muted-foreground transition-colors group-data-active:text-foreground max-sm:sr-only lg:sr-only">
              {project.purpose}
            </span>
          </li>
        ))}
      </ul>
      <div aria-hidden className="hidden lg:-mt-4.5 lg:block lg:h-1/2" />
    </section>
  )
}
