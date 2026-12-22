"use client"

import { usePathname } from "next/navigation"
import { useEffect, useRef, useState } from "react"

import type { Film, Look, Take, View } from "@/lib/film"
import { PALETTES, type ColorName } from "@/lib/film-colors"
import { useReducedMotion } from "@/hooks/use-reduced-motion"

const KEY = "film-look"

/** What `?film=a` shows with nothing else said. */
const FIRST: Look = { shape: 1, grain: 2, color: "ember" }

/**
 * www-dev only (#294): `?film=a` puts the site in the film look, and `shape`
 * (1, 2), `grain` (1, 2) and `color` (a name in lib/film-colors.ts) change
 * it, in any mix. The tab keeps them, as links carry no query; `?film=off`
 * leaves it. 0 is the first round's shape and grain, `b` and `c` its other
 * takes.
 */
function filmAsked(): { take: Take; look: Look } | null {
  // Other trials live under /dev, and are judged on the plain site.
  if (window.location.pathname.startsWith("/dev/")) return null
  try {
    const asked = new URLSearchParams(window.location.search)
    if (asked.has("film")) sessionStorage.setItem(KEY, asked.toString())
    const kept = new URLSearchParams(sessionStorage.getItem(KEY) ?? "")
    const take = kept.get("film")
    if (take !== "a" && take !== "b" && take !== "c") return null
    if (take !== "a")
      return { take, look: { shape: 0, grain: 0, color: "ember" } }
    const step = (name: "shape" | "grain") =>
      /^[012]$/.test(kept.get(name) ?? "")
        ? Number(kept.get(name))
        : FIRST[name]
    const color = kept.get("color") ?? ""
    return {
      take,
      look: {
        shape: step("shape"),
        grain: step("grain"),
        color: color in PALETTES ? (color as ColorName) : FIRST.color,
      },
    }
  } catch {
    return null
  }
}

export function filmTake(): Take | null {
  return filmAsked()?.take ?? null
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
        film = new Film(
          canvas,
          take,
          filmAsked()!.look,
          getComputedStyle(canvas).fontFamily
        )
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
      film.setView(viewOf(latest.current.pathname))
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
    filmRef.current?.setView(viewOf(pathname))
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
