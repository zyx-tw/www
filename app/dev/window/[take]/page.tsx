import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { WINDOW_TAKES, WindowDemo } from "@/components/dev-window"
import { demoWindows } from "@/lib/window-demo"

export const metadata: Metadata = {
  title: "Window",
  robots: { index: false },
}

export function generateStaticParams() {
  return WINDOW_TAKES.map(({ take }) => ({ take }))
}

export default async function WindowPage({
  params,
}: {
  params: Promise<{ take: string }>
}) {
  const { take } = await params
  if (!WINDOW_TAKES.some((item) => item.take === take)) notFound()
  return <WindowDemo take={take} windows={demoWindows()} />
}
