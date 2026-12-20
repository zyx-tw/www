"use client"

import { CardViewer } from "@/components/card-viewer"

/** A certificate in a window: the card at its own shape, or filling it. */
export default function CardWindow(props: {
  front: string
  back: string
  label: string
}) {
  return (
    <div
      style={{ maxWidth: "calc((70dvh - 4rem) * 4 / 3)" }}
      className="mx-auto w-full in-data-maximized:h-full in-data-maximized:max-w-none!"
    >
      <CardViewer
        className="aspect-4/3 w-full in-data-maximized:aspect-auto in-data-maximized:h-full"
        front={props.front}
        back={props.back}
        title={props.label}
      />
    </div>
  )
}
