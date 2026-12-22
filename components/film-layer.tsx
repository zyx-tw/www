"use client"

import { usePathname } from "next/navigation"
import { useEffect, useRef, useState } from "react"

import { useScreensaver } from "@/components/ui/screensaver"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import type { Film, View } from "@/lib/film"

function viewOf(pathname: string): View {
  if (pathname === "/") return "home"
  if (pathname === "/work") return "work"
  if (pathname.startsWith("/work/")) return "project"
  if (pathname === "/info") return "info"
  return "other"
}

/**
 * The lit film behind every page, and a strip of the same film over the
 * page's text under the top corners, so text fades out there. One canvas in
 * the root layout serves every page, so a page change only moves the light.
 */
export function FilmLayer() {
  const pathname = usePathname()
  // www-dev only: other trials live under /dev, and are judged without it.
  if (pathname.startsWith("/dev/")) return null
  return <Layer pathname={pathname} />
}

function Layer({ pathname }: { pathname: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const bandRef = useRef<HTMLCanvasElement>(null)
  const carryRef = useRef<HTMLSpanElement>(null)
  const filmRef = useRef<Film | null>(null)
  const [missing, setMissing] = useState(false)
  const reducedMotion = useReducedMotion()
  const latest = useRef({ pathname, reducedMotion })
  // A minute without input on the home: the corners fade, and the star
  // drifts off the middle and bounces off the edges. The canvas stays, as it
  // is the page's light too; an empty element takes the moves for the star.
  useScreensaver(carryRef, {
    idle: 60,
    active: pathname === "/" ? undefined : false,
    box: () => filmRef.current?.box() ?? null,
  })

  useEffect(() => {
    const canvas = canvasRef.current
    const band = bandRef.current
    const carry = carryRef.current
    if (!canvas || !band || !carry) return
    let gone = false
    const strip = band.getContext("2d")
    const resize = new ResizeObserver(() => filmRef.current?.resize())
    const start = () =>
      void import("@/lib/film")
        .then(({ Film }) => {
          if (gone) return
          const film = new Film(canvas, getComputedStyle(canvas).fontFamily)
          filmRef.current = film
          if (process.env.NODE_ENV === "development")
            Object.assign(window, { film })
          film.carried = () => {
            // Nothing to read until the screen saver has moved it.
            if (!carry.getAttribute("style")) return [0, 0]
            const [x = 0, y = 0] = getComputedStyle(carry)
              .translate.split(" ")
              .map((v) => parseFloat(v) || 0)
            return [x, y]
          }
          film.onDraw = () => {
            const height = band.clientHeight
            if (!strip || !height) return
            const scale = canvas.width / canvas.clientWidth
            const h = Math.round(height * scale)
            if (band.width !== canvas.width || band.height !== h) {
              band.width = canvas.width
              band.height = h
            }
            strip.drawImage(
              canvas,
              ...([0, 0, canvas.width, h] as const),
              ...([0, 0, canvas.width, h] as const)
            )
          }
          film.setMotion(!latest.current.reducedMotion)
          film.setView(viewOf(latest.current.pathname))
          film.resize()
          resize.observe(canvas)
          document.fonts?.ready.then(() => film.drawAtlas())
        })
        // No WebGL2: the page keeps its plain background.
        .catch(() => gone || setMissing(true))
    const stop = () => {
      filmRef.current?.destroy()
      filmRef.current = null
    }
    // A phone may take the context back while the tab is away.
    const lost = (event: Event) => {
      event.preventDefault()
      stop()
    }
    canvas.addEventListener("webglcontextlost", lost)
    canvas.addEventListener("webglcontextrestored", start)
    start()
    return () => {
      gone = true
      resize.disconnect()
      canvas.removeEventListener("webglcontextlost", lost)
      canvas.removeEventListener("webglcontextrestored", start)
      stop()
    }
  }, [])

  useEffect(() => {
    latest.current = { pathname, reducedMotion }
    filmRef.current?.setMotion(!reducedMotion)
    filmRef.current?.setView(viewOf(pathname))
  }, [pathname, reducedMotion])

  if (missing) return null
  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden
        data-slot="film"
        // The home has nothing under the pointer but the star.
        data-home={pathname === "/" || undefined}
      />
      <canvas ref={bandRef} aria-hidden data-slot="film-band" />
      <span ref={carryRef} aria-hidden className="pointer-events-none fixed" />
    </>
  )
}
