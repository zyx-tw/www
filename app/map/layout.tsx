import { notFound } from "next/navigation"

import { WRITING_ENABLED } from "@/lib/site"

/** Writing is off (lib/site.ts): every page under /map answers 404. */
export default function MapLayout({ children }: { children: React.ReactNode }) {
  if (!WRITING_ENABLED) notFound()
  return children
}
