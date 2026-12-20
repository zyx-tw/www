"use client"

import { usePathname } from "next/navigation"
import { useEffect, useRef } from "react"

import type { SceneV1 } from "@/lib/3d"
import type { AsciiMark } from "@/lib/ascii-mark"
import sceneFile from "@/lib/home-scene.json"
import { Screensaver } from "@/components/ui/screensaver"

const SHAPE = { ...sceneFile.shape, bevel: 0.12 } as SceneV1["shape"]
const CELL_SCALE = 0.6
const INK = "#c77dff"

/**
 * The home's screensaver: after a minute without input the page goes black
 * and the mark, in characters like the home's own, bounces and turns until
 * any input. The mark is built when the screensaver starts and dropped when
 * it ends, so an awake page pays nothing.
 */
export function HomeScreensaver() {
  if (usePathname() !== "/") return null
  return (
    <Screensaver idle={60}>
      <SaverMark />
    </Screensaver>
  )
}

function SaverMark() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    let mark: AsciiMark | null = null
    let cancelled = false
    void import("@/lib/ascii-mark").then(({ AsciiMark }) => {
      if (cancelled) return
      try {
        mark = new AsciiMark(canvas, SHAPE, CELL_SCALE)
      } catch {
        return
      }
      mark.setColors(INK, "#000", 1)
      mark.resize(getComputedStyle(canvas).fontFamily)
      mark.setMotion(true)
      mark.enter()
    })
    return () => {
      cancelled = true
      mark?.destroy()
    }
  }, [])

  return <canvas ref={ref} className="block size-80 font-mono" />
}
