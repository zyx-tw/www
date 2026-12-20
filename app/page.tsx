import { HOME } from "@/lib/copy"
import { pageMetadata, SITE_DESCRIPTION, SITE_NAME } from "@/lib/site"

export const dynamic = "force-static"

// The home's canonical and Markdown alternate live here, not in the root
// layout, so the not-found page does not inherit them. The title is the
// site's name alone, absolute because a layout's title template skips the
// page in its own segment.
export const metadata = {
  ...pageMetadata({ path: "/" }),
  title: { absolute: SITE_NAME },
}

/**
 * The home is the mark in the middle and the four corners: the logo, the
 * nav, and the footer's links, and nothing else on the screen. Its name and
 * what Loki does are there for readers and search engines, not drawn.
 */
export default function Home() {
  return (
    <main className="pointer-events-none fixed inset-0">
      <h1 className="sr-only">{HOME.title}</h1>
      <p className="sr-only">{SITE_DESCRIPTION}</p>
    </main>
  )
}
