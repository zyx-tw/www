"use client"

import { cornerLink, CornerTip } from "@/components/corners"
import { usePaused, setPaused } from "@/hooks/use-paused"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import { cn } from "@/lib/utils"

/**
 * Stops the film and starts it again (WCAG 2.2.2): two bars, or a triangle
 * while it stands. Under reduced motion it stands already, so there is
 * nothing to stop.
 */
export function FilmPause() {
  const paused = usePaused()
  const reducedMotion = useReducedMotion()
  if (reducedMotion) return null
  const label = paused ? "Play background" : "Pause background"
  return (
    <CornerTip tip={label}>
      <button
        type="button"
        aria-label={label}
        onClick={() => setPaused(!paused)}
        // The two bars are small, so a finger gets 44px around them.
        className={cn(
          cornerLink,
          "flex h-6 cursor-pointer items-center after:-inset-x-4 after:h-11"
        )}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 10 12"
          fill="currentColor"
          className="h-3 w-auto"
        >
          <path d={paused ? "M0 0 10 6 0 12Z" : "M0 0H3V12H0ZM7 0H10V12H7Z"} />
        </svg>
      </button>
    </CornerTip>
  )
}
