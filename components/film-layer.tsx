"use client"

import { usePathname } from "next/navigation"
import { useEffect, useRef } from "react"

import { useScreensaver } from "@/components/ui/screensaver"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import type { Film, View } from "@/lib/film"
import { DRIFT, type Drift } from "@/lib/film-colors"

const KEY = "film-drift"

/**
 * www-dev only (#294): `?drift=slow|mid|fast` sets how fast the colours
 * change, until the speed is picked. The tab keeps it, as links carry no
 * query.
 */
function driftAsked(): Drift {
  try {
    const asked = new URLSearchParams(window.location.search).get("drift")
    if (asked) sessionStorage.setItem(KEY, asked)
    const kept = sessionStorage.getItem(KEY) ?? ""
    return kept in DRIFT ? (kept as Drift) : "mid"
  } catch {
    return "mid"
  }
}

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
    let resize: ResizeObserver | undefined
    void import("@/lib/film").then(({ Film }) => {
      if (gone) return
      let film: Film
      try {
        film = new Film(
          canvas,
          driftAsked(),
          getComputedStyle(canvas).fontFamily
        )
      } catch (error) {
        console.error(error)
        return
      }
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
      const strip = band.getContext("2d")
      film.onDraw = () => {
        const height = band.clientHeight
        if (!strip || !height) return
        const scale = canvas.width / canvas.clientWidth
        const h = Math.round(height * scale)
        if (band.width !== canvas.width || band.height !== h) {
          band.width = canvas.width
          band.height = h
        }
        strip.drawImage(canvas, 0, 0, canvas.width, h, 0, 0, canvas.width, h)
      }
      resize = new ResizeObserver(() => film.resize())
      resize.observe(canvas)
      film.setMotion(!latest.current.reducedMotion)
      film.setView(viewOf(latest.current.pathname))
      document.fonts?.ready.then(() => film.drawAtlas())
    })
    return () => {
      gone = true
      resize?.disconnect()
      filmRef.current?.destroy()
      filmRef.current = null
    }
  }, [])

  useEffect(() => {
    latest.current = { pathname, reducedMotion }
    filmRef.current?.setMotion(!reducedMotion)
    filmRef.current?.setView(viewOf(pathname))
  }, [pathname, reducedMotion])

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
