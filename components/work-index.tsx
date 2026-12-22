"use client"

import { useEffect, useRef, useState, useSyncExternalStore } from "react"

import { ProjectObject } from "@/components/project-object"
import { SectionTitle } from "@/components/section-title"
import { OpenWindow } from "@/components/site-windows"
import type { WindowDescriptor } from "@/components/ui/window"
import { enterRow } from "@/lib/layout"
import { cn } from "@/lib/utils"

type Group = {
  id: string
  label: string
  projects: { slug: string; name: string; open: WindowDescriptor }[]
}

const TOUCH = "(hover: none)"

function subscribe(onChange: () => void) {
  const query = window.matchMedia(TOUCH)
  query.addEventListener("change", onChange)
  return () => query.removeEventListener("change", onChange)
}

/** True on a screen that is touched, where nothing hovers. */
function useTouch() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(TOUCH).matches,
    () => false
  )
}

/**
 * Work's names, group by group, with one project in the light at a time: the
 * one under the pointer or the keyboard's focus, or, where nothing hovers,
 * the one nearest the middle of the screen. The other names dim.
 *
 * From xl up the margin has room for its drawing, which lights up beside the
 * list. Below that every name carries its own small drawing, still and dim
 * until its turn.
 */
export function WorkIndex({ groups }: { groups: Group[] }) {
  const root = useRef<HTMLDivElement>(null)
  const touch = useTouch()
  const [picked, setPicked] = useState<string | null>(null)
  const [near, setNear] = useState<string | null>(null)
  const lit = picked ?? (touch ? near : null)
  // The drawing beside the list stays on while it fades out.
  const [shown, setShown] = useState<string | null>(null)
  if (lit && lit !== shown) setShown(lit)

  useEffect(() => {
    if (!touch) return
    let frame = 0
    const measure = () => {
      frame = 0
      const middle = window.innerHeight / 2
      let best: string | null = null
      let least = Infinity
      root.current
        ?.querySelectorAll<HTMLElement>("li[data-project]")
        .forEach((item) => {
          const box = item.getBoundingClientRect()
          const away = Math.abs(box.top + box.height / 2 - middle)
          // Two on one row are as near; the first keeps it.
          if (away < least - 1) {
            least = away
            best = item.dataset.project!
          }
        })
      setNear(best)
    }
    const later = () => {
      frame ||= requestAnimationFrame(measure)
    }
    later()
    window.addEventListener("scroll", later, { passive: true })
    window.addEventListener("resize", later)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener("scroll", later)
      window.removeEventListener("resize", later)
    }
  }, [touch])

  let row = 0
  return (
    <div ref={root} className="flex flex-col gap-y-(--group)">
      {groups.map((group) => (
        <section key={group.id} aria-labelledby={`group-${group.id}`}>
          <SectionTitle
            id={`group-${group.id}`}
            title={group.label}
            className={cn("text-muted-foreground", enterRow(++row))}
          />
          <ul className="mt-(--lead) grid grid-cols-2 gap-x-5 gap-y-(--row) lg:grid-cols-3">
            {group.projects.map(({ slug, name, open }) => (
              <li
                key={slug}
                data-project={slug}
                data-lit={lit === slug || undefined}
                onPointerEnter={(event) =>
                  event.pointerType === "mouse" && setPicked(slug)
                }
                onPointerLeave={() => setPicked(null)}
                onFocus={(event) =>
                  event.target.matches(":focus-visible") && setPicked(slug)
                }
                onBlur={() => setPicked(null)}
                className={cn(
                  "group/project relative flex flex-col items-start gap-1",
                  enterRow(++row)
                )}
              >
                <ProjectObject
                  slug={slug}
                  still={lit !== slug}
                  className="opacity-50 transition-opacity duration-overlay group-data-lit/project:opacity-100 xl:hidden"
                />
                {/* The button stretches over its cell, and on a phone over
                    half the gap above and below, so a tap between names
                    still lands on one. */}
                <OpenWindow
                  open={open}
                  className={cn(
                    "terminal-link text-left font-medium transition-colors duration-state after:absolute after:inset-0 max-sm:after:-inset-y-2",
                    lit && lit !== slug && "text-muted-foreground"
                  )}
                >
                  {name}
                </OpenWindow>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <div
        aria-hidden
        data-slot="work-drawing"
        data-lit={lit ? "" : undefined}
        className="w-work-margin pointer-events-none fixed inset-y-0 right-0 flex items-center justify-center p-5 opacity-0 transition-opacity duration-overlay data-lit:opacity-100 max-xl:hidden"
      >
        <ProjectObject slug={shown ?? undefined} still={!lit} />
      </div>
    </div>
  )
}
