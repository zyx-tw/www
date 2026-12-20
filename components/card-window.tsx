"use client"

import { CardViewer } from "@/components/card-viewer"
import { WindowAction, WindowFooter } from "@/components/ui/window"

/** A certificate in a window: the card at its own shape, or filling it. */
export default function CardWindow(props: {
  front: string
  back: string
  label: string
}) {
  return (
    <div
      style={{ maxWidth: "calc((70dvh - 6rem) * 4 / 3)" }}
      className="mx-auto flex w-full flex-col in-data-maximized:h-full in-data-maximized:max-w-none!"
    >
      <CardViewer
        stage
        className="aspect-4/3 w-full in-data-maximized:aspect-auto in-data-maximized:min-h-0 in-data-maximized:flex-1"
        front={props.front}
        back={props.back}
        title={props.label}
        flip={(turn) => (
          <WindowFooter>
            <WindowAction className="ml-auto" onClick={turn}>
              Flip
            </WindowAction>
          </WindowFooter>
        )}
      />
    </div>
  )
}
