import { notFound } from "next/navigation"

import { CardViewer } from "@/components/card-viewer"

/** A dev-only stage for the certificate viewer until the window ships. */
export default function CardPreview() {
  if (process.env.NODE_ENV === "production") notFound()
  return (
    <main className="fixed inset-x-(--bezel) top-22 bottom-22">
      <CardViewer
        className="size-full"
        title="Level B technician certificate, computer hardware"
        front="/info/cards/computer-hardware-b-front.webp"
        back="/info/cards/computer-hardware-b-back.webp"
      />
    </main>
  )
}
