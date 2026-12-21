"use client"

import Link from "next/link"

import { projectPath } from "@/lib/projects"

import { cornerLink } from "@/components/corners"
import { ProjectObject } from "@/components/project-object"
import ScreensViewer from "@/components/screens-viewer"

/**
 * A project in a window (Work): its real screens when it has
 * them, else its object, then what it is for and a link to its page.
 */
export default function ProjectWindow({
  slug,
  purpose,
  screens,
}: {
  slug: string
  purpose: string
  screens?: { src: string; alt: string }[]
}) {
  return (
    // A window with a set height (a phone's) holds the picture in the
    // middle of the space and the purpose at its bottom.
    <div className="flex h-full flex-col">
      <div className="flex min-h-0 flex-1 flex-col justify-center">
        {screens?.length ? (
          <ScreensViewer screens={screens} />
        ) : (
          <div className="flex justify-center p-3">
            <ProjectObject slug={slug} className="w-64" />
          </div>
        )}
      </div>
      <div className="flex shrink-0 items-baseline justify-between gap-5 p-3">
        <p className="text-muted-foreground">{purpose}</p>
        <Link href={projectPath({ slug })} className={cornerLink}>
          Open
        </Link>
      </div>
    </div>
  )
}
