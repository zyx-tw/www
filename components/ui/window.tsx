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
}

function drop(popup: HTMLElement) {
  const at = stack.indexOf(popup)
  if (at !== -1) stack.splice(at, 1)
}

// Dragging and maximizing are for a pointer on a wide screen; on a phone the
// window is a sheet at the bottom.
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

// How far a window may move from the center each way and stay inside the
// viewport. It opens centered, so the gap on its left at offset 0 is the
// reach either way (scrollbar gutters included).
function reach(element: HTMLElement, offset: { x: number; y: number }) {
  const box = element.getBoundingClientRect()
  return {
    x: Math.max(0, box.left - offset.x),
    y: Math.max(0, box.top - offset.y),
  }
}

const WindowContext =
  React.createContext<React.RefObject<HTMLDivElement | null> | null>(null)

function Window({
  modal = false,
  disablePointerDismissal = true,
  onOpenChange,
  ...props
}: WindowPrimitive.Root.Props) {
  const popupRef = React.useRef<HTMLDivElement | null>(null)
  return (
    <WindowContext.Provider value={popupRef}>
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

function WindowTrigger({ ...props }: WindowPrimitive.Trigger.Props) {
  return <WindowPrimitive.Trigger data-slot="window-trigger" {...props} />
}

function WindowClose({ ...props }: WindowPrimitive.Close.Props) {
  return <WindowPrimitive.Close data-slot="window-close" {...props} />
}

type WindowContentProps = Omit<WindowPrimitive.Popup.Props, "title" | "ref"> & {
  /** The title bar's text, which also names the window. */
  title: React.ReactNode
  /** Called with the window's element when it opens, and null when it closes. */
  onPopup?: (element: HTMLElement | null) => void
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
  ...props
}: WindowContentProps) {
  const onPopupRef = React.useRef(onPopup)
  const contextRef = React.useContext(WindowContext)
  const ownRef = React.useRef<HTMLDivElement | null>(null)
  const ref = contextRef ?? ownRef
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

  const place = (x: number, y: number) =>
    move(ref.current, offset.current, x, y)

  // On top when it opens. A window the viewport shrank under is pulled back
  // inside it.
  React.useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    move(element, offset.current, 0, 0)
    raise(element)
    const notify = onPopupRef.current
    notify?.(element)
    const keepInside = () => {
      if (element.hasAttribute("data-maximized")) return
      const { x, y } = offset.current
      const limit = reach(element, offset.current)
      const inside = (value: number, most: number) =>
        Math.min(most, Math.max(-most, value))
      move(element, offset.current, inside(x, limit.x), inside(y, limit.y))
    }
    window.addEventListener("resize", keepInside)
    return () => {
      window.removeEventListener("resize", keepInside)
      drop(element)
      notify?.(null)
    }
  }, [ref])

  const toggleMaximized = () => {
    const element = ref.current
    if (!element) return
    const before = element.getBoundingClientRect()
    flushSync(() => setMaximized((value) => !value))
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
    if (!element || maximized || event.button !== 0 || !isWide()) return
    if ((event.target as Element).closest("button")) return
    const { x, y } = offset.current
    const limit = reach(element, offset.current)
    drag.current = {
      pointer: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      fromX: x,
      fromY: y,
      minX: -limit.x,
      maxX: limit.x,
      minY: -limit.y,
      maxY: limit.y,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    event.preventDefault()
    // The body stops taking the pointer while dragging, so an iframe or a
    // canvas under it never swallows the move.
    element.dataset.dragging = ""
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
  }

  const onPointerEnd = (event: React.PointerEvent<HTMLDivElement>) => {
    if (drag.current?.pointer !== event.pointerId) return
    drag.current = null
    delete ref.current?.dataset.dragging
  }

  return (
    <WindowPrimitive.Popup
      ref={ref}
      data-slot="window-content"
      data-maximized={maximized ? "" : undefined}
      onPointerDownCapture={(event) => raise(event.currentTarget)}
      onFocusCapture={(event) => raise(event.currentTarget)}
      className={cn(
        "fixed inset-0 z-(--window-z) m-auto flex h-fit max-h-11/12 w-11/12 max-w-2xl translate-x-(--window-x) translate-y-(--window-y) flex-col rounded-window bg-background text-body text-foreground shadow-window transition-none duration-overlay outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-96 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-96",
        "data-maximized:h-full data-maximized:max-h-none data-maximized:w-full data-maximized:max-w-none data-maximized:translate-none data-maximized:rounded-none",
        // A phone gets a full-width sheet at the bottom, with no dragging.
        "max-sm:top-auto max-sm:mb-0 max-sm:w-full max-sm:max-w-none max-sm:translate-none",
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
          if ((event.target as Element).closest("button")) return
          if (isWide()) toggleMaximized()
        }}
        className="flex shrink-0 items-center gap-1 p-1 pl-4 select-none sm:cursor-grab sm:touch-none sm:active:cursor-grabbing sm:in-data-maximized:cursor-default"
      >
        <WindowPrimitive.Title
          data-slot="window-title"
          className="min-w-0 flex-1 truncate font-heading font-medium"
        >
          {title}
        </WindowPrimitive.Title>
        <Button
          variant="ghost"
          size="icon"
          className="max-sm:hidden"
          onClick={toggleMaximized}
        >
          {maximized ? <Minimize2Icon /> : <Maximize2Icon />}
          <span className="sr-only">{maximized ? "Restore" : "Maximize"}</span>
        </Button>
        <WindowPrimitive.Close
          data-slot="window-close"
          render={<Button variant="ghost" size="icon" />}
        >
          <XIcon />
          <span className="sr-only">Close</span>
        </WindowPrimitive.Close>
      </div>
      {/* The box inside scrolls, so the frame stays on the window's edge. */}
      <div
        data-slot="window-body"
        className="min-h-0 flex-1 overflow-auto px-4 pb-4 in-data-dragging:pointer-events-none"
      >
        {children}
      </div>
      <FrameEdges />
    </WindowPrimitive.Popup>
  )
}

// Windows that outlive a page. Mount WindowProvider once in the root layout
// with a table of viewers, kind to component, and open windows from anywhere
// with useWindows().open(descriptor). A descriptor is plain data, so it can
// sit in a site's content or a URL: the window knows only its frame, and the
// viewer for its kind draws what is inside. An open window keeps its place,
// size and content while the app moves between pages.

/** What to open: plain, serializable data, no functions. */
interface WindowDescriptor {
  kind: string
  title: string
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
}

interface WindowsValue {
  /**
   * Opens a window, or brings the one already open for the same descriptor
   * to the front. Focus returns to `opener`, or to what had focus, on close.
   */
  open: (descriptor: WindowDescriptor, opener?: HTMLElement | null) => void
  close: (descriptor: WindowDescriptor) => void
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

function WindowProvider({
  viewers,
  children,
}: {
  viewers: WindowViewers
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
                item.id === id ? { ...item, open: true } : item
              )
            : [...list, { id, descriptor, open: true, opener: from }]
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

  return (
    <WindowsContext.Provider value={value}>
      {children}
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
              data-window-kind={item.descriptor.kind}
              onPopup={(element) => {
                if (element) popups.current.set(item.id, element)
                else popups.current.delete(item.id)
              }}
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

function useWindows() {
  const value = React.useContext(WindowsContext)
  if (!value) throw new Error("useWindows needs a WindowProvider above it")
  return value
}

// Two viewers any site can register. An image fills the window's width, and
// the whole window when maximized. A web page or a PDF shows in a frame at
// 16:9, and fills the window when maximized.

function ImageViewer({ src, alt }: { src: string; alt: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      data-slot="window-image"
      src={src}
      alt={alt}
      className="w-full rounded-inner in-data-maximized:h-full in-data-maximized:object-contain"
    />
  )
}

function WebViewer({ src, title }: { src: string; title: string }) {
  return (
    <iframe
      data-slot="window-web"
      src={src}
      title={title}
      className="aspect-video w-full rounded-inner bg-muted in-data-maximized:aspect-auto in-data-maximized:h-full"
    />
  )
}

export {
  ImageViewer,
  WebViewer,
  Window,
  WindowClose,
  WindowContent,
  WindowProvider,
  WindowTrigger,
  useWindows,
  type WindowDescriptor,
  type WindowViewers,
}
