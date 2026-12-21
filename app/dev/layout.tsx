import { notFound } from "next/navigation"

/**
 * Pages for the owner to judge on the preview, such as three takes on Work
 * (#289) at /dev/work-a, -b and -c. They exist on `next dev` (the preview at
 * www-dev.zyx.tw) only; a production build answers 404.
 */
export default function DevPages({ children }: { children: React.ReactNode }) {
  if (process.env.NODE_ENV === "production") notFound()
  return children
}
