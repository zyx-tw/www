"use client"

import { BoardViewer } from "@/components/board-viewer"

/** A circuit board in a window: a wide stage, or filling it. */
export default function BoardWindow(props: { model: string; label: string }) {
  return (
    <div
      style={{ maxWidth: "calc((70dvh - 4rem) * 16 / 10)" }}
      className="mx-auto flex w-full flex-col in-data-maximized:h-full in-data-maximized:max-w-none!"
    >
      <BoardViewer
        className="aspect-16/10 w-full in-data-maximized:aspect-auto in-data-maximized:min-h-0 in-data-maximized:flex-1"
        model={props.model}
        title={props.label}
      />
    </div>
  )
}
