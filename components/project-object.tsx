"use client"

import { useEffect, useRef } from "react"

import { cn } from "@/lib/utils"

import { LEAVE_EVENT, OUT } from "@/components/page-decode"
import { PixelStage } from "@/lib/pixel-object"
import { projectObject } from "@/lib/project-objects"
import { useReducedMotion } from "@/hooks/use-reduced-motion"

/**
 * A project's picture: its object (lib/project-objects.ts), drawn straight
 * on the page with no frame, 320 by 240 at most and centered in its column
 * below lg. A new slug starts that object from its first moment, and the
 * object leaves from the bottom up as the page scrambles out. Decorative, so
 * it is hidden from assistive tech.
 */
export function ProjectObject({
  slug,
  still = false,
  className,
}: {
  slug: string | undefined
  /** Hold it at one moment, as reduced motion does. */
  still?: boolean
  className?: string
}) {
  const reducedMotion = useReducedMotion()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<PixelStage | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const stage = new PixelStage(canvas)
    stageRef.current = stage
    const leave = () => stage.leave(OUT)
    document.addEventListener(LEAVE_EVENT, leave)
    return () => {
      document.removeEventListener(LEAVE_EVENT, leave)
      stage.destroy()
      stageRef.current = null
    }
  }, [])

  useEffect(() => {
    const object = slug ? projectObject(slug) : undefined
    if (object) stageRef.current?.show(object, !reducedMotion && !still)
  }, [slug, still, reducedMotion])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      data-slot="project-object"
      className={cn(
        "pixelated aspect-4/3 w-full max-w-80 max-lg:mx-auto",
        className
      )}
    />
  )
}
