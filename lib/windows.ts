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
  alt: string
): WindowDescriptor {
  return { kind: "image", title, props: { src, alt } }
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
