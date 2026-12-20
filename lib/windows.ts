import type { WindowDescriptor } from "@/components/ui/window"

/**
 * What a link on this site opens in a window: plain data, so a page, the
 * project list and a future URL parameter can all name the same window.
 * Kinds are in components/site-windows.tsx.
 */
export type { WindowDescriptor }

export function cardWindow(slug: string, title: string): WindowDescriptor {
  return {
    kind: "card",
    title,
    props: {
      front: `/info/cards/${slug}-front.webp`,
      back: `/info/cards/${slug}-back.webp`,
      label: `${title}, the laminated certificate`,
    },
  }
}

export function imageWindow(
  title: string,
  src: string,
  alt: string,
  size?: { width: number; height: number }
): WindowDescriptor {
  return { kind: "image", title, props: { src, alt, ...size } }
}

export function screensWindow(
  name: string,
  screens: { src: string; alt: string }[],
  site?: string
): WindowDescriptor {
  return {
    kind: "screens",
    title: name,
    props: site ? { screens, site } : { screens },
  }
}

/** A PDF of this site: images of its pages, and a link to open the file. */
export function pdfWindow(
  title: string,
  src: string,
  pages: { src: string; width: number; height: number }[]
): WindowDescriptor {
  return { kind: "pdf", title, props: { src, label: title, pages } }
}

/**
 * A paper: its authors, where it appeared and its abstract, with a link to
 * the publisher's page. Publishers do not allow their pages in a frame.
 */
export function paperWindow(paper: {
  title: string
  authors: string[]
  /** Indexes in `authors` of his own name, set in bold. */
  mine: number[]
  venue: string
  abstract: string
  href: string
}): WindowDescriptor {
  const { title, ...props } = paper
  return { kind: "paper", title, props }
}
