"use client"

import { useEffect, useRef } from "react"

import { cn } from "@/lib/utils"
import { projectScreens } from "@/lib/projects"

import { cornerLink } from "@/components/corners"
import { OpenWindow } from "@/components/site-windows"

import { LEAVE_EVENT, OUT } from "@/components/page-decode"
import { useShowcase } from "@/components/showcase"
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
  className,
}: {
  slug: string | undefined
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
    if (object) stageRef.current?.show(object, !reducedMotion)
  }, [slug, reducedMotion])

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

/**
 * The works page's picture: the object of the project on stage, and from lg
 * the project's purpose under it, since the rows are names alone there. The
 * list carries the links and the purposes, so all of it is hidden from
 * assistive tech.
 */
export function ShowcaseObject({ className }: { className?: string }) {
  const { projects, active, toggleHold } = useShowcase()
  const project = projects[active]
  const screens = project && projectScreens(project)

  return (
    <div className={cn("flex flex-col gap-y-3", className)}>
      <div
        aria-hidden
        className="flex flex-col gap-y-3 select-none"
        onPointerUp={(event) => {
          if (event.pointerType !== "mouse") toggleHold()
        }}
      >
        <ProjectObject slug={project?.slug} />
        <p key={active} className="hidden text-muted-foreground lg:block">
          {project?.purpose}
        </p>
      </div>
      {/* A larger project's real screens, in a window. */}
      {screens && (
        <OpenWindow
          key={project.slug}
          open={screens}
          className={cn(cornerLink, "hidden self-start lg:block")}
        >
          Screens
        </OpenWindow>
      )}
    </div>
  )
}
