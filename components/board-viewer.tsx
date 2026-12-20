"use client"

import { useEffect, useRef } from "react"

/**
 * A circuit board to turn in the hand (lib/board-scene.ts). three and the
 * model load when the viewer mounts, not with the page. A click or tap turns
 * it over, and so do Enter and Space on the keyboard.
 */
export function BoardViewer({
  model,
  title,
  className,
}: {
  model: string
  /** What the board is, for screen readers. */
  title: string
  className?: string
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sceneRef = useRef<{ flip(): void } | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let scene: import("@/lib/board-scene").BoardScene | null = null
    let cancelled = false
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    void import("@/lib/board-scene").then(({ BoardScene }) => {
      if (cancelled) return
      scene = new BoardScene(canvas, model, still)
      sceneRef.current = scene
    })
    const observer = new ResizeObserver(() => scene?.resize())
    observer.observe(canvas)
    return () => {
      cancelled = true
      observer.disconnect()
      scene?.dispose()
      sceneRef.current = null
    }
  }, [model])

  return (
    <div data-slot="card-stage" className={className}>
      <canvas
        ref={canvasRef}
        role="button"
        tabIndex={0}
        aria-label={`${title}, turn it over`}
        onKeyDown={(event) => {
          if (event.key !== "Enter" && event.key !== " ") return
          event.preventDefault()
          sceneRef.current?.flip()
        }}
        className="size-full cursor-grab outline-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"
      />
    </div>
  )
}
