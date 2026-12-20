"use client"

import { useEffect, useRef } from "react"

import { cn } from "@/lib/utils"
import { cornerLink } from "@/components/corners"

/**
 * A laminated certificate to turn in the hand (lib/card-scene.ts). three
 * loads when the viewer mounts, not with the page. The flip button turns it
 * over, for reduced motion and for the keyboard.
 */
export function CardViewer({
  front,
  back,
  title,
  className,
  flip,
  stage,
}: {
  front: string
  back: string
  /** What the card is, for screen readers. */
  title: string
  className?: string
  /** Draws the flip control elsewhere, such as in a window's footer. */
  flip?: (turn: () => void) => React.ReactNode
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

  const turn = () => sceneRef.current?.flip()
  const canvas = (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={title}
      className="size-full cursor-grab active:cursor-grabbing"
    />
  )
  if (flip)
    return (
      <>
        <div data-slot={stage ? "card-stage" : undefined} className={className}>
          {canvas}
        </div>
        {flip(turn)}
      </>
    )
  return (
    <div className={cn("relative", className)}>
      {canvas}
      <button
        type="button"
        className={cn(cornerLink, "absolute right-0 bottom-0")}
        onClick={turn}
      >
        FLIP
      </button>
    </div>
  )
}
