"use client"

import { usePathname } from "next/navigation"
import { useEffect, useRef, useState } from "react"

import type { Film, Take, View } from "@/lib/film"
import { useReducedMotion } from "@/hooks/use-reduced-motion"

const KEY = "film-take"

/**
 * www-dev only (#294): `?film=a`, `b` or `c` puts the site in a take, kept
 * for the tab as links carry no query; `?film=off` leaves it.
 */
export function filmTake(): Take | null {
  // Other trials live under /dev, and are judged on the plain site.
  if (window.location.pathname.startsWith("/dev/")) return null
  try {
    const asked = new URLSearchParams(window.location.search).get("film")
    if (asked !== null) {
      if (/^[abc]$/.test(asked)) sessionStorage.setItem(KEY, asked)
      else sessionStorage.removeItem(KEY)
    }
    return sessionStorage.getItem(KEY) as Take | null
  } catch {
    return null
  }
}

/** Monday red to Sunday violet, as the mark today; Sunday first. */
const WEEKDAY = [
  [0.78, 0.49, 1],
  [1, 0.35, 0.35],
  [1, 0.88, 0.29],
  [0.29, 0.87, 0.5],
  [0.18, 0.83, 0.75],
  [0.29, 0.66, 1],
  [0.48, 0.48, 1],
] as const

function viewOf(pathname: string): View {
  if (pathname === "/") return "home"
  if (pathname === "/work") return "work"
  if (pathname.startsWith("/work/")) return "project"
  if (pathname === "/info") return "info"
  return "other"
}

/**
 * The lit film behind every page, and a strip of the same film over the
 * page's text under the top corners, so text fades out there as it did into
 * the solid band.
 */
export function FilmLayer() {
  const pathname = usePathname()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const bandRef = useRef<HTMLCanvasElement>(null)
  const filmRef = useRef<Film | null>(null)
  const [take, setTake] = useState<Take | null>(null)
  const reducedMotion = useReducedMotion()
  const trial = pathname.startsWith("/dev/")
  const latest = useRef({ pathname, reducedMotion })

  useEffect(() => {
    const now = filmTake()
    setTake(now)
    if (now) document.documentElement.dataset.film = now
    else delete document.documentElement.dataset.film
  }, [trial])

  useEffect(() => {
    const canvas = canvasRef.current
    const band = bandRef.current
    if (!take || !canvas || !band) return
    let gone = false
    let resize: ResizeObserver | undefined
    void import("@/lib/film").then(({ Film }) => {
      if (gone) return
      let film: Film
      try {
        film = new Film(canvas, take, getComputedStyle(canvas).fontFamily)
      } catch (error) {
        console.error(error)
        return
      }
      filmRef.current = film
      if (process.env.NODE_ENV === "development")
        Object.assign(window, { film })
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
      film.setView(viewOf(latest.current.pathname), [
        ...WEEKDAY[new Date().getDay()]!,
      ])
      document.fonts?.ready.then(() => film.drawAtlas())
    })
    return () => {
      gone = true
      resize?.disconnect()
      filmRef.current?.destroy()
      filmRef.current = null
    }
  }, [take])

  useEffect(() => {
    latest.current = { pathname, reducedMotion }
    filmRef.current?.setMotion(!reducedMotion)
    filmRef.current?.setView(viewOf(pathname), [
      ...WEEKDAY[new Date().getDay()]!,
    ])
  }, [pathname, reducedMotion])

  if (!take) return null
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
    </>
  )
}
