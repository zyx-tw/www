"use client"

import * as React from "react"
import {
  CircleCheckIcon,
  InfoIcon,
  OctagonXIcon,
  TriangleAlertIcon,
  XIcon,
} from "lucide-react"
import { Toaster as Sonner, toast, type ToasterProps } from "sonner"

import { FrameEdges } from "./frame"
import { Spinner } from "./spinner"

// Unstyled sonner, styled with the tokens only: a layer-2 window with p-6
// around 40px action buttons.
const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-4 text-foreground" />,
        info: <InfoIcon className="size-4 text-muted-foreground" />,
        warning: <TriangleAlertIcon className="size-4 text-foreground" />,
        error: <OctagonXIcon className="size-4 text-destructive" />,
        loading: <Spinner className="text-muted-foreground" />,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "flex w-full items-center gap-3 rounded-control bg-background p-6 font-sans shadow-window text-body text-foreground",
          icon: "flex size-6 shrink-0 items-center justify-center self-start",
          content: "flex flex-1 flex-col",
          title: "font-medium",
          description: "text-muted-foreground",
          actionButton:
            "inline-flex h-10 shrink-0 items-center  bg-primary px-4 font-medium text-primary-foreground hover:bg-primary/90",
          cancelButton:
            "inline-flex h-10 shrink-0 items-center  border border-border px-4 font-medium hover:bg-muted",
        },
      }}
      {...props}
    />
  )
}

// A notification in the corner, in the style of the desktop messengers of
// the early 2000s: it slides up at the bottom right with a title bar, an
// icon slot and one line, stays a few seconds, stacks and closes. It is a
// sonner toast at its own position, so the one mounted Toaster draws it.

interface NotifyOptions {
  /** The title bar's text. */
  title: string
  /** The one line under it. */
  body: React.ReactNode
  /** A small picture before the title: an avatar, a glyph. */
  icon?: React.ReactNode
  /** "plain" is the zyx.tw window; "xp" a blue messenger popup. */
  skin?: "plain" | "xp"
  /** Milliseconds on screen; 5000 by default. */
  duration?: number
}

function notify({
  title,
  body,
  icon,
  skin = "plain",
  duration = 5000,
}: NotifyOptions) {
  return toast.custom(
    (id) => (
      <Notification
        title={title}
        body={body}
        icon={icon}
        skin={skin}
        onClose={() => toast.dismiss(id)}
      />
    ),
    { position: "bottom-right", duration, unstyled: true }
  )
}

function Notification({
  title,
  body,
  icon,
  skin,
  onClose,
}: Omit<NotifyOptions, "duration"> & { onClose: () => void }) {
  return (
    <div
      data-slot="notification"
      data-skin={skin}
      className="relative flex w-(--width) flex-col rounded-control bg-background font-sans text-body text-foreground shadow-window"
    >
      <div
        data-slot="notification-bar"
        className="flex items-center gap-2 p-1 pl-4"
      >
        {icon ? (
          <span
            data-slot="notification-icon"
            className="flex size-6 shrink-0 items-center justify-center"
          >
            {icon}
          </span>
        ) : null}
        <span
          data-slot="notification-title"
          className="min-w-0 flex-1 truncate font-medium"
        >
          {title}
        </span>
        <button
          type="button"
          data-slot="notification-close"
          aria-label="Close"
          onClick={onClose}
          className="flex size-10 shrink-0 items-center justify-center rounded-control text-muted-foreground hover:text-foreground focus-visible:outline-2"
        >
          <XIcon className="size-4" aria-hidden="true" />
        </button>
      </div>
      <p
        data-slot="notification-body"
        className="truncate px-4 pb-4 text-muted-foreground"
      >
        {body}
      </p>
      {skin === "xp" ? null : (
        <FrameEdges className="text-muted-foreground/40" />
      )}
    </div>
  )
}

export { Toaster, notify, type NotifyOptions }
