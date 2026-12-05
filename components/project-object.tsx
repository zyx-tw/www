"use client"

import { useEffect, useLayoutEffect, useRef } from "react"

import { cn } from "@/lib/utils"

import { decodeText, LEAVE_EVENT, OUT } from "@/components/page-decode"
import { useShowcase } from "@/components/showcase"
import { PixelStage } from "@/lib/pixel-object"
import { projectObject } from "@/lib/project-objects"
import { useReducedMotion } from "@/hooks/use-reduced-motion"

/**
 * The works page's picture: the object of the project on stage
 * (lib/project-objects.ts), drawn straight on the page with no frame, and
 * from lg the project's purpose under it, since the rows are names alone
 * there. The object leaves from the bottom up as the page scrambles out.
 * Decorative: the list carries the links and the purposes, so all of it is
 * hidden from assistive tech.
 */
export function ProjectObject({ className }: { className?: string }) {
  const { projects, active, toggleHold } = useShowcase()
  const reducedMotion = useReducedMotion()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const purposeRef = useRef<HTMLParagraphElement>(null)
  const stageRef = useRef<PixelStage | null>(null)
  const project = projects[active]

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

  // Each project's object starts from its first moment.
  const slug = project?.slug
  useEffect(() => {
    const object = slug ? projectObject(slug) : undefined
    if (object) stageRef.current?.show(object, !reducedMotion)
  }, [slug, reducedMotion])

  // A new project's purpose decodes in. The first one decodes with the rest
  // of the page.
  const first = useRef(true)
  useLayoutEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const purpose = purposeRef.current
    if (!purpose || reducedMotion) return
    return decodeText(purpose)
  }, [active, reducedMotion])

  return (
    <div
      aria-hidden
      data-slot="project-object"
      className={cn("flex flex-col gap-y-3 select-none", className)}
      onPointerUp={(event) => {
        if (event.pointerType !== "mouse") toggleHold()
      }}
    >
      <canvas ref={canvasRef} className="pixelated aspect-4/3 w-full" />
      <p
        ref={purposeRef}
        key={active}
        className="hidden text-muted-foreground lg:block"
      >
        {project?.purpose}
      </p>
    </div>
  )
}
