import { cn } from "@/lib/utils"
import { column, enterRow } from "@/lib/layout"

import { HeroTitle } from "@/components/hero"
import { OpenWindow } from "@/components/site-windows"
import { PROJECT } from "@/lib/copy"
import { projects, type Project } from "@/lib/projects"
import type { WindowDescriptor } from "@/lib/windows"

export const metadata = { title: "Work C", robots: { index: false } }

const large = projects.filter((project) => project.screens?.length)
const rest = projects.filter((project) => !project.screens?.length)

function projectWindow(project: Project): WindowDescriptor {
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

function Index({ items, from }: { items: Project[]; from: number }) {
  return (
    <ul className="grid grid-cols-2 gap-x-5 gap-y-(--row) lg:grid-cols-4">
      {items.map((project, index) => (
        <li
          key={project.slug}
          className={cn("relative", enterRow(from + index))}
        >
          <OpenWindow
            open={projectWindow(project)}
            className="terminal-link text-left after:absolute after:inset-0 max-sm:after:-inset-y-2"
          >
            {project.name}
          </OpenWindow>
        </li>
      ))}
    </ul>
  )
}

/**
 * Take C: a tidy index of every project, the larger ones first. A name opens
 * the project in a window, over the index, with its screens or its object;
 * the window links to the project's page. The corners stay put and the
 * space between them scrolls.
 */
export default function WorkC() {
  return (
    <main className="fixed inset-x-(--bezel) top-16 bottom-16 [scrollbar-width:none] overflow-y-auto overscroll-contain lg:top-22 lg:bottom-22">
      <div className={cn(column, "pt-5 pb-10")}>
        <HeroTitle text={PROJECT.title} className="sr-only" />
        <Index items={large} from={1} />
        <div className="mt-(--block)">
          <Index items={rest} from={4} />
        </div>
      </div>
    </main>
  )
}
