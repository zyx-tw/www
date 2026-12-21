import type { Metadata, MetadataRoute } from "next"

import { OG_ALT } from "@/components/og-image"
import { EMAIL } from "@/lib/profile"

import site from "./site.json"

// The share card: app/og.gif/route.ts sends it to one of the GIFs that
// scripts/og-image.py records, 800x420.
const OG_IMAGE = {
  url: "/og.gif",
  width: 800,
  height: 420,
  type: "image/gif",
  alt: OG_ALT,
}

export { EMAIL }

export const SITE_NAME = "zyx.tw"
export const SITE_URL = site.url
export const SITE_DESCRIPTION =
  "詹詠翔 builds infrastructure that people and AI agents both operate: lab clouds, portals and observability. CS master's student at NYCU WinLab."

export const SOCIAL = [
  { label: "GitHub", handle: "@zyx1121", href: "https://github.com/zyx1121" },
] as const

export type Page = {
  path: string
  label: string
  /** The corner tip on its link: what the label leaves out. */
  tip?: string
  /** Its Markdown twin, served to agents (app/<name>.md/route.ts). */
  markdown: string
  /** What an agent finds there, for llms.txt and the 404 pages. */
  summary: string
  /** Listed in the header nav. */
  nav?: boolean
  changeFrequency: NonNullable<MetadataRoute.Sitemap[number]["changeFrequency"]>
  priority: number
}

/**
 * Every page, in lib/site.json so next.config.mjs can read it too: the header
 * nav, the sitemap, the per-page metadata, the Markdown negotiation and
 * llms.txt all come from this list.
 */
/**
 * Writing (/map and its notes) is off for now: its pages answer 404, and
 * the nav, the sitemap, the feed and the page lists leave it out. The notes
 * and their code stay; set this to true to bring it back.
 */
export const WRITING_ENABLED = false

/** Whether `path` is under Writing: the map, a system or a note. */
export function isWriting(path: string) {
  return path === "/map" || path.startsWith("/map/") || path === "/map.md"
}

/**
 * Work (/project) is off in production while it is redesigned: the nav, the
 * sitemap and the page lists leave it out, and next.config.mjs sends /project
 * to the home page with a 307. Each project's page, /project/<slug>, and the
 * Markdown twins stay. `next dev` (the preview at www-dev.zyx.tw) keeps it.
 * Set `workInProduction` in lib/site.json to true to bring it back.
 */
export const WORK_ENABLED =
  site.workInProduction || process.env.NODE_ENV !== "production"

/** Every page that is on, Work included: the breadcrumb of a project's page. */
export const ALL_PAGES = (site.pages as Page[]).filter(
  ({ path }) => WRITING_ENABLED || !isWriting(path)
)

export const PAGES = ALL_PAGES.filter(
  ({ path }) => WORK_ENABLED || path !== "/project"
)

/** The Markdown twin of the page at `path`, if it has one. */
export function markdownFor(path: string) {
  return PAGES.find((page) => page.path === path)?.markdown
}

/** `path` on the canonical origin, e.g. https://www.zyx.tw/project. */
export function absoluteUrl(path: string) {
  return new URL(path, SITE_URL).href
}

/**
 * Per-page metadata. Next.js replaces nested objects instead of merging them,
 * so every page restates its canonical path and Open Graph fields here rather
 * than inheriting the home page's "/".
 */
export function pageMetadata({
  title,
  path,
  description = SITE_DESCRIPTION,
  image,
  markdown = markdownFor(path),
}: {
  title?: string
  path: string
  description?: string
  /** The Markdown twin, for a page that is not in lib/site.json. */
  markdown?: string
  image?: { url: string; width: number; height: number; alt: string }
}): Metadata {
  const fullTitle = title ? `${title} | ${SITE_NAME}` : SITE_NAME
  return {
    ...(title ? { title } : {}),
    description,
    // <link rel="alternate">: the Markdown twin, and the feed of the notes,
    // which a feed reader finds from any page.
    alternates: {
      canonical: path,
      types: {
        ...(markdown ? { "text/markdown": markdown } : {}),
        "application/atom+xml": "/feed.xml",
      },
    },
    openGraph: {
      type: "website",
      locale: "en_US",
      url: path,
      siteName: SITE_NAME,
      title: fullTitle,
      description,
      images: [image ?? OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [image ?? OG_IMAGE],
    },
  }
}
