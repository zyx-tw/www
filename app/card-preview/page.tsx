import { notFound } from "next/navigation"

import { CardViewer } from "@/components/card-viewer"

const CARDS: Record<string, string> = {
  "computer-hardware-b": "Level B technician certificate, computer hardware",
  "computer-hardware-c": "Level C technician certificate, computer hardware",
  "software-design-c":
    "Level C technician certificate, computer software design",
  "software-application-c":
    "Level C technician certificate, computer software application",
}

/** A dev-only stage for the certificate viewer until the window ships. */
export default async function CardPreview({
  searchParams,
}: {
  searchParams: Promise<{ card?: string }>
}) {
  if (process.env.NODE_ENV === "production") notFound()
  const { card = "computer-hardware-b" } = await searchParams
  const title = CARDS[card]
  if (!title) notFound()
  return (
    <main className="fixed inset-x-(--bezel) top-22 bottom-22">
      <CardViewer
        key={card}
        className="size-full"
        title={title}
        front={`/info/cards/${card}-front.webp`}
        back={`/info/cards/${card}-back.webp`}
      />
    </main>
  )
}
