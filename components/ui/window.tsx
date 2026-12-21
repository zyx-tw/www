"use client"

import * as React from "react"
import { flushSync } from "react-dom"
import { Dialog as WindowPrimitive } from "@base-ui/react/dialog"
import { Maximize2Icon, Minimize2Icon, XIcon } from "lucide-react"

import { cn } from "../../lib/utils"
import { Button } from "./button"
import { FrameEdges } from "./frame"
import { Spinner } from "./spinner"

// A floating window over the page, like a desktop window: it does not block
// the page, several can be open, the one in use comes to the front. It is a
// non-modal Base UI dialog, so focus moves in on open and back to the
// trigger on close, and Esc closes it.

// Open windows, back to front. The last one is on top.
const stack: HTMLElement[] = []
const FIRST_LAYER = 50

function raise(popup: HTMLElement) {
  const at = stack.indexOf(popup)
  if (at === stack.length - 1 && at !== -1) return
  if (at !== -1) stack.splice(at, 1)
  stack.push(popup)
  stack.forEach((item, index) =>
    item.style.setProperty("--window-z", String(FIRST_LAYER + index))
  )
  markFront()
}

function drop(popup: HTMLElement) {
  const at = stack.indexOf(popup)
  if (at !== -1) stack.splice(at, 1)
  markFront()
}

// Windows behind the front one carry data-back, so a skin can dim their
// title bars the way a desktop shows which window is in use.
function markFront() {
  stack.forEach((item, index) =>
    item.toggleAttribute("data-back", index < stack.length - 1)
  )
}

// A wide screen places a window beside its trigger and keeps the corners'
// own minimize; a phone opens it small in the middle and docks it in MENU.
function isWide() {
  return window.matchMedia("(min-width: 40rem)").matches
}

function reducesMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

// Moves a window by an offset from where it opened, in CSS variables the
// translate utilities read.
function move(
  element: HTMLElement | null,
  offset: { x: number; y: number },
  x: number,
  y: number
) {
  if (!element) return
  offset.x = x
  offset.y = y
  element.style.setProperty("--window-x", `${x}px`)
  element.style.setProperty("--window-y", `${y}px`)
}

// The XP skin's drag trail: while a window is dragged, a full opaque copy
// of it is stamped at each position it passes, newest on top, the way a
// desktop that stopped repainting leaves them. They never fade. They sit on
// one layer over the page and under every window, hidden from assistive
// technology, and clear when the drag ends, or with "stay" at the next press.
const TRAIL_MOST = 200
// Copies sit in groups, each group one compositor layer: a new copy repaints
// only the copies of its own group, and the compositor blends a few layers.
const TRAIL_GROUP = 10
const TRAIL_LAYER = FIRST_LAYER - 1

type WindowTrail = boolean | "stay"

interface Trail {
  layer: HTMLDivElement
  template: HTMLElement
  frame: number
  count: number
  x: number
  y: number
}

function startTrail(popup: HTMLElement): Trail {
  const layer = document.createElement("div")
  layer.dataset.slot = "window-trail"
  layer.setAttribute("aria-hidden", "true")
  layer.inert = true
  layer.style.cssText = `position:fixed;inset:0;pointer-events:none;z-index:${TRAIL_LAYER}`
  document.body.append(layer)
  const template = popup.cloneNode(true) as HTMLElement
  // A copy is a picture of the frame: live media and ids stay behind.
  template
    .querySelectorAll("iframe, video, canvas, audio, object, embed")
    .forEach((media) => {
      const box = document.createElement("div")
      box.className = (media as HTMLElement).className
      box.style.cssText = `width:${(media as HTMLElement).offsetWidth}px;height:${(media as HTMLElement).offsetHeight}px;background:var(--muted)`
      media.replaceWith(box)
    })
  for (const node of [template, ...template.querySelectorAll("*")]) {
    node.removeAttribute("id")
    node.removeAttribute("role")
    node.removeAttribute("tabindex")
    for (const name of [...node.getAttributeNames()])
      if (name.startsWith("aria-") || name.startsWith("data-base-ui"))
        node.removeAttribute(name)
  }
  for (const name of [
    "data-open",
    "data-starting-style",
    "data-dragging",
    "data-back",
  ])
    template.removeAttribute(name)
  template.style.width = `${popup.offsetWidth}px`
  template.style.height = `${popup.offsetHeight}px`
  template.style.animation = "none"
  template.style.contain = "layout paint style"
  return { layer, template, frame: 0, count: 0, x: 0, y: 0 }
}

function stampTrail(trail: Trail, x: number, y: number) {
  trail.x = x
  trail.y = y
  if (trail.frame) return
  // One copy per frame, wherever the window is when the frame paints.
  trail.frame = requestAnimationFrame(() => {
    trail.frame = 0
    const copy = trail.template.cloneNode(true) as HTMLElement
    copy.style.setProperty("--window-x", `${trail.x}px`)
    copy.style.setProperty("--window-y", `${trail.y}px`)
    let group = trail.layer.lastElementChild as HTMLElement | null
    if (!group || group.childElementCount >= TRAIL_GROUP) {
      group = document.createElement("div")
      group.style.cssText = "position:fixed;inset:0;will-change:transform"
      trail.layer.append(group)
    }
    group.append(copy)
    if (++trail.count > TRAIL_MOST) {
      const oldest = trail.layer.firstElementChild
      oldest?.firstElementChild?.remove()
      if (oldest && !oldest.childElementCount) oldest.remove()
      trail.count--
    }
  })
}

function clearTrail(trail: Trail | null) {
  if (!trail) return
  cancelAnimationFrame(trail.frame)
  trail.layer.remove()
}

// A phone window's room from each side of the screen (max-sm:inset-x-4).
const PHONE_SIDE = 16

// How far the top corners reach down: the band under them where there is
// one, else the corners' own text and a gap.
function cornersBottom() {
  const header = document.querySelector('header[data-slot="corner-band"]')
  if (!header) return 0
  const band = header.getBoundingClientRect()
  if (band.height > 0) return band.bottom
  let bottom = 0
  for (const corner of header.children)
    bottom = Math.max(bottom, corner.getBoundingClientRect().bottom)
  return bottom ? bottom + GAP : 0
}

// How far a window may move from where it opened (offset 0) each way and
// stay inside the viewport, scrollbar gutters included. On a phone it keeps
// its 16px from the sides, and stays clear of the top corners and, by the
// same height, of Safari's toolbar at the bottom.
function reach(element: HTMLElement, offset: { x: number; y: number }) {
  const box = element.getBoundingClientRect()
  const viewport = document.documentElement
  const left = box.left - offset.x
  const top = box.top - offset.y
  const right = viewport.clientWidth - left - box.width
  const bottom = viewport.clientHeight - top - box.height
  const wide = isWide()
  const clear = wide ? 0 : cornersBottom()
  const side = wide ? 0 : PHONE_SIDE
  return {
    minX: -Math.max(0, left - side),
    maxX: Math.max(0, right - side),
    minY: -Math.max(0, top - clear),
    maxY: Math.max(0, bottom - clear),
  }
}

// The MENU that docks minimized windows, when it is on screen and wired to
// the WindowProvider (TopCorners with `dock`).
function dockTarget(id?: string) {
  // A dock can mark where each window parks (data-dock-target="<id>") and
  // where the next one goes (data-dock-target="").
  const candidates = [
    ...(id ? [`[data-dock-target="${CSS.escape(id)}"]`] : []),
    '[data-dock-target=""]',
    '[data-slot="corner-menu"][data-dock]',
  ]
  for (const selector of candidates) {
    for (const element of document.querySelectorAll<HTMLElement>(selector))
      if (element.getClientRects().length > 0) return element
  }
  return null
}

// The window flies into MENU, shrinking toward it as it fades, or back out
// of it the same way. Under reduced motion it only fades.
function fly(element: HTMLElement, target: HTMLElement, into: boolean) {
  const from = element.getBoundingClientRect()
  const to = target.getBoundingClientRect()
  const docked = reducesMotion()
    ? { opacity: 0 }
    : {
        opacity: 0,
        transform: `translate(${to.left + to.width / 2 - (from.left + from.width / 2)}px, ${to.top + to.height / 2 - (from.top + from.height / 2)}px) scale(${Math.max(0.05, to.width / from.width)})`,
      }
  const shown = { opacity: 1, transform: "none" }
  return element.animate(into ? [shown, docked] : [docked, shown], {
    duration: 200,
    easing: "cubic-bezier(0.22, 1, 0.36, 1)",
    fill: "forwards",
  })
}

/**
 * How the frame looks. "plain" is the zyx.tw window. "xp" and "aqua" are the
 * two desktops of 2002: a blue title bar, and a pinstriped one with gel
 * buttons on the left. Both are drawn in CSS and inline SVG. The skin
 * changes the frame only: what a viewer draws inside stays the same.
 */
type WindowSkin = "plain" | "xp" | "aqua" | ZyxSkin

/**
 * Three takes on a window in the zyx.tw language, for zyx-tw/ui#124: a
 * hairline frame with the title as a corner label and the controls as words.
 * "line" has no title band, "band" a blurred see-through one the body
 * scrolls under, "bracket" brackets the front window's title and shows the
 * controls on hover (always on touch). One stays once Loki picks.
 */
type ZyxSkin = "line" | "band" | "bracket"

function isZyx(skin: WindowSkin): skin is ZyxSkin {
  return skin === "line" || skin === "band" || skin === "bracket"
}

// The skin a WindowProvider sets for every window under it.
const SkinContext = React.createContext<WindowSkin>("plain")

// Placing a window beside what opened it, so it never hides its trigger.
const GAP = 12
// A window narrows to fit beside its trigger, down to this width.
const NARROWEST = 320

function overlaps(a: DOMRect, left: number, top: number, w: number, h: number) {
  return (
    left < a.right && left + w > a.left && top < a.bottom && top + h > a.top
  )
}

// Where the window goes so the anchor stays in view, as offsets from the
// center: below it or above it, then, for a window too tall for that room,
// narrower (an image keeps its ratio, so it gets shorter) on the side with
// more room, and last to its right or its left. Returns null when it cannot.
function besideAnchor(element: HTMLElement, anchor: HTMLElement) {
  const viewport = document.documentElement
  const vw = viewport.clientWidth
  const vh = viewport.clientHeight
  const a = anchor.getBoundingClientRect()
  const size = () => {
    const w = element.offsetWidth
    const h = element.offsetHeight
    return { w, h, left: (vw - w) / 2, top: (vh - h) / 2 }
  }
  // Above or below, it lines up with the anchor's center as far as the
  // viewport lets it, so windows opened from different links fan out.
  const vertical = () => {
    const { w, h, left, top } = size()
    if (!overlaps(a, left, top, w, h)) return { x: 0, y: 0 }
    const most = Math.max(0, left - GAP)
    const x = Math.min(most, Math.max(-most, a.left + a.width / 2 - vw / 2))
    if (a.bottom + GAP + h <= vh - GAP) return { x, y: a.bottom + GAP - top }
    if (a.top - GAP - h >= GAP) return { x, y: a.top - GAP - h - top }
    return null
  }
  const found = vertical()
  if (found) return found
  // Narrow by halving the range. A window whose height does not fall with
  // its width (text) never fits, and goes back to its own size.
  const room = Math.max(a.top, vh - a.bottom) - 2 * GAP
  let low = NARROWEST
  let high = element.offsetWidth
  let best: number | null = null
  for (let step = 0; step < 8 && low <= high; step++) {
    const width = Math.floor((low + high) / 2)
    element.style.width = `${width}px`
    if (element.offsetHeight <= room) {
      best = width
      low = width + 1
    } else {
      high = width - 1
    }
  }
  if (best !== null) {
    element.style.width = `${best}px`
    return vertical()
  }
  element.style.width = ""
  const { w, left } = size()
  if (a.right + GAP + w <= vw - GAP) return { x: a.right + GAP - left, y: 0 }
  if (a.left - GAP - w >= GAP) return { x: a.left - GAP - w - left, y: 0 }
  return null
}

const WindowContext = React.createContext<{
  popup: React.RefObject<HTMLDivElement | null>
  trigger: React.RefObject<HTMLElement | null>
  setTrigger: (element: HTMLElement) => void
} | null>(null)

function Window({
  modal = false,
  disablePointerDismissal = true,
  onOpenChange,
  ...props
}: WindowPrimitive.Root.Props) {
  const popupRef = React.useRef<HTMLDivElement | null>(null)
  const triggerRef = React.useRef<HTMLElement | null>(null)
  const context = React.useMemo(
    () => ({
      popup: popupRef,
      trigger: triggerRef,
      setTrigger: (element: HTMLElement) => {
        triggerRef.current = element
      },
    }),
    []
  )
  return (
    <WindowContext.Provider value={context}>
      <WindowPrimitive.Root
        data-slot="window"
        modal={modal}
        disablePointerDismissal={disablePointerDismissal}
        onOpenChange={(open, details) => {
          // Every open window hears Esc. Only the one with focus closes, or
          // the front one when focus is on the page.
          if (!open && details.reason === "escape-key") {
            const own = popupRef.current
            const active = document.activeElement
            const target =
              stack.find((item) => item.contains(active)) ?? stack.at(-1)
            if (own && target !== own) {
              details.cancel()
              return
            }
          }
          onOpenChange?.(open, details)
        }}
        {...props}
      />
    </WindowContext.Provider>
  )
}

function WindowTrigger({
  onClick,
  className,
  ...props
}: WindowPrimitive.Trigger.Props) {
  const context = React.useContext(WindowContext)
  return (
    <WindowPrimitive.Trigger
      data-slot="window-trigger"
      onClick={(event) => {
        context?.setTrigger(event.currentTarget)
        onClick?.(event)
      }}
      // A button centers its lines; a trigger in running text that wraps
      // keeps to the start like the lines around it.
      className={(state) =>
        cn(
          "text-start",
          typeof className === "function" ? className(state) : className
        )
      }
      {...props}
    />
  )
}

function WindowClose({ ...props }: WindowPrimitive.Close.Props) {
  return <WindowPrimitive.Close data-slot="window-close" {...props} />
}

type WindowContentProps = Omit<WindowPrimitive.Popup.Props, "title" | "ref"> & {
  /** The title bar's text, which also names the window. */
  title: React.ReactNode
  /** Called with the window's element when it opens, and null when it closes. */
  onPopup?: (element: HTMLElement | null) => void
  /**
   * What opened the window. It opens beside it, never over it. A
   * WindowTrigger sets this by itself.
   */
  opener?: HTMLElement | null
  /** The frame's look; defaults to the WindowProvider's skin, else "plain". */
  skin?: WindowSkin
  /** One link out at the right end of the title bar, opened in a new tab. */
  link?: WindowLink
  /**
   * XP skin only: dragging leaves a trail of copies. They clear when the drag
   * ends, or with "stay" at the next press anywhere. Off under reduced motion.
   */
  trail?: WindowTrail
  /**
   * Docks the window instead of rolling it up, when its minimize button is
   * pressed on a phone with a MENU dock on screen. The WindowProvider sets it.
   */
  onDock?: () => void
  /** Parked in the dock: hidden and inert, its place and size kept. */
  docked?: boolean
  /** The window's id in the dock, so it flies to its own place there. */
  dockId?: string
}

// The portal renders its children only while the window is open, so the
// popup below mounts on every open: it comes in centered, at its own size,
// on top, and leaves the stack when it closes.
function WindowContent(props: WindowContentProps) {
  return (
    <WindowPrimitive.Portal data-slot="window-portal">
      <WindowPopup {...props} />
    </WindowPrimitive.Portal>
  )
}

function WindowPopup({
  className,
  children,
  title,
  onPopup,
  opener,
  skin: ownSkin,
  link,
  trail = false,
  onDock,
  docked = false,
  dockId,
  ...props
}: WindowContentProps) {
  const providerSkin = React.useContext(SkinContext)
  const skin = ownSkin ?? providerSkin
  const onPopupRef = React.useRef(onPopup)
  const context = React.useContext(WindowContext)
  const ownRef = React.useRef<HTMLDivElement | null>(null)
  const ref = context?.popup ?? ownRef
  const openerRef = React.useRef(opener)
  const triggerRef = context?.trigger
  const offset = React.useRef({ x: 0, y: 0 })
  const drag = React.useRef<{
    pointer: number
    startX: number
    startY: number
    fromX: number
    fromY: number
    minX: number
    maxX: number
    minY: number
    maxY: number
  } | null>(null)
  const [maximized, setMaximized] = React.useState(false)
  const fitWidth = React.useRef("")
  // Once the reader moves or maximizes the window, it stays where they put it.
  const settled = React.useRef(false)
  // The XP skin's minimize rolls the window up to its title bar.
  const [shaded, setShaded] = React.useState(false)
  const xp = skin === "xp"
  // The period skins share the three buttons; CSS puts them in place.
  const zyx = isZyx(skin)
  const period = skin === "xp" || skin === "aqua"
  const Glyph = skin === "aqua" ? AquaGlyph : XpGlyph
  const trailing = React.useRef<Trail | null>(null)
  const endTrail = React.useRef(() => {})

  const place = (x: number, y: number) =>
    move(ref.current, offset.current, x, y)

  // On top when it opens, beside what opened it. A window the viewport
  // shrank under is pulled back inside it.
  React.useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const anchor = openerRef.current ?? triggerRef?.current
    // Content that finds its size later (an image that loads, a lazy viewer)
    // places the window again, until the reader moves it.
    let placed = { width: 0, height: 0 }
    const placeBeside = () => {
      element.style.width = ""
      move(element, offset.current, 0, 0)
      if (anchor?.isConnected && isWide()) {
        const spot = besideAnchor(element, anchor)
        if (spot) move(element, offset.current, spot.x, spot.y)
      }
      placed = { width: element.offsetWidth, height: element.offsetHeight }
    }
    placeBeside()
    const observer = new ResizeObserver(() => {
      if (settled.current || element.hasAttribute("data-maximized")) return
      if (
        element.offsetWidth === placed.width &&
        element.offsetHeight === placed.height
      )
        return
      placeBeside()
    })
    observer.observe(element)
    raise(element)
    const notify = onPopupRef.current
    notify?.(element)
    const keepInside = () => {
      if (element.hasAttribute("data-maximized")) return
      const { x, y } = offset.current
      const limit = reach(element, offset.current)
      move(
        element,
        offset.current,
        Math.min(limit.maxX, Math.max(limit.minX, x)),
        Math.min(limit.maxY, Math.max(limit.minY, y))
      )
    }
    window.addEventListener("resize", keepInside)
    return () => {
      endTrail.current()
      observer.disconnect()
      window.removeEventListener("resize", keepInside)
      drop(element)
      notify?.(null)
    }
  }, [ref, triggerRef])

  // Parked in the dock it leaves the stack, so Esc never closes it unseen;
  // back out, it comes to the front from MENU and takes focus.
  // False at first, so a window opened straight into the dock leaves the
  // stack the moment it mounts.
  const wasDocked = React.useRef(false)
  React.useLayoutEffect(() => {
    const element = ref.current
    if (!element || wasDocked.current === docked) return
    wasDocked.current = docked
    if (docked) {
      drop(element)
      return
    }
    element.getAnimations().forEach((animation) => animation.cancel())
    raise(element)
    element.focus()
    const target = dockTarget(dockId)
    if (!target) return
    const back = fly(element, target, false)
    back.finished.then(
      () => back.cancel(),
      () => {}
    )
  }, [docked, dockId, ref])

  const minimize = () => {
    const element = ref.current
    const target = dockTarget()
    if (!element || !onDock || !target) {
      setShaded((value) => !value)
      return
    }
    target.focus()
    fly(element, target, true).finished.then(onDock, () => {})
  }

  const toggleMaximized = () => {
    const element = ref.current
    if (!element) return
    settled.current = true
    const before = element.getBoundingClientRect()
    // A width set to fit beside the trigger steps aside while maximized.
    if (!maximized) {
      fitWidth.current = element.style.width
      element.style.width = ""
    } else {
      element.style.width = fitWidth.current
    }
    flushSync(() => {
      setMaximized((value) => !value)
      setShaded(false)
    })
    // Content that sizes itself on the window's resize event (a 3D canvas)
    // measures again; a ResizeObserver sees the new size by itself.
    window.dispatchEvent(new Event("resize"))
    if (reducesMotion()) return
    // Grow or shrink from the old box to the new one (FLIP).
    const after = element.getBoundingClientRect()
    element.animate(
      [
        {
          transformOrigin: "top left",
          transform: `translate(${before.left - after.left}px, ${before.top - after.top}px) scale(${before.width / after.width}, ${before.height / after.height})`,
        },
        { transformOrigin: "top left", transform: "none" },
      ],
      { duration: 200, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
    )
  }

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    const element = ref.current
    if (!element || maximized || event.button !== 0) return
    if ((event.target as Element).closest("button, a")) return
    settled.current = true
    const { x, y } = offset.current
    drag.current = {
      pointer: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      fromX: x,
      fromY: y,
      ...reach(element, offset.current),
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    event.preventDefault()
    // The body stops taking the pointer while dragging, so an iframe or a
    // canvas under it never swallows the move.
    element.dataset.dragging = ""
    if (xp && trail && !reducesMotion()) {
      endTrail.current()
      const current = startTrail(element)
      trailing.current = current
      const end = () => {
        clearTrail(current)
        document.removeEventListener("pointerdown", end, true)
        if (trailing.current === current) trailing.current = null
        if (endTrail.current === end) endTrail.current = () => {}
      }
      endTrail.current = end
    }
  }

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const state = drag.current
    if (!state || state.pointer !== event.pointerId) return
    const x = state.fromX + event.clientX - state.startX
    const y = state.fromY + event.clientY - state.startY
    place(
      Math.min(state.maxX, Math.max(state.minX, x)),
      Math.min(state.maxY, Math.max(state.minY, y))
    )
    if (trailing.current)
      stampTrail(trailing.current, offset.current.x, offset.current.y)
  }

  const onPointerEnd = (event: React.PointerEvent<HTMLDivElement>) => {
    if (drag.current?.pointer !== event.pointerId) return
    drag.current = null
    delete ref.current?.dataset.dragging
    if (!trailing.current) return
    trailing.current = null
    // "stay" keeps the copies until the next press anywhere on the page.
    if (trail === "stay")
      document.addEventListener("pointerdown", endTrail.current, true)
    else endTrail.current()
  }

  return (
    <WindowPrimitive.Popup
      ref={ref}
      data-slot="window-content"
      data-maximized={maximized ? "" : undefined}
      data-docked={docked ? "" : undefined}
      inert={docked}
      data-skin={skin}
      data-shaded={shaded ? "" : undefined}
      onPointerDownCapture={(event) => raise(event.currentTarget)}
      onFocusCapture={(event) => raise(event.currentTarget)}
      className={cn(
        "fixed inset-0 z-(--window-z) m-auto flex h-fit max-h-11/12 w-11/12 max-w-2xl translate-x-(--window-x) translate-y-(--window-y) flex-col rounded-window bg-background text-body text-foreground shadow-window transition-none duration-overlay outline-none data-dragging:will-change-transform data-open:animate-in data-open:fade-in-0 data-open:zoom-in-96 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-96",
        "data-maximized:h-full data-maximized:max-h-none data-maximized:w-full data-maximized:max-w-none data-maximized:translate-none data-maximized:rounded-none",
        // A phone gets a small window in the middle, 16px in from the sides,
        // as tall as its content up to 60% of the viewport (then the body
        // scrolls), that drags and fills the screen.
        "max-sm:inset-x-4 max-sm:max-h-3/5 max-sm:w-auto max-sm:max-w-none max-sm:data-maximized:inset-x-0 max-sm:data-maximized:max-h-none",
        "data-docked:hidden",
        className
      )}
      {...props}
    >
      <div
        data-slot="window-bar"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onDoubleClick={(event) => {
          if ((event.target as Element).closest("button, a")) return
          if (isWide()) toggleMaximized()
        }}
        className="flex shrink-0 cursor-grab touch-none items-center gap-1 p-1 pl-4 select-none active:cursor-grabbing in-data-maximized:cursor-default"
      >
        <WindowPrimitive.Title
          data-slot="window-title"
          className="min-w-0 flex-1 truncate font-heading font-medium"
        >
          {zyx && typeof title === "string" ? (
            <CellTitle text={title} />
          ) : (
            <span className="min-w-0 truncate">{title}</span>
          )}
        </WindowPrimitive.Title>
        {link ? (
          <a
            data-slot="window-link"
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 px-2 py-2 text-muted-foreground uppercase hover:text-foreground focus-visible:outline-2"
          >
            {link.label}
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        ) : null}
        {zyx ? (
          <>
            <button
              type="button"
              data-slot="window-button"
              data-action={shaded ? "expand" : "minimize"}
              aria-pressed={shaded}
              onClick={minimize}
            >
              Min
              <span className="sr-only">imize</span>
            </button>
            <button
              type="button"
              data-slot="window-button"
              data-action={maximized ? "restore" : "maximize"}
              aria-pressed={maximized}
              onClick={toggleMaximized}
            >
              Max
              <span className="sr-only">imize</span>
            </button>
            <WindowPrimitive.Close
              data-slot="window-button"
              data-action="close"
              render={<button type="button" />}
            >
              Close
            </WindowPrimitive.Close>
          </>
        ) : period ? (
          <>
            <button
              type="button"
              data-slot="window-button"
              data-action={shaded ? "expand" : "minimize"}
              className="grid place-items-center"
              aria-expanded={!shaded}
              onClick={minimize}
            >
              <Glyph action="minimize" />
              <span className="sr-only">{shaded ? "Expand" : "Minimize"}</span>
            </button>
            <button
              type="button"
              data-slot="window-button"
              data-action={maximized ? "restore" : "maximize"}
              className="grid place-items-center"
              onClick={toggleMaximized}
            >
              <Glyph action={maximized ? "restore" : "maximize"} />
              <span className="sr-only">
                {maximized ? "Restore" : "Maximize"}
              </span>
            </button>
            <WindowPrimitive.Close
              data-slot="window-button"
              data-action="close"
              render={<button type="button" />}
              className="grid place-items-center"
            >
              <Glyph action="close" />
              <span className="sr-only">Close</span>
            </WindowPrimitive.Close>
          </>
        ) : (
          <>
            <Button
              variant="ghost"
              size="icon"
              className="grid place-items-center"
              onClick={toggleMaximized}
            >
              {maximized ? <Minimize2Icon /> : <Maximize2Icon />}
              <span className="sr-only">
                {maximized ? "Restore" : "Maximize"}
              </span>
            </Button>
            <WindowPrimitive.Close
              data-slot="window-close"
              render={<Button variant="ghost" size="icon" />}
            >
              <XIcon />
              <span className="sr-only">Close</span>
            </WindowPrimitive.Close>
          </>
        )}
      </div>
      {/* The box inside scrolls, so the frame stays on the window's edge. */}
      <div
        data-slot="window-body"
        className="min-h-0 flex-1 overflow-auto overscroll-contain px-4 pb-4 in-data-dragging:pointer-events-none"
      >
        {/* A phone has no room for the link in the title bar: it leads the body. */}
        {zyx && link ? (
          <a
            data-slot="window-link-inline"
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
          >
            {link.label}
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        ) : null}
        {children}
      </div>
      {/* Muted, not the border token, so the edge shows on a dark page too. */}
      {period || zyx ? null : (
        <FrameEdges className="text-muted-foreground/40" />
      )}
    </WindowPrimitive.Popup>
  )
}

// A title cut to whole cells of the monospaced face, ellipsis last, with no
// space before it: CSS text-overflow keeps the width of a space it drops, so
// a closing bracket after it would stand one cell off. Screen readers get the
// whole title.
function CellTitle({ text }: { text: string }) {
  const ref = React.useRef<HTMLSpanElement>(null)
  const [shown, setShown] = React.useState(text)
  React.useLayoutEffect(() => {
    const title = ref.current?.parentElement
    if (!title) return
    const fit = () => {
      const style = getComputedStyle(title)
      const canvas = document.createElement("canvas").getContext("2d")
      if (!canvas) return
      canvas.font = `${style.getPropertyValue("font-size")} ${style.fontFamily}`
      const cell = canvas.measureText("0").width
      const brackets = ["::before", "::after"].filter(
        (part) => getComputedStyle(title, part).content !== "none"
      ).length
      const cells = Math.floor(title.clientWidth / cell + 0.01) - brackets
      setShown(
        text.length <= cells
          ? text
          : `${text.slice(0, Math.max(0, cells - 1)).trimEnd()}…`
      )
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(title)
    return () => observer.disconnect()
  }, [text])
  return (
    <>
      <span ref={ref} aria-hidden="true" className="whitespace-pre">
        {shown}
      </span>
      <span className="sr-only">{text}</span>
    </>
  )
}

// A row of controls at the bottom of a viewer (page numbers, an open link).
// The skin draws it: plain leaves it to the site's own classes, xp makes it
// a status bar of push buttons.
function WindowFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="window-footer"
      className={cn("flex items-center gap-3 pt-3", className)}
      {...props}
    />
  )
}

/** A control in a WindowFooter: a link with href, else a button. */
function WindowAction({
  className,
  href,
  ...props
}: React.ComponentProps<"button"> & { href?: string }) {
  const classes = cn(
    "text-muted-foreground hover:text-foreground aria-pressed:text-foreground aria-[current=page]:text-foreground",
    className
  )
  if (href)
    return (
      <a
        data-slot="window-action"
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={classes}
        {...(props as React.ComponentProps<"a">)}
      />
    )
  return (
    <button
      data-slot="window-action"
      type="button"
      className={classes}
      {...props}
    />
  )
}

// White glyphs for the XP skin's title bar buttons, our own drawing on a
// 21px grid.
// The aqua skin's gel buttons show their marks (x, minus, plus) while the
// pointer is over the title bar, as that desktop did. Our own drawing.
function AquaGlyph({
  action,
}: {
  action: "minimize" | "maximize" | "restore" | "close"
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 8 8"
      className="size-2"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
    >
      {action === "close" ? (
        <path d="M1.5 1.5l5 5M6.5 1.5l-5 5" />
      ) : action === "minimize" ? (
        <path d="M1 4h6" />
      ) : (
        <path d="M1 4h6M4 1v6" />
      )}
    </svg>
  )
}

function XpGlyph({
  action,
}: {
  action: "minimize" | "maximize" | "restore" | "close"
}) {
  return (
    <svg
      viewBox="0 0 21 21"
      aria-hidden="true"
      fill="currentColor"
      stroke="currentColor"
    >
      {action === "minimize" && <rect x="5" y="13" width="7" height="3" />}
      {action === "maximize" && (
        <path fillRule="evenodd" d="M5 5h11v11H5zM6 8v7h9V8z" stroke="none" />
      )}
      {action === "restore" && (
        <path
          fillRule="evenodd"
          stroke="none"
          d="M8 4h9v8h-3v-1h2V7H9v1H8zM4 8h9v9H4zM5 11v5h7v-5z"
        />
      )}
      {action === "close" && (
        <path
          d="M6.5 6.5l8 8M14.5 6.5l-8 8"
          fill="none"
          strokeWidth="2.25"
          strokeLinecap="square"
        />
      )}
    </svg>
  )
}

// Windows that outlive a page. Mount WindowProvider once in the root layout
// with a table of viewers, kind to component, and open windows from anywhere
// with useWindows().open(descriptor). A descriptor is plain data, so it can
// sit in a site's content or a URL: the window knows only its frame, and the
// viewer for its kind draws what is inside. An open window keeps its place,
// size and content while the app moves between pages.

/** A link out from a window's title bar: the source, the full page. */
interface WindowLink {
  label: string
  href: string
}

/** What to open: plain, serializable data, no functions. */
interface WindowDescriptor {
  kind: string
  title: string
  /** Overrides the provider's skin for this window. */
  skin?: WindowSkin
  /** One link out at the right end of the title bar. */
  link?: WindowLink
  /** XP skin only: dragging leaves a trail of copies (see WindowContent). */
  trail?: WindowTrail
  props?: Record<string, unknown>
}

/** Kind to viewer. Wrap a heavy viewer in React.lazy; it loads on first open. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type WindowViewers = Record<string, React.ComponentType<any>>

interface OpenWindow {
  id: string
  descriptor: WindowDescriptor
  open: boolean
  opener: HTMLElement | null
  /** Minimized into MENU on a phone. */
  docked?: boolean
}

interface WindowsValue {
  /**
   * Opens a window, or brings the one already open for the same descriptor
   * to the front. Focus returns to `opener`, or to what had focus, on close.
   */
  open: (descriptor: WindowDescriptor, opener?: HTMLElement | null) => void
  close: (descriptor: WindowDescriptor) => void
  /** Opens a window straight into the dock. */
  park: (descriptor: WindowDescriptor) => void
}

// The same descriptor is the same window: its id is its data with the keys
// in order.
function windowId(descriptor: WindowDescriptor) {
  return JSON.stringify(descriptor, (_, value) =>
    value && typeof value === "object" && !Array.isArray(value)
      ? Object.fromEntries(
          Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1))
        )
      : value
  )
}

const WindowsContext = React.createContext<WindowsValue | null>(null)

/** A window parked in MENU, as the dock lists it. */
interface DockedWindow {
  id: string
  title: string
  kind: string
}

/** The windows docked in MENU, and what MENU does with them. */
interface WindowDock {
  items: DockedWindow[]
  /** Brings a docked window back, at the place and size it left. */
  restore: (id: string) => void
  close: (id: string) => void
}

const DockContext = React.createContext<WindowDock | null>(null)

function WindowProvider({
  viewers,
  skin = "plain",
  children,
}: {
  viewers: WindowViewers
  /** The frame every window under the provider gets, unless it names its own. */
  skin?: WindowSkin
  children: React.ReactNode
}) {
  const [windows, setWindows] = React.useState<OpenWindow[]>([])
  const popups = React.useRef(new Map<string, HTMLElement>())

  const value = React.useMemo<WindowsValue>(
    () => ({
      open: (descriptor, opener) => {
        const id = windowId(descriptor)
        const popup = popups.current.get(id)
        if (popup) {
          raise(popup)
          popup.focus()
        }
        const from =
          opener ??
          (document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null)
        setWindows((list) =>
          list.some((item) => item.id === id)
            ? list.map((item) =>
                item.id === id ? { ...item, open: true, docked: false } : item
              )
            : [...list, { id, descriptor, open: true, opener: from }]
        )
      },
      park: (descriptor) => {
        const id = windowId(descriptor)
        setWindows((list) =>
          list.some((item) => item.id === id)
            ? list.map((item) =>
                item.id === id ? { ...item, open: true, docked: true } : item
              )
            : [
                ...list,
                { id, descriptor, open: true, opener: null, docked: true },
              ]
        )
      },
      close: (descriptor) => {
        const id = windowId(descriptor)
        setWindows((list) =>
          list.map((item) => (item.id === id ? { ...item, open: false } : item))
        )
      },
    }),
    []
  )

  const setDocked = React.useCallback((id: string, docked: boolean) => {
    setWindows((list) =>
      list.map((item) => (item.id === id ? { ...item, docked } : item))
    )
  }, [])

  // A window docked on a phone comes back when the screen widens, where
  // there is no MENU to hold it.
  React.useEffect(() => {
    const wide = window.matchMedia("(min-width: 40rem)")
    const undock = () => {
      if (wide.matches)
        setWindows((list) =>
          list.some((item) => item.docked)
            ? list.map((item) => ({ ...item, docked: false }))
            : list
        )
    }
    wide.addEventListener("change", undock)
    return () => wide.removeEventListener("change", undock)
  }, [])

  const dock = React.useMemo<WindowDock>(
    () => ({
      items: windows
        .filter((item) => item.open && item.docked)
        .map((item) => ({
          id: item.id,
          title: item.descriptor.title,
          kind: item.descriptor.kind,
        })),
      restore: (id) => setDocked(id, false),
      close: (id) =>
        setWindows((list) =>
          list.map((item) =>
            item.id === id ? { ...item, open: false, docked: false } : item
          )
        ),
    }),
    [windows, setDocked]
  )

  return (
    <WindowsContext.Provider value={value}>
      <DockContext.Provider value={dock}>
        <SkinContext.Provider value={skin}>{children}</SkinContext.Provider>
      </DockContext.Provider>
      {windows.map((item) => {
        const Viewer = viewers[item.descriptor.kind]
        return (
          <Window
            key={item.id}
            open={item.open}
            onOpenChange={(open) => {
              if (!open) value.close(item.descriptor)
            }}
            onOpenChangeComplete={(open) => {
              if (!open)
                setWindows((list) =>
                  list.filter((other) => other.id !== item.id || other.open)
                )
            }}
          >
            <WindowContent
              title={item.descriptor.title}
              skin={item.descriptor.skin ?? skin}
              trail={item.descriptor.trail}
              link={item.descriptor.link}
              data-window-kind={item.descriptor.kind}
              onPopup={(element) => {
                if (element) popups.current.set(item.id, element)
                else popups.current.delete(item.id)
              }}
              opener={item.opener}
              docked={item.docked}
              dockId={item.id}
              onDock={() => setDocked(item.id, true)}
              finalFocus={() =>
                item.opener?.isConnected ? item.opener : false
              }
            >
              <React.Suspense
                fallback={
                  <div className="flex justify-center py-10">
                    <Spinner />
                  </div>
                }
              >
                {Viewer ? (
                  <Viewer {...item.descriptor.props} />
                ) : (
                  <p className="text-muted-foreground">
                    No viewer for {item.descriptor.kind}
                  </p>
                )}
              </React.Suspense>
            </WindowContent>
          </Window>
        )
      })}
    </WindowsContext.Provider>
  )
}

/**
 * The windows docked in MENU, for `dock` on TopCorners; null without a
 * WindowProvider above, so a site without windows can call it too.
 */
function useWindowDock() {
  return React.useContext(DockContext)
}

function useWindows() {
  const value = React.useContext(WindowsContext)
  if (!value) throw new Error("useWindows needs a WindowProvider above it")
  return value
}

// Two viewers any site can register. Each opens no taller than about 70% of
// the viewport, at its content's ratio, and fills the window when maximized.
// The window's title bar and padding take about 4rem of that.

/** Wide enough for content of this ratio to stay within 70% of the viewport. */
function widestAt(ratio: number) {
  return `calc((70dvh - 4rem) * ${ratio})`
}

/**
 * An image, at its ratio. Give `width` and `height` (its size in CSS pixels;
 * the file may be 2x) so the window opens at the right size before the image
 * loads.
 */
function ImageViewer({
  src,
  alt,
  width,
  height,
}: {
  src: string
  alt: string
  width?: number
  height?: number
}) {
  // Without a size, the ratio comes from the file once it loads.
  const [loaded, setLoaded] = React.useState<number>()
  const ratio = width && height ? width / height : loaded
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      data-slot="window-image"
      src={src}
      alt={alt}
      width={width}
      height={height}
      onLoad={(event) => {
        const { naturalWidth, naturalHeight } = event.currentTarget
        if (naturalWidth && naturalHeight)
          setLoaded(naturalWidth / naturalHeight)
      }}
      style={ratio ? { maxWidth: widestAt(ratio) } : undefined}
      className="mx-auto block h-auto w-full rounded-inner in-data-maximized:h-full in-data-maximized:max-w-none! in-data-maximized:object-contain"
    />
  )
}

// A PDF opens fit to the window's width and refits as the window resizes:
// Chrome reads view=FitH and navpanes=0 (no page thumbnails eating the
// width), Firefox reads zoom=page-width.
function fitPdf(src: string) {
  const [address, hash] = src.split("#")
  if (hash || !/\.pdf$/i.test(address!.split("?")[0]!)) return src
  return `${address}#view=FitH&navpanes=0&zoom=page-width`
}

/** A web page or a PDF, at 16:9. A PDF fits the window's width. */
function WebViewer({ src, title }: { src: string; title: string }) {
  return (
    <iframe
      data-slot="window-web"
      src={fitPdf(src)}
      title={title}
      style={{ maxWidth: widestAt(16 / 9) }}
      className="mx-auto block aspect-video w-full rounded-inner bg-muted in-data-maximized:aspect-auto in-data-maximized:h-full in-data-maximized:max-w-none!"
    />
  )
}

export {
  ImageViewer,
  WebViewer,
  Window,
  WindowAction,
  WindowClose,
  WindowContent,
  WindowFooter,
  WindowProvider,
  WindowTrigger,
  useWindowDock,
  useWindows,
  type DockedWindow,
  type WindowDescriptor,
  type WindowDock,
  type WindowLink,
  type WindowSkin,
  type WindowTrail,
  type ZyxSkin,
  type WindowViewers,
}
