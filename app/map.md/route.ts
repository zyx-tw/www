import { mapMarkdown, markdownResponse } from "@/lib/markdown"
import { WRITING_ENABLED } from "@/lib/site"

export const dynamic = "force-static"

export function GET() {
  if (!WRITING_ENABLED) return new Response("Not found", { status: 404 })
  return markdownResponse(mapMarkdown())
}
