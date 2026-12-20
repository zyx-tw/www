"use client"

import { useEffect, useRef } from "react"

/**
 * A laminated certificate to turn in the hand (lib/card-scene.ts). three
 * loads when the viewer mounts, not with the page. A click or tap turns it
 * over, and so do Enter and Space on the keyboard.
 */
export function CardViewer({
  front,
  back,
  title,
  className,
  stage,
}: {
  front: string
  back: string
  /** What the card is, for screen readers. */
  title: string
  className?: string
  /** Puts the card on its own dark stage, for a light window body. */
  stage?: boolean
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sceneRef = useRef<{ flip(): void } | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let scene: import("@/lib/card-scene").CardScene | null = null
    let cancelled = false
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    void import("@/lib/card-scene").then(({ CardScene }) => {
      if (cancelled) return
      scene = new CardScene(canvas, { front, back }, still)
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
  }, [front, back])

  return (
    <div data-slot={stage ? "card-stage" : undefined} className={className}>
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
