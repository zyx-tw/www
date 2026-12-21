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

/** A circuit board as a 3D model to turn over: a GLB under /info/boards. */
export function boardWindow(slug: string, title: string): WindowDescriptor {
  return {
    kind: "board",
    title,
    props: {
      model: `/info/boards/${slug}.glb`,
      label: `${title}, the assembled board`,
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
    props: { screens },
    ...(site && { link: { label: "Visit", href: site } }),
  }
}

/** A PDF of this site: images of its pages, and Open in the title bar. */
export function pdfWindow(
  title: string,
  src: string,
  pages: { src: string; width: number; height: number }[]
): WindowDescriptor {
  return {
    kind: "pdf",
    title,
    props: { label: title, pages },
    link: { label: "Open", href: src },
  }
}

/**
 * A paper: its authors, where it appeared and its abstract, with a link to
 * the publisher's page in the title bar. Publishers do not allow their pages in a frame.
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
  const { title, href, ...props } = paper
  return {
    kind: "paper",
    title,
    props,
    link: { label: "IEEE Xplore", href },
  }
}

/**
 * A project on Work: its real screens when it has them, else its object,
 * then what it is for and a link to its page; Visit opens its site.
 */
export function projectWindow(project: {
  slug: string
  name: string
  purpose: string
  href?: string
  screens?: { src: string; alt: string }[]
}): WindowDescriptor {
  return {
    kind: "project",
    title: project.name,
    props: {
      slug: project.slug,
      purpose: project.purpose,
      screens: project.screens,
    },
    ...(project.href && { link: { label: "Visit", href: project.href } }),
  }
}
