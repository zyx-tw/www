"use client"

import * as React from "react"

import { cn } from "../../lib/utils"

// A screensaver of the early 2000s: after a while with no input the screen
// goes black and the children bounce off its edges while they tumble, like
// the 3D text screensaver of that time. Any input ends it at once. It never
// starts on a hidden tab, while a video plays, while a field has focus or
// under reduced motion, and it is hidden from screen readers.

const INPUTS = [
  "pointermove",
  "pointerdown",
  "keydown",
  "wheel",
  "touchstart",
  "scroll",
] as const

// Pixels per second the children travel, and degrees per second they turn.
const SPEED = 140
const TURN = 60

function busy() {
  if (document.hidden) return true
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return true
  const active = document.activeElement
  if (
    active instanceof HTMLElement &&
    (active.isContentEditable ||
      active.matches("input, textarea, select, [role=textbox]"))
  )
    return true
  return Array.from(document.querySelectorAll("video")).some(
    (video) => !video.paused && !video.ended
  )
}

function Screensaver({
  idle = 60,
  active,
  onActiveChange,
  className,
  children,
}: {
  /** Seconds without input before it starts. */
  idle?: number
  /** Shows it now when true; leave unset to start on idle alone. */
  active?: boolean
  /** Called when it starts or ends, by idle or by input. */
  onActiveChange?: (active: boolean) => void
  className?: string
  /** What bounces: a logo, a word, a small 3D scene. */
  children: React.ReactNode
}) {
  const [idleOn, setIdleOn] = React.useState(false)
  const on = active ?? idleOn
  const changeRef = React.useRef(onActiveChange)
  React.useEffect(() => {
    changeRef.current = onActiveChange
  })

  // The idle timer, reset by every input.
  React.useEffect(() => {
    let timer = 0
    const arm = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(function check() {
        if (busy()) {
          timer = window.setTimeout(check, idle * 1000)
          return
        }
        setIdleOn(true)
        changeRef.current?.(true)
      }, idle * 1000)
    }
    const input = () => {
      setIdleOn((was) => {
        if (was) changeRef.current?.(false)
        return false
      })
      arm()
    }
    INPUTS.forEach((name) =>
      window.addEventListener(name, input, { passive: true, capture: true })
    )
    document.addEventListener("visibilitychange", input)
    arm()
    return () => {
      window.clearTimeout(timer)
      INPUTS.forEach((name) =>
        window.removeEventListener(name, input, { capture: true })
      )
      document.removeEventListener("visibilitychange", input)
    }
  }, [idle])

  // A controlled one still ends on input.
  React.useEffect(() => {
    if (active === undefined || !active) return
    // Skip the input that turned it on (the click on a Preview button).
    const since = performance.now()
    const end = (event: Event) => {
      if (event.timeStamp - since < 300) return
      changeRef.current?.(false)
    }
    INPUTS.forEach((name) =>
      window.addEventListener(name, end, { passive: true, capture: true })
    )
    return () =>
      INPUTS.forEach((name) =>
        window.removeEventListener(name, end, { capture: true })
      )
  }, [active])

  if (!on) return null
  return <ScreensaverLayer className={className}>{children}</ScreensaverLayer>
}

function ScreensaverLayer({
  className,
  children,
}: {
  className?: string
  children: React.ReactNode
}) {
  const layerRef = React.useRef<HTMLDivElement>(null)
  const itemRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    const layer = layerRef.current
    const item = itemRef.current
    if (!layer || !item) return
    let x = Math.random() * Math.max(0, layer.clientWidth - item.offsetWidth)
    let y = Math.random() * Math.max(0, layer.clientHeight - item.offsetHeight)
    let dx = SPEED
    let dy = SPEED * 0.7
    let turn = 0
    let last = performance.now()
    let frame = 0
    const step = (now: number) => {
      // A hidden tab stops frames; do not jump on return.
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const maxX = layer.clientWidth - item.offsetWidth
      const maxY = layer.clientHeight - item.offsetHeight
      x += dx * dt
      y += dy * dt
      if (x <= 0 || x >= maxX) {
        dx = -dx
        x = Math.min(Math.max(x, 0), Math.max(maxX, 0))
      }
      if (y <= 0 || y >= maxY) {
        dy = -dy
        y = Math.min(Math.max(y, 0), Math.max(maxY, 0))
      }
      turn = (turn + TURN * dt) % 360
      item.style.setProperty("--saver-x", `${x}px`)
      item.style.setProperty("--saver-y", `${y}px`)
      item.style.setProperty("--saver-turn", `${turn}deg`)
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [])

  return (
    <div
      ref={layerRef}
      data-slot="screensaver"
      aria-hidden="true"
      className={cn("fixed inset-0 z-100 overflow-hidden", className)}
    >
      <div ref={itemRef} data-slot="screensaver-item" className="w-fit">
        {children}
      </div>
    </div>
  )
}

export { Screensaver }
