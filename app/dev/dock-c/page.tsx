import type { Metadata } from "next"

import { DockDemo } from "@/components/dev-dock"
import { dockDemoWindows } from "@/lib/dock-demo"

export const metadata: Metadata = {
  title: "Dock C",
  robots: { index: false },
}

export default function DockPage() {
  return <DockDemo take="c" windows={dockDemoWindows()} />
}
