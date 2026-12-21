import Link from "next/link"

import { cn } from "@/lib/utils"
import { column, enterRow } from "@/lib/layout"

import { HeroTitle } from "@/components/hero"
import { PROJECT } from "@/lib/copy"
import { projectPath, projects } from "@/lib/projects"

export const metadata = { title: "Work B", robots: { index: false } }

const large = projects.filter((project) => project.screens?.length)
const rest = projects.filter((project) => !project.screens?.length)

/**
 * Take B: the larger projects first, each as its real screen, then the rest
 * as a compact list. The corners stay put and the space between them
 * scrolls. The list gets more columns as the screen widens.
 */
export default function WorkB() {
  return (
    <main className="fixed inset-x-(--bezel) top-16 bottom-16 [scrollbar-width:none] overflow-y-auto overscroll-contain lg:top-22 lg:bottom-22">
      <div className={cn(column, "pt-5 pb-10")}>
        <HeroTitle text={PROJECT.title} className="sr-only" />
        <ul className="grid gap-x-5 gap-y-(--lead) sm:grid-cols-3">
          {large.map((project, index) => (
            <li
              key={project.slug}
              className={cn("relative", enterRow(1 + index))}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={project.screens![0]!.src}
                alt=""
                className="block aspect-8/5 w-full bg-muted object-cover object-top outline outline-border"
              />
              <Link
                href={projectPath(project)}
                className="mt-3 inline-block terminal-link after:absolute after:inset-0"
              >
                {project.name}
              </Link>
            </li>
          ))}
        </ul>
        <ul className="mt-(--block) grid gap-x-5 gap-y-(--row) sm:grid-cols-2 lg:grid-cols-3">
          {rest.map((project, index) => (
            <li
              key={project.slug}
              className={cn("relative", enterRow(4 + index))}
            >
              <Link
                href={projectPath(project)}
                className="terminal-link text-muted-foreground after:absolute after:inset-0 max-sm:after:-inset-y-2"
              >
                {project.name}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </main>
  )
}
