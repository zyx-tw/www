"use client"

import { usePathname } from "next/navigation"
import { useEffect, useRef } from "react"

import { cn } from "@/lib/utils"

import type { SceneV1 } from "@/lib/3d"

import { LEAVE_EVENT, OUT } from "@/components/page-decode"
import { filmTake } from "@/components/film-layer"
import type { AsciiMark } from "@/lib/ascii-mark"
import sceneFile from "@/lib/home-scene.json"
import { glyphFont } from "@/lib/glyph-grid"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import { useScreensaver } from "@/components/ui/screensaver"

/** The mark as saved from 3d.zyx.tw, with the rounder edges the home uses. */
const SHAPE = { ...sceneFile.shape, bevel: 0.12 } as SceneV1["shape"]

/** The size of a character cell of the mark. */
const CELL_SCALE = 0.6

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)"

/**
 * The mark's color follows the day of the week, red to violet from Monday to
 * Sunday, skipping orange: full colors on the dark page, where the mark also glows, and deeper
 * ones on the light page. Content, not chrome (DESIGN.md, Color).
 */
const WEEKDAY_INK = {
  // Sunday first, as getDay() counts.
  dark: [
    "#c77dff",
    "#ff5a5a",
    "#ffe04a",
    "#4ade80",
    "#2dd4bf",
    "#4aa8ff",
    "#7b7bff",
  ],
  light: [
    "#8b3fd1",
    "#d42a2a",
    "#a88a00",
    "#16a34a",
    "#0f8f80",
    "#1d6fd6",
    "#4a45d6",
  ],
}

function weekdayInk(dark: boolean) {
  return WEEKDAY_INK[dark ? "dark" : "light"][new Date().getDay()]!
}

/**
 * The zyx mark in characters, swaying slowly over the stars; a drag on it
 * turns it and throws it (lib/ascii-mark.ts). It lives in the root layout
 * and shows on the home alone: three.js loads on the first visit to the
 * home, and the mark is built once and kept, so coming back to the home
 * builds nothing. It decodes in each time, and scrambles out with the page
 * when a link leaves the home. Without WebGL the home is the stars alone.
 * Decorative: the page's heading names the site.
 */
export function HomeMark() {
  const ref = useRef<HTMLCanvasElement>(null)
  const markRef = useRef<AsciiMark | null>(null)
  const stop = useRef(() => {})
  const reducedMotion = useReducedMotion()
  const home = usePathname() === "/"
  const shown = useRef(home)
  // A minute without input on the home: the corners fade and the mark,
  // still its size, drifts off the middle and bounces off the edges.
  useScreensaver(ref, {
    idle: 60,
    active: home ? undefined : false,
    box: () => markRef.current?.inkBox() ?? null,
  })

  useEffect(() => {
    shown.current = home
    const canvas = ref.current
    // www-dev only (#294): a film take draws the star itself.
    if (!canvas || filmTake()) return
    const existing = markRef.current
    if (existing) {
      if (!home) return existing.stop()
      existing.resize(getComputedStyle(canvas).fontFamily)
      existing.setMotion(!window.matchMedia(REDUCED_MOTION).matches)
      existing.enter()
      return
    }
    if (!home) return
    let cancelled = false
    void import("@/lib/ascii-mark").then(({ AsciiMark }) => {
      if (cancelled || markRef.current) return
      let mark: AsciiMark
      try {
        mark = new AsciiMark(canvas, SHAPE, CELL_SCALE)
      } catch {
        return
      }
      const family = getComputedStyle(canvas).fontFamily
      const paint = () => {
        const dark = document.documentElement.classList.contains("dark")
        mark.setColors(
          weekdayInk(dark),
          getComputedStyle(document.documentElement).getPropertyValue(
            "--background"
          ),
          dark ? 1 : 0
        )
      }
      const resize = new ResizeObserver(() => {
        if (shown.current) mark.resize(family)
      })
      resize.observe(canvas)
      const theme = new MutationObserver(paint)
      theme.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["class"],
      })
      paint()
      mark.resize(family)
      // Glyphs drawn on a canvas cannot start a webfont load; once the face
      // is in, draw them again. The load rejects when a fallback face is
      // missing (no Arial on Linux), and the face is in all the same.
      document.fonts
        ?.load(glyphFont(16, family))
        .catch(() => undefined)
        .then(() => {
          if (markRef.current === mark && shown.current) mark.resize(family)
        })
      mark.setMotion(!window.matchMedia(REDUCED_MOTION).matches)
      mark.enter()
      const leave = () => {
        if (shown.current) mark.leave(OUT)
      }
      document.addEventListener(LEAVE_EVENT, leave)
      markRef.current = mark
      stop.current = () => {
        document.removeEventListener(LEAVE_EVENT, leave)
        resize.disconnect()
        theme.disconnect()
        mark.destroy()
        markRef.current = null
      }
    })
    return () => {
      cancelled = true
    }
  }, [home])

  // The mark goes with the layout, not with a page.
  useEffect(() => () => stop.current(), [])

  useEffect(() => {
    if (shown.current) markRef.current?.setMotion(!reducedMotion)
  }, [reducedMotion])

  return (
    <canvas
      ref={ref}
      aria-hidden
      data-slot="home-mark"
      className={cn(
        // The background is for Safari, which tints its bars from a fixed
        // element at the top: a clear canvas turned them black.
        "fixed inset-0 size-full touch-pinch-zoom bg-background font-mono text-foreground data-dragging:cursor-grabbing data-over:cursor-grab",
        !home && "hidden"
      )}
    />
  )
}
