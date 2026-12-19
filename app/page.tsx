import { HomeShell } from "@/components/home-shell"
import { HOME } from "@/lib/copy"
import { pageMetadata, SITE_DESCRIPTION, SITE_NAME } from "@/lib/site"

export const dynamic = "force-static"

// The home's canonical and Markdown alternate live here, not in the root
// layout, so the not-found page does not inherit them. The title is absolute
// because a layout's title template skips the page in its own segment.
export const metadata = {
  ...pageMetadata({ title: HOME.name, path: "/" }),
  title: { absolute: `${HOME.name} | ${SITE_NAME}` },
}

/**
 * The home is the logo, the mark and a small shell that has already run
 * `ls`: every page as a link, and nothing else on the screen. Its name and what Loki does are there for
 * readers and search engines, not drawn.
 */
export default function Home() {
  return (
    <main className="pointer-events-none fixed inset-0">
      <h1 className="sr-only">{HOME.title}</h1>
      <p className="sr-only">{SITE_DESCRIPTION}</p>
      <HomeShell />
    </main>
  )
}
