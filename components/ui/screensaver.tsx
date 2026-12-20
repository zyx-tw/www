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

// On after `idle` seconds without input, off at the next input; `active`
// turns it on by hand. Shared by both modes.
function useIdle(
  idle: number,
  active: boolean | undefined,
  onActiveChange: ((active: boolean) => void) | undefined
) {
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

  return on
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
  const on = useIdle(idle, active, onActiveChange)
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

// How long a moved element takes to glide back home.
const RETURN_MS = 600

/**
 * The screensaver in place: after `idle` seconds without input the element
 * in `ref` keeps its size and starts moving from where it is, in a random
 * direction, bouncing off the edges of the screen. While it runs the root
 * carries `data-screensaver`, so anything marked `data-screensaver-hide`
 * fades out. Any input glides it back home and brings the rest back.
 *
 * `box` is the part that bounces when it is smaller than the element (a
 * mark drawn in the middle of a full screen canvas); it defaults to the
 * element's own box. Returns whether it is running.
 */
function useScreensaver(
  ref: React.RefObject<HTMLElement | null>,
  {
    idle = 60,
    active,
    onActiveChange,
    box,
  }: {
    idle?: number
    active?: boolean
    onActiveChange?: (active: boolean) => void
    box?: () => DOMRect | null
  } = {}
) {
  const on = useIdle(idle, active, onActiveChange)
  const boxRef = React.useRef(box)
  React.useEffect(() => {
    boxRef.current = box
  })

  React.useEffect(() => {
    const element = ref.current
    if (!on || !element) return
    const root = document.documentElement
    root.dataset.screensaver = ""
    element.style.transition = ""
    const start = boxRef.current?.() ?? element.getBoundingClientRect()
    const angle = Math.random() * Math.PI * 2
    // An axis with no room to move stays still.
    let dx = start.width < window.innerWidth ? Math.cos(angle) * SPEED : 0
    let dy = start.height < window.innerHeight ? Math.sin(angle) * SPEED : 0
    let x = 0
    let y = 0
    let last = performance.now()
    let frame = 0
    const step = (now: number) => {
      // Time based, so a slow machine moves as fast; a hidden tab ends it.
      const dt = Math.min(0.25, (now - last) / 1000)
      last = now
      const minX = -start.left
      const maxX = window.innerWidth - start.right
      const minY = -start.top
      const maxY = window.innerHeight - start.bottom
      x += dx * dt
      y += dy * dt
      if ((x <= minX && dx < 0) || (x >= maxX && dx > 0)) dx = -dx
      if ((y <= minY && dy < 0) || (y >= maxY && dy > 0)) dy = -dy
      element.style.translate = `${x}px ${y}px`
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => {
      cancelAnimationFrame(frame)
      delete root.dataset.screensaver
      element.style.transition = `translate ${RETURN_MS}ms ease-out`
      element.style.translate = ""
      window.setTimeout(() => {
        if (!root.hasAttribute("data-screensaver"))
          element.style.transition = ""
      }, RETURN_MS)
    }
  }, [on, ref])

  return on
}

export { Screensaver, useScreensaver }
